# 008 View the diagnostic log

- **Status:** Draft
- **Scope:** agenda (web client)
- **Date:** 2026-12-05
- **Related:** design contract 28 (diagnostic log); `Copy log`, `Save log`, `Flush log` in *Settings*

## Current state

*Settings* offers the diagnostic log only as *Copy log*, *Save log* and *Flush log*. To see what is written, the user has to copy or save the log and open it elsewhere. On a phone this is cumbersome, and while a fault is being traced the user cannot watch the log grow.

## Change

1. **Button.** *View log* beside the three existing buttons, first in the row.
2. **Dialog.** It opens a dialog with a read-only text field in a monospaced font, 20 lines high, with a scroll bar. On a phone it is as high as fits, at most 20 lines. Buttons below: *Copy log* and *Close*.
3. **Content.** The same text as *Copy log*: the head (app, journals, list entries, hidden journals, key lines) and below it the log lines, oldest at the top.
4. **Selecting and copying.** The text can be selected and copied in part, with the usual gestures and keys.
5. **Live.** While the dialog is open, new log lines are added at the bottom.
   - When the user is at the bottom, the view follows, so that the last line stays in sight and the rest moves up.
   - When the user has scrolled up, the view stays where it is. It follows again once the user is back at the bottom.
   - Arrow keys, Page Up/Down and the scroll bar work as in any text field.
   - The head is not renewed while the dialog is open. Closing and opening again shows the current head.
6. **Log switched off.** The dialog shows the head and the hint that the log is off, with the checkbox's own wording.

## Not part of this plan

- Filtering or searching the log.
- Changing what the log records.

## For the building side

- Design contract 28 (ergonoi-design): *View log* and the behaviour of the dialog (points 2 to 6).
- e2e: open *View log* with the log on, cause a sync, check that the new line appears at the bottom and is in sight. Scroll up, cause another sync, check that the view stays.
