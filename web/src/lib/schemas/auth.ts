import { z } from "zod";

export const signInSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Enter your email")
    .pipe(z.email("Enter a valid email address")),
  password: z.string().min(1, "Enter your password"),
});

export type SignInValues = z.infer<typeof signInSchema>;

export type LoginResponse = {
  token: string;
  expires_in: string;
  org_id: string;
  user_id: string;
  role: string;
  must_change_password: boolean;
};

// Mirrors the Go API's validate.Password: at least 12 characters, at most 72
// BYTES (bcrypt's limit — emoji and accents take more than one byte).
const byteLength = (s: string) => new TextEncoder().encode(s).length;

export const newPassword = z
  .string()
  .min(12, "Use at least 12 characters")
  .refine((v) => byteLength(v) <= 72, "That password is too long (72 bytes at most)");

export const setPasswordSchema = z
  .object({
    current: z.string().min(1, "Enter the temporary password you were given"),
    next: newPassword,
    confirm: z.string().min(1, "Type the new password again"),
  })
  .refine((v) => v.next === v.confirm, {
    path: ["confirm"],
    message: "The two new passwords do not match.",
  })
  .refine((v) => v.next !== v.current, {
    path: ["next"],
    message: "Your new password must be different from the temporary one.",
  });

export type SetPasswordValues = z.infer<typeof setPasswordSchema>;

export type ChangePasswordResponse = { message: string; token?: string };
