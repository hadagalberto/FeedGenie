# FeedGenie Render Service Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Expose the existing FeedGenie renderer as a small HTTP service (`POST /render`) so the n8n workflow can turn LLM-generated content into brand-exact PNGs.

**Architecture:** A thin `node:http` server wraps a pure `renderContent()` function. `renderContent()` loads the brand from `feedgenie.config.json`, injects the brand `theme`/template/logo (so the caller can never break the visual brand), validates against the FeedGenie schemas, renders each slide to a PNG `Buffer` via the existing `renderPng()`, and returns base64 images. Packaged as a Docker image (Playwright base) and run on the same Docker network as n8n on the VPS.

**Tech Stack:** Node 20, TypeScript (ESM), Playwright (already a dep), Vitest (already a dep), Docker. No new npm dependencies.

This is **Part A** of the FeedGenie Telegram Bot (see spec `docs/superpowers/specs/2026-06-14-feedgenie-telegram-bot-design.md`). Part B (the n8n workflow) is a separate plan and depends on this service being live.

---

### Task 0: Branch and commit the current brand/square baseline

The repo (branch `master`) has uncommitted work from the brand template + square format (the visual standard this service renders). Commit it on a feature branch first.

**Files:** none created; git only.

- [ ] **Step 1: Create the feature branch**

Run:
```bash
cd /e/source/source/repos/FeedGenie
git checkout -b feat/render-service
```
Expected: `Switched to a new branch 'feat/render-service'`

- [ ] **Step 2: Stage only the feature-relevant files**

Run:
```bash
git add src/cli.ts src/lib/buildHtml.ts src/lib/exportPost.ts src/lib/schemas.ts \
  templates/carousel-brand.hbs templates/post-brand.hbs logo.png feedgenie.config.json \
  docs/superpowers/specs/2026-06-14-feedgenie-telegram-bot-design.md \
  docs/superpowers/plans/2026-06-14-feedgenie-render-service.md
```
(Do NOT add `scripts/install-skills.*` or `scripts/.claude/` — unrelated.)

- [ ] **Step 3: Commit**

```bash
git commit -m "feat: brand template, square format, render-service spec+plan"
```
Expected: commit created; `git status` shows only the unrelated `scripts/` items remaining.

---

### Task 1: `renderContent()` — the pure render core (TDD)

**Files:**
- Create: `src/renderContent.ts`
- Test: `tests/renderContent.test.ts`

- [ ] **Step 1: Write the failing test**

Create `tests/renderContent.test.ts`:
```ts
import { afterAll, describe, expect, it } from "vitest";
import { renderContent } from "../src/renderContent.js";
import { closeBrowser } from "../src/lib/renderPng.js";

afterAll(async () => { await closeBrowser(); });

function pngSize(b64: string) {
  const buf = Buffer.from(b64, "base64");
  // PNG: signature(8) + IHDR len(4) + "IHDR"(4) + width(4 @16) + height(4 @20)
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), isPng: buf.slice(1, 4).toString() === "PNG" };
}

const carousel = {
  type: "carousel",
  slides: [
    { kind: "hook", title: "Titulo de teste", body: "Linha um.\n- item de checklist" },
    { kind: "cta", title: "Fechamento", body: "Chama no WhatsApp." },
  ],
  caption: "legenda de teste",
  hashtags: ["#teste"],
};

describe("renderContent", () => {
  it("renders a carousel into square PNGs with brand applied", async () => {
    const r = await renderContent(carousel);
    expect(r.count).toBe(2);
    expect(r.images).toHaveLength(2);
    const sz = pngSize(r.images[0]!);
    expect(sz.isPng).toBe(true);
    expect(sz.width).toBe(1080);
    expect(sz.height).toBe(1080); // feedgenie.config.json format = "square"
    expect(r.caption).toBe("legenda de teste");
  }, 60_000);

  it("rejects invalid slide kind", async () => {
    await expect(
      renderContent({ ...carousel, slides: [{ kind: "bogus", title: "x", body: "y" }] }),
    ).rejects.toThrow();
  }, 60_000);
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run tests/renderContent.test.ts`
Expected: FAIL — cannot find module `../src/renderContent.js` (file not created yet).

- [ ] **Step 3: Implement `renderContent()`**

