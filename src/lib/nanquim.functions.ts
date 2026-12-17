import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { ACCEPTED_PHOTO_TYPES, MAX_PHOTO_BYTES, ownerTokenSchema } from "./nanquim.schemas";
import type { NanquimPortrait } from "./nanquim.types";

const photoSchema = z
  .custom<File>(
    (value) => typeof File !== "undefined" && value instanceof File,
    "Envie uma foto válida.",
  )
  .refine(
    (file) => ACCEPTED_PHOTO_TYPES.includes(file.type as (typeof ACCEPTED_PHOTO_TYPES)[number]),
    "Use uma imagem JPG, PNG ou WebP.",
  )
  .refine((file) => file.size > 0, "A foto está vazia.")
  .refine((file) => file.size <= MAX_PHOTO_BYTES, "A foto deve ter no máximo 8 MB.");

const uploadSchema = z.object({
  ownerToken: ownerTokenSchema,
  photo: photoSchema,
});

export const transformPortrait = createServerFn({ method: "POST" })
  .inputValidator((input) => {
    if (!(input instanceof FormData)) {
      throw new Error("Envie a foto em um formulário válido.");
    }

    return uploadSchema.parse({
      ownerToken: input.get("ownerToken"),
      photo: input.get("photo"),
    });
  })
  .handler(async ({ data }): Promise<NanquimPortrait> => {
    const { processPortrait } = await import("./nanquim.server");
    return processPortrait(data.photo, data.ownerToken);
  });

export const listPortraits = createServerFn({ method: "GET" })
  .inputValidator((input) => z.object({ ownerToken: ownerTokenSchema }).parse(input))
  .handler(async ({ data }): Promise<NanquimPortrait[]> => {
    const { listOwnerPortraits } = await import("./nanquim.server");
    return listOwnerPortraits(data.ownerToken);
  });
