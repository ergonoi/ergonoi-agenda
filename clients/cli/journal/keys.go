package journal

// Keys of a journal (docs/architecture.md, 8.4 and 8.11e): owner, ally, guest.
//
//	phrase ─┬─► P private key ─ (owner)
//	        ├─► M ally secret, 11 bytes ─┬─► K journal key
//	        │                             └─► W write token ─► R = HMAC(W, read label)
//	        └─► D delete token
//	F = SHA-256(D)[:11]; account = SHA-256(F ‖ SHA-256(R))
//
// Ally code: M ‖ F as 16 words. Guest code: "g<v>." + base64url(K ‖ R ‖ F).
//
// Versions 2 and 3 differ only in their labels. Version 3 is the current one; version 2
// is read and written until its journals are upgraded (8.11h). The labels of version 2
// are the names under which those journals were created.

import (
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"fmt"
	"strings"
)

// Level of access held.
const (
	Owner = "owner"
	Ally  = "ally"
	Guest = "guest"
)

type labels struct{ salt, pre, read, member, guest, write string }

var versions = map[int]labels{
	2: {"outheis-agenda/v2", "outheis-agenda/v2/", "outheis-agenda/read", "outheis-agenda/member", "g1.", "Write "},
	3: {"ergonoi-agenda/v3", "ergonoi-agenda/v3/", "ergonoi-agenda/v3/read", "ergonoi-agenda/v3/member", "g3.", "Write3 "},
}

// KeysV adds to Keys the version, the level and the owner's private key.
type KeysV struct {
	Keys
	Version int
	Level   string
	Priv    []byte // owner only: decrypts the private lines
}

func keysOf(v int, level string, k, w, r, f, p []byte) KeysV {
	rh := sha256.Sum256(r)
	acc := sha256.Sum256(append(append([]byte(nil), f...), rh[:]...))
	auth := map[string]string{"Authorization": "Read " + hex.EncodeToString(r), "X-Agenda-Fingerprint": hex.EncodeToString(f)}
	if w != nil {
		auth["Authorization"] = versions[v].write + hex.EncodeToString(w)
	}
	return KeysV{Keys: Keys{Enc: k, Account: hex.EncodeToString(acc[:]), Auth: auth, Member: versions[v].member}, Version: v, Level: level, Priv: p}
}

func fromAlly(m []byte, v int) (k, w, r []byte) {
	l := versions[v]
	k, w = hkdf(m, l.pre+"enc", 32), hkdf(m, l.pre+"write", 32)
	return k, w, hmacSHA256(w, []byte(l.read))
}

// OwnerKeys derives the owner's keys from the eight words of a journal of version v.
func OwnerKeys(phrase string, v int) KeysV {
	l := versions[v]
	master := pbkdf2SHA256([]byte(NormPhrase(phrase)), []byte(l.salt), 600000)
	p, d := hkdf(master, l.pre+"private", 32), hkdf(master, l.pre+"delete", 32)
	m := hkdf(master, l.pre+"ally", 11)
	fd := sha256.Sum256(d)
	k, w, r := fromAlly(m, v)
	return keysOf(v, Owner, k, w, r, fd[:11], p)
}

// AllyKeys derives the keys of an ally of a journal of version v from the 16 words of an
// ally code.
func AllyKeys(code string, v int) (KeysV, error) {
	words := strings.Fields(NormPhrase(code))
	if len(words) != 16 {
		return KeysV{}, fmt.Errorf("an ally code has 16 words, not %d", len(words))
	}
	idx := wordIndex(words)
	if idx == nil {
		return KeysV{}, errors.New("the words are not all of one word list")
	}
	var bits []byte
	for _, w := range words {
		i := idx[w]
		for b := 10; b >= 0; b-- {
			bits = append(bits, byte(i>>b&1))
		}
	}
	raw := make([]byte, 22)
	for i := range raw {
		for b := 0; b < 8; b++ {
			raw[i] = raw[i]<<1 | bits[i*8+b]
		}
	}
	k, w, r := fromAlly(raw[:11], v)
	return keysOf(v, Ally, k, w, r, raw[11:22], nil), nil
}

