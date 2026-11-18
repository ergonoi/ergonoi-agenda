# 005 False notice after upgrading a journal (bug)

- **Status:** Implemented: notice in 0.9.61, version lines in 0.9.62
- **Scope:** agenda
- **Date:** 2026-12-05 (log of the second device added)
- **Related:** architecture 8.11h (upgrade from version 2 to version 3); e2e 37-upgrade-v3

## What the user sees

After upgrading journals to version 3 (0.9.60), the owner's device shows one notice per upgraded journal:

> 1 stored line(s) cannot be decrypted with this phrase; they are kept unchanged.

The upgrade itself succeeded: the journals show version 3, and the old journal's dialog offers *Delete the version 2 journal on server*, as intended. The user took the notice for a failed upgrade.

## Cause

The upgrade writes two pointers into the old journal (`upgradeJournalSteps`). The one for allies,

```
Journal upgraded for allies: <v3 ally code> #type-meta
```

is encrypted with `allyPointerKey(keys)`, not with the journal key K, so that only allies read it. When the owner's client fetches the old journal it tries every line with K; this line fails, lands in `S.broken`, and the end of the fetch reports it:

```
else if (broken.length) addNotice(broken.length + " stored line(s) cannot be decrypted with this phrase; they are kept unchanged.");
```

(`clients/web/index.src.html`, end of the fetch; for allies and guests the same case is only logged.)

## Fix

- Before a line counts as broken, the client tries `allyPointerKey(S.keys)` on it, as `allyPointer()` already does for allies. A line that opens with that key and matches `UPGRADED_ALLY_RE` is expected: it is neither counted in the notice nor reported.
- It stays in `S.broken` (or wherever `allyPointer()` looks for it), so that allies' clients keep finding the pointer and compaction keeps it unchanged.

## Test

- `37-upgrade-v3`: after an upgrade, the owner's device shows no notice about lines that cannot be decrypted, and a later fetch of the old journal shows none either.
- A line that really cannot be decrypted (another key) still produces the notice.

## Also observed: version lines written before the first fetch

From the diagnostic log of a second device (Windows, Chrome, 0.9.60) that followed the upgrade done on the phone:

```
22:52:46.426 journal 1e6e: upgraded to journal c25f (owner); hidden
22:52:49.189 journal c25f: journal version 0.6.0
22:52:49.190 journal c25f: journal version 0.9.55
22:52:49.220 journal c25f: GET /journal 200
22:52:49.231 journal c25f: received 122 lines
22:52:49.276 journal c25f: POST /append 1 lines, 204
(the same for journal 22fb)
22:53:46.099 closed 4 surplus Journal version line(s)
```

The following device writes `Journal version` lines into the version 3 journal it has just added, before it has fetched that journal for the first time: its working copy is still empty, so it believes the lines are missing. The journal already has them (the upgrading device wrote them), and a minute later the client closes the surplus lines again. Nothing is lost, but every follow writes and closes lines for nothing, and offline the duplicates would stay until the next sync.

- **Fix:** a journal's version is ensured only after its first successful fetch (`S.etag` set), never on an empty working copy of a journal that exists on the server.
- **Test:** following an upgrade on a second device writes no `Journal version` line into the version 3 journal.

The log shows no error on this device: both journals were followed and hidden as intended.

## Also observed: the notice keeps coming back

Reported by the user on 2026-12-05 after upgrading the default journal on the phone: the yellow notice stays, although notices go after 30 minutes (0.9.47, `NOTICE_TTL`).

The expiry works. The notice is given anew at the end of every fetch that returns a changed file (`index.src.html`, `addNotice(broken.length + " stored line(s) …")`), so after every start of the app and every change in the old, hidden journal, each time with a new time. Two differences from the notice about vanished lines in the same function:

- It has no cause, so a new notice does not replace the old one but is added beside it.
- It is also given for hidden journals (here the old default journal after the upgrade), which the user does not see in the list and cannot act on.

