import { payrollFee } from "@/lib/fee";

const naira = (n: number) => n * 100;

describe("payrollFee", () => {
  it("matches the landing page example: 25 workers at ₦70,000", () => {
    const f = payrollFee(naira(1_750_000));
    expect(f.baseFee).toBe(naira(21_000));
    expect(f.preFundedFee).toBe(naira(15_750));
  });

  it("charges each slice at its own rate", () => {
    expect(payrollFee(naira(5_000_000)).baseFee).toBe(naira(60_000));
    expect(payrollFee(naira(20_000_000)).baseFee).toBe(naira(60_000 + 142_500));
    expect(payrollFee(naira(30_000_000)).baseFee).toBe(naira(60_000 + 142_500 + 75_000));
  });

  it("is zero for an empty payroll", () => {
    expect(payrollFee(0).preFundedFee).toBe(0);
  });
});
