package models

import "testing"

func TestMaxOpenConns(t *testing.T) {
	for raw, want := range map[string]int{"": 25, "5": 5, "1": 1} {
		if got, err := maxOpenConns(raw); err != nil || got != want {
			t.Errorf("maxOpenConns(%q) = %d, %v; want %d", raw, got, err, want)
		}
	}
	for _, raw := range []string{"0", "-3", "ten", "5.5"} {
		if _, err := maxOpenConns(raw); err == nil {
			t.Errorf("maxOpenConns(%q) was accepted", raw)
		}
	}
}
