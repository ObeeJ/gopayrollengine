import { formatBps, formatNaira, koboToNairaInput, parseNairaToKobo } from "@/lib/money";

describe("parseNairaToKobo", () => {
  it.each([
    ["250000", 25_000_000],
    ["250,000", 25_000_000],
    [" 1 200 ", 120_000],
    ["250000.5", 25_000_050],
    ["0.07", 7],
    ["0", 0],
    ["19.99", 1999],
  ])("reads %p as %p kobo", (input, kobo) => expect(parseNairaToKobo(input)).toBe(kobo));

  it.each([[""], ["abc"], ["-5"], ["1.234"], ["1e6"], ["12.3.4"], ["₦500"], ["99999999999999999"]])(
    "rejects %p",
    (input) => expect(parseNairaToKobo(input)).toBeNull(),
  );

  it("never drifts the way floats do (0.1 + 0.2)", () => {
    expect(parseNairaToKobo("0.10")! + parseNairaToKobo("0.20")!).toBe(30);
  });
});

describe("koboToNairaInput", () => {
  it.each([
    [25_000_000, "250000"],
    [25_000_050, "250000.50"],
    [7, "0.07"],
    [0, "0"],
  ])("%p -> %p", (kobo, text) => expect(koboToNairaInput(kobo)).toBe(text));

  it("round-trips through parseNairaToKobo", () => {
    for (const k of [0, 1, 99, 100, 12_345, 987_654_321]) expect(parseNairaToKobo(koboToNairaInput(k))).toBe(k);
  });
});

describe("formatNaira", () => {
  it("shows the naira sign, thousands separators and two decimals", () => {
    expect(formatNaira(932_000_000)).toBe("₦9,320,000.00");
    expect(formatNaira(1)).toBe("₦0.01");
    expect(formatNaira(0)).toBe("₦0.00");
  });
});

describe("formatBps", () => {
  it.each([[350, "3.5%"], [300, "3%"], [250, "2.5%"], [100, "1%"], [125, "1.25%"]])("%p bps -> %p", (b, t) =>
    expect(formatBps(b)).toBe(t),
  );
});
