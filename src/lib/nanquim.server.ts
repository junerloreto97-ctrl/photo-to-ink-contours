import { editImage, GatewayError, streamResponse } from "@lovable.dev/ai-gateway";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { photoAdviceSchema, type PhotoAdvice } from "./nanquim.schemas";
import type { ContourTip, NanquimPortrait, PortraitStatus } from "./nanquim.types";

const BUCKET = "nanquim-portraits";
const SIGNED_URL_SECONDS = 60 * 60;

const extensionByType: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

type PortraitRecord = {
  id: string;
  original_name: string;
  original_path: string;
  result_path: string | null;
  status: string;
  visual_summary: string | null;
  tips: unknown;
  error_message: string | null;
  created_at: string;
};

async function ownerHash(ownerToken: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ownerToken));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function analyzePhoto(photo: File): Promise<PhotoAdvice> {
  const base64 = Buffer.from(await photo.arrayBuffer()).toString("base64");
  const dataUrl = `data:${photo.type};base64,${base64}`;
  const stream = await streamResponse({
    model: "openai/gpt-6-astra",
    reasoning: { effort: "low" },
    max_output_tokens: 1800,
    input: [
      {
        role: "user",
        content: [
          {
            type: "input_text",
            text: `Analise ESTA foto especificamente para orientar uma transformação em silhueta cheia de nanquim. Observe os elementos realmente visíveis: pessoas ou objetos, enquadramento, contrastes, luz, sombras, sobreposições, texturas, cabelo, mãos, roupas e interferências do fundo.

Responda em português brasileiro, com linguagem clara para uma pessoa sem experiência técnica. Entregue de 3 a 5 dicas práticas e diferentes entre si. Cada dica precisa citar uma região ou característica concreta desta foto, explicar como ajustar o contorno e por que isso importa. Não use conselhos genéricos que serviriam para qualquer imagem. Não presuma detalhes que não consegue ver. Seja conciso: visual_summary com no máximo 70 palavras; cada guidance e reason com no máximo 45 palavras.

O campo image_prompt_notes deve estar em inglês, ter no máximo 120 palavras e resumir somente as características visuais essenciais para preservar a composição e resolver os contornos em uma edição de imagem. Não inclua instruções que mudem a pose, a identidade ou o número de pessoas.`,
          },
          { type: "input_image", image_url: dataUrl, detail: "high" },
        ],
      },
    ],
    text: {
      format: {
        type: "json_schema",
        name: "personalized_contour_advice",
        strict: true,
        schema: {
          type: "object",
          additionalProperties: false,
          required: ["visual_summary", "tips", "image_prompt_notes"],
          properties: {
            visual_summary: { type: "string" },
            image_prompt_notes: { type: "string" },
            tips: {
              type: "array",
              minItems: 3,
              maxItems: 5,
              items: {
                type: "object",
                additionalProperties: false,
                required: ["title", "guidance", "reason"],
                properties: {
                  title: { type: "string" },
                  guidance: { type: "string" },
                  reason: { type: "string" },
                },
              },
            },
          },
        },
      },
    },
  });

  let output = "";
  let completed = false;
  for await (const event of stream) {
    if (event.type === "response.output_text.delta") output += event.delta;
    if (event.type === "response.completed") completed = true;
  }

  if (!completed || !output.trim()) throw new Error("A análise visual não retornou conteúdo.");
  const parsedJson: unknown = JSON.parse(output);
  return photoAdviceSchema.parse(parsedJson);
}

function nanquimPrompt(advice: PhotoAdvice): string {
  return `Edit the supplied photograph into a faithful, full-body or full-composition solid India ink silhouette. Keep exactly the same visible people or subjects, their number, identities, body proportions, pose, gestures, facial profiles, clothing outline, accessories and framing. Do not reposition or beautify anyone.

Fill every visible part of the subjects with rich, solid, slightly organic black nanquim ink, including skin, hair, hands, clothes and footwear. Preserve only genuine narrow negative-space gaps that already exist between limbs, bodies or objects. Keep outer contours expressive and hand-inked, with subtly varied thickness and restrained dry-brush edge texture. The subjects must remain recognizable by their outer silhouette alone.

Completely remove and replace the whole background with clean, plain warm ivory paper: no room, wall, floor, horizon, furniture, outlets, decorations, cast shadows, text, border or extra objects. Flat two-color artwork only: black ink and ivory paper, no grayscale shading, no gradients and no color. Preserve the source aspect ratio.

Specific visual details and contour priorities from this photograph: ${advice.image_prompt_notes}`;
}

async function saveGeneratedImage(response: Awaited<ReturnType<typeof editImage>>, path: string) {
  const image = response.data?.[0];
  if (!image) throw new Error("A geração não retornou uma imagem.");

  if (image.b64_json) {
    const bytes = Buffer.from(image.b64_json, "base64");
    const { error } = await supabaseAdmin.storage.from(BUCKET).upload(path, bytes, {
      contentType: `image/${response.output_format ?? "png"}`,
      upsert: false,
    });
    if (error) throw error;
    return;
  }

  if (image.url) {
    const download = await fetch(image.url);
    if (!download.ok) throw new Error("Não foi possível recuperar a imagem gerada.");
    const blob = await download.blob();
    const { error } = await supabaseAdmin.storage.from(BUCKET).upload(path, blob, {
      contentType: blob.type || "image/png",
      upsert: false,
    });
    if (error) throw error;
    return;
  }

  throw new Error("A geração retornou uma imagem vazia.");
}

