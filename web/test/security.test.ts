import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** Alle .ts/.tsx-Dateien unter src/ einsammeln. */
function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

const SRC = join(import.meta.dirname, "..", "src");

describe("XSS-Schutz", () => {
  it("niemand rendert HTML aus Strings (dangerouslySetInnerHTML, innerHTML)", () => {
    for (const file of sourceFiles(SRC)) {
      const code = readFileSync(file, "utf8");
      expect(code, file).not.toMatch(/dangerouslySetInnerHTML\s*[=:]|\.innerHTML\s*=|insertAdjacentHTML\(|document\.write\(/);
    }
  });

  it("kein API-Key im Frontend", () => {
    for (const file of sourceFiles(SRC)) {
      const code = readFileSync(file, "utf8");
      expect(code, file).not.toMatch(/sk-ant-|ANTHROPIC_API_KEY|anthropic\.com/);
    }
  });
});
