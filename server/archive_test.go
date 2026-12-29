package main

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestPrepareDataMovesTheOldLayoutIntoCurrent(t *testing.T) {
	data := t.TempDir()
	acc := strings.Repeat("c", 64)
	os.WriteFile(filepath.Join(data, acc+".enc"), []byte("x\n"), 0o600)
	os.MkdirAll(filepath.Join(data, "backups", acc), 0o700)
	cur, err := prepareData(data)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(cur, acc+".enc")); err != nil {
		t.Fatal("the account file is not in current/")
	}
	if _, err := os.Stat(filepath.Join(cur, "backups", acc)); err != nil {
		t.Fatal("the backups are not in current/")
	}
	if _, err := prepareData(data); err != nil { // a second start changes nothing
		t.Fatal(err)
	}
}

func TestArchiveMovesUntouchedAccountsIntoTheirMonth(t *testing.T) {
	data := t.TempDir()
	cur, _ := prepareData(data)
	r, _ := newRelay(cur)
	r.now = func() time.Time { return time.Date(2027, 1, 3, 12, 0, 0, 0, time.UTC) }
	used, last, old, gone := strings.Repeat("a", 64), strings.Repeat("b", 64), strings.Repeat("d", 64), strings.Repeat("e", 64)
	w := func(name, s string) {
		os.MkdirAll(filepath.Dir(filepath.Join(cur, name)), 0o700)
		os.WriteFile(filepath.Join(cur, name), []byte(s), 0o600)
	}
	w(used+".enc", "x\n")
	w(used+".seen", "2027-01-02\n")
	w(last+".enc", "x\n")
	w(last+".seen", "2026-12-20\n") // the month before: stays
	w(old+".enc", "x\n")
	w(old+".enc.prev", "x\n")
	w(old+".seen", "2026-11-05\n")
	w(filepath.Join("backups", old, "0.enc"), "x\n")
	w(gone+".enc", "x\n")
	w(gone+".seen", "2026-10-01\n")
	w(gone+".gone", `{"deleted":"2026-10-01"}`)
	n, err := r.Archive(data)
	if err != nil || n != 1 {
		t.Fatalf("archived %d, %v", n, err)
	}
	for _, f := range []string{old + ".enc", old + ".enc.prev", old + ".seen", filepath.Join("backups", old, "0.enc")} {
		if _, err := os.Stat(filepath.Join(data, "2026-11", f)); err != nil {
			t.Fatalf("%s not in 2026-11/", f)
		}
		if _, err := os.Stat(filepath.Join(cur, f)); err == nil {
			t.Fatalf("%s still in current/", f)
		}
	}
	for _, f := range []string{used + ".enc", last + ".enc", gone + ".enc"} {
		if _, err := os.Stat(filepath.Join(cur, f)); err != nil {
			t.Fatalf("%s moved, but should stay", f)
		}
	}
}
