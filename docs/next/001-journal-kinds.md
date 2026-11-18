# 001 Journal kinds

- **Status:** Draft
- **Scope:** agenda, map
- **Date:** 2026-12-04
- **Related:** architecture 8.11f (journal identity), 3.2 (order of tags), 5.5 (date binding); plan 002 (projections)

## Purpose

Every journal names what it holds. A client opens a journal in the views that suit its kind and offers no view that does not. The kind is explicit; no journal is an agenda journal by default.

## Format

The kind is a tag on the identity line (8.11f):

```
Journal id: <uuid> #journal-agenda #type-meta
```

Values:

| Tag | Holds | Views |
|---|---|---|
| `#journal-agenda` | entries: events, tasks, memos | List, Month, Text |
| `#journal-map` | nodes and edges of a map | Map, Text |
| `#journal-files` | entries describing files (images, PDF, md, txt) | to be planned, Text |

- The kind is set when the journal is created and does not change. Every conversion (upgrade to version 3, *Stop sharing*, handover) carries the identity line and with it the kind.
- **Text** exists for every kind: a journal stays readable and editable as lines.
- `Journal type: fixed|mixed` (5.5) keeps its meaning: it concerns the date binding inside an agenda journal and has nothing to do with the kind.

## Existing journals

- The first client that may write a journal without `#journal-…` on its identity line adds `#journal-agenda`. Before that it raises the journal's format version (`Journal version:`), so that older clients read the journal but do not write: an older client would treat the unknown tag as invalid, move it into the text and mark the line for review.
- A journal without identity line, or a backup without the tag, is read as `agenda`. The client adds the tag as soon as it may write.
- Read-only access (guest code) changes nothing; the client reads the journal as `agenda` until its owner or an ally has added the tag.

## Clients

- The view switcher shows the views of the open journal's kind only.
- Journals of different kinds stay apart in every combined view: the List and Month views show entries of agenda journals, never nodes of a map.
- A client that does not know a kind shows the journal in Text only and says so ("This journal is of kind map. This version of the app shows it as text.").

## Open points

- The views of `#journal-files`: part of the plan for files.
- Whether the journal list groups journals by kind.
