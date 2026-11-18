# Command-line client

`agenda-cli` prints a journal decrypted, appends lines to it, or opens it in an editor. It
takes the journal from a server or from a stored file, needs only a code, stores nothing
and holds the keys only while it runs. It is a tool for scripts and for moving lines
between journals; the web client remains the place where entries are checked and
completed.

It takes the owner's eight words, an ally code (16 words) or a guest code (`g3.…`, or
`g1.…` for a journal of version 2). Words are tried first for a journal of version 3,
then for one of version 2, as the web client does (architecture 8.11h):

- the owner reads everything, including the private lines;
- an ally reads everything but the private lines;
- a guest can only print.

Appended lines are encrypted with the journal key, except private lines (`Journal key:`,
`Journal alias:`, `Tag overlay:`, `Journal overlay:`, `Addon function:`), which only the
owner can write and which are encrypted with the owner's private key.

## Build

```
go build -o agenda-cli ./clients/cli/agenda-cli
GOOS=linux GOARCH=amd64 CGO_ENABLED=0 go build -ldflags "-s -w" -o agenda-cli ./clients/cli/agenda-cli
```

A single static binary; only the Go standard library.

## Use

The first argument is the source: a server (`https://…`) or a journal file
(`ACCOUNT.enc`, relative or absolute path). Flags may stand anywhere.

```
agenda-cli https://example.org                      # asks for the code, prints the journal
agenda-cli backup/4f3a….enc -o journal.txt          # a stored file, into a text file
cat code.txt | agenda-cli https://example.org     # phrase piped in
agenda-cli https://example.org add "Call Anna #facet-work"
agenda-cli A.enc -phrase-file a.txt -open | agenda-cli https://example.org -phrase-file b.txt add
```

Printing shows each entry once, in its latest revision, closed ones included; `-open`
leaves out entries with `#done`, `-all` prints every stored line with all its revisions,
in stored order. Lines the code cannot decrypt are counted on stderr.

`add` appends one line given in quotes, or the lines read from stdin, exactly as given.
Before writing it reads the journal:

- a line already there word for word is skipped;
- if a line carries an `#id` that is already in the journal with other content, it would
  change that entry: then nothing is written, the lines are listed and the exit code is 3;
- `-strip-ids` removes `#id` and `#rev` from every line before anything else, for lines
  taken from another journal whose ids do not matter; the web client gives them new ones
  at its next sync (architecture 6.4);
- lines that keep an `#id` are reported: if an open copy stays in another journal, a
  client that holds both journals will close one of them (architecture 8.11d);
- an empty journal, or a code that opens no line, is refused, so that a mistyped code
  does not create a new account on the server.

Empty lines are ignored. What was appended, skipped and changed is reported on stderr. A
file is appended to as the server does it: one write, then fsync. When lines are read
from stdin, the code comes from `-phrase-file` or the terminal.

## edit

`edit` opens the journal in a text editor, in the manner of `visudo`:

```
agenda-cli https://example.org edit
agenda-cli https://example.org edit -open      # only open entries
```

1. The current state (as printed) goes into a file in `/dev/shm`, that is in memory,
   readable only by the user. Where there is no `/dev/shm`, the program says where the
   file lies instead.
2. `$VISUAL`, `$EDITOR` or `vi` opens it; vi, vim and nvim run without swap file and
   viminfo, so that no copy of the text stays behind.
3. After saving, the text is checked: a line with tags only, an id that occurs twice, a
   line too long, a private line written by an ally. On a problem the
   program asks: edit again, or exit without writing.
4. New lines are appended as written (without id, the web client takes them up); a
   changed entry is appended with its id and a new `#rev`, that is as its next revision;
   removed lines are ignored and counted, since an entry is closed with `#done`, not
   deleted.
5. Before appending, the journal is read again. If an entry changed in the editor has a
   newer revision there, the program shows it and asks whether to replace it.
6. The file is removed when the program ends, also on Ctrl-C.

Exit codes: 0 done, 1 error, 2 usage, 3 id already in the journal.
