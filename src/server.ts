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
