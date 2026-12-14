package main

// Authorisation (docs/architecture.md, 8.4 and 8.11e). The account ID combines the
// fingerprint of the owner's delete token D with the hash of the read token R,
//
//	R       = HMAC-SHA256(key = W, read label)
//	F       = the first 11 bytes of SHA-256(D)  (fingerprint; 88 bits, so that an
//	          ally code of M and F fits into 16 words)
//	account = SHA-256( F || SHA-256(R) )
//
// and each request proves one level:
//
//	Authorization: Read <R>     + X-Agenda-Fingerprint: <F>            read
//	Authorization: Write3 <W>   + X-Agenda-Fingerprint: <F>            read and write (version 3)
//	Authorization: Write <W>    + X-Agenda-Fingerprint: <F>            read and write (version 2)
//	Authorization: Delete <D>   + X-Agenda-Read-Hash: <SHA-256(R)>     delete
//	Authorization: Join <SHA-256(R)> + X-Agenda-Fingerprint: <F>       append one join request
//
// Join carries nothing secret: fingerprint and read hash only name the account. It lets
// a future member append exactly one sealed line of two blocks, a join request that only the
// owner can open (architecture 8.11e); it cannot read, replace or append anything else.
//
// Journals of version 2 and 3 differ only in the label with which R is derived from W;
// both are accepted until every journal is upgraded (architecture 8.11h). The label of
// version 2 is the name under which those journals were created.
//
// Replacing the whole file (compaction) is the owner's: a write request that also
// carries X-Agenda-Owner: <D>, whose fingerprint must be F. An ally, who holds W but
// not D, can only append, and so cannot shorten the journal or drop the owner's
// private lines (audit S2).
//
// The service stores nothing for this beyond the file: every check is a
// recomputation of the account ID. Tokens and hashes are 32 bytes, sent as 64
// lowercase hex digits; the fingerprint is 11 bytes, 22 hex digits. Finding a D'
// with the same fingerprint takes about 2^88 hash computations.

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"net/http"
	"strings"
)

type access int

const (
	accessNone access = iota
	accessRead
	accessWrite
	accessOwnerWrite // writing and replacing
	accessDelete     // deleting only
	accessJoin       // appending one sealed join request only
	accessWrite4     // version 4: writing and replacing with the current W (plan 009, D4 (a))
)

const (
	fingerprintHeader = "X-Agenda-Fingerprint"
	readHashHeader    = "X-Agenda-Read-Hash"
	ownerHeader       = "X-Agenda-Owner"
	readLabelV2       = "outheis-agenda/read"
	readLabelV3       = "ergonoi-agenda/v3/read"
	readLabelV4       = "ergonoi-agenda/v4/read"
)

const fingerprintBytes = 11

// hexN decodes 2n lowercase hex digits into n bytes.
func hexN(s string, n int) ([]byte, bool) {
	if len(s) != 2*n || strings.ToLower(s) != s {
		return nil, false
	}
	b, err := hex.DecodeString(s)
	return b, err == nil
}

func hex32(s string) ([]byte, bool) { return hexN(s, 32) }

// fingerprintOf is the first 11 bytes of SHA-256(D).
func fingerprintOf(d []byte) []byte { return sha(d)[:fingerprintBytes] }

func sha(b ...[]byte) []byte {
	h := sha256.New()
	for _, x := range b {
		h.Write(x)
	}
	return h.Sum(nil)
}

// readTokenOf derives R from W with the label of the version.
func readTokenOf(w []byte, label string) []byte {
	m := hmac.New(sha256.New, w)
	m.Write([]byte(label))
	return m.Sum(nil)
}

// accountID is SHA-256( F || SHA-256(R) ).
func accountID(fingerprint, readHash []byte) string {
	return hex.EncodeToString(sha(fingerprint, readHash))
}

// authorize returns the account and the level of access a request proves.
func authorize(r *http.Request) (string, access) {
	h := r.Header.Get("Authorization")
	scheme, val, ok := strings.Cut(h, " ")
	if !ok {
		return "", accessNone
	}
	v, ok := hex32(val)
	if !ok {
		return "", accessNone
	}
	switch scheme {
	case "Read", "Write", "Write3", "Write4":
		fp, ok := hexN(r.Header.Get(fingerprintHeader), fingerprintBytes)
		if !ok {
			return "", accessNone
		}
		if scheme == "Read" {
			return accountID(fp, sha(v)), accessRead
		}
		label := readLabelV2
		switch scheme {
		case "Write3":
			label = readLabelV3
		case "Write4":
			label = readLabelV4
		}
		acc := accountID(fp, sha(readTokenOf(v, label)))
		if d, ok := hex32(r.Header.Get(ownerHeader)); ok && hmac.Equal(fingerprintOf(d), fp) {
			return acc, accessOwnerWrite
		}
		// Version 4: every holder of the current W may replace; the clients verify every
		// replace against their copies (plan 009, D4 (a), 7.5). The place itself follows the
		// content key, so a removed member does not hold the W of the current place.
		if scheme == "Write4" {
			return acc, accessWrite4
		}
		return acc, accessWrite
	case "Join":
		fp, ok := hexN(r.Header.Get(fingerprintHeader), fingerprintBytes)
		if !ok {
			return "", accessNone
		}
		return accountID(fp, v), accessJoin
	case "Delete":
		rh, ok := hex32(r.Header.Get(readHashHeader))
		if !ok {
			return "", accessNone
		}
		return accountID(fingerprintOf(v), rh), accessDelete
	}
	return "", accessNone
}

func (a access) canRead() bool {
	return a == accessRead || a == accessWrite || a == accessOwnerWrite || a == accessWrite4
}
func (a access) canWrite() bool {
	return a == accessWrite || a == accessOwnerWrite || a == accessWrite4
}
func (a access) canReplace() bool { return a == accessOwnerWrite || a == accessWrite4 }
func (a access) canDelete() bool  { return a == accessDelete }
func (a access) canJoin() bool    { return a == accessJoin }
