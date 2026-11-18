# 009 Storage targets, rights, signatures and compaction

- **Status:** Draft (worked out between the owner of the project and the building side; for review by the planning side)
- **Scope:** agenda, service, CLI
- **Date:** 2026-12-05
- **Related:** 001 (journal kinds), 002 (projections), 003 (links), 006 (plain-text export), 007 (absent owner); architecture 6.4, 7.7, 7.7a, 8.5, 8.11; decisions 6.4

This plan records the concept the owner of the project worked out with the building side. The planning side is asked to check it against 001, 002, 003 and 007 and to enter its findings under *Questions*. The owner sets it to *Agreed*.

## 1. Principles

1. **Simple and transparent.** Every rule must be readable in the decrypted journal and expressible in a few lines of code and one test. No construction of our own where a standard procedure exists.
2. **Nothing may look like something it is not.** A line, a state or a target is either valid or visibly invalid. No view pretends to be one journal when it is several, no silent fallbacks.
3. **Degraded operation is the normal case.** Lagging uplinks, vanished machines, partial downloads and placeholders in cloud folders must never lead to data loss or an unusable file.
4. **The position of a line in the file is never a criterion.** Anybody can insert a line with a text editor anywhere. Decisions rest on the content of signed lines (`#rev`, author key).
5. **Append is the normal operation.** It is cheap. Sorting, deduplicating and removing happen only in compaction.
6. **One file per journal, interoperable and byte-identical on all targets.**
7. **Data economy.** Every meta line must make sense in its own right and be documented with its writers, readers and the code paths that use it.
8. **Intent is covered, not only accident.** A member must not be able to delete entries it is not entitled to delete, and every client must be able to tell.

## 2. Roles

| Role | Reads | Creates entries | Changes any entry | Deletes own entries | Deletes foreign entries | Compacts | Restores vanished lines |
|---|---|---|---|---|---|---|---|
| Owner (steward) | yes | yes | yes | yes | yes | yes | yes |
| Ally, full access | yes | yes | yes | yes | yes | see 8 | yes |
| Ally, restricted (default) | yes | yes | yes | yes | no | no | yes |
| Guest (spectator) | yes | no | no | – | no | no | no |

In practice people share with maximal freedom and want one thing prevented: that others delete their entries. Changing is allowed to everybody who may write; deleting a foreign entry is not. The author's own last version is never lost (5, 8).

Ownership is stewardship: the owner administers a shared journal, it does not own its entries in a stronger sense than the authors. If the owner is gone, an ally copies the data into a new journal it owns, as today.

## 3. Identities and keys

- Phrase → D (owner) → W (write) → R (read), and K for content, as today.
- For every member m the owner derives a secret `s_m = HMAC-SHA-256(D, journal-id ‖ member-id)`. The owner stores nothing; it can recompute every `s_m` from D.
- Signature keys are Ed25519, derived deterministically: the owner's from D, a member's from `s_m`. Nothing is stored on any device beyond what already is.
- An **ally code** contains: journal reference, K, W, member id, `s_m`, and the hash of the owner's public key.
  A **guest code** contains: journal reference, K, R, member id, and the hash of the owner's public key.
- Every key and every signature carries an **algorithm identifier** (`ed25519` now). A later migration (e.g. FN-DSA once FIPS 206 is final) adds a new identifier; clients accept every identifier they know.

## 4. Members in the journal

The owner's journal lists every member in its own meta line:

```
Member: ally <member-id> restricted <key-alg>:<public-key> #id-… #rev-…
Member: ally <member-id> full <key-alg>:<public-key> #id-… #rev-…
Member: guest <member-id> #id-… #rev-…
```

- Only the owner signs `Member:` lines. A client accepts a `Member:` line only if its signature verifies against the owner key whose hash is in its own code.
- Changing a member's rights is a new revision of its `Member:` line; removing a member is a revision marking it removed.
- From the removal on, the member's new lines are invalid. It can still read with K and, on a server, with its token. A real exclusion needs a new K, i.e. a handover to a new journal, as it exists today.
- If the owner is gone, nobody can change rights. The way out is the new journal built by an ally.

## 5. Line authentication

