# 004 Name

- **Status:** Draft
- **Scope:** agenda, map, design contract
- **Date:** 2026-12-04
- **Related:** plan 001 (journal kinds); design contract (ergonoi-design); repositories outheis-beta and outheis-docs (predecessors)

## Purpose

The application holds journals of several kinds (plan 001) and will one day hold a model on the device that works only for its user. It needs a name of its own, apart from ergonoi: ergonoi is a consulting group, and the application is not its product.

## Name

- **outheis**, Greek **οὐθείς**, "nobody". Odysseus calls himself Οὖτις, *Nobody*, so that the Cyclops cannot name him. For everyone but its user, the application is nobody: the service sees nothing and the application carries nothing out.
- outheis was the name of the earlier proof of concept of a personal assistant. The application takes the name up again because it grows towards what that proof of concept set out to be.
- Spoken: most people say "Otis"; that is close to Homer's Οὖτις and need not be corrected.

## Forms

| Use | Form |
|---|---|
| Wordmark in the application and on its site | οὐθείς |
| Mark (icon, header, small places) | **ου**, always lower case: in capitals (ΟΥ) it reads as "OY" |
| Everything technical: domain, repositories, file names, search | `outheis` |

ου is itself the Greek negation ("not") from which οὐθείς is formed.

## Header of the application

Today the header shows the wordmark "ergonoi Agenda" in small type above the name of the open view. With this plan the small line names the application and the **kind of the open journal** (plan 001):

- `ου Agenda`, `ου Map`, `ου Files`.
- "Agenda" therefore stops being the name of the program and becomes the name of a kind.

Three variants were drawn (desktop and phone), to be decided:

- **A:** `ου Agenda` — the mark in bold, then the kind.
- **B:** `οὐθείς Agenda` — the full wordmark, then the kind. Longer; on phones the line gets tight.
- **C:** the mark in a small dark square, then the kind; the square can double as the icon of the application.

## Font

- The Greek letters need Inter Greek and Greek Extended. Both files are back in `clients/web/fonts/` (agenda) and `fonts/` (design contract), taken unchanged from the state before 0.9.55; Inter's licence (SIL OFL) is already in both folders. No font is loaded from Google or any other service.
- To use them, the web client needs its two former `@font-face` rules again (as in `clients/web/index.src.html` before commit 8c55766):

```
@font-face { font-family:"Inter"; font-weight:100 900; font-display:swap; src:url(data:font/woff2;base64,@@FONT:inter-greek-wght@@) format("woff2"); unicode-range:U+0370-0377,U+037A-037F,U+0384-038A,U+038C,U+038E-03A1,U+03A3-03FF; }
@font-face { font-family:"Inter"; font-weight:100 900; font-display:swap; src:url(data:font/woff2;base64,@@FONT:inter-greek-ext-wght@@) format("woff2"); unicode-range:U+1F00-1FFF; }
```

- The map needs the same, inlined at build time.

## Predecessors

- `outheis-beta` and `outheis-docs` stay unchanged (they are not modified, by rule). How they are marked as predecessors is the owner's decision.
- The decision of November 2026 to remove every mention of outheis from the ergonoi repositories separated the application from the proof of concept. With this plan the name returns as the name of the application itself, not as a reference to the proof of concept.

## Open points

- Which header variant (A, B, C).
- When the rename happens: header, site, README, repository names (`ergonoi-agenda`, `ergonoi-map`, `ergonoi-design`), the service's name in `/health`, file names of exports.
- Whether "ergonoi" stays visible anywhere in the application (for example in *About*: "made by ergonoi").
- Checking the name: software, marks and domains named outheis or Outis; this plan does not include such a check.

## For the building side

- `architecture.md`: the forms of the name (table above) and the header line with the kind.
- `decisions.md`: one entry for the name, with the reasons and the names considered and rejected (Keel, Steward, Tomo, Akka, Issun, Otis, Outis, ergonoi).
- Design contract: the wordmark, the mark ου (lower case only) and the chosen header variant, with the Greek font.
