import { z } from "zod";
import { normalizeNgPhone } from "@/lib/format";
import { staffSchema } from "./staff";

// Editing: the API masks email/phone/bank/account, so those start blank and are
// only sent when the person types a replacement. Anything typed is still validated.
const blankOr = <T extends z.ZodType<string>>(s: T) => z.union([z.literal(""), s]);

export const staffEditSchema = z.object({
  firstName: staffSchema.shape.firstName,
  lastName: staffSchema.shape.lastName,
  email: z.string().trim().refine((v) => v === "" || z.email().safeParse(v).success, "Enter a valid email address"),
  phone: blankOr(z.string().trim().refine((v) => normalizeNgPhone(v) !== null, "Use a Nigerian number like 08123678973")),
  bankCode: z.string(),
  accountNumber: blankOr(z.string().trim().regex(/^\d{10}$/, "Account number must be 10 digits")),
  wageType: z.enum(["salaried", "hourly"]),
  amount: z.string(),
});
export type StaffEditValues = z.infer<typeof staffEditSchema>;