- Every line — entries and meta lines alike — carries in its plaintext the author's key reference and an Ed25519 signature over the rest of the plaintext. The signature is inside the encryption, so the file format stays a sequence of encrypted lines and the server learns nothing about authorship.
- A **revision is valid** if its signature verifies and its author is a member with the right to write according to the valid `Member:` lines.
- A revision that **deletes** is valid only if its author created the entry (author of the entry's first valid revision), is the owner, or is a full-access ally. Deleting means: closing or removing the entry, or moving it into another journal. Whether a revision deletes is visible in the revision itself; no comparison with an earlier revision is needed, so the check depends neither on order nor on concurrent edits.
- Every other change, by anybody who may write, is valid: text, dates, tags, links, marking as done. Marking as done is a change, not a deletion: the entry stays visible.
- Among valid revisions of an entry, the highest `#rev` wins. The file position plays no role.
- **The author's version survives.** When somebody other than the author changes an entry, the client shows "changed by <member>", the difference to the author's last own revision, and *Restore*. Compaction keeps that revision and the first revision (8).
- Lines with a known algorithm and a failing signature, and lines by authors not listed as members, are invalid. Every client ignores them and shows them as invalid in the text view.
- Lines with an unknown algorithm identifier are kept unchanged (they may come from a newer client).
- If a member pastes text into its client's text view, its client signs it on saving as that member's lines.
- Size: 64 bytes signature plus a short key reference per line, about 20 % on a typical short line. All journals are signed, not only those with restricted members, so that there is one rule without a special case.
- `#user-…` tags in entries are not needed; authorship follows from the signature. If shown for readability, the client derives them from the signature and never trusts a typed tag.

## 6. Storage targets

- **Contract** of every target: `get(etag)`, `append(lines)`, `replace(content, etag)`, `available()`; later blob operations. Capability flags: atomic append, version detection, rights enforcement, maximum line length.
- A target is stored on the device as an opaque token plus a display name. The client never stores a path. The identity of a journal is its content (journal id and key line), not its location.
- The primary and secondary fields accept server, folder and WebDAV targets. Nothing else changes for the user.
- **Redundancy:** every client always knows at least two reachable targets. If one fails, the client reads and writes on the other and merges both states when the failed one returns.
- **Replacement:** a member sets up a new target and announces it with a `Server:` line written to a surviving target. Until then everything depends on one target.
- **Servers never redirect.** A client follows only `Server:` lines written and signed by members. A server may copy the encrypted file to a new location, but cannot announce it.
- **Short-lived, rotating targets** (later): at least three targets, a new target is announced before an old one is retired, with an overlap longer than the longest usual offline period of a device. Guests depend on reading a `Server:` line on a target they still know; for them a stable anchor or a long overlap is needed. A device that was offline while all its known targets disappeared needs a new invitation.

## 7. Writing safely

1. **No write-back after an incomplete read.** A client compacts or replaces only if it has read the whole file, the hash matches the known state and the line count is plausible.
2. **Unreadable lines stay.** Lines a client cannot decrypt or interpret are carried over byte for byte. (To verify in the current code.)
3. **Replace only against the read state** (ETag or hash). If the file changed meanwhile, read again.
4. **The previous state survives a replace:** on servers as `<journal-id>.prev`, in folders by writing a temporary file and renaming it where the target allows.
5. **Shortening needs a reason.** A line may disappear only if retention has expired or a newer valid revision supersedes it, or if it is invalid according to 5. Two revisions of an entry are never superseded while a later revision by somebody else exists: its first revision (it names the creator) and the creator's last own revision. Verifying clients apply the same rule.
6. **A missing file is not an empty journal.** A missing file at a known target means: target unavailable. No client creates a journal there on its own.
7. **One broken line never makes the file unusable.** It is skipped and shown as defective.

## 8. Compaction

- Compaction happens on the primary. The compacting device then copies the whole file to the other targets.
- Retention is an owner-signed journal meta line (default 90 days).
- Every other client verifies a compacted file against its local copy: every removed line must be justified by 7.5. Unjustified removals are offered through the vanished-lines mechanism ("Restore these lines / Let them go").
- **Who compacts — proposal (c):** the owner and full-access allies compact; restricted allies never do. Optionally the owner sets a deadline after which full-access allies may compact even without the owner's activity.
- **Open conflict with the server:** the server distinguishes only D and W. Restricted and full-access allies share W. Either replace on the server stays with the owner (D), as in the code today, or the server needs a separate token per member. In folders, the provider's permissions decide.

## 9. Restoring

- **Vanished lines** are appended again. W suffices. Every member except guests may do this.
- **Replacing a damaged state** needs the same right as compaction.
- A deliberate restore writes a visible `Journal restored:` line. Clients that know newer lines then offer them for restore instead of raising a withholding alarm. The line proves nothing by itself; vanished lines are always offered.
- **New primary at the same URL or path:** stays empty until someone restores explicitly. This never happens by accident; later it may become an automatism between targets that monitor each other.
- Creating a journal on a new server needs the owner's proof today. A restore by an ally needs a change here (open).

## 10. Malicious server

- A server knows neither K nor any signing key. It cannot create valid lines.
- It can withhold lines, serve old states or show different clients different states.
- Detection: comparison of primary and secondary, and the vanished-lines check against local copies.
- `Seen:` lines (each device occasionally records which state it has seen) are optional. If kept, they must hash the sorted set of line hashes, not "the state up to line n", because the position of lines is no criterion. One per device, older ones removed in compaction.

## 11. Folder targets

- Outsiders without K cannot forge lines. Members without the right cannot delete foreign entries (signatures). Guests cannot write valid lines because they have no signing key listed as allowed to write.
- Deleting or replacing the file cannot be prevented by the client; the vanished-lines mechanism and the previous state catch it.
- Recommendation in the client: share folders with guests read-only at the provider.

## 12. Cryptography

- Content: AES-256-GCM with keys from the phrase. Symmetric, unaffected by Shor and by the lattice results of November 2026.
- Hashes: SHA-256.
- Signatures: Ed25519 for now, a deliberate deviation from the PQC requirement. Mitigation: public keys appear only in `Member:` lines encrypted with K, so only members could attempt to recover a private key with a quantum computer. Migration through algorithm identifiers.
- Browser: Ed25519 via WebCrypto, no additional library. CLI: Go standard library.

## 13. Versions and compatibility

- Signed journals get a new journal format version. `ensureVersion` already locks older clients out of writing.
- Existing journals: the shared ally code from the phrase counts as full access until the owner issues new per-member codes.
- Reading old forms stays possible forever, as with `#rank`/`#ref`.
- Not all users have upgraded to version 3 yet. Everything in this concept applies to journals of version 3 only. Journals of version 2 get no signatures and no new tags; clients keep reading and writing them as today until their owner upgrades them.
- The raise of the journal format version for signatures happens in the same release as the kind tag of plan 001 (`#journal-…` on the identity line), so that older clients are locked out of writing only once.

## 14. Relation to the plans in `docs/next`

- **001 (journal kinds):** one common raise of the format version with the signatures (13).
- **002 (projections):** copies into a projection are written and signed by the owner's devices; the owner is their author. Recipients with a guest code read only. If recipients ever write into a projection, their changes stay there and do not reach the source; 002 excludes writing back.
- **003 (links):** a link changes both entries. Under the rights rule this is a change, allowed to everybody who may write, so links stay on both sides and the format of 003 stays as it is. Removing a link is a change as well.
- **006 (plain-text export):** the export leaves out signatures and key references. Importing signs every line anew as written by the importing member.
- **007 (absent owner):** builds on this concept: identifiers for allies are the member ids (3); signs of life and claims can be signed lines; the pointers `Journal upgraded`, `Journal upgraded for allies` and `Journal handed over` become lines signed by the owner, which removes the forgeable pointers found in 007.
- **Aggregators (architecture 8.11g):** deferred, not dropped. A use case is a facade that behaves like a CalDAV server towards calendar programs and reads one journal instead of many. Such a facade is a client with a guest code; if it writes, it needs ally rights and its own signing key in the `Member:` lines. This concept needs no change for it.

## Questions

Open decisions of the owner of the project:

1. Replace on the server: owner only, or per-member tokens (8).
2. Deadline for full-access allies to compact without the owner (8).
3. Restore onto a new server by an ally (9).
4. `Seen:` lines: keep in order-independent form, or drop (10).
5. Exact plaintext layout of key reference and signature in a line (5).

### Findings of the planning side (2026-12-06)

Checked against 001, 002, 003, 006, 007 and architecture 8.11. Numbered for reference; each ends with what would have to be decided or added.

6. **Only the owner can invite (3, 4).** Today an ally can pass on the ally code and the guest code (architecture 8.11e, "this cannot be prevented"). With per-member codes this changes: a code passed on gives the recipient the identity of the giver, and only the owner can add a `Member:` line. Inviting becomes an owner-only operation, and passing on a code becomes sharing an identity. To be stated explicitly in 2 and in 8.11e, together with what the client does when one code is used by two people (it cannot tell).
7. **The owner can sign as any member (3).** `s_m` is derived from D, so the owner can compute every member's private key. Authorship ("changed by", "the author's version survives") is therefore proof against other members, not against the owner. Acceptable for a steward, but principle 8 should say so. The alternative (members create their own key pair and the owner signs its public key) needs a way back from member to owner that the app does not have.
8. **Removing a member and old lines (4, 5).** "From the removal on, the member's new lines are invalid" needs an order, but neither the position nor `#rev` is trustworthy: the removed member can still write lines with an old `#rev`. Either every line of a removed member becomes invalid (its entries vanish), or the removal line fixes what stays valid, for example by naming the hash of the member's line set at the time of removal. To be decided.
9. **Done plus retention deletes (5, 7.5, 8).** Marking a foreign entry as done is a change and allowed to restricted allies. After the retention period compaction removes done entries, including the author's last own revision ("a line may disappear only if retention has expired or …"). A restricted ally can thus delete a foreign entry with a delay of 90 days. Either retention does not apply to an entry whose last revision is by somebody other than its author, or marking a foreign entry as done counts as deleting.
10. **Meta lines need their own rule (4, 5, 6).** The deletion rule is written for entries. Meta lines that should only be signed by the owner: `Member:`, retention, identity line with kind (001), `Journal version`, the pointers (007). Open: `Server:` lines (6 says "members", decisions 6.4 says owner only; a restricted ally could announce a target of its own and so control what others read), tag definitions, `Set:` and `Set order:` (003), facet colours. Proposal: owner only for `Member:`, retention, identity, version, pointers and `Server:`; everybody who may write for definitions, sets and colours (these are changes, the author's version survives).
11. **Existing allies after the raise (13).** "The shared ally code counts as full access until the owner issues new per-member codes" conflicts with "all journals are signed": an existing ally code holds no `s_m` and no member id, so its holder cannot sign and its lines are invalid after the raise. Either unsigned lines from holders of W stay valid until the owner issues the new codes (with an owner-signed line that ends the transition), or every ally needs a new code at the raise. Decides how disruptive the release is.
12. **007 becomes simpler (2, 4, 14).** Without owner-signed pointers no ally can redirect the others; an ally who builds a new journal must hand out new codes itself, and every member decides whether to follow. Hijacking is then impossible, and 007 needs no sign of life, claim or waiting period for redirecting. What remains for 007: case D (owner inactive, ally wants to administer) only as "ally builds a new journal and invites", plus the plain-text restore of 006. The planning side would rewrite 007 on this basis once 009 is agreed.
13. **006, plain-text export (14).** In addition to signatures and key references, the export should leave out `Member:` lines: re-signed by a new owner on import, they would list public keys of people who are no longer members. The restored journal starts with the owner as its only member, as 006 assumes.
14. **002, projections (14).** Consistent. One addition: a projection holds copies signed by the owner, so "changed by" and *Restore* of the source make no sense there; the client shows neither in a projection.
15. **001, journal kinds (13, 14).** Consistent: one raise for the kind tag and the signatures. The files journal (`#journal-files`): blobs are not lines and are not signed. If blobs are addressed by the hash of their content, the signed line that references them suffices; otherwise an ally could replace a blob under the same reference. To be stated in the files plan.
16. **Ed25519 in the browser (12).** Available in current Chrome, Firefox and Safari, but only in recent versions (Safari from 17). The client needs a check and a clear message on browsers without it, since a client that cannot sign cannot write a version-3 journal after the raise. (Support stated from memory, to be verified.)

## For the building side

The rules go to architecture 6.4, 7.7, 8.5 and 8.11 and to decisions 6.4 and the entry on bots. These places contradict each other today and are corrected with the implementation:

| Place | Current statement |
|---|---|
| `architecture.md` 6.4 | only "a client of the owner"; server checks the owner's proof |
| `architecture.md` 8.5 | "Any client may compact; no client is designated" |
| `architecture.md` 8.11, rights table | compaction: owner yes, ally yes, guest no, enforced by "server (W)" |
| `architecture.md`, several journals | "whoever can write can also replace the file" (before S2) |
| `decisions.md`, bots | compaction by "every client" |
| `decisions.md` 6.4 | "A client of the owner compacts each server" |
| code | replace only with D; the server accepts `PUT` only from the owner |
