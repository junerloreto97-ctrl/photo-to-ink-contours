import { describe, expect, it } from "vitest";

import { photoAdviceSchema } from "@/lib/nanquim.schemas";

const tip = {
  title: "Separar o cabelo do fundo",
  guidance: "Reforce o contorno externo do cabelo onde os fios escuros encostam na parede.",
  reason: "Os tons próximos fazem esse trecho desaparecer em uma extração automática.",
};

function adviceWithTips(count: number) {
  return {
    visual_summary: "Retrato vertical com uma pessoa em contraste parcial contra uma parede clara.",
    tips: Array.from({ length: count }, (_, index) => ({
      ...tip,
      title: `${tip.title} ${index + 1}`,
    })),
    image_prompt_notes:
      "Preserve the silhouette around the hair and remove every background object.",
  };
}

describe("análise personalizada de contorno", () => {
  it("aceita de três a cinco dicas completas para uma foto", () => {
    const result = photoAdviceSchema.safeParse(adviceWithTips(3));
    expect(result.success).toBe(true);
  });

  it("rejeita uma análise com menos de três dicas", () => {
    const result = photoAdviceSchema.safeParse(adviceWithTips(2));
    expect(result.success).toBe(false);
  });

  it("aceita uma análise visual detalhada sem descartar a resposta", () => {
    const advice = {
      ...adviceWithTips(4),
      visual_summary: "Detalhes visuais. ".repeat(45),
      image_prompt_notes: "Preserve the specific contour details. ".repeat(35),
    };

    expect(photoAdviceSchema.safeParse(advice).success).toBe(true);
  });

  it("rejeita dicas sem orientação prática", () => {
    const advice = adviceWithTips(3);
    const firstTip = advice.tips[0];
    if (!firstTip) throw new Error("Dica de teste ausente");
    firstTip.guidance = "";

    expect(photoAdviceSchema.safeParse(advice).success).toBe(false);
  });
});
