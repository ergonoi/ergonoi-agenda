# Sharing a journal

*Who gets which code, and what it allows.*

## Three levels

A journal has three codes. Each gives less than the one before, and none can be derived from a weaker one.

| Code | Form | Allows |
|---|---|---|
| **Words** | eight words | everything: reading, writing, deleting, and the owner's private lines. Keep them to yourself. |
| **Ally code** | sixteen words | reading and writing the entries. For the people who plan with you. |
| **Guest code** | a text beginning with `g3.` (`g1.` for a journal of version 2) | reading only. For those who should see the dates. |

The codes are in the journal's dialog under *Sharing*: *Show phrase*, *Ally code*, *Guest code*, and *Show QR code* to pass a code from screen to camera. A code never travels through the server or a link; you pass it yourself, in person, by message or on paper.

## What the others see

Allies and guests see the entries, the facets and the name of the journal. They do not see your private lines: the words of other journals you hold, your aliases, the facets you added for yourself. These lines are in the same file, but encrypted with a key that only the owner has.

## Who uses it

*Used by* in the journal's dialog tells how many people have used the journal recently: you, and how many others. The server counts by an identifier that is different for every journal and does not tell who someone is. It is a guide, not proof.

## Passing codes on

Whoever holds a code can pass it on: an ally can give the ally code or the guest code to someone else. This cannot be prevented by any technique. If a code has gone too far, *Stop sharing* gives the journal new words and codes (see *Handing over and ending*).

## Removing a member

When you remove a member, the journal gets a new key. The removed member keeps what its
devices already hold, but reads nothing that is written afterwards.

On the ergonoi service the journal also moves to a new place that only the remaining
members can find. Their apps follow it by themselves. The old place stays for 10 days; a
device that is not online during those days finds nothing there, and its member asks you
for access again with a code.

Codes you handed out before the removal no longer work. Hand out new ones.

If the journal lies in a shared folder, the removed person can still delete or replace the
file as long as it can reach the folder. Your apps restore it from their copies, and the app
reminds you of this when you remove someone: take away the person's access at the provider.

### Read-only access to a folder

If your access to the shared folder is read-only, you can read the journal there, but
neither write nor tidy it, even if the owner gave you *edit*. The app tells you so.

## Owner, deputy and succession

The owner of a journal admits and removes members, decides proposals and keeps the journal
in order. Two arrangements make sure that a journal does not stand still when its owner is
gone: a deputy, and succession.

**Deputy.** You can name one ally with *edit* as your deputy, at any time and not only for
an absence. The deputy writes like any ally with *edit*. In addition, the deputy can take
over the journal at any time, also while you are there. You can reclaim it for 360 days.
Until then the deputy acts as owner: removes members, decides proposals, tidies the
journal. Name as deputy only someone you trust completely.

**Succession.** If you give no sign of life for 60 days on which the journal was reachable,
every ally with *edit* may take it over. Days on which no copy of the journal was reachable
do not count. You can reclaim it for 360 days; after that the ownership stays with the
successor. Give *edit* only to people you would accept as successors.

**What we recommend.** Name a deputy deliberately, and keep a plain-text export of the
journal in a safe place (*Export journal file*, *Export unencrypted as plain text*).

**Risks you should know.**

- If you lose your words, have no deputy and no device that still holds the journal, the
  journal is gone for you. A plain-text export lets you start again (see *Troubleshooting*).
- Whoever holds your words is the owner, with every right you have, including the right to
  reclaim. No setting protects against that.
- If every copy of the journal fails while you cannot act and there is no deputy, nobody
  can set up a new place for it. Every device works on with its own copy until you or a
  deputy act.
- Long absence without a deputy: after 60 days any ally with *edit* may take over, and after
  360 days without a reclaim the journal is no longer yours.

## Sharing without a common platform

The others need no account, no particular phone and no particular calendar. They open the address of the server in any browser, set up their own journal and add yours with the code. Families with different systems, clubs, neighbours: everyone uses the same journal in the same way.