function normalizeStatus(status: string): PortraitStatus {
  if (status === "completed") return "completed";
  if (status === "failed") return "failed";
  return "processing";
}

function storedTips(value: unknown): ContourTip[] {
  const parsed = photoAdviceSchema.shape.tips.safeParse(value);
  return parsed.success ? parsed.data : [];
}

async function toDtos(records: PortraitRecord[]): Promise<NanquimPortrait[]> {
  if (records.length === 0) return [];
  const paths = records.flatMap((record) =>
    record.result_path ? [record.original_path, record.result_path] : [record.original_path],
  );
  const { data, error } = await supabaseAdmin.storage
    .from(BUCKET)
    .createSignedUrls(paths, SIGNED_URL_SECONDS);
  if (error) throw error;

  const urls = new Map<string, string>();
  for (const item of data) {
    if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
  }

  return records.map((record) => {
    const originalUrl = urls.get(record.original_path);
    if (!originalUrl) throw new Error("Não foi possível abrir uma foto do histórico.");
    return {
      id: record.id,
      originalName: record.original_name,
      originalUrl,
      resultUrl: record.result_path ? (urls.get(record.result_path) ?? null) : null,
      status: normalizeStatus(record.status),
      visualSummary: record.visual_summary,
      tips: storedTips(record.tips),
      errorMessage: record.error_message,
      createdAt: record.created_at,
    };
  });
}

function friendlyFailure(error: unknown): string {
  if (error instanceof SyntaxError) {
    return "A análise não conseguiu organizar as dicas desta foto. Tente enviá-la novamente.";
  }
  if (error instanceof GatewayError) {
    if (error.code === "request_rejected") {
      return "A IA não conseguiu ler esta imagem. Tente uma foto nítida em JPG, PNG ou WebP.";
    }
    return "A IA não concluiu esta transformação. Aguarde um pouco e tente novamente.";
  }
  return "Não foi possível concluir esta silhueta. Tente enviar a foto novamente.";
}

function logFailure(error: unknown, portraitId: string) {
  if (error instanceof GatewayError) {
    console.error("Falha no AI Gateway", {
      portraitId,
      code: error.code,
      httpStatus: error.httpStatus,
      outcome: error.outcome,
      ids: error.ids,
    });
    return;
  }
  console.error("Falha ao transformar foto", { portraitId, error });
}

export async function processPortrait(photo: File, ownerToken: string): Promise<NanquimPortrait> {
  const hash = await ownerHash(ownerToken);
  const id = crypto.randomUUID();
  const extension = extensionByType[photo.type] ?? "jpg";
  const originalPath = `${hash}/${id}/original.${extension}`;
  const resultPath = `${hash}/${id}/nanquim.png`;
  const originalName = (photo.name || "foto").replace(/[\r\n]/g, "").slice(0, 160);

  const { error: uploadError } = await supabaseAdmin.storage
    .from(BUCKET)
    .upload(originalPath, photo, { contentType: photo.type, upsert: false });
  if (uploadError) throw new Error("Não foi possível guardar a foto enviada.");

  const { error: insertError } = await supabaseAdmin.from("nanquim_portraits").insert({
    id,
    owner_hash: hash,
    original_name: originalName,
    original_path: originalPath,
    status: "processing",
  });
  if (insertError) {
    await supabaseAdmin.storage.from(BUCKET).remove([originalPath]);
    throw new Error("Não foi possível iniciar a transformação.");
  }

  let record: PortraitRecord = {
    id,
    original_name: originalName,
    original_path: originalPath,
    result_path: null,
    status: "processing",
    visual_summary: null,
    tips: [],
    error_message: null,
    created_at: new Date().toISOString(),
  };

  try {
    const advice = await analyzePhoto(photo);
    const generated = await editImage({
      model: "openai/gpt-image-2.5-sunburst",
      image: photo,
      prompt: nanquimPrompt(advice),
      size: "auto",
      output_format: "png",
      background: "opaque",
      n: 1,
    });
    await saveGeneratedImage(generated, resultPath);

    const { error: updateError } = await supabaseAdmin
      .from("nanquim_portraits")
      .update({
        result_path: resultPath,
        status: "completed",
        visual_summary: advice.visual_summary,
        tips: advice.tips,
        error_message: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("owner_hash", hash);
    if (updateError) throw updateError;

    record = {
      ...record,
      result_path: resultPath,
      status: "completed",
      visual_summary: advice.visual_summary,
      tips: advice.tips,
    };
  } catch (error) {
    logFailure(error, id);
    const message = friendlyFailure(error);
    await supabaseAdmin
      .from("nanquim_portraits")
      .update({ status: "failed", error_message: message, updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("owner_hash", hash);
    record = { ...record, status: "failed", error_message: message };
  }

  const [dto] = await toDtos([record]);
  if (!dto) throw new Error("Não foi possível montar o resultado.");
  return dto;
}

export async function listOwnerPortraits(ownerToken: string): Promise<NanquimPortrait[]> {
  const hash = await ownerHash(ownerToken);
  const { data, error } = await supabaseAdmin
    .from("nanquim_portraits")
    .select(
      "id, original_name, original_path, result_path, status, visual_summary, tips, error_message, created_at",
    )
    .eq("owner_hash", hash)
    .order("created_at", { ascending: false })
    .limit(12);
  if (error) throw error;
  return toDtos(data);
}
