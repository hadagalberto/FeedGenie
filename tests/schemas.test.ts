import { describe, it, expect } from "vitest";
import {
  PostContentSchema,
  CarouselContentSchema,
  ContentSchema,
  ThemeSchema,
  BrandConfigSchema,
} from "../src/lib/schemas.js";

const validTheme = {
  primaryColor: "#0F172A",
  accentColor: "#F59E0B",
  fontFamily: "Inter, sans-serif",
  tone: "educativo",
  niche: "salgados",
};

describe("ThemeSchema", () => {
  it("aceita tema válido", () => {
    expect(ThemeSchema.parse(validTheme)).toEqual(validTheme);
  });

  it("rejeita cor não-hex", () => {
    expect(() =>
      ThemeSchema.parse({ ...validTheme, primaryColor: "blue" }),
    ).toThrow();
  });

  it("rejeita tone desconhecido", () => {
    expect(() =>
      ThemeSchema.parse({ ...validTheme, tone: "agressivo" }),
    ).toThrow();
  });
});

describe("PostContentSchema", () => {
  const validPost = {
    type: "post" as const,
    theme: validTheme,
    hook: "Você está perdendo dinheiro sem perceber",
    body: "Seu estoque pode estar sabotando seu lucro hoje mesmo.",
    cta: "Comece a controlar agora",
    caption: "Caption longa explicando o problema do estoque.",
    hashtags: ["#estoque", "#gestao"],
  };

  it("aceita post válido", () => {
    expect(PostContentSchema.parse(validPost)).toEqual(validPost);
  });

  it("rejeita post sem hook", () => {
    const { hook, ...rest } = validPost;
    expect(() => PostContentSchema.parse(rest)).toThrow();
  });

  it("rejeita hook excessivamente longo", () => {
    expect(() =>
      PostContentSchema.parse({ ...validPost, hook: "x".repeat(200) }),
    ).toThrow();
  });
});

describe("CarouselContentSchema", () => {
  const validCarousel = {
    type: "carousel" as const,
    theme: validTheme,
    slides: [
      { kind: "hook", title: "Atenção", body: "Você está perdendo grana." },
      {
        kind: "problem",
        title: "Problema",
        body: "Falta de controle de estoque sabota lucros.",
      },
      {
        kind: "explain",
        title: "Por quê",
        body: "Sem visibilidade você compra demais ou de menos.",
      },
      {
        kind: "solution",
        title: "Solução",
        body: "Use um sistema simples para acompanhar entradas e saídas.",
      },
      { kind: "cta", title: "Próximo passo", body: "Comece hoje grátis." },
    ],
    caption: "Caption do carrossel.",
    hashtags: ["#estoque"],
  };

  it("aceita carrossel de 5 slides", () => {
    expect(CarouselContentSchema.parse(validCarousel)).toEqual(validCarousel);
  });

  it("rejeita carrossel com menos de 3 slides", () => {
    expect(() =>
      CarouselContentSchema.parse({
        ...validCarousel,
        slides: validCarousel.slides.slice(0, 2),
      }),
    ).toThrow();
  });

  it("rejeita slide kind inválido", () => {
    expect(() =>
      CarouselContentSchema.parse({
        ...validCarousel,
        slides: [
          ...validCarousel.slides.slice(0, 4),
          { kind: "promo", title: "x", body: "y" },
        ],
      }),
    ).toThrow();
  });
});

describe("ContentSchema discriminated union", () => {
  it("escolhe variante por type", () => {
    const post = ContentSchema.parse({
      type: "post",
      theme: validTheme,
      hook: "h",
      body: "b",
      cta: "c",
      caption: "ca",
      hashtags: [],
    });
    expect(post.type).toBe("post");
  });
});

describe("BrandConfigSchema — campos V2", () => {
  const base = {
    brandName: "Marca",
    niche: "tech",
    tone: "educativo" as const,
    primaryColor: "#1E1B4B",
    accentColor: "#FACC15",
  };

  it("aceita template válido", () => {
    expect(() =>
      BrandConfigSchema.parse({ ...base, template: "bold" }),
    ).not.toThrow();
  });

  it("rejeita template desconhecido", () => {
    expect(() =>
      BrandConfigSchema.parse({ ...base, template: "futurista" }),
    ).toThrow();
  });

  it("template default é 'basic'", () => {
    const cfg = BrandConfigSchema.parse(base);
    expect(cfg.template).toBe("basic");
  });

  it("aceita logoPath opcional", () => {
    const cfg = BrandConfigSchema.parse({ ...base, logoPath: "./logo.png" });
    expect(cfg.logoPath).toBe("./logo.png");
  });

  it("customCss default é string vazia", () => {
    const cfg = BrandConfigSchema.parse(base);
    expect(cfg.customCss).toBe("");
  });

  it("backgroundImagePath é undefined por padrão", () => {
    const cfg = BrandConfigSchema.parse(base);
    expect(cfg.backgroundImagePath).toBeUndefined();
  });

  it("aceita backgroundImagePath opcional", () => {
    const cfg = BrandConfigSchema.parse({ ...base, backgroundImagePath: "./bg.jpg" });
    expect(cfg.backgroundImagePath).toBe("./bg.jpg");
  });
});
