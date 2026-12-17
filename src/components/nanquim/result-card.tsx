import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  Download,
  LoaderCircle,
  RotateCcw,
  X,
} from "lucide-react";

import { buildDownloadName, deliverFile, extensionFromUrl } from "@/lib/file-download";
import type { NanquimPortrait } from "@/lib/nanquim.types";
import type { LocalPhoto } from "./upload-panel";

const dateFormatter = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function ResultCard({
  portrait,
  priority = false,
}: {
  portrait: NanquimPortrait;
  priority?: boolean;
}) {
  const [showOriginal, setShowOriginal] = useState(false);
  const isComplete = portrait.status === "completed" && portrait.resultUrl;
  const imageUrl = showOriginal || !isComplete ? portrait.originalUrl : portrait.resultUrl;

  // The signed storage URL is cross-origin, so the file is fetched to a blob ahead of
  // the click; the button then hands it over synchronously and iOS keeps user activation.
  const blobCache = useRef(new Map<string, Blob>());
  const [blob, setBlob] = useState<Blob | null>(null);
  const [fetchFailed, setFetchFailed] = useState(false);

  useEffect(() => {
    if (!isComplete || !imageUrl) {
      setBlob(null);
      setFetchFailed(false);
      return;
    }

    const cached = blobCache.current.get(imageUrl);
    if (cached) {
      setBlob(cached);
      setFetchFailed(false);
      return;
    }

    let active = true;
    setBlob(null);
    setFetchFailed(false);

    fetch(imageUrl)
      .then((response) => {
        if (!response.ok) throw new Error("Não foi possível preparar o arquivo.");
        return response.blob();
      })
      .then((value) => {
        blobCache.current.set(imageUrl, value);
        if (active) setBlob(value);
      })
      .catch(() => {
        if (active) setFetchFailed(true);
      });

    return () => {
      active = false;
    };
  }, [imageUrl, isComplete]);

  const extension = extensionFromUrl(imageUrl ?? "", showOriginal ? "jpg" : "png");
  const filename = buildDownloadName(
    portrait.originalName,
    showOriginal ? "original" : "nanquim",
    extension,
  );

  return (
    <article className="overflow-hidden border border-foreground/15 bg-card shadow-paper">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-7">
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <h3 className="max-w-64 truncate text-sm font-semibold sm:max-w-md">
              {portrait.originalName}
            </h3>
            {portrait.status === "completed" && (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-[0.14em] text-accent uppercase">
                <Check className="size-3" /> Concluído
              </span>
            )}
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {dateFormatter.format(new Date(portrait.createdAt))}
          </p>
        </div>

        {isComplete && (
          <div className="flex flex-wrap items-center gap-4">
            {fetchFailed ? (
              <a
                href={imageUrl ?? undefined}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 border-b border-foreground pb-1 text-[11px] font-semibold tracking-[0.12em] uppercase transition-colors hover:text-accent"
              >
                Abrir em nova aba <ArrowUpRight className="size-3.5" />
              </a>
            ) : (
              <button
                type="button"
                disabled={!blob}
                onClick={() => {
                  if (blob) deliverFile(blob, filename);
                }}
                className="inline-flex items-center gap-2 bg-primary px-4 py-2.5 text-[11px] font-semibold tracking-[0.12em] text-primary-foreground uppercase transition-colors hover:bg-primary/90 disabled:cursor-wait disabled:opacity-45"
              >
                {blob ? (
                  <Download className="size-3.5" />
                ) : (
                  <LoaderCircle className="size-3.5 animate-spin" />
                )}
                {blob ? `Baixar ${showOriginal ? "original" : "nanquim"}` : "Preparando download…"}
              </button>
            )}
            <a
              href={portrait.resultUrl ?? undefined}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 border-b border-foreground pb-1 text-[11px] font-semibold tracking-[0.12em] uppercase transition-colors hover:text-accent"
            >
              Abrir PNG <ArrowUpRight className="size-3.5" />
            </a>
          </div>
        )}
      </header>

      <div className="grid lg:grid-cols-[minmax(0,1.05fr)_minmax(340px,0.95fr)]">
        <div className="border-b border-border bg-secondary/45 p-4 sm:p-7 lg:border-r lg:border-b-0">
          {isComplete && (
            <div
              className="mb-4 inline-flex border border-border bg-card p-1"
              aria-label="Comparar imagem"
            >
              <button
                type="button"
                aria-pressed={!showOriginal}
                onClick={() => setShowOriginal(false)}
                className={`px-4 py-2 text-[11px] font-semibold tracking-wide uppercase transition-colors ${
                  !showOriginal
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Nanquim
              </button>
              <button
                type="button"
                aria-pressed={showOriginal}
                onClick={() => setShowOriginal(true)}
                className={`px-4 py-2 text-[11px] font-semibold tracking-wide uppercase transition-colors ${
                  showOriginal
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Original
              </button>
            </div>
          )}
          <div className="paper-texture flex aspect-[4/5] items-center justify-center overflow-hidden border border-border">
            {imageUrl ? (
              <img
                src={imageUrl}
                alt={
                  showOriginal
                    ? `Foto original ${portrait.originalName}`
                    : `Silhueta em nanquim de ${portrait.originalName}`
                }
                className="size-full object-contain"
                loading={priority ? "eager" : "lazy"}
                fetchPriority={priority ? "high" : "auto"}
              />
            ) : (
              <LoaderCircle className="size-7 animate-spin text-muted-foreground" />
            )}
          </div>
        </div>

        <div className="p-5 sm:p-7">
          {portrait.status === "completed" ? (
            <>
              <p className="text-[10px] font-semibold tracking-[0.2em] text-accent uppercase">
                Leitura desta foto
              </p>
              <p className="mt-3 font-display text-2xl leading-8 text-foreground">
                {portrait.visualSummary}
              </p>
              <div className="my-6 h-px bg-border" />
              <p className="text-[10px] font-semibold tracking-[0.2em] text-muted-foreground uppercase">
                Dicas para o seu contorno
              </p>
              <ol className="mt-5 space-y-5">
                {portrait.tips.map((tip, index) => (
                  <li
                    key={`${portrait.id}-${index}`}
                    className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-3"
                  >
                    <span className="font-display text-lg text-accent">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div>
                      <h4 className="text-sm font-bold leading-5">{tip.title}</h4>
                      <p className="mt-1.5 text-xs leading-5 text-foreground/80">{tip.guidance}</p>
                      <p className="mt-1.5 text-[11px] leading-5 text-muted-foreground">
                        <span className="font-semibold">Por quê:</span> {tip.reason}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </>
          ) : portrait.status === "failed" ? (
            <div className="flex h-full min-h-56 flex-col items-start justify-center">
              <AlertCircle className="size-6 text-destructive" strokeWidth={1.6} />
              <h4 className="mt-4 font-display text-3xl">O traço não ficou pronto</h4>
              <p className="mt-3 max-w-sm text-sm leading-6 text-muted-foreground">
                {portrait.errorMessage ?? "Tente enviar a foto novamente."}
              </p>
              <a
                href="#criar"
                className="mt-6 border-b border-foreground pb-1 text-xs font-semibold uppercase"
              >
                Enviar outra vez
              </a>
            </div>
          ) : (
            <div className="flex h-full min-h-56 flex-col justify-center">
              <LoaderCircle className="size-6 animate-spin text-accent" />
              <h4 className="mt-4 font-display text-3xl">A foto está sendo desenhada</h4>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                As dicas personalizadas aparecem aqui assim que a análise terminar.
              </p>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

export type ProcessingPhoto = LocalPhoto & {
  state: "processing" | "error";
  message?: string;
};

export function ProcessingCard({
  item,
  onRetry,
  onDismiss,
}: {
  item: ProcessingPhoto;
  onRetry: (item: ProcessingPhoto) => void;
  onDismiss: (id: string) => void;
}) {
  return (
    <article className="grid overflow-hidden border border-foreground/15 bg-card shadow-paper md:grid-cols-[minmax(0,1fr)_minmax(300px,0.8fr)]">
      <div className="bg-secondary/45 p-5 sm:p-7">
        <div className="flex aspect-[4/5] items-center justify-center overflow-hidden border border-border bg-card">
          <img
            src={item.preview}
            alt={`Foto enviada ${item.file.name}`}
            className="size-full object-contain"
          />
        </div>
      </div>
      <div className="flex flex-col justify-center border-t border-border p-7 md:border-t-0 md:border-l">
        {item.state === "processing" ? (
          <>
            <LoaderCircle className="size-6 animate-spin text-accent" />
            <p className="mt-5 text-[10px] font-semibold tracking-[0.2em] text-muted-foreground uppercase">
              Análise + desenho
            </p>
            <h3 className="mt-3 font-display text-4xl leading-none">
              Lendo a luz.
              <br />
              Desenhando a forma.
            </h3>
            <p className="mt-5 max-w-sm text-sm leading-6 text-muted-foreground">
              Estamos criando a silhueta e observando os contornos que merecem atenção nesta foto.
            </p>
            <p className="mt-6 truncate text-xs font-semibold">{item.file.name}</p>
          </>
        ) : (
          <>
            <AlertCircle className="size-6 text-destructive" />
            <h3 className="mt-4 font-display text-3xl">Não foi possível terminar</h3>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">{item.message}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onRetry(item)}
                className="inline-flex items-center gap-2 bg-primary px-4 py-3 text-xs font-semibold text-primary-foreground"
              >
                <RotateCcw className="size-3.5" /> Tentar novamente
              </button>
              <button
                type="button"
                onClick={() => onDismiss(item.id)}
                className="inline-flex items-center gap-2 border border-border px-4 py-3 text-xs font-semibold"
              >
                <X className="size-3.5" /> Dispensar
              </button>
            </div>
          </>
        )}
      </div>
    </article>
  );
}
