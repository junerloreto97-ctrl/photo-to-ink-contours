import { useRef, useState } from "react";
import { ArrowUpRight, ImagePlus, LoaderCircle, ScanLine, Sparkles, X } from "lucide-react";

export type LocalPhoto = {
  id: string;
  file: File;
  preview: string;
};

type UploadPanelProps = {
  selected: LocalPhoto[];
  isPending: boolean;
  onAdd: (files: File[]) => void;
  onRemove: (id: string) => void;
  onSubmit: () => void;
};

export function UploadPanel({ selected, isPending, onAdd, onRemove, onSubmit }: UploadPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  return (
    <section id="criar" className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(280px,0.65fr)]">
      <div className="border border-foreground/15 bg-card p-4 shadow-paper sm:p-6">
        <div
          className={`relative flex min-h-72 flex-col items-center justify-center border border-dashed px-6 py-10 text-center transition-colors ${
            dragging ? "border-accent bg-accent/5" : "border-foreground/30 bg-secondary/45"
          }`}
          onDragEnter={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragOver={(event) => event.preventDefault()}
          onDragLeave={(event) => {
            if (event.currentTarget === event.target) setDragging(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            onAdd(Array.from(event.dataTransfer.files));
          }}
        >
          <input
            ref={inputRef}
            data-testid="photo-input"
            suppressHydrationWarning
            className="sr-only"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={(event) => {
              onAdd(Array.from(event.target.files ?? []));
              event.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="group flex w-full cursor-pointer flex-col items-center rounded-sm outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
            aria-label="Escolher fotos para transformar"
          >
            <span className="mb-6 grid size-14 place-items-center rounded-full border border-foreground/20 bg-card transition-transform group-hover:-rotate-6 group-hover:scale-105">
              <ImagePlus className="size-6 text-accent" strokeWidth={1.6} />
            </span>
            <span className="font-display text-3xl leading-tight text-foreground sm:text-4xl">
              Solte suas fotos aqui
            </span>
            <span className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">
              ou clique para escolher. Cada imagem recebe uma leitura visual e dicas só dela.
            </span>
            <span className="mt-6 inline-flex items-center gap-2 border-b border-foreground pb-1 text-xs font-semibold tracking-[0.16em] uppercase">
              Escolher fotos <ArrowUpRight className="size-3.5" />
            </span>
          </button>
          <p className="mt-8 text-[11px] tracking-wide text-muted-foreground">
            JPG, PNG ou WebP · até 8 MB · máximo de 3 por vez
          </p>
        </div>

        {selected.length > 0 && (
          <div className="mt-5 border-t border-border pt-5">
            <div className="grid gap-3 sm:grid-cols-3">
              {selected.map((item) => (
                <div
                  key={item.id}
                  className="group relative flex items-center gap-3 border border-border bg-secondary/35 p-2"
                >
                  <img
                    src={item.preview}
                    alt="Prévia da foto selecionada"
                    className="size-14 shrink-0 object-cover"
                  />
                  <div className="min-w-0 pr-6">
                    <p className="truncate text-xs font-semibold">{item.file.name}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">Pronta para desenhar</p>
                  </div>
                  <button
                    type="button"
                    className="absolute top-2 right-2 grid size-6 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    onClick={() => onRemove(item.id)}
                    aria-label={`Remover ${item.file.name}`}
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <button
          type="button"
          disabled={selected.length === 0 || isPending}
          onClick={onSubmit}
          className="mt-5 flex min-h-13 w-full items-center justify-center gap-3 bg-primary px-6 py-4 text-sm font-semibold text-primary-foreground transition-all hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-45"
        >
          {isPending ? (
            <LoaderCircle className="size-4 animate-spin" />
          ) : (
            <Sparkles className="size-4 text-accent" />
          )}
          {isPending ? "Desenhando suas fotos…" : "Criar silhuetas e receber dicas"}
        </button>
        <p className="mt-3 text-center text-[11px] leading-5 text-muted-foreground">
          O processamento pode levar cerca de um minuto por foto. Suas imagens ficam privadas.
        </p>
      </div>

      <aside className="flex flex-col justify-between border border-foreground/15 bg-primary p-6 text-primary-foreground sm:p-8">
        <div>
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold tracking-[0.2em] text-primary-foreground/65 uppercase">
              Da foto ao traço
            </p>
            <ScanLine className="size-5 text-accent" strokeWidth={1.5} />
          </div>
          <ol className="mt-9 space-y-8">
            {[
              [
                "01",
                "Leitura visual",
                "A IA encontra contrastes frágeis, sombras e pontos de encontro na foto.",
              ],
              [
                "02",
                "Silhueta cheia",
                "O fundo desaparece e o assunto vira uma forma sólida de nanquim.",
              ],
              [
                "03",
                "Dicas sob medida",
                "Você entende o que ajustar naquele contorno, não em uma foto qualquer.",
              ],
            ].map(([number, title, description]) => (
              <li key={number} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-3">
                <span className="font-display text-xl text-accent">{number}</span>
                <div>
                  <h3 className="font-display text-2xl">{title}</h3>
                  <p className="mt-2 text-xs leading-5 text-primary-foreground/65">{description}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <p className="mt-10 border-t border-primary-foreground/15 pt-5 font-display text-xl italic text-primary-foreground/85">
          “O essencial aparece quando o ruído sai de cena.”
        </p>
      </aside>
    </section>
  );
}
