import { setPasswordSchema, signInSchema } from "@/lib/schemas/auth";
import { newUserSchema, policySchema, resolveSchema } from "@/lib/schemas/settings";
import { grantSchema, staffSchema, terminateSchema } from "@/lib/schemas/staff";

const msgs = (r: { success: boolean; error?: { issues: { message: string; path: PropertyKey[] }[] } }) =>
  r.error?.issues.map((i) => `${i.path.join(".")}: ${i.message}`) ?? [];

describe("signInSchema", () => {
  it("accepts a normal login and trims the email", () => {
    const r = signInSchema.safeParse({ email: "  ada@example.com ", password: "x" });
    expect(r.success && r.data.email).toBe("ada@example.com");
  });
  it("asks for both fields", () => {
    const m = msgs(signInSchema.safeParse({ email: "", password: "" }));
    expect(m).toEqual(expect.arrayContaining([expect.stringContaining("Enter your email"), expect.stringContaining("Enter your password")]));
  });
  it("rejects a malformed email", () => {
    expect(signInSchema.safeParse({ email: "not-an-email", password: "x" }).success).toBe(false);
  });
});

describe("setPasswordSchema (mirrors the Go validate.Password rule)", () => {
  const ok = { current: "temp", next: "a-long-enough-password", confirm: "a-long-enough-password" };
  it("accepts a good password", () => expect(setPasswordSchema.safeParse(ok).success).toBe(true));
  it("needs 12+ characters", () => {
    expect(msgs(setPasswordSchema.safeParse({ ...ok, next: "short", confirm: "short" }))).toContain("next: Use at least 12 characters");
  });
  it("accepts exactly 12 characters", () => {
    const p = "123456789012";
    expect(setPasswordSchema.safeParse({ ...ok, next: p, confirm: p }).success).toBe(true);
  });
  it("limits to 72 BYTES, not characters (bcrypt)", () => {
    const seventyTwo = "a".repeat(72);
    const emoji = "😀".repeat(19); // 19 × 4 bytes = 76 bytes but only 19 characters... + pad to 12+ chars
    expect(setPasswordSchema.safeParse({ ...ok, next: seventyTwo, confirm: seventyTwo }).success).toBe(true);
    expect(setPasswordSchema.safeParse({ ...ok, next: seventyTwo + "a", confirm: seventyTwo + "a" }).success).toBe(false);
    expect(setPasswordSchema.safeParse({ ...ok, next: emoji, confirm: emoji }).success).toBe(false);
  });
  it("flags a mismatch on the confirm box", () => {
    expect(msgs(setPasswordSchema.safeParse({ ...ok, confirm: "a-long-enough-passwor" }))).toContain("confirm: The two new passwords do not match.");
  });
  it("refuses reusing the temporary password", () => {
    const p = "temporary-password";
    expect(msgs(setPasswordSchema.safeParse({ current: p, next: p, confirm: p }))).toContain("next: Your new password must be different from the temporary one.");
  });
});

const staff = { firstName: "Ada", lastName: "Bello", email: "ada@example.com", phone: "08123678973", bankCode: "058", accountNumber: "0123456789", bvn: "22222222222", wageType: "salaried" as const, amount: "250,000" };
describe("staffSchema", () => {
  it("accepts a complete record", () => expect(staffSchema.safeParse(staff).success).toBe(true));
  it.each([
    ["accountNumber", "12345", "Account number must be 10 digits"],
    ["bvn", "123", "BVN must be 11 digits"],
    ["phone", "12345", "Use a Nigerian number like 08123678973"],
    ["bankCode", "", "Choose a bank"],
    ["firstName", "", "Enter a first name"],
    ["email", "x", "Enter a valid email address"],
  ])("rejects bad %s", (field, value, message) => {
    expect(msgs(staffSchema.safeParse({ ...staff, [field]: value }))).toContain(`${field}: ${message}`);
  });
  it.each([["0"], [""], ["-5"], ["abc"], ["1.234"]])("rejects the amount %p", (amount) =>
    expect(staffSchema.safeParse({ ...staff, amount }).success).toBe(false),
  );
  it("names the amount for hourly staff", () => {
    expect(msgs(staffSchema.safeParse({ ...staff, wageType: "hourly", amount: "" }))[0]).toContain("an hourly rate");
  });
});

describe("grantSchema", () => {
  it("needs an amount and a real reason", () => {
    expect(grantSchema.safeParse({ amount: "20,000", reason: "Medical bill" }).success).toBe(true);
    expect(grantSchema.safeParse({ amount: "0", reason: "Medical bill" }).success).toBe(false);
    expect(grantSchema.safeParse({ amount: "20,000", reason: "x" }).success).toBe(false);
  });
});

describe("terminateSchema / resolveSchema / newUserSchema / policySchema", () => {
  it("needs a termination reason", () => expect(terminateSchema.safeParse({ reason: "" }).success).toBe(false));
  it("needs an outcome and a note to resolve a payment", () => {
    expect(resolveSchema.safeParse({ outcome: "paid", note: "Seen on statement" }).success).toBe(true);
    expect(resolveSchema.safeParse({ outcome: "paid", note: "ok" }).success).toBe(false);
    expect(resolveSchema.safeParse({ outcome: "maybe", note: "Seen on statement" }).success).toBe(false);
  });
  it("only allows the three real roles", () => {
    expect(newUserSchema.safeParse({ email: "a@b.com", role: "owner" }).success).toBe(false);
    expect(newUserSchema.safeParse({ email: "a@b.com", role: "viewer" }).success).toBe(true);
  });
  it("bounds the advance policy", () => {
    const base = { enabled: true, maxAccrualPct: 50, absoluteCap: "60,000", minDraw: "1,000", maxDraws: 4, coolingOffHours: 24, emergencyFloor: "5,000", requireFunding: false, counsellingName: "" };
    expect(policySchema.safeParse(base).success).toBe(true);
    expect(policySchema.safeParse({ ...base, maxAccrualPct: 101 }).success).toBe(false);
    expect(policySchema.safeParse({ ...base, maxAccrualPct: 0 }).success).toBe(false);
    expect(policySchema.safeParse({ ...base, maxDraws: 0 }).success).toBe(false);
    expect(policySchema.safeParse({ ...base, absoluteCap: "lots" }).success).toBe(false);
  });
});
