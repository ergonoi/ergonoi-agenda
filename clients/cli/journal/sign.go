package journal

// Signed and sealed lines (plan 009, stage 1). Nothing here is used by journals yet;
// the functions are the counterpart of the web client's (clients/core/agenda-core.js)
// and are tested against each other and against the test vectors of RFC 9180.
//
// A signed line is the plaintext of a journal line:
//
//	<agenda line> TAB sig1:ed25519:<signer>:<epoch>:<signature>
//
// The Ed25519 signature (base64url, no padding) covers the UTF-8 bytes of
//
//	<context> LF <journal id> LF <epoch> LF <signer> LF <agenda line>
//
// with the context "ergonoi-agenda-line-v1" for journal lines and
// "ergonoi-agenda-sealed-v1" for sealed lines. <signer> is a member id, 16 hex digits.
//
// A sealed line is readable by one recipient only: HPKE (RFC 9180), base mode,
// DHKEM(X25519, HKDF-SHA256), HKDF-SHA256, AES-256-GCM. Stored as base64 of
// enc (32) || ciphertext || tag (16); the plaintext is padded like a journal line
// (0x80, then zeros, to a multiple of 256 bytes), so a sealed line decodes to
// 48 + n*256 bytes and a journal line to 28 + n*256.

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/ecdh"
	"crypto/ed25519"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/binary"
	"errors"
	"regexp"
	"strconv"
	"strings"
)

const (
	LineContext   = "ergonoi-agenda-line-v1"
	SealedContext = "ergonoi-agenda-sealed-v1"
	sealedEncSz   = 32
)

var b64url = base64.RawURLEncoding

var signerPattern = regexp.MustCompile(`^[0-9a-f]{16}$`)

func signedMessage(context, journalID string, epoch int, signer, line string) []byte {
	return []byte(context + "\n" + journalID + "\n" + strconv.Itoa(epoch) + "\n" + signer + "\n" + line)
}

// SignLine returns the plaintext of a signed line.
func SignLine(context string, priv ed25519.PrivateKey, journalID string, epoch int, signer, line string) (string, error) {
	if strings.ContainsAny(line, "\t\n") {
		return "", errors.New("a line must not contain a tab or a line break")
	}
	if !signerPattern.MatchString(signer) || epoch < 1 {
		return "", errors.New("bad signer or epoch")
	}
	sig := ed25519.Sign(priv, signedMessage(context, journalID, epoch, signer, line))
	return line + "\tsig1:ed25519:" + signer + ":" + strconv.Itoa(epoch) + ":" + b64url.EncodeToString(sig), nil
}

// Signed is a line split from its signature trailer.
type Signed struct {
	Line   string
	Signer string
	Epoch  int
	sig    []byte
}

// SplitSigned separates a plaintext into the agenda line and its trailer. ok is false
// for a plaintext without a well-formed trailer of a known algorithm.
func SplitSigned(plain string) (Signed, bool) {
	line, trailer, found := strings.Cut(plain, "\t")
	if !found {
		return Signed{Line: plain}, false
	}
	f := strings.Split(trailer, ":")
	if len(f) != 5 || f[0] != "sig1" || f[1] != "ed25519" || !signerPattern.MatchString(f[2]) {
		return Signed{Line: line}, false
	}
	epoch, err := strconv.Atoi(f[3])
	if err != nil || epoch < 1 || strconv.Itoa(epoch) != f[3] {
		return Signed{Line: line}, false
	}
	sig, err := b64url.DecodeString(f[4])
	if err != nil || len(sig) != ed25519.SignatureSize {
		return Signed{Line: line}, false
	}
	return Signed{Line: line, Signer: f[2], Epoch: epoch, sig: sig}, true
}

// Verify checks the signature of s with the signer's public key.
func (s Signed) Verify(context string, pub ed25519.PublicKey, journalID string) bool {
	if len(pub) != ed25519.PublicKeySize || s.sig == nil {
		return false
	}
	return ed25519.Verify(pub, signedMessage(context, journalID, s.Epoch, s.Signer, s.Line), s.sig)
}

// ---- HPKE, RFC 9180, base mode ----

const (
	kemX25519  = 0x0020
	kdfSHA256  = 0x0001
	AEADAES128 = 0x0001 // only for the test vectors of RFC 9180
	AEADAES256 = 0x0002
	nSecret    = 32
	nNonce     = 12
)

func i2osp2(n int) []byte { b := make([]byte, 2); binary.BigEndian.PutUint16(b, uint16(n)); return b }

func cat(parts ...[]byte) []byte {
	var out []byte
	for _, p := range parts {
		out = append(out, p...)
	}
	return out
}

func extract(salt, ikm []byte) []byte {
	if len(salt) == 0 {
		salt = make([]byte, sha256.Size)
	}
	return hmacSHA256(salt, ikm)
}

func expand(prk, info []byte, n int) []byte {
	var out, t []byte
	for i := byte(1); len(out) < n; i++ {
		t = hmacSHA256(prk, cat(t, info, []byte{i}))
		out = append(out, t...)
	}
	return out[:n]
}

func labeledExtract(suite []byte, salt []byte, label string, ikm []byte) []byte {
	return extract(salt, cat([]byte("HPKE-v1"), suite, []byte(label), ikm))
}

func labeledExpand(suite, prk []byte, label string, info []byte, n int) []byte {
	return expand(prk, cat(i2osp2(n), []byte("HPKE-v1"), suite, []byte(label), info), n)
}

var kemSuite = cat([]byte("KEM"), i2osp2(kemX25519))

func hpkeSuite(aead int) []byte {
	return cat([]byte("HPKE"), i2osp2(kemX25519), i2osp2(kdfSHA256), i2osp2(aead))
}

