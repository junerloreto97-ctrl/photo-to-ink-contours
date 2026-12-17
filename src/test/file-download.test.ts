import { describe, expect, it } from "vitest";

import { buildDownloadName, extensionFromUrl } from "@/lib/file-download";

describe("nome do arquivo baixado", () => {
  it("limpa o nome original e acrescenta o sufixo nanquim", () => {
    expect(
      buildDownloadName("WhatsApp Image 2026-12-17 at 11.20.10 (1).jpeg", "nanquim", "png"),
    ).toBe("whatsapp-image-2026-12-17-at-11-20-10-1-nanquim.png");
  });

  it("remove acentos antes de montar o nome", () => {
    expect(buildDownloadName("casal ao pôr do sol.jpg", "nanquim", "png")).toBe(
      "casal-ao-por-do-sol-nanquim.png",
    );
  });

  it("diferencia o original do nanquim", () => {
    expect(buildDownloadName("foto.jpeg", "original", "jpeg")).toBe("foto-original.jpeg");
    expect(buildDownloadName("foto.jpeg", "nanquim", "png")).toBe("foto-nanquim.png");
  });

  it("usa só o sufixo quando o nome original não tem letras nem números", () => {
    expect(buildDownloadName("###.jpg", "nanquim", "png")).toBe("nanquim.png");
  });

  it("limita nomes muito longos", () => {
    const name = buildDownloadName(`${"a".repeat(200)}.jpg`, "nanquim", "png");
    expect(name.length).toBeLessThanOrEqual("nanquim.png".length + 61);
    expect(name.endsWith("-nanquim.png")).toBe(true);
  });
});

describe("extensão a partir da URL assinada", () => {
  it("lê a extensão do caminho, ignorando o token", () => {
    expect(
      extensionFromUrl(
        "https://project.storage.supabase.co/storage/v1/object/sign/nanquim-portraits/hash/id/original.jpeg?token=abc",
        "jpg",
      ),
    ).toBe("jpeg");
  });

  it("mantém png para a silhueta gerada", () => {
    expect(
      extensionFromUrl("https://host/storage/v1/object/sign/bucket/hash/id/nanquim.png", "jpg"),
    ).toBe("png");
  });

  it("caiu no padrão quando a URL não tem extensão", () => {
    expect(extensionFromUrl("https://host/storage/object/bucket/hash/id", "jpg")).toBe("jpg");
  });
});
