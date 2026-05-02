import { describe, it, expect } from "vitest";
import {
  buildPostHtml,
  buildCarouselHtml,
  buildCarouselSlideHtml,
} from "../src/lib/buildHtml.js";
import type { BuildOptions } from "../src/lib/buildHtml.js";
import type {
  PostContent,
  CarouselContent,
  Slide,
} from "../src/lib/schemas.js";

const theme = {
  primaryColor: "#0F172A",
  accentColor: "#F59E0B",
  fontFamily: "Inter, sans-serif",
  tone: "educativo" as const,
  niche: "salgados",
};

const post: PostContent = {
  type: "post",
  theme,
  hook: "Você está perdendo dinheiro sem perceber",
  body: "Seu estoque pode estar sabotando seu lucro.",
  cta: "Comece a controlar agora",
  caption: "Caption do post.",
  hashtags: ["#estoque"],
};

describe("buildPostHtml", () => {
  it("injeta hook, body e cta no HTML", async () => {
    const html = await buildPostHtml(post);
    expect(html).toContain(post.hook);
    expect(html).toContain(post.body);
    expect(html).toContain(post.cta);
  });

  it("aplica cores do tema via CSS vars", async () => {
    const html = await buildPostHtml(post);
    expect(html).toContain("--primary: #0F172A");
    expect(html).toContain("--accent: #F59E0B");
  });

  it("inclui niche e tone", async () => {
    const html = await buildPostHtml(post);
    expect(html).toContain("salgados");
    expect(html).toContain("educativo");
  });

  it("escapa HTML perigoso no body", async () => {
    const malicious: PostContent = {
      ...post,
      body: "<script>alert(1)</script>",
    };
    const html = await buildPostHtml(malicious);
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;");
  });
});

describe("buildCarouselSlideHtml", () => {
  const slide: Slide = {
    kind: "problem",
    title: "Problema",
    body: "Falta de controle de estoque sabota lucros.",
  };

  it("renderiza com classe kind-* e contador", async () => {
    const html = await buildCarouselSlideHtml({
      theme,
      slide,
      index: 2,
      total: 5,
    });
    expect(html).toContain("kind-problem");
    expect(html).toContain("slide 2/5");
    expect(html).toContain(slide.title);
    expect(html).toContain(slide.body);
  });
});

describe("buildCarouselHtml", () => {
  const carousel: CarouselContent = {
    type: "carousel",
    theme,
    slides: [
      { kind: "hook", title: "Atenção", body: "Você está perdendo grana." },
      {
        kind: "problem",
        title: "Problema",
        body: "Falta de controle de estoque.",
      },
      {
        kind: "explain",
        title: "Por quê",
        body: "Sem visibilidade compra-se errado.",
      },
      {
        kind: "solution",
        title: "Solução",
        body: "Use sistema simples para acompanhar.",
      },
      { kind: "cta", title: "Próximo passo", body: "Comece hoje." },
    ],
    caption: "Caption.",
    hashtags: [],
  };

  it("gera um HTML por slide com índice correto", async () => {
    const htmls = await buildCarouselHtml(carousel);
    expect(htmls).toHaveLength(5);
    htmls.forEach((html, i) => {
      expect(html).toContain(`slide ${i + 1}/5`);
      expect(html).toContain(`kind-${carousel.slides[i]!.kind}`);
    });
  });
});

describe("BuildOptions — roteamento e injeção", () => {
  it("injeta logoDataUrl no HTML", async () => {
    const html = await buildPostHtml(post, {
      logoDataUrl: "data:image/png;base64,TESTLOGO",
    });
    expect(html).toContain("TESTLOGO");
  });

  it("omite bloco de logo quando logoDataUrl ausente", async () => {
    const html = await buildPostHtml(post);
    expect(html).not.toContain("<img");
  });

  it("injeta customCss no HTML gerado pelo template basic", async () => {
    const html = await buildPostHtml(post, {
      customCss: "body { outline: 8px solid red; }",
    });
    expect(html).toContain("outline: 8px solid red");
  });
});

describe("BuildOptions — novos templates (smoke)", () => {
  it("template 'minimal' contém #ffffff no HTML", async () => {
    const html = await buildPostHtml(post, { template: "minimal" });
    expect(html.toLowerCase()).toContain("#ffffff");
  });

  it("template 'bold' contém font-weight 900", async () => {
    const html = await buildPostHtml(post, { template: "bold" });
    expect(html).toContain("900");
  });

  it("template 'gradient' contém linear-gradient", async () => {
    const html = await buildPostHtml(post, { template: "gradient" });
    expect(html).toContain("linear-gradient");
  });

  it("template 'editorial' contém linear-gradient (fallback sem bgDataUrl)", async () => {
    const html = await buildPostHtml(post, { template: "editorial" });
    expect(html).toContain("linear-gradient");
  });

  it("template 'editorial' com bgDataUrl contém url(", async () => {
    const html = await buildPostHtml(post, {
      template: "editorial",
      bgDataUrl: "data:image/jpeg;base64,TEST",
    });
    expect(html).toContain("url(");
    expect(html).toContain("TEST");
  });

  it("carousel minimal contém SLIDE no HTML", async () => {
    const html = await buildCarouselSlideHtml(
      { theme: post.theme, slide: { kind: "hook", title: "T", body: "B" }, index: 1, total: 3 },
      { template: "minimal" },
    );
    expect(html).toContain("SLIDE");
  });
});