Create `src/renderContent.ts`:
```ts
import { loadConfig } from "./lib/loadConfig.js";
import { resolveAssets } from "./lib/resolveAssets.js";
import {
  buildCarouselHtml,
  buildPostHtml,
  type BuildOptions,
  type TemplateName,
} from "./lib/buildHtml.js";
import { renderPng } from "./lib/renderPng.js";
import {
  CarouselContentSchema,
  PostContentSchema,
  CAROUSEL_VIEWPORT,
  POST_VIEWPORT,
  type Viewport,
} from "./lib/schemas.js";

export interface RenderResult {
  count: number;
  images: string[]; // base64 PNGs
  caption: string;
  hashtags: string[];
}

export async function renderContent(body: unknown): Promise<RenderResult> {
  const config = await loadConfig();
  const square = config?.format === "square";
  const carouselViewport: Viewport = square ? { width: 1080, height: 1080 } : CAROUSEL_VIEWPORT;

  const assets = await resolveAssets({
    logoPath: config?.logoPath,
    bgPath: config?.backgroundImagePath,
  });

  const buildOpts: BuildOptions = {
    template: (config?.template ?? "basic") as TemplateName,
    customCss: config?.customCss ?? "",
    instagramHandle: config?.instagramHandle ?? "",
    brandName: config?.brandName ?? "",
    slideHeight: carouselViewport.height,
    ...assets,
  };

  // Brand theme is injected from config — the caller cannot override it.
  const theme = {
    primaryColor: config?.primaryColor ?? "#0F172A",
    accentColor: config?.accentColor ?? "#F59E0B",
    fontFamily: config?.fontFamily ?? "Inter, 'Segoe UI', system-ui, sans-serif",
    tone: config?.tone ?? "venda",
    niche: config?.niche ?? "",
  };

  const content = { ...(body as Record<string, unknown>), theme };

  if ((content as { type?: string }).type === "post") {
    const parsed = PostContentSchema.parse(content);
    const html = await buildPostHtml(parsed, buildOpts);
    const png = await renderPng(html, POST_VIEWPORT);
    return { count: 1, images: [png.toString("base64")], caption: parsed.caption, hashtags: parsed.hashtags };
  }

  const parsed = CarouselContentSchema.parse(content);
  const htmls = await buildCarouselHtml(parsed, buildOpts);
  const images: string[] = [];
  for (const html of htmls) {
    const png = await renderPng(html, carouselViewport);
    images.push(png.toString("base64"));
  }
  return { count: images.length, images, caption: parsed.caption, hashtags: parsed.hashtags };
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run tests/renderContent.test.ts`
Expected: PASS (2 tests). First run launches Chromium; allow up to ~60s.

- [ ] **Step 5: Commit**

```bash
git add src/renderContent.ts tests/renderContent.test.ts
git commit -m "feat: renderContent() core for the render service"
```

---

### Task 2: HTTP server (`node:http`) + smoke test

**Files:**
- Create: `src/server.ts`
- Modify: `package.json` (add scripts)

- [ ] **Step 1: Implement the server**

Create `src/server.ts`:
```ts
import { createServer } from "node:http";
import { renderContent } from "./renderContent.js";
import { closeBrowser } from "./lib/renderPng.js";

const PORT = Number(process.env.PORT ?? 3000);
const TOKEN = process.env.RENDER_TOKEN ?? "";

const server = createServer((req, res) => {
  const send = (status: number, obj: unknown) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(obj));
  };

  if (req.method === "GET" && req.url === "/health") return send(200, { ok: true });

  if (req.method === "POST" && req.url === "/render") {
    if (TOKEN && req.headers["x-render-token"] !== TOKEN) return send(401, { error: "unauthorized" });
    let raw = "";
    req.on("data", (c) => {
      raw += c;
      if (raw.length > 4_000_000) req.destroy();
    });
    req.on("end", async () => {
      try {
        const body = JSON.parse(raw || "{}");
        const result = await renderContent(body);
        send(200, result);
      } catch (err) {
        send(400, { error: "render_failed", detail: err instanceof Error ? err.message : String(err) });
      }
    });
    return;
  }

  send(404, { error: "not_found" });
});

server.listen(PORT, () => console.log(`feedgenie render service on :${PORT}`));

const shutdown = async () => {
  await closeBrowser();
  server.close(() => process.exit(0));
};
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
```

- [ ] **Step 2: Add npm scripts**

In `package.json`, inside `"scripts"`, add:
```json
    "serve": "node dist/server.js",
    "serve:dev": "tsx src/server.ts"
```

- [ ] **Step 3: Build**

Run: `npm run build`
Expected: no TS errors; `dist/server.js` and `dist/renderContent.js` exist.

- [ ] **Step 4: Smoke test locally**

Start the server (no token for local test):
```bash
node dist/server.js
```
In another shell, health check:
```bash
curl -s http://localhost:3000/health
```
Expected: `{"ok":true}`

Render check (writes the first image to disk to eyeball it):
```bash
curl -s -X POST http://localhost:3000/render -H "Content-Type: application/json" \
  -d '{"type":"carousel","slides":[{"kind":"hook","title":"Teste do servico","body":"Linha um.\n- item"},{"kind":"cta","title":"Fim","body":"Chama no zap."}],"caption":"cap","hashtags":["#x"]}' \
  | node -e "const d=JSON.parse(require('fs').readFileSync(0));require('fs').writeFileSync('smoke.png',Buffer.from(d.images[0],'base64'));console.log('count',d.count)"
```
Expected: prints `count 2`; `smoke.png` is a 1080x1080 brand slide. Stop the server (Ctrl+C). Delete `smoke.png`.

- [ ] **Step 5: Commit**

```bash
git add src/server.ts package.json
git commit -m "feat: http render service (node:http) with token auth + health"
```

---

### Task 3: Dockerfile (Playwright base)

**Files:**
- Create: `Dockerfile`
- Create: `.dockerignore`

- [ ] **Step 1: Write `.dockerignore`**

