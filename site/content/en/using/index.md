# Entries and tags

*An entry is one line: text first, tags after it.*

## One line

```
Call the plumber #facet-home #date-2026-11-20 #time-08:00
```

You rarely type tags yourself. Write the text, tap *Add*, choose the facet; date and time are set with the calendar and clock buttons. Everything else can be added later with the `+` next to an entry's tags; the `−` beside it removes a tag. But every entry is this line, and in the *Text* view you see it as such.

## The tags

| Tag | Meaning | Examples |
|---|---|---|
| `#facet-…` | area of life or work; every entry has one, at most three | `#facet-work` |
| `#date-…` | the day; two dates make a span | `#date-2026-11-20` |
| `#time-…` | a time, a span or a duration | `#time-08:00`, `#time-09:00-15:00`, `#time-45m` |
| `#recurring-…` | repetition | `#recurring-daily`, `#recurring-tue-thu`, `#recurring-monthly-1-15` |
| `#topic-…` | subject, across facets | `#topic-taxes` |
| `#focus-…` | attention; `off` keeps an entry in grey | `high`, `medium`, `low`, `off` |
| `#size-…` | effort | `s`, `m`, `l` |
| `#action-…` | state | `required`, `now`, `waiting`, `idle` |
| `#done-…` | closed on this day | `#done-2026-11-20` |
| `#archive-…` | closed and kept for good | `#archive-2026-11-20` |

The complete list, with the tags the app writes itself, is in [Reference](../reference/index.html).

## Events, tasks and memos

- An entry with a time or a repetition is **fixed**: it belongs to its day and is gone from the list once the day is over. Nothing is deleted; the search still finds it. What must be done afterwards anyway belongs in a flexible entry.
- An entry without time is **flexible**: it moves along to *Today* each day until it is done. The tag `#anchor-fix` or `#anchor-flex` changes this where needed.
- **Colours** of the facets are the same on every device. *Settings → Journals → Edit → Facet colours* changes them for everyone who shares the journal; in a journal you only read, for you alone.
- The **anchor** next to calendar and clock when adding makes one entry fixed, with one tap.
- A **facet of fixed dates** makes all its entries fixed: in *Settings → Journals → Edit* under *Facets with fixed dates*, or with `#anchor-fix` on its Tag definition in the *Text* tab. The other facets of the journal stay flexible.
- A **memo** is kept to be looked up: tap the bookmark when adding. It is never due and does not appear in the list; the search finds it under *Memos*.

## Notes

An entry can carry a note of up to 3000 characters: an address, a phone number, an agenda. The note button next to `+` opens it; the microphone in the note dictates into it. In the line, the note stands in double braces before the tags: `Meet the client {{Garden Square 3}} #facet-work`.

## Repetition

`#recurring-…` repeats an entry: daily, on weekdays (`mon-wed`, `tue-thu`), weekly, monthly on given days, yearly. With two dates, the dates give start and end of the series: `Training #date-2026-11-16 #date-2027-03-31 #time-12:00-13:00 #recurring-mon-wed`. If the dates are closer than one repetition, they are one occurrence over several days that repeats: a festival every year from 10 to 12 July.

On a recurring entry, swiping concerns the next occurrence only: *Skip instance* leaves it out, *Reschedule* moves it. *Delete series* ends the whole series.
