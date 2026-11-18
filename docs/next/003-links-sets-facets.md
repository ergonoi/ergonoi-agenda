# 003 Links, sets and facets

- **Status:** Draft
- **Scope:** agenda, map
- **Date:** 2026-12-04
- **Related:** architecture 4.1 (facet), 4.10b (`#link-refer`), 8.11c (overlays), 8.11d (moving entries); plan 001 (journal kinds); ergonoi-map `docs/format.md`

## Purpose

Agenda and map describe the same things with the same words: entries that belong to a life area, that are related to each other, and that someone has put together deliberately.

The terms are of two orders:

- **First order: the facet.** It constitutes an entry. Without it an entry has no life area, no journal and no colour, and the application makes no sense of it. Every entry has one.
- **Second order: set and topic.** They add structure and are helpful, but an entry works fully without them. They are optional. This plan fixes the vocabulary and the format for both. The map takes it over first (it has its own format today); the agenda extends `#link-refer` to the other kinds of link and adds sets.

## Vocabulary (agreed)

| Term | Meaning | Tag |
|---|---|---|
| **facet** | the life area an entry serves; required | `#facet-<name>` |
| **topic** | a light category that changes often; optional; unchanged by this plan | `#topic-<name>` |
| **link** | the relation between two entries | `#link-<kind>-<id>` |
| **edge** | how a link is drawn in a map | `#edge-<attribute>-<id>` |
| **set** | a named collection of entries that someone has put together deliberately, optionally in an order | `#set-<id>` |

- Tags are attributes, never instructions: `#set-<id>` says "belongs to this set", as `#facet-<name>` says "serves this life area".
- A **link** is between two entries; a **set** holds any number. The words are not interchangeable.
- What was discussed as *cascade* is a set with an order and directed links between its entries. It needs no term of its own in the format.
- *Group* (the map's word so far) is replaced by **set**: a map's groups are compositions of the second order (places, things to do, a status), not life areas. *Relation* and *association* are not used.

## Facets

- Every entry has at least one facet, in agenda and map alike. No entry without facet is allowed.
- **`#facet-none`** is the default facet: a client writes it where an entry gets no other facet (a node drawn without choosing, an imported line, a line from the command line). `none` is reserved; nobody can declare a facet of that name. Clients show it grey.
- In a map the facet keeps its meaning: the life area the map serves. A map usually has one facet; the map writes it, or `#facet-none`, on every node it creates, so that nobody has to choose a facet in order to draw.
- A node may carry up to three facets, as an entry in the agenda.

## Links

```
#link-with-<id>     undirected: the two entries belong together
#link-to-<id>       directed: this entry leads to the other
#link-from-<id>     directed: the other entry leads to this one
#link-both-<id>     directed both ways (map: arrows at both ends)
#link-refer-<id>    one-sided reference (4.10b), unchanged
```

- `<id>` is the entry's `#id` (snowflake). It stays the same across revisions and moves between journals (8.11d), so a link survives both.
- An entry may carry any number of links of every kind.
- **Both sides.** `with`, `to`, `from` and `both` are written on both entries: A `#link-to-B` and B `#link-from-A`; A `#link-with-B` and B `#link-with-A`; A `#link-both-B` and B `#link-both-A`. `refer` is one-sided by definition and exempt.
- **One-sided links are errors, and they stay.** A link that only one side names is kept and shown as an error at the entry ("linked from one side only"), with two actions: *Add the other side* and *Remove the link*. Clients never repair it silently. This is how a link that one side dropped on purpose, or an entry deleted by hand, becomes visible.
- **Deleting an entry with links** asks what happens to its neighbours: *Bridge* (each entry before it is linked to each entry after it) or *Split* (the links end here). The client changes all lines concerned in one step, so that no one-sided link is left over.
- **Across journals.** A link may point into another journal. If the user may write there, the other side is written there. If the user may only read it, the link stays one-sided and is shown as "external, not confirmed", not as an error. Without access the target shows as "not found", as `#link-refer` does today.

## Edges (map)

- Attributes of how a link is drawn name the link they belong to, so that the order of tags does not matter:
  - `#edge-dashed-<id>`: the line to entry `<id>` is dashed.
  - `#edge-label-<id>-"<text>"`: the label of that line (no `"` inside).
- Solid is the default and has no tag.
- An edge attribute is written on both entries of the link, like the link itself.

## Sets

```
Set: <name> #set-<set id> #color-<RRGGBB> #type-meta
Set order: <set id> <id> <id> <id> #type-meta
```

- The `Set:` line defines the set; `<set id>` is the `#id` of that line. Members carry `#set-<set id>`; an entry may belong to several sets.
- **Colour** is optional. In the map it colours the nodes of the set (the first set of a node decides); in the agenda it colours the set's chip. `#stickers` on the `Set:` line shows the set in the map as stickers, as groups are shown today; the agenda ignores it.
- **Map groups become sets.** The map line `Group: <name> #group-<key> #color-<RRGGBB> [#stickers]` becomes `Set: <name> #set-<set id> #color-<RRGGBB> [#stickers] #type-meta`, and every node of the group carries `#set-<set id>`. A node may now be in several sets, where a group allowed one.
- The order is optional and lives in one line of its own, as a list of entry ids. Without it the set has no order. With lines of up to 16 KB, a few hundred members fit.
- Sets span journals of the same kind: members in other journals carry the tag there if the user may write; whether sets of other people's journals need an overlay (8.11c) is open (see Questions).
- **User interface.** A set opens in a list mode like the map's: its entries, searchable, each addable by search or newly created; ordered by dragging; linked by choosing two entries. Every member shows a chip with the set's name; an ordered set shows the entries before and after at the entry.
- Every member stays an entry on its own: it shows in the list and the month view, can be done, moved and edited without the set.

## Map format

The map today writes nodes as `#node-<n>` and a link on one node only (`docs/format.md` of ergonoi-map, 0.9.13). With this plan:

- A node line is an entry: text, facets, links, edges, sets, position, `#id` and `#rev`. `#node-<n>` gives way to `#id`.
- Links and edge attributes stand on both nodes.
- Groups become sets as above; every node gets a facet (the map's facet or `#facet-none`).
- The map reads every older form (until 0.9.12: `#id-<n>` and `#link-<kind>`; 0.9.13: `#node-<n>`, `#with-`, `#to-`, `#from-`, `#both-`, `#dashed`, `#label-"…"`, `Group:`) and writes only the new one.

## For the building side

When this plan is built in the agenda, document it as follows, so that the next reader finds every rule in one place:

- `architecture.md`: a section on links next to 4.10b (all five kinds, both sides, errors, deleting, across journals); a section on sets (format, order, membership); 4.1 extended by `#facet-none`; 3.2 and 3.3 (order and cardinality of `link`, `edge`, `set`).
- `decisions.md`: one entry for the vocabulary (link, set, set instead of group, facet as the only term of the first order; terms considered and rejected: group, cascade, relation, association, nexus, web, mesh, constellation, plexus) and one for the rule that one-sided links stay as errors.
- This plan: status, and *Implementation notes* for every deviation.

The map side is built in the ergonoi-map repository; its `docs/format.md` follows this plan.

## Questions

- Membership of entries in journals the user may only read: an overlay line `Set overlay: <journal id> <entry id> #set-<set id> #type-meta`, like tag overlays, or not at all.
- Whether `#link-both` is needed in the agenda or only in the map.
- Whether set and topic are in the end the same. Today a set is put together deliberately, has a colour and optionally an order; a topic is a category given in passing. Whether the difference holds shows only in use, once sets have a view of their own.
