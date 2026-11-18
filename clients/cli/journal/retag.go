package journal

import (
	"regexp"
	"strconv"
	"strings"
)

// FormatVersion is the newest journal format this program writes (architecture 2.5): a
// journal whose "Journal version:" line names a later one is only read, so that this
// program writes nothing an older format would misread.
const FormatVersion = "0.9.60"

var (
	versionRe  = regexp.MustCompile(`^Journal version:\s*(\d+\.\d+\.\d+)\s*(#|$)`)
	rankOld    = regexp.MustCompile(`(?i)^#rank-(high|medium|low)$`)
	refOld     = regexp.MustCompile(`^#ref-(\d{19})$`)
	focusNew   = regexp.MustCompile(`(?i)^#focus-(high|medium|low)$`)
	referNew   = regexp.MustCompile(`(?i)^#link-refer-(.+)$`)
	viewHideRe = regexp.MustCompile(`^(View: [^|]+? \| on [^|]*? \| hide )(.*)$`)
	hideRank   = regexp.MustCompile(`(^| )rank:`)
	hideFocus  = regexp.MustCompile(`(^| )focus:(high|medium|low)\b`)
)

// JournalVersion is the highest version named by the open "Journal version:" lines.
func JournalVersion(plain []string) string {
	v := ""
	for _, l := range Current(plain) {
		if Closed(l) {
			continue
		}
		if m := versionRe.FindStringSubmatch(l); m != nil && (v == "" || CmpVersion(m[1], v) > 0) {
			v = m[1]
		}
	}
	return v
}

// CmpVersion compares two versions of the form 1.2.3.
func CmpVersion(a, b string) int {
	x, y := strings.Split(a, "."), strings.Split(b, ".")
	for i := 0; i < 3; i++ {
		var p, q int
		if i < len(x) {
			p, _ = strconv.Atoi(x[i])
		}
		if i < len(y) {
			q, _ = strconv.Atoi(y[i])
		}
		if p != q {
			return p - q
		}
	}
	return 0
}

// Retag brings a line to the tag forms of a journal version, as the web client does
// (architecture 4.5, 4.10b, 8.11h): present (version 3) writes #focus-<level> and
// #link-refer-<id>, otherwise (version 2) the former #rank-<level> and #ref-<id>. Only
// the trailing tags and the hidden tags of a View line change. With both #rank and
// #focus in one line, #focus holds. #focus-off has no former form and stays.
func Retag(line string, present bool) string {
	head, tail := "", line
	if i := strings.LastIndex(line, "}}"); i >= 0 && strings.Contains(line[:i], "{{") {
		head, tail = line[:i+2], line[i+2:]
	}
	toks := strings.Fields(tail)
	i := len(toks)
	for i > 0 && len(toks[i-1]) > 1 && strings.HasPrefix(toks[i-1], "#") {
		i--
	}
	if head == "" && i == 0 {
		return line
	}
	lead, run := toks[:i], toks[i:]
	hasFocus := false
	for _, t := range run {
		if strings.HasPrefix(strings.ToLower(t), "#focus-") {
			hasFocus = true
		}
	}
	changed := false
	var out []string
	for _, t := range run {
		u := t
		if present {
			if m := rankOld.FindStringSubmatch(t); m != nil {
				if hasFocus {
					changed = true
					continue
				}
				u = "#focus-" + m[1]
			} else if m := refOld.FindStringSubmatch(t); m != nil {
				u = "#link-refer-" + m[1]
			}
		} else if m := focusNew.FindStringSubmatch(t); m != nil {
			u = "#rank-" + m[1]
		} else if m := referNew.FindStringSubmatch(t); m != nil {
			u = "#ref-" + m[1]
		}
		if u != t {
			changed = true
		}
		out = append(out, u)
	}
	text := strings.Join(lead, " ")
	if head == "" {
		if m := viewHideRe.FindStringSubmatch(text); m != nil {
			hide := m[2]
			if present {
				hide = hideRank.ReplaceAllString(hide, "${1}focus:")
			} else {
				hide = hideFocus.ReplaceAllString(hide, "${1}rank:${2}")
			}
			if hide != m[2] {
				text, changed = m[1]+hide, true
			}
		}
	}
	if !changed {
		return line
	}
	if head != "" {
		if len(out) == 0 {
			return head
		}
		return head + " " + strings.Join(out, " ")
	}
	return strings.Join(append([]string{text}, out...), " ")
}
