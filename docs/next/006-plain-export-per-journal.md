# 006 Plain-text export from the journal dialog

- **Status:** Draft
- **Scope:** agenda (web client)
- **Date:** 2026-12-05
- **Related:** architecture 8.6 (*Export*), 8.11e (table *Operations by level*, key lines not shown); `exportJournal(asPlain)` in `clients/web/index.src.html`

## Current state

- *Settings* → *Export journal file* opens a box with the checkbox *Export unencrypted as plain text*. It exports the default journal, encrypted unless the box is ticked.
- The journal dialog has its own button *Export journal file* (`jExport`). It always calls `exportJournal(false)`, so another journal can only be exported encrypted.

## Change

1. The journal dialog offers the same choice as *Settings*: *Export journal file* opens the same box (or one built the same way) below the button, with the hint on the encrypted file, the checkbox for plain text and *Cancel* / *Download*.
2. Encrypted stays the default. The checkbox is unticked each time the box opens.
3. The plain-text file holds what the user can read in this journal, in clear, one line per line, from the local copy like the encrypted export. It leaves out every line that grants access: key lines (as today) and the pointers and handover lines that carry a code (`Journal upgraded: …`, `Journal upgraded for allies: …`, handover secrets of 8.11i). Lines the user cannot decrypt (`S.broken`) are left out as well, since they cannot be written in clear.
4. Every level that may export may also export in plain text: owner, ally and guest. A guest could copy the text by hand anyway.
5. The file name and the file type stay as they are.

## Not part of this plan

- Exporting several journals at once.
- Importing a plain-text file back into a journal (*Import entries* already exists).

## For the building side

- architecture 8.6, *Export*: the export is encrypted by default and can be made in plain text from *Settings* and from the journal dialog.
- architecture 8.11e, table *Operations by level*: the row *Export the journal file (encrypted)* becomes *Export the journal file (encrypted or plain text)*, yes for all three levels.
- architecture 8.11e, *Not shown*: name all lines the plain-text export leaves out (point 3).
- e2e: export a shared journal as owner and as guest, once encrypted and once in plain text. The plain file contains no key line, no pointer and no handover secret.
