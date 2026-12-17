import { z } from "zod";

export const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
export const ACCEPTED_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export const ownerTokenSchema = z
  .string()
  .regex(/^[a-f0-9]{64}$/, "Sessão local inválida. Recarregue a página e tente novamente.");

export const contourTipSchema = z
  .object({
    title: z.string().trim().min(3).max(100),
    guidance: z.string().trim().min(20).max(700),
    reason: z.string().trim().min(12).max(500),
  })
  .strict();

export const photoAdviceSchema = z
  .object({
    visual_summary: z.string().trim().min(30).max(1400),
    tips: z.array(contourTipSchema).min(3).max(5),
    image_prompt_notes: z.string().trim().min(20).max(2400),
  })
  .strict();

export type PhotoAdvice = z.infer<typeof photoAdviceSchema>;
