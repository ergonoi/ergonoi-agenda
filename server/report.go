package main

// The file report: once a day the server writes a list of every journal file it keeps, so
// that the operator can see what is no longer used and move it away by hand. The server
// knows no owners and no content; the list holds what it does know per account: size, last
// access, last write, whether it is deleted, and which other files belong to it.

import (
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"
)

type fileRow struct {
	acc     string
	size    int64
	prev    int64
	seen    string // day of the last access
	written string // time of the last write
	gone    string // day of the deletion, if deleted
	backups int
	others  []string
}

// Report writes the list to path, oldest last access first. It returns the number of
// accounts listed.
func (r *Relay) Report(path, membersDir string) (int, error) {
	rows := map[string]*fileRow{}
	row := func(acc string) *fileRow {
		if x := rows[acc]; x != nil {
			return x
		}
		x := &fileRow{acc: acc}
		rows[acc] = x
		return x
	}
	entries, err := os.ReadDir(r.dir)
	if err != nil {
		return 0, err
	}
	for _, e := range entries {
		name := e.Name()
		if e.IsDir() {
			continue
		}
		acc, ext, ok := strings.Cut(name, ".")
		if !ok || !isAccountName(acc) {
			continue // the report itself and anything else that is not an account file
		}
		ext = "." + ext
		x := row(acc)
		info, err := e.Info()
		if err != nil {
			continue
		}
		switch ext {
		case ".enc":
			x.size = info.Size()
			x.written = info.ModTime().UTC().Format("2006-01-02 15:04")
		case ".enc.prev":
			x.prev = info.Size()
		case ".seen":
			if b, err := os.ReadFile(filepath.Join(r.dir, name)); err == nil {
				x.seen = strings.TrimSpace(string(b))
			}
		case ".gone":
			if g, ok := r.gone(acc); ok {
				x.gone = g.Deleted
			}
		}
		x.others = append(x.others, name)
	}
	if bs, err := os.ReadDir(filepath.Join(r.dir, "backups")); err == nil {
		for _, b := range bs {
			if !b.IsDir() {
				continue
			}
			if !isAccountName(b.Name()) {
				continue
			}
			x := row(b.Name())
			files, _ := os.ReadDir(filepath.Join(r.dir, "backups", b.Name()))
			x.backups = len(files)
			x.others = append(x.others, filepath.Join("backups", b.Name())+"/")
		}
	}
	if membersDir != "" {
		for acc, x := range rows {
			if _, err := os.Stat(filepath.Join(membersDir, acc+".json")); err == nil {
				x.others = append(x.others, filepath.Join(membersDir, acc+".json"))
			}
		}
	}
	list := make([]*fileRow, 0, len(rows))
	for _, x := range rows {
		list = append(list, x)
	}
	sort.Slice(list, func(i, j int) bool {
		if list[i].seen != list[j].seen {
			return list[i].seen < list[j].seen
		}
		return list[i].acc < list[j].acc
	})
	var b strings.Builder
	now := r.now().UTC()
	fmt.Fprintf(&b, "agenda-service file report, %s UTC, data directory %s\n", now.Format("2006-01-02 15:04"), r.dir)
	fmt.Fprintf(&b, "%d accounts, oldest last access first. Journal = the first 12 characters, as Techō shows them.\n", len(list))
	b.WriteString("Moving all files of an account (and its backups/ folder) to another directory takes it out of use; moving them back restores it.\n\n")
	b.WriteString("journal       last access  days  last write        size KB  prev KB  backups  deleted     files\n")
	for _, x := range list {
		days := "?"
		if t, err := time.Parse("2006-01-02", x.seen); err == nil {
			days = fmt.Sprint(int(now.Sub(t).Hours() / 24))
		}
		id := x.acc
		if len(id) > 12 {
			id = id[:12]
		}
		seen, written, gone := x.seen, x.written, x.gone
		if seen == "" {
			seen = "-"
		}
		if written == "" {
			written = "-"
		}
		if gone == "" {
			gone = "-"
		}
		sort.Strings(x.others)
		fmt.Fprintf(&b, "%-12s  %-11s  %4s  %-16s  %7d  %7d  %7d  %-10s  %s\n", id, seen, days, written, (x.size+1023)/1024, (x.prev+1023)/1024, x.backups, gone, strings.Join(x.others, " "))
	}
	tmp := path + ".tmp"
	if err := os.WriteFile(tmp, []byte(b.String()), 0o600); err != nil {
		return 0, err
	}
	return len(list), os.Rename(tmp, path)
}

// isAccountName: an account is named by 64 hexadecimal characters (accountID).
func isAccountName(s string) bool {
	if len(s) != 64 {
		return false
	}
	for _, c := range s {
		if !(c >= '0' && c <= '9' || c >= 'a' && c <= 'f') {
			return false
		}
	}
	return true
}