- **Fix:** the notice gets the cause `broken:<journal>`. It is given only when the number of lines that cannot be decrypted has risen since the last notice for that journal, and dropped when the number is 0. For a hidden journal the case is only logged.
- **Test:** a journal with one line that cannot be decrypted gives the notice once. Further fetches, a restart of the app and changes to the journal do not give it again while the number stays the same. A hidden journal gives no notice.

## For the building side

- `architecture.md` 8.11h: one sentence that the owner's client recognises the ally pointer and does not report it.
- Design contract (ergonoi-design), notices: a notice about lines that cannot be decrypted is given once per journal and again only when their number rises, not on every fetch.
- No entry in `decisions.md` is needed; the commit message names this plan.

## Implementation notes

Built by the planning side with the owner's consent (2026-12-05), because the change touches nothing else in the app. The building side takes it into the next release.

- **Ally pointer and handover confirmation** (`clients/web/index.src.html`, new `reportBroken()`, called at the end of `fetchJournal()` for the owner): a line counts as not decryptable only if it opens neither with `allyPointerKey(S.keys)` as `Journal upgraded for allies` nor with the secret of an open handover line of the journal as `Journal handed over`. The handover confirmation had the same false notice on the former owner's device; it is covered as well. The lines stay in `S.broken`, so `allyPointer()`, `checkHandovers()` and compaction are unchanged.
- **Notice once:** cause `broken:<journal>`; the number of the last notice is kept per journal in `agenda.[j.<id>.]brokenSeen`. A new notice only when the number rises, the notice is dropped when it is 0, every change of the number is logged. Hidden journals are only logged. Notices given by 0.9.60 without a cause go after their 30 minutes.
- **Version lines: not built, left to the building side.** Two attempts broke other tests, so the code stays as it was:
  - A guard in `ensureVersion()` on an empty `S.etag` delayed the first send of a newly created journal by one sync (`13-delete` failed).
  - Fetching a journal never read at the start of `syncOne()`, then rebuilding the working copy unless `derive(false)` reports changes, dropped the name line of a new journal (only one line was sent) and the deletion no longer reached the further server (`14-mirror` failed).
  - Caution for the fix: fetching before `derive()` without rebuilding the working copy would put the server's lines into the snapshot while the working copy is still empty. The following device might then treat them as removed. The fix needs to tell a journal just followed after an upgrade (or joined) from one just created on this device.
- **Tests:** `e2e/37-upgrade-v3.test.mjs`, four new checks (no notice on the first and the second device after the upgrade, a foreign line gives one notice, fetching the same file again gives none). They fail on the code before this change and pass after it. Run alone, every test file passes except `33-contract` (see 008). In the full suite `20-panel-journals`, `24-clip`, `27-storage-search`, `30-facet-colors`, `31-skip-prune`, `33-contract` and `37-upgrade-v3` fail or time out, but each passes when run alone; probably the service's limit of new accounts per address and day (`too many new accounts`). Not checked against the code before this change in the full suite.
- **Documentation:** `architecture.md` 8.11h (pointer not counted, notice once); design contract (ergonoi-design), *Notices*.
- **Not done:** no new `VERSION`, no deployment.

### Version lines (building side, 2026-12-05)

- A device marks a journal it follows (`markFollowed`): after an upgrade on another device (`handleUpgrade`, both for the default journal and for further journals), when it adds a journal from the journal list of the account, and when it joins a journal by a code (`joinJournal` without `created`). `syncOne()` reads a marked journal that it has never fetched before anything else and rebuilds the working copy from it; the mark goes after the first successful fetch. Journals created on the device are not marked, so their first lines are sent as before. This tells the two cases apart that the attempts above mixed up.
- Test: `e2e/37-upgrade-v3` counts the version lines on the server before and after the second device follows: equal with the fix, two more without it (7 before, 9 after). `13-delete` and `14-mirror` pass.
- Documentation: architecture 3.7 (version lines), last bullet.

