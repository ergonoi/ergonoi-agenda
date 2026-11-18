# 007 Absent owner: lost words, succession by an ally

- **Status:** Draft (discussion; not ready to build)
- **Scope:** agenda, service
- **Date:** 2026-12-05
- **Related:** 006 (plain-text export); architecture 8.4a (members), 8.11e (levels), 8.11h (upgrade pointers), 8.11i (handover); decisions 6.4 (owner signatures), 6.5 (owner rights bound to devices, deferred)

This plan records a discussion between the owner of the project and the planning side. It describes the problem, the cases and the solutions considered so far. Several points depend on a parallel discussion with the building side about identifiers for allies (see *Questions*).

## Problem

Whoever knows the words of a journal is its owner (8.11i). Nobody can restore lost words, not even the operator of the server. Today a lost phrase means:

- The owner cannot read the private lines any more and cannot delete or hand over the journal.
- Allies keep reading and writing. Guests keep reading.
- Nobody can take the owner's place. The journal has no owner who can act ("headless").

A user who loses the words should be able to carry on. A journal that is merely untouched for a long time must not be taken from its owner.

## Cases

| Case | Who else holds the journal | What happens today | Wanted |
|---|---|---|---|
| A | nobody | journal lost unless a device still holds it | restore from a plain-text copy (006) |
| B | guests only | journal stays readable for the guests, frozen | owner restores from a plain-text copy and gives new guest codes; the old journal stays for the guests until they remove it |
| C | at least one ally | allies carry on, no owner | after a period without any sign of the owner, an ally can take the journal over |
| D | owner present but inactive (e.g. school holidays entered once, a year without change) | nothing | nothing may happen: no takeover, no removal |

## Restoring from a plain-text copy (cases A and B)

The user keeps the plain-text export (006) in a safe place. After losing the words, the user creates a new account and a new empty journal and imports the file. The journal works at once. Connections to others are lost and are made again with new codes.

A device that still holds the journal (in its encrypted browser store) can export it at any time. In that case nothing more is needed.

## Guests only (case B)

Guests cannot write. There is nothing to take over and nothing to protect against. Therefore:

- No takeover.
- No automatic removal after n days. Example (case D): school holidays entered once, all others are guests, unchanged for a year. The journal must stay in the guests' accounts.
- The client may show that the journal has not changed since a date. Each guest removes it when they see fit.

## Succession by an ally (case C)

### Discarded: takeover after a fixed time

An ally takes the journal over once the owner has not written for n days. Rejected: an ally could take over any journal whose owner simply does not change it (case D), and the last change says nothing about whether the owner still exists.

### Considered: sign of life, claim and waiting period

1. **Sign of life instead of last change.** Every device of the owner gives a sign of life at each synchronisation (about once a day) for every journal it owns, also for journals it does not change. An owner who uses the agenda daily is thereby present in all own journals. The sign must not be forgeable by an ally.
2. **Claim.** An ally who wants to take over writes a claim (a meta line with the ally's identifier and the time). Members see it.
3. **Waiting period.** The claim takes effect only when no sign of life of the owner arrives during a waiting period (e.g. 60 days). Any sign of life within that period voids the claim automatically, and the owner's devices show a notice.
4. **Takeover.** After the period the ally copies the journal into a new one it owns, as in a handover (8.11i, *Taking over*): every line it can read, with ids and revisions. The owner's private lines cannot be read and are lost. The old journal gets a pointer to the new one, as after an upgrade (8.11h), and the members follow it.
5. **Several claims.** The first claim counts. Others are void while it runs.

### Where the sign of life comes from

- **Meta line.** The owner's devices write a line with the time of the last sign of life. Simple, but an ally can append a forged one unless it is signed (decisions 6.4: owner signing key pair).
- **Derived from the last line written by the owner.** Possible once allies always write with an identifier and the owner's lines can be told apart. Does not cover an owner who reads but does not write (case D), unless the devices write a sign of life anyway.
- **On the server.** Only the owner can present `D` (replace, delete). The service could keep one timestamp per journal, "owner last seen", and the owner's devices could prove `D` once a day. The service would then accept a claim only after the waiting period. This reveals nothing the service does not know already.

### Without a server

When the journal is a file on a file system, there is no neutral party. Whoever can write the file can do anything with it, including deleting the owner's signs of life, shortening the file or deleting it. The guarantees of 8.11e that rest on the service do not hold there, only those that rest on keys. Succession cannot be secured there. Either there is none, or it rests on the trust among those who share the file.

## Finding while working on this plan: forgeable upgrade pointers

The pointer `Journal upgraded for allies` (8.11h) is encrypted with `allyPointerKey`, derived from the write token `W` (`clients/core/agenda-core.js`, `allyPointerKey`). Allies hold `W`. An ally can therefore append such a pointer today and redirect the other allies into a journal of its own. The pointer `Journal upgraded`, encrypted with `K`, can be appended by every writer and redirects the guests. Only the owner can remove such a line (replace). Any pointer used for succession has the same weakness. Pointers need the owner's signature, or, for succession, the confirmation of the claim (see above). To be reported to the building side as a bug of its own.

## Questions

1. Identifiers for allies (discussed with the building side): how are they formed, and can lines of the owner be told from those of allies with them?
2. Sign of life: meta line with signature, derived from the owner's lines, or timestamp on the service? Or several of these together?
3. Length of the waiting period, and whether the owner can set it per journal.
4. Can a former owner who has lost the words take part in a succession as ally (with an ally code from a peer) and so become owner of the new journal, joining it with the journal restored from the plain-text copy (by id and revision)?
5. Without a server: no succession, or succession on trust?

## For the building side

Not yet. Once agreed, this plan will name the places in architecture 8.11 (a section *Succession*), 8.11e (table *Operations by level*), 8.11h (pointers) and decisions 6.4.
