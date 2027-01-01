//go:build integration

package services

import "time"

// testNow is today, moved to the 20th when the month is younger than that.
// Early pay depends on days already worked, so on the real clock these tests
// failed every 1st of the month, when nobody has earned anything.
func testNow() time.Time {
	now := time.Now()
	if now.Day() >= 20 {
		return now
	}
	return time.Date(now.Year(), now.Month(), 20, 12, 0, 0, 0, now.Location())
}

func newTestEWA() *EWAService { return &EWAService{now: testNow} }
