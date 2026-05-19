import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const mojibakePatterns = ["\u00e6", "\u00e3", "\u00c2\u00a5", "\u00ef\u00bb\u00bf", "\ufffd"];
const checkedExtensions = new Set([".ts", ".tsx", ".sql"]);

describe("mojibake guard", () => {
  it("keeps source, tests, and migrations free of common mojibake markers", () => {
    const roots = ["src", "tests", "supabase"].map((root) => path.join(process.cwd(), root));
    const offenders: string[] = [];
    for (const filePath of roots.flatMap(walk)) {
      if (!checkedExtensions.has(path.extname(filePath))) continue;
      const content = readFileSync(filePath, "utf8");
      for (const marker of mojibakePatterns) {
        if (content.includes(marker)) offenders.push(`${path.relative(process.cwd(), filePath)} contains ${marker}`);
      }
    }

    expect(offenders).toEqual([]);
  });
});

function walk(target: string): string[] {
  const stat = statSync(target);
  if (stat.isFile()) return [target];
  return readdirSync(target).flatMap((entry) => walk(path.join(target, entry)));
}
