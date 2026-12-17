import { createFileRoute } from "@tanstack/react-router";

import { Studio } from "@/components/nanquim/studio";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Nanquim — Sua foto em silhueta, com dicas de contorno" },
      {
        name: "description",
        content:
          "Transforme fotos em silhuetas cheias de nanquim e receba dicas de contorno personalizadas para cada imagem.",
      },
      { property: "og:title", content: "Nanquim — Sua foto em silhueta" },
      {
        property: "og:description",
        content: "Arte em nanquim com leitura visual e dicas personalizadas para cada foto.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Studio,
});
