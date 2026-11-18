package journal

import (
	"os"
	"strings"
	"testing"
)

func TestRetag(t *testing.T) {
	id := "0839215044851712001"
	cases := []struct{ in, v3, v2 string }{
		{"Buy bread #facet-home #rank-high #ref-" + id, "Buy bread #facet-home #focus-high #link-refer-" + id, "Buy bread #facet-home #rank-high #ref-" + id},
		{"Note {{a #rank-high b}} #facet-x #rank-low", "Note {{a #rank-high b}} #facet-x #focus-low", "Note {{a #rank-high b}} #facet-x #rank-low"},
		{"Both #facet-x #rank-low #focus-high", "Both #facet-x #focus-high", "Both #facet-x #rank-high"},
		{"View: Work | on a@ | hide rank:low size:s #type-meta", "View: Work | on a@ | hide focus:low size:s #type-meta", "View: Work | on a@ | hide rank:low size:s #type-meta"},
		{"Off #facet-x #focus-off", "Off #facet-x #focus-off", "Off #facet-x #focus-off"},
		{"Invalid #facet-x #rank-urgent", "Invalid #facet-x #rank-urgent", "Invalid #facet-x #rank-urgent"},
		{"Plain line", "Plain line", "Plain line"},
	}
	for _, c := range cases {
		if got := Retag(c.in, true); got != c.v3 {
			t.Errorf("v3 %q: %q", c.in, got)
		}
		if got := Retag(Retag(c.in, true), false); got != c.v2 {
			t.Errorf("v2 %q: %q", c.in, got)
		}
	}
}

func TestJournalVersion(t *testing.T) {
	plain := []string{"Journal version: 0.6.0 #type-meta #id-0386979206059601920 #rev-0386979206059601920", "Journal version: 0.9.60 #type-meta #id-0386979206059601921 #rev-0386979206059601921"}
	if v := JournalVersion(plain); v != "0.9.60" || CmpVersion(v, FormatVersion) > 0 || CmpVersion("0.9.61", FormatVersion) <= 0 {
		t.Fatalf("journal version %q", v)
	}
}

// The program writes the forms of the journal's version and refuses a newer format.
func TestAddByVersion(t *testing.T) {
	phrase := "abandon ability able about above absent absorb abstract"
	for _, c := range []struct {
		v      int
		want   string
		newer  bool
		result int
	}{{3, "#focus-high", false, ExitOK}, {2, "#rank-high", false, ExitOK}, {3, "", true, ExitError}} {
		k := OwnerKeys(phrase, c.v)
		ver := "0.9.60"
		if c.newer {
			ver = "0.9.99"
		}
		first, _ := Encrypt(k.Enc, "Journal version: "+ver+" #type-meta #id-0386979206059601920 #rev-0386979206059601920")
		dir := t.TempDir()
		f, pf := dir+"/j.txt", dir+"/phrase"
		os.WriteFile(f, []byte(first+"\n"), 0o600)
		os.WriteFile(pf, []byte(phrase+"\n"), 0o600)
		tool := Tool{Name: "agenda-cli", Derive: AccessAny}
		if r := tool.Run([]string{"-phrase-file", pf, f, "add", "Ranked #facet-x #rank-high #date-2026-12-03"}); r != c.result {
			t.Fatalf("v%d: exit %d", c.v, r)
		}
		b, _ := os.ReadFile(f)
		plain, _ := Open(k.Enc, string(b))
		got := strings.Join(plain, "\n")
		if c.want != "" && !strings.Contains(got, "Ranked #facet-x "+c.want) {
			t.Fatalf("v%d: %s", c.v, got)
		}
		if c.newer && strings.Contains(got, "Ranked") {
			t.Fatalf("written into a newer format: %s", got)
		}
	}
}
