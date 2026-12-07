package crypto

import (
	"strings"
	"testing"
)

func TestHashAndVerifyPassword(t *testing.T) {
	hash, err := HashPassword("StrongPass!2026")
	if err != nil {
		t.Fatalf("HashPassword failed: %v", err)
	}

	ok, err := VerifyPassword("StrongPass!2026", hash)
	if err != nil || !ok {
		t.Fatalf("VerifyPassword expected true, got ok=%v err=%v", ok, err)
	}

	ok, err = VerifyPassword("WrongPassword", hash)
	if err != nil || ok {
		t.Fatalf("VerifyPassword expected false for wrong password, got ok=%v err=%v", ok, err)
	}
}

func TestEncryptAndDecryptAESGCM(t *testing.T) {
	key := "test-encryption-key-secret"
	secret := "JBSWY3DPEHPK3PXP"

	enc, err := EncryptAESGCM(secret, key)
	if err != nil {
		t.Fatalf("EncryptAESGCM failed: %v", err)
	}
	if enc == secret {
		t.Fatal("ciphertext must differ from plaintext")
	}

	dec, err := DecryptAESGCM(enc, key)
	if err != nil {
		t.Fatalf("DecryptAESGCM failed: %v", err)
	}
	if dec != secret {
		t.Fatalf("expected %q, got %q", secret, dec)
	}
}

func TestGenerateRecoveryCodes(t *testing.T) {
	codes, err := GenerateRecoveryCodes(10)
	if err != nil {
		t.Fatalf("GenerateRecoveryCodes failed: %v", err)
	}
	if len(codes) != 10 {
		t.Fatalf("expected 10 codes, got %d", len(codes))
	}
	for _, c := range codes {
		if len(c) != 9 || !strings.Contains(c, "-") {
			t.Fatalf("unexpected recovery code format: %q", c)
		}
	}
}
