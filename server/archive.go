package main

// Journals in use live in <data>/current. Once a day the server moves every account that
// nobody touched (read or wrote) in the current month or the month before into
// <data>/<YYYY-MM>, the month of its last touch, together with its earlier version, its
// .seen and its backups. A month folder can be deleted whenever the operator likes; moving
// an account back into current/ brings it back. To the clients an archived journal is one
// that is not on the server (404): every device keeps its last state and writes nothing.
// Deleted accounts (.gone) stay in current/ until their grace has passed and are swept there.

import (
	"os"
	"path/filepath"
	"strings"
	"time"
)

// prepareData returns the directory of the journals in use, <data>/current, and moves account
// files and backups that lie directly in <data> (the layout before) into it once.
func prepareData(data string) (string, error) {
	cur := filepath.Join(data, "current")
	if err := os.MkdirAll(cur, 0o700); err != nil {
		return "", err
	}
	entries, err := os.ReadDir(data)
	if err != nil {
		return "", err
	}
	for _, e := range entries {
		name := e.Name()
		acc, _, _ := strings.Cut(name, ".")
		if (!e.IsDir() && isAccountName(acc)) || (e.IsDir() && name == "backups") {
			if err := os.Rename(filepath.Join(data, name), filepath.Join(cur, name)); err != nil {
				return "", err
			}
		}
	}
	return cur, nil
}

// Archive moves the accounts not touched since the start of the month before into
// <root>/<YYYY-MM> of their last touch. It returns the number of accounts moved.
func (r *Relay) Archive(root string) (int, error) {
	now := r.now().UTC()
	keepFrom := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, time.UTC).AddDate(0, -1, 0).Format("2006-01")
	entries, err := os.ReadDir(r.dir)
	if err != nil {
		return 0, err
	}
	accs := map[string]bool{}
	for _, e := range entries {
		if acc, _, _ := strings.Cut(e.Name(), "."); !e.IsDir() && isAccountName(acc) {
			accs[acc] = true
		}
	}
	moved := 0
	for acc := range accs {
		if _, ok := r.gone(acc); ok {
			continue
		}
		month := r.lastTouch(acc)
		if month == "" || month >= keepFrom {
			continue
		}
		if err := r.archiveOne(acc, filepath.Join(root, month)); err != nil {
			return moved, err
		}
		moved++
	}
	return moved, nil
}

// lastTouch is the month (YYYY-MM) of the last read or write: the .seen day, else the time
// the file was last written.
func (r *Relay) lastTouch(acc string) string {
	if b, err := os.ReadFile(filepath.Join(r.dir, acc+".seen")); err == nil {
		if s := strings.TrimSpace(string(b)); len(s) >= 7 {
			return s[:7]
		}
	}
	if fi, err := os.Stat(filepath.Join(r.dir, acc+".enc")); err == nil {
		return fi.ModTime().UTC().Format("2006-01")
	}
	return ""
}

func (r *Relay) archiveOne(acc, to string) error {
	unlock := r.lock(acc)
	defer unlock()
	if err := os.MkdirAll(to, 0o700); err != nil {
		return err
	}
	entries, err := os.ReadDir(r.dir)
	if err != nil {
		return err
	}
	for _, e := range entries {
		if a, _, _ := strings.Cut(e.Name(), "."); a == acc && !e.IsDir() {
			if err := os.Rename(filepath.Join(r.dir, e.Name()), filepath.Join(to, e.Name())); err != nil {
				return err
			}
		}
	}
	if _, err := os.Stat(filepath.Join(r.dir, "backups", acc)); err == nil {
		if err := os.MkdirAll(filepath.Join(to, "backups"), 0o700); err != nil {
			return err
		}
		if err := os.Rename(filepath.Join(r.dir, "backups", acc), filepath.Join(to, "backups", acc)); err != nil {
			return err
		}
	}
	return nil
}
