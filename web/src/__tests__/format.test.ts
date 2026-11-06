import { currentPeriod, normalizeNgPhone, periodLabel } from "@/lib/format";

describe("periodLabel", () => {
  it("turns the API's YYYY-MM into words", () => {
    expect(periodLabel("2026-11")).toBe("November 2026");
    expect(periodLabel("2026-01")).toBe("January 2026");
  });
  it("leaves anything else untouched", () => {
    expect(periodLabel("Q4")).toBe("Q4");
    expect(periodLabel("2026-13")).toBe("2026-13");
  });
});

describe("currentPeriod (Lagos time, UTC+1)", () => {
  it("rolls over an hour before UTC does", () => {
    expect(currentPeriod(new Date("2026-10-31T22:59:59Z"))).toBe("2026-10");
    expect(currentPeriod(new Date("2026-10-31T23:00:00Z"))).toBe("2026-11");
  });
  it("handles the year boundary", () => {
    expect(currentPeriod(new Date("2026-12-31T23:30:00Z"))).toBe("2027-01");
  });
});

describe("normalizeNgPhone", () => {
  it.each([
    ["08123678973", "+2348123678973"],
    ["+2348123678973", "+2348123678973"],
    ["2348123678973", "+2348123678973"],
    ["0812 367 8973", "+2348123678973"],
    ["(0812) 367-8973", "+2348123678973"],
  ])("%p -> %p", (i, o) => expect(normalizeNgPhone(i)).toBe(o));
  it.each([[""], ["123"], ["+14155550123"], ["0812367897"], ["081236789731"], ["abc"]])("rejects %p", (i) =>
    expect(normalizeNgPhone(i)).toBeNull(),
  );
});
