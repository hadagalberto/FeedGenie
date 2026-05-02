import { describe, it, expect } from "vitest";
import { resolve } from "node:path";
import { resolveAssets } from "../src/lib/resolveAssets.js";

const FIXTURES = resolve(process.cwd(), "tests", "fixtures");

describe("resolveAssets", () => {
  it("retorna objeto vazio quando sem paths", async () => {
    const result = await resolveAssets({});
    expect(result).toEqual({});
  });

  it("converte logoPath para data URL PNG", async () => {
    const result = await resolveAssets({
      logoPath: resolve(FIXTURES, "logo.png"),
    });
    expect(result.logoDataUrl).toMatch(/^data:image\/png;base64,/);
    expect(result.logoDataUrl!.length).toBeGreaterThan(50);
  });

  it("converte bgPath para data URL (jpg tratado como jpeg)", async () => {
    const result = await resolveAssets({
      bgPath: resolve(FIXTURES, "bg.jpg"),
    });
    expect(result.bgDataUrl).toMatch(/^data:image\/jpeg;base64,/);
  });

  it("lança erro para arquivo inexistente", async () => {
    await expect(
      resolveAssets({ logoPath: "/nao/existe/logo.png" }),
    ).rejects.toThrow(/ENOENT/);
  });
});