// GuestKeys reads a guest code ("g1." for version 2, "g3." for version 3): it can only read.
func GuestKeys(code string) (KeysV, error) {
	c := strings.TrimSpace(code)
	for v, l := range versions {
		if !strings.HasPrefix(c, l.guest) {
			continue
		}
		raw, err := base64.RawURLEncoding.DecodeString(c[len(l.guest):])
		if err != nil || len(raw) != 75 {
			break
		}
		return keysOf(v, Guest, raw[:32], nil, raw[32:64], raw[64:75], nil), nil
	}
	return KeysV{}, errors.New("not a guest code")
}

// FromCode takes eight words (owner), 16 words (ally) or a guest code. Words name a
// journal in each version; the candidates come in the order they are tried, the current
// version first.
func FromCode(code string) ([]KeysV, error) {
	c := strings.TrimSpace(code)
	if strings.HasPrefix(c, "g1.") || strings.HasPrefix(c, "g3.") {
		k, err := GuestKeys(c)
		return []KeysV{k}, err
	}
	switch n := len(strings.Fields(c)); n {
	case 8:
		return []KeysV{OwnerKeys(c, 3), OwnerKeys(c, 2)}, nil
	case 16:
		a3, err := AllyKeys(c, 3)
		if err != nil {
			return nil, err
		}
		a2, _ := AllyKeys(c, 2)
		return []KeysV{a3, a2}, nil
	default:
		return nil, fmt.Errorf("%d words: a phrase has 8, an ally code 16", n)
	}
}

// OpenKeys decrypts a stored file; the owner also reads the private lines.
func OpenKeys(k KeysV, file string) (plain []string, unread int) {
	for _, l := range strings.Split(file, "\n") {
		if strings.TrimSpace(l) == "" {
			continue
		}
		if p, ok := Decrypt(k.Enc, l); ok {
			plain = append(plain, p)
		} else if k.Priv != nil {
			if p, ok := Decrypt(k.Priv, l); ok {
				plain = append(plain, p)
			} else {
				unread++
			}
		} else {
			unread++
		}
	}
	return
}

// IsPrivate tells whether a line is one of the owner's private lines (8.11e).
func IsPrivate(line string) bool {
	for _, p := range []string{"Journal key:", "Journal alias:", "Tag overlay:", "Journal overlay:", "Addon function:"} {
		if strings.HasPrefix(line, p) {
			return true
		}
	}
	return false
}

// AccessOf is what a code opens in a journal: a guest only reads; private lines are
// written by the owner alone, with the private key.
func AccessOf(kv KeysV) Access {
	a := Access{Keys: kv.Keys, Version: kv.Version, Open: func(f string) ([]string, int) { return OpenKeys(kv, f) }}
	if kv.Level != Guest {
		a.KeyFor = func(l string) ([]byte, error) {
			if !IsPrivate(l) {
				return kv.Enc, nil
			}
			if kv.Priv == nil {
				return nil, errors.New("only the owner writes private lines")
			}
			return kv.Priv, nil
		}
	}
	return a
}

// AccessAny tries a code as the web client does: eight and 16 words first for a journal
// of version 3, then for one of version 2; a guest code says its version.
func AccessAny(code string) ([]Access, error) {
	ks, err := FromCode(code)
	if err != nil {
		return nil, err
	}
	out := make([]Access, 0, len(ks))
	for _, k := range ks {
		out = append(out, AccessOf(k))
	}
	return out, nil
}

// wordIndex returns the positions of the first word list (English first) that holds all the
// words, or nil (architecture 8.2).
func wordIndex(words []string) map[string]int {
	for _, lang := range wordlistOrder {
		idx := make(map[string]int, 2048)
		for i, w := range wordlists[lang] {
			idx[w] = i
		}
		all := true
		for _, w := range words {
			if _, ok := idx[w]; !ok {
				all = false
				break
			}
		}
		if all {
			return idx
		}
	}
	return nil
}
