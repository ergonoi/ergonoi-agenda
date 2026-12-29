package main

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestReportListsEveryAccountOldestFirst(t *testing.T) {
	dir := t.TempDir()
	r, err0 := newRelay(dir)
	if err0 != nil {
		t.Fatal(err0)
	}
	acc1 := strings.Repeat("a", 64)
	acc2 := strings.Repeat("b", 64)
	os.WriteFile(filepath.Join(dir, acc1+".enc"), []byte("x\n"), 0o600)
	os.WriteFile(filepath.Join(dir, acc1+".seen"), []byte("2026-12-29\n"), 0o600)
	os.WriteFile(filepath.Join(dir, acc2+".enc"), []byte("y\n"), 0o600)
	os.WriteFile(filepath.Join(dir, acc2+".enc.prev"), []byte("y\n"), 0o600)
	os.WriteFile(filepath.Join(dir, acc2+".seen"), []byte("2025-01-02\n"), 0o600)
	os.MkdirAll(filepath.Join(dir, "backups", acc2), 0o700)
	os.WriteFile(filepath.Join(dir, "backups", acc2, "0.enc"), []byte("y\n"), 0o600)
	out := filepath.Join(dir, "files.txt")
	os.WriteFile(out, []byte("old report\n"), 0o600)
	n, err := r.Report(out, "")
	if err != nil || n != 2 { // the report itself is not an account
		t.Fatalf("report: %d %v", n, err)
	}
	b, _ := os.ReadFile(out)
	s := string(b)
	i1, i2 := strings.Index(s, "aaaaaaaaaaaa "), strings.Index(s, "bbbbbbbbbbbb ")
	if i1 < 0 || i2 < 0 || i2 > i1 {
		t.Fatalf("not listed oldest first:\n%s", s)
	}
	if !strings.Contains(s, "backups/"+acc2+"/") || !strings.Contains(s, acc2+".enc.prev") {
		t.Fatalf("related files missing:\n%s", s)
	}
}