func aeadKeyLen(aead int) (int, error) {
	switch aead {
	case AEADAES128:
		return 16, nil
	case AEADAES256:
		return 32, nil
	}
	return 0, errors.New("unknown AEAD")
}

// DeriveX25519 is DeriveKeyPair of DHKEM(X25519, HKDF-SHA256).
func DeriveX25519(ikm []byte) (*ecdh.PrivateKey, error) {
	prk := labeledExtract(kemSuite, nil, "dkp_prk", ikm)
	return ecdh.X25519().NewPrivateKey(labeledExpand(kemSuite, prk, "sk", nil, 32))
}

func extractAndExpand(dh, kemContext []byte) []byte {
	prk := labeledExtract(kemSuite, nil, "eae_prk", dh)
	return labeledExpand(kemSuite, prk, "shared_secret", kemContext, nSecret)
}

func keySchedule(aead int, shared, info []byte) (key, nonce []byte, err error) {
	nk, err := aeadKeyLen(aead)
	if err != nil {
		return nil, nil, err
	}
	s := hpkeSuite(aead)
	pskIDHash := labeledExtract(s, nil, "psk_id_hash", nil)
	infoHash := labeledExtract(s, nil, "info_hash", info)
	ctx := cat([]byte{0}, pskIDHash, infoHash)
	secret := labeledExtract(s, shared, "secret", nil)
	return labeledExpand(s, secret, "key", ctx, nk), labeledExpand(s, secret, "base_nonce", ctx, nNonce), nil
}

func gcm(key []byte) (cipher.AEAD, error) {
	b, err := aes.NewCipher(key)
	if err != nil {
		return nil, err
	}
	return cipher.NewGCM(b)
}

// hpkeSealWith seals pt for pkR with the ephemeral key skE (single-shot, sequence 0).
func hpkeSealWith(aead int, skE *ecdh.PrivateKey, pkR, info, aad, pt []byte) (enc, ct []byte, err error) {
	pk, err := ecdh.X25519().NewPublicKey(pkR)
	if err != nil {
		return nil, nil, err
	}
	dh, err := skE.ECDH(pk)
	if err != nil {
		return nil, nil, err
	}
	enc = skE.PublicKey().Bytes()
	key, nonce, err := keySchedule(aead, extractAndExpand(dh, cat(enc, pkR)), info)
	if err != nil {
		return nil, nil, err
	}
	g, err := gcm(key)
	if err != nil {
		return nil, nil, err
	}
	return enc, g.Seal(nil, nonce, pt, aad), nil
}

// HPKESeal seals pt for the recipient's X25519 public key with a fresh ephemeral key.
func HPKESeal(aead int, pkR, info, aad, pt []byte) (enc, ct []byte, err error) {
	ikm := make([]byte, 32)
	if _, err := rand.Read(ikm); err != nil {
		return nil, nil, err
	}
	skE, err := DeriveX25519(ikm)
	if err != nil {
		return nil, nil, err
	}
	return hpkeSealWith(aead, skE, pkR, info, aad, pt)
}

// HPKEOpen opens what HPKESeal sealed.
func HPKEOpen(aead int, skR *ecdh.PrivateKey, enc, info, aad, ct []byte) ([]byte, error) {
	pkE, err := ecdh.X25519().NewPublicKey(enc)
	if err != nil {
		return nil, err
	}
	dh, err := skR.ECDH(pkE)
	if err != nil {
		return nil, err
	}
	key, nonce, err := keySchedule(aead, extractAndExpand(dh, cat(enc, skR.PublicKey().Bytes())), info)
	if err != nil {
		return nil, err
	}
	g, err := gcm(key)
	if err != nil {
		return nil, err
	}
	return g.Open(nil, nonce, ct, aad)
}

// ---- sealed lines ----

func padded(text string) ([]byte, error) {
	data := []byte(text)
	size := (len(data) + 1 + pad - 1) / pad * pad
	if sealedEncSz+gcmTag+size > maxLine {
		return nil, errors.New("line too long")
	}
	p := make([]byte, size)
	copy(p, data)
	p[len(data)] = 0x80
	return p, nil
}

func unpadded(p []byte) (string, bool) {
	n := len(p)
	for n > 0 && p[n-1] == 0 {
		n--
	}
	if n == 0 || p[n-1] != 0x80 {
		return "", false
	}
	return string(p[:n-1]), true
}

// SealLine seals a plaintext (normally a signed line) for one recipient.
func SealLine(pkR []byte, text string) (string, error) {
	p, err := padded(text)
	if err != nil {
		return "", err
	}
	enc, ct, err := HPKESeal(AEADAES256, pkR, []byte(SealedContext), nil, p)
	if err != nil {
		return "", err
	}
	return base64.StdEncoding.EncodeToString(append(enc, ct...)), nil
}

// OpenLine opens a sealed line; ok is false for lines sealed for somebody else.
func OpenLine(skR *ecdh.PrivateKey, stored string) (string, bool) {
	raw, err := base64.StdEncoding.DecodeString(strings.TrimSpace(stored))
	if err != nil || !IsSealedSize(len(raw)) {
		return "", false
	}
	p, err := HPKEOpen(AEADAES256, skR, raw[:sealedEncSz], []byte(SealedContext), nil, raw[sealedEncSz:])
	if err != nil {
		return "", false
	}
	return unpadded(p)
}

// IsSealedSize tells a sealed line from a journal line by its decoded size.
func IsSealedSize(n int) bool {
	return n >= sealedEncSz+gcmTag+pad && n <= maxLine && (n-sealedEncSz-gcmTag)%pad == 0
}
