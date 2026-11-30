import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf8");
const rule = (selector: string) => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return css.match(new RegExp(`${escaped}\\s*\\{([^}]+)\\}`))?.[1] ?? "";
};

describe("authenticated Overview canvas layering", () => {
  it("keeps the root canvas behind content and pointer transparent", () => {
    expect(rule(".editorial-canvas-bg")).toMatch(/z-index:\s*0/);
    expect(rule(".editorial-canvas-bg")).toMatch(/pointer-events:\s*none/);
    expect(rule(".app-content-layer")).toMatch(/z-index:\s*10/);
  });

  it("removes the Overview veil and frosts only its content cards", () => {
    expect(rule(".app-frame-authenticated.app-frame-overview")).toMatch(
      /background:\s*transparent/,
    );
    expect(rule(".app-frame-authenticated.app-frame-overview")).toMatch(
      /backdrop-filter:\s*none/,
    );
    expect(css).toMatch(
      /\.app-frame-overview > \.workspace-column,[\s\S]*?background:\s*transparent/,
    );
    expect(rule(".app-frame-overview [data-workspace-content]")).toMatch(
      /z-index:\s*10/,
    );
    expect(
      rule(".app-frame-overview [data-workspace-content] .surface-panel"),
    ).toMatch(/rgb\(8 9 13 \/ 73%\)/);
    expect(
      rule(".app-frame-overview [data-workspace-content] .surface-panel"),
    ).toMatch(/backdrop-filter:\s*blur\(12px\)/);
    expect(rule(".app-frame")).toMatch(/rgb\(17 5 29 \/ 38%\)/);
  });
});
