import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertCircle, ArrowDown, Feather, LockKeyhole, PenTool } from "lucide-react";
import { toast } from "sonner";

import { listPortraits, transformPortrait } from "@/lib/nanquim.functions";
import type { NanquimPortrait } from "@/lib/nanquim.types";
import { preparePhotoForUpload, validatePhotoFile } from "@/lib/photo-files";
import { ProcessingCard, ResultCard, type ProcessingPhoto } from "./result-card";
import { UploadPanel, type LocalPhoto } from "./upload-panel";

const OWNER_KEY = "nanquim-owner-token";
const MAX_BATCH = 3;

function createOwnerToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function Studio() {
  const queryClient = useQueryClient();
  const transform = useServerFn(transformPortrait);
  const [ownerToken, setOwnerToken] = useState("");
  const [selected, setSelected] = useState<LocalPhoto[]>([]);
  const [processing, setProcessing] = useState<ProcessingPhoto[]>([]);

  useEffect(() => {
    try {
      const existing = localStorage.getItem(OWNER_KEY);
      const token = existing && /^[a-f0-9]{64}$/.test(existing) ? existing : createOwnerToken();
      localStorage.setItem(OWNER_KEY, token);
      setOwnerToken(token);
    } catch {
      setOwnerToken(createOwnerToken());
    }
  }, []);

  const portraitsQuery = useQuery({
    queryKey: ["nanquim-portraits", ownerToken],
    queryFn: () => listPortraits({ data: { ownerToken } }),
    enabled: ownerToken.length === 64,
    staleTime: 60_000,
  });

  const transformation = useMutation({
    mutationFn: async (items: ProcessingPhoto[]) => {
      await Promise.all(
        items.map(async (item) => {
          try {
            const photo = await preparePhotoForUpload(item.file);
            const formData = new FormData();
            formData.set("ownerToken", ownerToken);
            formData.set("photo", photo);
            const result = await transform({ data: formData });

            queryClient.setQueryData<NanquimPortrait[]>(
              ["nanquim-portraits", ownerToken],
              (current) => [
                result,
                ...(current ?? []).filter((portrait) => portrait.id !== result.id),
              ],
            );
            setProcessing((current) => current.filter((photoItem) => photoItem.id !== item.id));
            URL.revokeObjectURL(item.preview);

            if (result.status === "completed") {
              toast.success("Silhueta pronta, com dicas personalizadas.");
            } else {
              toast.error(result.errorMessage ?? "Não foi possível concluir a foto.");
            }
          } catch (error) {
            const message =
              error instanceof Error && error.message
                ? "A conexão foi interrompida. Você pode tentar novamente sem escolher a foto de novo."
                : "A conexão foi interrompida. Você pode tentar novamente sem escolher a foto de novo.";
            setProcessing((current) =>
              current.map((photoItem) =>
                photoItem.id === item.id ? { ...photoItem, state: "error", message } : photoItem,
              ),
            );
          }
        }),
      );
    },
  });

  function addPhotos(files: File[]) {
    const available = Math.max(0, MAX_BATCH - selected.length);
    if (available === 0) {
      toast.info("Você pode enviar até 3 fotos por vez.");
      return;
    }

    const accepted: LocalPhoto[] = [];
    for (const file of files.slice(0, available)) {
      const error = validatePhotoFile(file);
      if (error) {
        toast.error(error);
        continue;
      }
      accepted.push({ id: crypto.randomUUID(), file, preview: URL.createObjectURL(file) });
    }
    if (files.length > available) toast.info("Foram adicionadas apenas as 3 primeiras fotos.");
    setSelected((current) => [...current, ...accepted]);
  }

  function removeSelected(id: string) {
    setSelected((current) => {
      const removed = current.find((item) => item.id === id);
      if (removed) URL.revokeObjectURL(removed.preview);
      return current.filter((item) => item.id !== id);
    });
  }

  function startTransformation() {
    if (!ownerToken || selected.length === 0 || transformation.isPending) return;
    const batch: ProcessingPhoto[] = selected.map((item) => ({ ...item, state: "processing" }));
    setProcessing((current) => [...batch, ...current]);
    setSelected([]);
    transformation.mutate(batch);
  }

  function retry(item: ProcessingPhoto) {
    setProcessing((current) =>
      current.map((photoItem) =>
        photoItem.id === item.id
          ? {
              id: photoItem.id,
              file: photoItem.file,
              preview: photoItem.preview,
              state: "processing",
            }
          : photoItem,
      ),
    );
    transformation.mutate([{ ...item, state: "processing" }]);
  }

  function dismissProcessing(id: string) {
    const item = processing.find((photo) => photo.id === id);
    if (item) URL.revokeObjectURL(item.preview);
    setProcessing((current) => current.filter((photo) => photo.id !== id));
  }

  const portraits = portraitsQuery.data ?? [];
  const hasCollection = processing.length > 0 || portraits.length > 0;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-foreground/12">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8 lg:px-12">
          <a href="#" className="flex items-center gap-3" aria-label="Nanquim, início">
            <span className="grid size-9 place-items-center bg-primary text-primary-foreground">
              <PenTool className="size-4" strokeWidth={1.7} />
            </span>
            <span>
              <span className="block text-sm font-extrabold tracking-[0.22em]">NANQUIM</span>
              <span className="block text-[9px] tracking-[0.16em] text-muted-foreground uppercase">
                Estúdio de contorno
              </span>
            </span>
          </a>
          <div className="hidden items-center gap-2 text-[10px] font-semibold tracking-[0.14em] text-muted-foreground uppercase sm:flex">
            <Feather className="size-3.5 text-accent" /> IA + olhar artístico
          </div>
        </div>
      </header>

      <main>
        <section className="relative mx-auto max-w-7xl px-5 pt-16 pb-12 sm:px-8 sm:pt-24 sm:pb-16 lg:px-12">
          <div className="pointer-events-none absolute top-12 right-8 hidden font-display text-[12rem] leading-none text-foreground/[0.035] select-none lg:block">
            N
          </div>
          <div className="relative max-w-4xl">
            <div className="mb-6 flex items-center gap-3">
              <span className="h-px w-10 bg-accent" />
              <p className="text-[10px] font-bold tracking-[0.24em] text-accent uppercase">
                Fotografia em sua forma essencial
              </p>
            </div>
            <h1 className="font-display text-[clamp(3.6rem,8vw,7.6rem)] leading-[0.86] tracking-[-0.035em] text-balance">
              Sua foto,
              <br />
              reduzida ao <em className="text-accent">essencial.</em>
            </h1>
            <div className="mt-8 grid max-w-3xl gap-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
              <p className="max-w-xl text-sm leading-7 text-muted-foreground sm:text-base">
                Transforme imagens em silhuetas cheias de nanquim e receba, ao lado de cada
                resultado, dicas de contorno pensadas para os detalhes daquela foto.
              </p>
              <a
                href="#criar"
                className="hidden size-14 place-items-center rounded-full border border-foreground/25 transition-colors hover:border-accent hover:text-accent sm:grid"
                aria-label="Ir para envio de fotos"
              >
                <ArrowDown className="size-4" />
              </a>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-12">
          <UploadPanel
            selected={selected}
            isPending={transformation.isPending}
            onAdd={addPhotos}
            onRemove={removeSelected}
            onSubmit={startTransformation}
          />
        </div>

        <section className="mx-auto max-w-7xl px-5 pt-20 sm:px-8 sm:pt-28 lg:px-12">
          {hasCollection ? (
            <>
              <div className="mb-7 flex items-end justify-between gap-4 border-b border-foreground/20 pb-5">
                <div>
                  <p className="text-[10px] font-semibold tracking-[0.22em] text-accent uppercase">
                    Traço por traço
                  </p>
                  <h2 className="mt-2 font-display text-4xl sm:text-5xl">Sua coleção</h2>
                </div>
                <p className="text-xs text-muted-foreground">
                  {portraits.length + processing.length}{" "}
                  {portraits.length + processing.length === 1 ? "foto" : "fotos"}
                </p>
              </div>
              <div className="space-y-8">
                {processing.map((item) => (
                  <ProcessingCard
                    key={item.id}
                    item={item}
                    onRetry={retry}
                    onDismiss={dismissProcessing}
                  />
                ))}
                {portraits.map((portrait, index) => (
                  <ResultCard key={portrait.id} portrait={portrait} priority={index === 0} />
                ))}
              </div>
            </>
          ) : (
            <div className="grid border-y border-foreground/15 py-8 sm:grid-cols-3 sm:py-10">
              {[
                [
                  "Contraste que importa",
                  "Entenda onde pessoa, roupa e fundo se confundem na sua imagem.",
                ],
                [
                  "Traço com intenção",
                  "Saiba onde reforçar, interromper ou desenhar o contorno à mão.",
                ],
                [
                  "Resultado lado a lado",
                  "Compare original e nanquim sem separar as dicas do desenho.",
                ],
              ].map(([title, description], index) => (
                <div
                  key={title}
                  className={`py-5 sm:px-7 ${index > 0 ? "border-t border-border sm:border-t-0 sm:border-l" : ""}`}
                >
                  <span className="font-display text-xl text-accent">0{index + 1}</span>
                  <h3 className="mt-3 font-display text-2xl">{title}</h3>
                  <p className="mt-2 text-xs leading-5 text-muted-foreground">{description}</p>
                </div>
              ))}
            </div>
          )}

          {portraitsQuery.isError && (
            <div className="mt-6 flex flex-wrap items-center gap-3 border border-destructive/30 bg-destructive/5 p-4 text-sm">
              <AlertCircle className="size-4 text-destructive" />
              <span>Não foi possível carregar seu histórico.</span>
              <button
                type="button"
                onClick={() => void portraitsQuery.refetch()}
                className="font-semibold underline"
              >
                Tentar novamente
              </button>
            </div>
          )}
        </section>
      </main>

      <footer className="mx-auto mt-24 flex max-w-7xl flex-wrap items-center justify-between gap-4 border-t border-foreground/15 px-5 py-8 sm:px-8 lg:px-12">
        <p className="font-display text-xl italic">Memórias em preto e papel.</p>
        <p className="flex items-center gap-2 text-[10px] tracking-wide text-muted-foreground uppercase">
          <LockKeyhole className="size-3.5" /> Histórico privado neste navegador
        </p>
      </footer>
    </div>
  );
}
