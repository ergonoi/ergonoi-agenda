# 002 Projections

- **Status:** Implemented in 0.9.62 (agreed 2026-12-05 by the owner of the project, with the decisions under *Decisions for the first step*)
- **Scope:** agenda
- **Date:** 2026-12-04
- **Related:** plan 001 (journal kinds); architecture 5.5 (date binding), 8.11c (overlays), 8.11e (private lines, guest codes), 8.11g (aggregators)

## Purpose

A journal holds events together with tasks and memos of the same topics. Its owner wants to share the events with others, not the rest. Today that takes a second journal and a decision for every entry. A projection takes that decision over: a journal of its own into which the owner's devices copy the entries that meet a rule, and nothing else.

## Kind of an entry

The rule needs to know which entries are events. Most entries carry no `#type`; their kind follows from these rules, in this order:

1. An explicit `#type-event`, `#type-task` or `#type-memo` holds as written.
2. Otherwise the entry is an **event** if its date binding is fixed by 5.5: `#anchor-fix`, an origin in a calendar (`#cal`), a repetition (`#recurring`), a clock time (`#time`), a facet of fixed dates, a journal of fixed dates.
3. Otherwise it is a **task**.

A memo is a memo only with `#type-memo`. An entry with a date and nothing else, such as a note moved to next week, is a task. An event without a clock time, such as a concert on Saturday, is an event only when it says so: `#type-event`.

Clients show the derived kind wherever kinds are shown, as a chip with a dashed border, like overlay chips (8.11c). The explicit tag shows as an ordinary chip.

## The projection journal

- An agenda journal (`#journal-agenda`, plan 001) of its own, created by the owner of the source.
- Its rule lies in a private line (8.11e), so that recipients see neither the source nor the rule:

```
Projection: <source journal id> #facet-<a> #facet-<b> #only-events #type-meta
```

- `#facet-…`: the facets taken over; up to three per line, several lines for more. `#only-events`: only entries whose kind is event. Without it, every entry of these facets.
- Several sources are possible, one line each.
- Recipients get a guest code: they read, they do not write. Writing back into the source is not intended.

## Copying

- **On writing, by the owner's devices.** A device that holds both journals and writes a revision of an entry in the source checks the rule. If the entry meets it, the device writes the same revision, with the same `#id` and `#rev`, into the projection. If the entry no longer meets it (done, moved, another facet, kind changed), the device closes it there.
- No bot is needed: in a journal of the owner's alone, only the owner's devices change entries. A source with allies is the exception: their changes reach the projection when one of the owner's devices next syncs the source. The device then compares source and projection and writes what is missing.
- **What is copied:** text, dates, time, repetition, skips, facet, kind and binding tags. **Not copied:** the note (`{{…}}`), `#focus`, `#size`, `#action`, topics, and every `#link-…` to an entry that is not in the projection.
- Overlays (8.11c) of the owner are not copied.

## What the owner sees

- Every entry that a projection takes carries a chip "shared via <projection name>". The owner sees before and after saving what leaves the journal.
- `#type-task` or `#anchor-flex` on an entry keeps it out of a projection with `#only-events`.
- The owner's own views show each entry once, from the source; the projection is recognised by its rule lines and not shown twice.

## Maps

Map journals (`#journal-map`) are shared as a whole for now. Partial sharing of a map raises questions of its own (edges to nodes left out, positions, cascades) and waits for use cases.

## Open points

- A mode that shares only "busy" with date and time, without text.
- Whether a projection can have allies who comment via `#link-refer`.
- Compaction of the projection: it follows the source's revisions; whether it needs its own compaction or follows the source's.

## Decisions for the first step (owner of the project, 2026-12-05)

- No mode that shares only "busy".
- No allies in a projection: recipients get guest codes only.
- The projection compacts itself by the same rules as every journal.
- No `#journal-agenda` tag (plan 001) for now: a client recognises a projection by its private `Projection:` line, so that the journal format version stays untouched until plan 009.
- Built before plan 009: recipients only read, so the projection needs no signatures. When 009 comes, the copies are signed by the owner's device in the common write path, like every line.

## Implementation notes

- Copying happens at every sync rather than at the moment of writing: a device holding the projection as owner and its source compares both (`updateProjections`) and sends the result in the same sync. This covers changes from other devices and from allies of the source as well. Only revisions confirmed by the server are copied, so `#rev` is final.
- Not copied besides the note, `#focus`, `#size`, `#action` and topics: `#review`, `#decision`, `#source`; meta lines never.
- The owner's views, facet lists and the check for entries open in two journals leave out a projection whose source is held on the device (`viewJournals`).
- The derived kind is not shown as a chip yet.
- Creating: journal dialog of the source, section *Projection* (up to three facets, *Only events*, name). The guest code is given from the journal dialog of the projection, as for any journal.
- Test: `e2e/41-projection`. Documentation: architecture 8.11j, decisions 6.15.

