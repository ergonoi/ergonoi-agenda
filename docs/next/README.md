# Next

Plans for what comes next: one document per topic, written before anything is built. Bugs found by the owner are reported here the same way, marked *(bug)*.

- Files are numbered in the order they are started: `NNN-<topic>.md`.
- Each starts with **Status** (Draft, Agreed, In progress, Implemented in x.y.z, Dropped), **Scope** (agenda, map), **Date** and **Related**.
- A plan is worked out here until it is Agreed. Whoever builds it sets the status to *Implemented in x.y.z* and records the decision in `docs/decisions.md`; the architecture follows in `docs/architecture.md`. The plan itself stays as written, as the reasoning behind the decision.

## Working on plans

Two agents work on this repository: one writes plans (the planning side), the other builds them (the building side, called Smiley). These rules keep their work apart, so that nothing gets lost.

- **Separate files.** The planning side writes only in `docs/next/`, and only plans in status Draft or Agreed. It does not touch code, tests, workflows, `architecture.md`, `decisions.md`, or anything else on GitHub outside this folder, workflow runs included.
- **Status as handover.** A plan goes to the building side when the owner of the project sets it to *Agreed*. The building side sets it to *In progress* and then to *Implemented in x.y.z*. From *In progress* on, the planning side no longer changes the plan.
- **Deviations.** Whatever turns out differently while building is added by the building side under a heading *Implementation notes* at the end of the plan; the plan above stays as it was agreed.
- **Questions.** A question of the building side about a plan goes into that plan under *Questions*. The planning side answers there, below the question.
- **Documentation.** Each plan says under *For the building side* where its rules go in `architecture.md` and `decisions.md`. A plan counts as implemented only when they are there.
- **Exception.** The owner of the project may let the planning side build a plan itself when it touches nothing else in the app (so far 005 and 008). The planning side then writes the *Implementation notes*, sets the status to *Implemented, not yet released*, and leaves `VERSION`, releases and deployment to the building side.
- **Before every write** each side fetches the current state first and never overwrites the other's changes by force. If something collides, the owner of the project decides.

## Plans

| No. | Plan | Status |
|---|---|---|
| 001 | [Journal kinds](001-journal-kinds.md) | Draft |
| 002 | [Projections](002-projections.md) | Draft |
| 003 | [Links, sets and facets](003-links-sets-facets.md) | Draft |
| 004 | [Name](004-name.md) | Draft |
| 005 | [False notice after upgrading a journal](005-false-notice-after-upgrade.md) (bug) | Partly implemented in 0.9.61 (version lines open) |
| 006 | [Plain-text export from the journal dialog](006-plain-export-per-journal.md) | Draft |
| 007 | [Absent owner: lost words, succession by an ally](007-absent-owner.md) | Draft |
| 008 | [View the diagnostic log](008-view-log.md) | Implemented in 0.9.61 |
| 009 | [Storage targets, rights, signatures and compaction](009-storage-rights-signatures.md) | Draft |
