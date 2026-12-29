package main

// The file report: once a day the server writes the absolute paths of the files that can be
// moved out of the data directory, one per line, for the operator to move them by hand (and
// back, if need be). The server knows no owners and no content; it goes by what it knows:
// earlier versions, backups, deleted accounts, and accounts not accessed for 30 days.

import (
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

const inactiveForReport = 30 * 24 * time.Hour

// Report writes the list to path and returns the number of paths.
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
	// Files that can go: every earlier version (.prev), every left-over (.tmp), every backup,
	// and all files of an account that is deleted or was not accessed for inactiveForReport.
	// Kept: the current file of every account in use (and its .seen).
	abs, err := filepath.Abs(r.dir)
	if err != nil {
		return 0, err
	}
	var out []string
	cut := r.now().UTC().Add(-inactiveForReport).Format("2006-01-02")
	for _, x := range rows {
		inactive := x.gone != "" || x.seen == "" || x.seen < cut
		for _, f := range x.others {
			if inactive || strings.HasSuffix(f, ".prev") || strings.HasSuffix(f, ".tmp") || strings.HasPrefix(f, "backups"+string(filepath.Separator)) {
				if filepath.IsAbs(f) {
					out = append(out, f)
				} else {
					out = append(out, filepath.Join(abs, strings.TrimSuffix(f, "/")))
				}
			}
		}
	}
	sort.Strings(out)
	var b strings.Builder
	for _, f := range out {
		b.WriteString(f + "\n")
	}
	tmp := path + ".tmp"
	if err := os.WriteFile(tmp, []byte(b.String()), 0o600); err != nil {
		return 0, err
	}
	return len(out), os.Rename(tmp, path)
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
