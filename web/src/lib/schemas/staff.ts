import { z } from "zod";
import { normalizeNgPhone } from "@/lib/format";
import { parseNairaToKobo } from "@/lib/money";

const money = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `Enter ${label}`)
    .refine((v) => parseNairaToKobo(v) !== null, "Enter an amount like 250,000 or 250,000.50")
    .refine((v) => (parseNairaToKobo(v) ?? 0) > 0, "Amount must be more than zero");

export const staffSchema = z
  .object({
    firstName: z.string().trim().min(1, "Enter a first name").max(60),
    lastName: z.string().trim().min(1, "Enter a last name").max(60),
    email: z.string().trim().min(1, "Enter an email address").pipe(z.email("Enter a valid email address")),
    phone: z.string().trim().refine((v) => normalizeNgPhone(v) !== null, "Use a Nigerian number like 08123678973"),
    bankCode: z.string().min(1, "Choose a bank"),
    accountNumber: z.string().trim().regex(/^\d{10}$/, "Account number must be 10 digits"),
    bvn: z.string().trim().regex(/^\d{11}$/, "BVN must be 11 digits"),
    wageType: z.enum(["salaried", "hourly"]),
    amount: z.string(),
  })
  .superRefine((v, ctx) => {
    const r = money(v.wageType === "salaried" ? "a monthly salary" : "an hourly rate").safeParse(v.amount);
    if (!r.success) ctx.addIssue({ code: "custom", path: ["amount"], message: r.error.issues[0].message });
  });
export type StaffValues = z.infer<typeof staffSchema>;

export const grantSchema = z.object({
  amount: money("an amount"),
  reason: z.string().trim().min(3, "Say why this grant is being made").max(300),
});
export type GrantValues = z.infer<typeof grantSchema>;

export const TERMINATE_REASONS = [
  { value: "resigned", label: "Resigned" },
  { value: "contract_ended", label: "Contract ended" },
  { value: "dismissed", label: "Dismissed" },
  { value: "redundancy", label: "Redundancy" },
  { value: "deceased", label: "Deceased" },
  { value: "other", label: "Other" },
] as const;

export const terminateSchema = z.object({
  reason: z.string().min(1, "Choose a reason"),
  note: z.string().trim().max(300).optional(),
});
export type TerminateValues = z.infer<typeof terminateSchema>;
