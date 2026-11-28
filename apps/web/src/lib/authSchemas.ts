import { z } from "zod";

export const EmailSchema = z.email().max(200).transform((e) => e.trim().toLowerCase());
export const PasswordSchema = z.string().min(8, "Use at least 8 characters").max(200);

export const SignupSchema = z.object({
  email: EmailSchema,
  password: PasswordSchema,
  inviteCode: z.string().max(200).optional(),
});

export const LoginSchema = z.object({
  email: EmailSchema,
  password: z.string().max(200),
});
