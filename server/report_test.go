package main

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestReportListsWhatCanGo(t *testing.T) {
	dir := t.TempDir()
	r, err := newRelay(dir)
	if err != nil {
		t.Fatal(err)
	}
	today := r.now().UTC().Format("2006-01-02")
	act, old := strings.Repeat("a", 64), strings.Repeat("b", 64)
	w := func(name, s string) {
		os.MkdirAll(filepath.Dir(filepath.Join(dir, name)), 0o700)
		os.WriteFile(filepath.Join(dir, name), []byte(s), 0o600)
	}
	w(act+".enc", "x\n")
	w(act+".enc.prev", "x\n")
	w(act+".seen", today+"\n")
	w(filepath.Join("backups", act, "0.enc"), "x\n")
	w(old+".enc", "y\n")
	w(old+".seen", "2025-01-02\n")
	out := filepath.Join(dir, "files.txt")
	w("files.txt", "old report\n")
	if _, err := r.Report(out, ""); err != nil {
		t.Fatal(err)
	}
	b, _ := os.ReadFile(out)
	got := strings.Split(strings.TrimSpace(string(b)), "\n")
	want := map[string]bool{
		filepath.Join(dir, act+".enc.prev"): true, filepath.Join(dir, "backups", act): true,
		filepath.Join(dir, old+".enc"): true, filepath.Join(dir, old+".seen"): true,
	}
	if len(got) != len(want) {
		t.Fatalf("got %d paths, want %d:\n%s", len(got), len(want), b)
	}
	for _, g := range got {
		if !want[g] {
			t.Fatalf("unexpected path %s in\n%s", g, b)
		}
	}
}
