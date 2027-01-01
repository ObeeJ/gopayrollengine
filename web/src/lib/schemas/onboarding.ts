import { z } from "zod";
import { normalizeNgPhone } from "@/lib/format";
import { newPassword } from "./auth";

// These mirror the Go API (EmployerUserService.SignUp, BusinessDetails.clean).
export const signUpSchema = z.object({
  businessName: z.string().trim().min(2, "Enter your business name").max(120, "That name is too long"),
  email: z.string().trim().min(1, "Enter your email").pipe(z.email("Enter a valid email address")),
  password: newPassword,
});
export type SignUpValues = z.infer<typeof signUpSchema>;

export const REGISTRATION = [
  { value: "company", label: "Limited company (RC number)" },
  { value: "business_name", label: "Business name (BN number)" },
  { value: "organisation", label: "NGO, church, school or association (IT number)" },
  { value: "not_registered", label: "Not registered with CAC yet" },
];

export const onboardingSchema = z
  .object({
    legalName: z.string().trim().min(2, "Enter the business name").max(200, "That name is too long"),
    registrationType: z.string().refine((v) => REGISTRATION.some((r) => r.value === v), "Choose one"),
    registrationNumber: z.string().trim(),
    address: z.string().trim().min(5, "Enter the full address").max(300, "That address is too long"),
    ownerName: z.string().trim().min(3, "Enter the owner's full name").max(120, "That name is too long"),
    ownerPhone: z.string().trim().refine((v) => normalizeNgPhone(v) !== null, "Use a Nigerian number like 08123678973"),
  })
  .refine((v) => v.registrationType === "not_registered" || /^(RC|BN|IT)?\d{3,10}$/i.test(v.registrationNumber.replace(/[\s/-]/g, "")), {
    path: ["registrationNumber"],
    message: "Enter the number on your CAC certificate, like RC1234567",
  });
export type OnboardingValues = z.infer<typeof onboardingSchema>;
