import { z } from "zod";

export const EmailSchema = z.email().max(200).transform((e) => e.trim().toLowerCase());
export const PasswordSchema = z.string().min(8, "Use at least 8 characters").max(200);

export const SignupSchema = z.object({
  email: EmailSchema,
  password: PasswordSchema,
  inviteCode: z.string().max(200).optional(),
  /** Explicit consent to the privacy notice and processing of health data (DPDP). */
  consent: z.literal(true, { error: "Please agree to the privacy notice to continue." }),
});

/** Bump when the privacy notice changes materially; users re-consent. */
export const CONSENT_VERSION = "2026-11-29";

export const LoginSchema = z.object({
  email: EmailSchema,
  password: z.string().max(200),
});
