import { z } from "zod";
import { parseNairaToKobo } from "@/lib/money";

export const newUserSchema = z.object({
  name: z.string().trim().max(80).optional(),
  email: z.string().trim().min(1, "Enter an email address").pipe(z.email("Enter a valid email address")),
  role: z.enum(["admin", "viewer", "compliance"], { message: "Choose a role" }),
});
export type NewUserValues = z.infer<typeof newUserSchema>;

const naira = (label: string) =>
  z.string().trim().refine((v) => parseNairaToKobo(v) !== null, `Enter ${label} like 50,000`);

export const policySchema = z.object({
  enabled: z.boolean(),
  maxAccrualPct: z.coerce.number({ message: "Enter a number" }).int().min(1, "At least 1%").max(100, "At most 100%"),
  absoluteCap: naira("a cap"),
  minDraw: naira("a minimum"),
  maxDraws: z.coerce.number({ message: "Enter a number" }).int().min(1, "At least 1").max(31, "At most 31"),
  coolingOffHours: z.coerce.number({ message: "Enter a number" }).int().min(0, "Zero or more").max(720),
  emergencyFloor: naira("a floor"),
  requireFunding: z.boolean(),
  counsellingName: z.string().trim().max(120),
});
export type PolicyValues = z.infer<typeof policySchema>;

export const resolveSchema = z.object({
  outcome: z.enum(["paid", "failed"], { message: "Choose what happened" }),
  note: z.string().trim().min(5, "Write a short note for the record").max(500),
  evidence: z.string().trim().max(300).optional(),
});
export type ResolveValues = z.infer<typeof resolveSchema>;
