# 005 False notice after upgrading a journal (bug)

- **Status:** Agreed
- **Scope:** agenda
- **Date:** 2026-12-05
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

## For the building side

- `architecture.md` 8.11h: one sentence that the owner's client recognises the ally pointer and does not report it.
- No entry in `decisions.md` is needed; the commit message names this plan.
