import { ACCEPTED_PHOTO_TYPES, MAX_PHOTO_BYTES } from "./nanquim.schemas";

export function validatePhotoFile(file: File): string | null {
  if (!ACCEPTED_PHOTO_TYPES.includes(file.type as (typeof ACCEPTED_PHOTO_TYPES)[number])) {
    return "Use uma imagem JPG, PNG ou WebP.";
  }
  if (file.size === 0) return "A foto está vazia.";
  if (file.size > MAX_PHOTO_BYTES) return `${file.name}: escolha uma foto de até 8 MB.`;
  return null;
}

function canvasToJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Não foi possível preparar a foto."))),
      "image/jpeg",
      quality,
    );
  });
}

export async function preparePhotoForUpload(file: File): Promise<File> {
  if (typeof createImageBitmap !== "function") return file;

  let bitmap: ImageBitmap | undefined;
  try {
    bitmap = await createImageBitmap(file);
    const longestEdge = Math.max(bitmap.width, bitmap.height);
    if (longestEdge <= 2048 && file.size <= 3 * 1024 * 1024) return file;

    const scale = Math.min(1, 2048 / longestEdge);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) return file;

    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    let blob = await canvasToJpeg(canvas, 0.9);
    if (blob.size > MAX_PHOTO_BYTES) blob = await canvasToJpeg(canvas, 0.78);
    if (blob.size > MAX_PHOTO_BYTES) {
      throw new Error("A foto continua muito grande. Reduza a resolução e tente novamente.");
    }

    const baseName = file.name.replace(/\.[^.]+$/, "") || "foto";
    return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
  } finally {
    bitmap?.close();
  }
}