Create `.dockerignore`:
```
node_modules
dist
output
tmp
smoke.png
.git
```

- [ ] **Step 2: Write the Dockerfile**

Create `Dockerfile` (Playwright image tag MUST match the installed `playwright` version — check with `npx playwright --version`; the spec assumes `1.48`):
```dockerfile
FROM mcr.microsoft.com/playwright:v1.48.0-jammy
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build
ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000
CMD ["node", "dist/server.js"]
```
Note: `feedgenie.config.json`, `logo.png`, and `templates/` are copied by `COPY . .`, so `loadConfig()` and `resolveAssets("./logo.png")` resolve against `/app` at runtime.

- [ ] **Step 3: Build the image locally to verify it compiles**

Run:
```bash
docker build -t feedgenie-render:local .
```
Expected: image builds successfully (ends with the `CMD` layer).

- [ ] **Step 4: Run the container and health-check it**

Run:
```bash
docker run --rm -d -p 3001:3000 -e RENDER_TOKEN=devtoken --name fg-render-test feedgenie-render:local
sleep 3
curl -s http://localhost:3001/health
curl -s -X POST http://localhost:3001/render -H "X-Render-Token: devtoken" -H "Content-Type: application/json" \
  -d '{"type":"carousel","slides":[{"kind":"hook","title":"Docker ok","body":"a\n- b"},{"kind":"cta","title":"Fim","body":"c"}],"caption":"x","hashtags":["#x"]}' \
  | node -e "const d=JSON.parse(require('fs').readFileSync(0));console.log('count',d.count, 'err', d.error||'-')"
docker stop fg-render-test
```
Expected: `{"ok":true}` then `count 2 err -`. Also verify auth: a request WITHOUT the `X-Render-Token` header returns `{"error":"unauthorized"}`.

- [ ] **Step 5: Commit**

```bash
git add Dockerfile .dockerignore
git commit -m "feat: dockerize render service on playwright base image"
```

---

### Task 4: Deploy to the VPS (same Docker network as n8n)

The n8n VPS is `154.38.191.89` (per project notes). The render service must join n8n's Docker network so n8n reaches it by container name.

**Files:** none (deployment).

- [ ] **Step 1: Generate and record the render token**

Run (locally):
```bash
openssl rand -hex 32
```
Record this value — it goes on the container (`RENDER_TOKEN`) AND in the n8n workflow (Part B). Store it only in the n8n credential/env, never in the repo.

- [ ] **Step 2: Get the code onto the VPS**

Option A (git): on the VPS, clone/pull the `feat/render-service` branch.
Option B (copy build context): from local, `scp` the repo (excluding `node_modules/dist`) to the VPS.

Run on the VPS to confirm Docker is present:
```bash
ssh root@154.38.191.89 'docker --version && docker network ls'
```
Expected: Docker version prints; note the network name n8n uses (look for the one containing the `n8n` container — confirm with `docker inspect -f "{{json .NetworkSettings.Networks}}" <n8n_container_name>`).

- [ ] **Step 3: Build the image on the VPS**

On the VPS, in the repo dir:
```bash
docker build -t feedgenie-render:1 .
```
Expected: builds successfully.

- [ ] **Step 4: Run the container on n8n's network**

Replace `<N8N_NETWORK>` with the network found in Step 2:
```bash
docker run -d --restart unless-stopped \
  --name feedgenie-render \
  --network <N8N_NETWORK> \
  -e RENDER_TOKEN=<TOKEN_FROM_STEP_1> \
  feedgenie-render:1
```
Expected: container starts (`docker ps` shows it healthy/running).

- [ ] **Step 5: Verify n8n can reach it (internal DNS)**

From the n8n container, hit the render service by name:
```bash
ssh root@154.38.191.89 'docker exec <n8n_container_name> sh -c "wget -qO- http://feedgenie-render:3000/health"'
```
Expected: `{"ok":true}`. This confirms the Part B base URL: `http://feedgenie-render:3000`.

- [ ] **Step 6: Record deployment facts for Part B**

Note for the n8n plan: render base URL `http://feedgenie-render:3000`, header `X-Render-Token: <TOKEN>`. (Keep the token in the n8n credential/env only.)

---

## Self-Review

- **Spec coverage:** This plan delivers the "Render Service" component of the spec (§5). The remaining spec components (Telegram bot, n8n workflow, RAG, Claude, state table, refine loop) are Part B — out of scope here by design.
- **Placeholders:** `<N8N_NETWORK>`, `<TOKEN_FROM_STEP_1>`, `<n8n_container_name>` are discovered values with exact commands to obtain them, not lazy placeholders.
- **Type consistency:** `renderContent()` returns `{count, images, caption, hashtags}` (RenderResult); the server and the smoke tests use exactly those fields. Brand `theme` is built from `BrandConfig` fields that exist in `schemas.ts` (`primaryColor`, `accentColor`, `fontFamily`, `tone`, `niche`, `format`, `template`, `logoPath`).
- **Reuse:** No new npm deps; uses `loadConfig`, `resolveAssets`, `buildCarouselHtml/buildPostHtml`, `renderPng`, and the schemas already exported from `src/lib/index.ts`.
