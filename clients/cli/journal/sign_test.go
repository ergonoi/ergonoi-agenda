package journal

import (
	"bytes"
	"crypto/ecdh"
	"crypto/ed25519"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

func unhex(t *testing.T, s string) []byte {
	t.Helper()
	b, err := hex.DecodeString(s)
	if err != nil {
		t.Fatal(err)
	}
	return b
}

// fields reads "name: value" lines as the Go tree's copy of the RFC 9180 vectors has them.
func fields(s string) map[string]string {
	m := map[string]string{}
	for _, l := range strings.Split(s, "\n") {
		if k, v, ok := strings.Cut(l, ": "); ok {
			m[k] = v
		}
	}
	return m
}

// TestHPKEVectorsRFC9180 checks the HPKE code against the official test vectors of
// RFC 9180 (A.1.1: DHKEM(X25519, HKDF-SHA256), HKDF-SHA256, AES-128-GCM), which the Go
// installation carries. Our suite differs only in the AEAD (AES-256-GCM): key length
// and the suite id, checked by TestHPKEAES256Reference.
func TestHPKEVectorsRFC9180(t *testing.T) {
	path := filepath.Join(runtime.GOROOT(), "src", "crypto", "internal", "hpke", "testdata", "rfc9180-vectors.json")
	data, err := os.ReadFile(path)
	if err != nil {
		t.Skip("RFC 9180 vectors not in this Go installation:", err)
	}
	var vs []struct{ Name, Setup, Encryptions string }
	if err := json.Unmarshal(data, &vs); err != nil {
		t.Fatal(err)
	}
	found := false
	for _, v := range vs {
		if v.Name != "DHKEM(X25519, HKDF-SHA256), HKDF-SHA256, AES-128-GCM" {
			continue
		}
		found = true
		s := fields(v.Setup)
		if s["mode"] != "0" {
			t.Fatal("expected base mode")
		}
		skE, err := DeriveX25519(unhex(t, s["ikmE"]))
		if err != nil {
			t.Fatal(err)
		}
		if hex.EncodeToString(skE.Bytes()) != s["skEm"] || hex.EncodeToString(skE.PublicKey().Bytes()) != s["pkEm"] {
			t.Fatal("DeriveKeyPair of the ephemeral key differs")
		}
		skR, err := DeriveX25519(unhex(t, s["ikmR"]))
		if err != nil {
			t.Fatal(err)
		}
		if hex.EncodeToString(skR.PublicKey().Bytes()) != s["pkRm"] {
			t.Fatal("DeriveKeyPair of the recipient key differs")
		}
		e := fields(strings.Split(v.Encryptions, "\n\n")[0])
		if e["sequence number"] != "0" {
			t.Fatal("expected sequence number 0 first")
		}
		info, aad, pt := unhex(t, s["info"]), unhex(t, e["aad"]), unhex(t, e["pt"])
		enc, ct, err := hpkeSealWith(AEADAES128, skE, skR.PublicKey().Bytes(), info, aad, pt)
		if err != nil {
			t.Fatal(err)
		}
		if hex.EncodeToString(enc) != s["enc"] || hex.EncodeToString(ct) != e["ct"] {
			t.Fatalf("seal differs from RFC 9180:\nenc %x\nct  %x", enc, ct)
		}
		got, err := HPKEOpen(AEADAES128, skR, enc, info, aad, ct)
		if err != nil || !bytes.Equal(got, pt) {
			t.Fatal("open failed", err)
		}
	}
	if !found {
		t.Fatal("vector not found")
	}
}

// TestHPKEAES256Reference opens a message sealed by Go's own HPKE implementation
// (crypto/internal/hpke of Go 1.24.7) with our suite, AES-256-GCM.
func TestHPKEAES256Reference(t *testing.T) {
	skR, err := ecdh.X25519().NewPrivateKey(unhex(t, "137ac00dbd3392b2154062043b11181a2be4d4dabb1e0cab2294a52390b1b746"))
	if err != nil {
		t.Fatal(err)
	}
	if hex.EncodeToString(skR.PublicKey().Bytes()) != "a411fd6986396ceb1bd18ad26529de9f8e78c7ac7c21dd5859143769e4ebd350" {
		t.Fatal("public key differs")
	}
	got, err := HPKEOpen(AEADAES256, skR,
		unhex(t, "5e814520f5ae19bdc6cc63229d9e92c3ab05dc262f2f58a26ccaf239d0b90f3d"),
		[]byte(SealedContext), nil,
		unhex(t, "4bc9ec439ec9f8529a91f82bb2ea81adfb19fb86d46f09ac78cc043c0ce3b718c5411a2b12c025a080a8e15ec7329fcba53bf7"))
	if err != nil || string(got) != "reference plaintext for AES-256-GCM" {
		t.Fatal("cannot open the reference message:", err)
	}
}

func TestSignedLine(t *testing.T) {
	pub, priv, _ := ed25519.GenerateKey(nil)
	const j, signer, line = "jid-1", "0123456789abcdef", "2026-12-12 Test #id-ab12 #rev-1"
	plain, err := SignLine(LineContext, priv, j, 3, signer, line)
	if err != nil {
		t.Fatal(err)
	}
	s, ok := SplitSigned(plain)
	if !ok || s.Line != line || s.Signer != signer || s.Epoch != 3 {
		t.Fatalf("split: %+v %v", s, ok)
	}
	if !s.Verify(LineContext, pub, j) {
		t.Fatal("valid signature rejected")
	}
	if s.Verify(LineContext, pub, "jid-2") {
		t.Fatal("signature valid in another journal")
	}
	if s.Verify(SealedContext, pub, j) {
		t.Fatal("signature valid in the other context")
	}
	other, _ := SplitSigned(strings.Replace(plain, ":3:", ":4:", 1))
	if other.Verify(LineContext, pub, j) {
		t.Fatal("signature valid in another epoch")
	}
	changed, _ := SplitSigned(strings.Replace(plain, "Test", "Tost", 1))
	if changed.Verify(LineContext, pub, j) {
		t.Fatal("changed line accepted")
	}
	pub2, _, _ := ed25519.GenerateKey(nil)
	if s.Verify(LineContext, pub2, j) {
		t.Fatal("foreign key accepted")
	}
	if _, ok := SplitSigned(line); ok {
		t.Fatal("unsigned line taken as signed")
	}
	for _, bad := range []string{"a\tsig1:ed25519:0123456789abcdef:0:x", "a\tsig1:ed25519:0123456789ABCDEF:1:x", "a\tsig2:ed25519:0123456789abcdef:1:x", "a\tsig1:ed25519:0123456789abcdef:01:x"} {
		if _, ok := SplitSigned(bad); ok {
			t.Fatal("malformed trailer accepted:", bad)
		}
	}
	if _, err := SignLine(LineContext, priv, j, 1, signer, "a\tb"); err == nil {
		t.Fatal("tab in line accepted")
	}
}

func TestSealedLine(t *testing.T) {
	skR, _ := DeriveX25519(bytes.Repeat([]byte{7}, 32))
	other, _ := DeriveX25519(bytes.Repeat([]byte{8}, 32))
	for _, n := range []int{0, 1, 254, 255, 256, 600} {
		text := strings.Repeat("x", n)
		stored, err := SealLine(skR.PublicKey().Bytes(), text)
		if err != nil {
			t.Fatal(err)
		}
		raw, _ := base64.StdEncoding.DecodeString(stored)
		if !IsSealedSize(len(raw)) || (len(raw)-48)%256 != 0 {
			t.Fatalf("size %d of a sealed line", len(raw))
		}
		if (len(raw)-28)%256 == 0 {
			t.Fatal("sealed size equals a journal line size")
		}
		got, ok := OpenLine(skR, stored)
		if !ok || got != text {
			t.Fatal("round trip failed for", n)
		}
		if _, ok := OpenLine(other, stored); ok {
			t.Fatal("opened by somebody else")
		}
	}
	// A journal line is never taken for a sealed one.
	jl, _ := Encrypt(make([]byte, 32), "line")
	raw, _ := base64.StdEncoding.DecodeString(jl)
	if IsSealedSize(len(raw)) {
		t.Fatal("journal line has a sealed size")
	}
}

// TestWebClientFixtures checks lines made by the web client (clients/core/agenda-core.js)
// from the same fixed keys as clients/core/test/sign.test.mjs.
func TestWebClientFixtures(t *testing.T) {
	priv := ed25519.NewKeyFromSeed(bytes.Repeat([]byte{1}, 32))
	plain, _ := SignLine(LineContext, priv, "j-fixture", 2, "00112233445566ff", "2026-12-12 Fixture #id-fx01 #rev-1")
	if plain != "2026-12-12 Fixture #id-fx01 #rev-1\tsig1:ed25519:00112233445566ff:2:5KFwc-wp6mVAlpyRVzzHjWbp-N2WCIxARGaFczDl90RFZ1AbZaM3A6yFdslVWj-cQtAZrU9HfWKAlWOvg7i_BA" {
		t.Fatal("signature differs from the web client's")
	}
	skR, _ := DeriveX25519(bytes.Repeat([]byte{2}, 32))
	got, ok := OpenLine(skR, "VPKWzYa/ICIqPoV6XmmyFResfDzngKjEmveTZYCGAGCPayFhm1/btd7q8RMOA8Q6pxWpKbdrXuW8Tw88cSfH9f+5Ptd/qw3F/WZbLMeUOtUOlRPqGY/uL1/xP1esA+eJt0HbiD/1rMn2FHJSNRECuscG4hrYA6RUjv0VqL9vxjyottOFFyh0FaHRvGlZECBQE34UXfZMcdYUoXz6DhMSTIQRfvdWbN4eYRnsQQcVd6hgB4ig81DnTBFAxZrZ56SdsqQXe0cXSKj3ywDV9dfWj4/tEAqY57Qv0i68PaKB7I0bHxd7cyzQn9CZhix+R2Tx5i0lOD4qX5KjCkOjbnW4cM++F6mbMaaZ4GswdvRt06LsyCCiZaO2HLeVmC8FG3flpbVVVFuTsBWcfSxSyrFmmQ==")
	if !ok || got != `Join: ally-edit "Web" ed25519:abc x25519:def` {
		t.Fatal("cannot open a line sealed by the web client")
	}
}
