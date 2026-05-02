import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { BrandConfigSchema, type BrandConfig } from "./schemas.js";

export async function loadConfig(cwd = process.cwd()): Promise<BrandConfig | null> {
  const configPath = resolve(cwd, "feedgenie.config.json");
  try {
    const raw = await readFile(configPath, "utf8");
    return BrandConfigSchema.parse(JSON.parse(raw));
  } catch {
    return null;
  }
}
