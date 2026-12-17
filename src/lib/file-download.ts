export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/**
 * Hands a ready blob to the visitor. Must be called synchronously from the click
 * handler: browsers drop user activation after an await, and Safari drops it fastest.
 * On touch devices the share sheet offers "Salvar em Arquivos".
 */
export function deliverFile(blob: Blob, filename: string): void {
  const file = new File([blob], filename, { type: blob.type });
  const isTouch = matchMedia("(pointer: coarse)").matches;

  if (isTouch && navigator.canShare?.({ files: [file] })) {
    navigator.share({ files: [file], title: filename }).catch((error: unknown) => {
      if ((error as DOMException)?.name !== "AbortError") downloadBlob(blob, filename);
    });
    return;
  }

  downloadBlob(blob, filename);
}

export function buildDownloadName(originalName: string, suffix: string, extension: string): string {
  const base = originalName
    .replace(/\.[^.]+$/, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .slice(0, 60)
    .replace(/^-+|-+$/g, "")
    .toLowerCase();

  return base ? `${base}-${suffix}.${extension}` : `${suffix}.${extension}`;
}

export function extensionFromUrl(url: string, fallback: string): string {
  try {
    const match = new URL(url).pathname.match(/\.([a-z0-9]{2,5})$/i);
    return match?.[1]?.toLowerCase() ?? fallback;
  } catch {
    return fallback;
  }
}
