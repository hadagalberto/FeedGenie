import { readFile } from "node:fs/promises";

export interface ResolvedAssets {
  logoDataUrl?: string;
  bgDataUrl?: string;
}

export async function resolveAssets(opts: {
  logoPath?: string;
  bgPath?: string;
}): Promise<ResolvedAssets> {
  const result: ResolvedAssets = {};

  if (opts.logoPath) {
    const buf = await readFile(opts.logoPath);
    result.logoDataUrl = `data:${mimeFor(opts.logoPath)};base64,${buf.toString("base64")}`;
  }

  if (opts.bgPath) {
    const buf = await readFile(opts.bgPath);
    result.bgDataUrl = `data:${mimeFor(opts.bgPath)};base64,${buf.toString("base64")}`;
  }

  return result;
}

function mimeFor(filePath: string): string {
  const ext = filePath.toLowerCase().split(".").pop() ?? "";
  const map: Record<string, string> = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    svg: "image/svg+xml",
    webp: "image/webp",
  };
  return map[ext] ?? "image/png";
}
