import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf8");
const governancePage = readFileSync(
  resolve(process.cwd(), "src/app/(workspace)/office/governance/page.tsx"),
  "utf8",
);
const rootLayout = readFileSync(
  resolve(process.cwd(), "src/app/layout.tsx"),
  "utf8",
);
const rule = (selector: string) => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return css.match(new RegExp(`${escaped}\\s*\\{([^}]+)\\}`))?.[1] ?? "";
};

describe("authenticated workspace canvas layering", () => {
  it("keeps the root canvas behind content and pointer transparent", () => {
    expect(rule(".editorial-canvas-bg")).toMatch(/z-index:\s*0/);
    expect(rule(".editorial-canvas-bg")).toMatch(/pointer-events:\s*none/);
    expect(rule(".app-content-layer")).toMatch(/z-index:\s*10/);
  });

  it("keeps the frosted canvas on Overview and solidifies other workspace pages", () => {
    expect(rule(".app-frame-authenticated")).toMatch(
      /background:\s*transparent/,
    );
    expect(rule(".app-frame-authenticated")).toMatch(/backdrop-filter:\s*none/);
    expect(css).toMatch(
      /\.app-frame-authenticated > \.workspace-column,[\s\S]*?background:\s*transparent/,
    );
    expect(rule(".app-frame-authenticated [data-workspace-content]")).toMatch(
      /z-index:\s*10/,
    );
    expect(
      rule(
        ".app-frame-overview [data-workspace-content] .surface-panel,\n.app-frame-overview [data-workspace-content] .work-card",
      ),
    ).toMatch(/rgb\(8 9 13 \/ 73%\)/);
    expect(
      rule(
        ".app-frame-overview [data-workspace-content] .surface-panel,\n.app-frame-overview [data-workspace-content] .work-card",
      ),
    ).toMatch(/backdrop-filter:\s*blur\(12px\)/);
    expect(rule(".app-frame-workspace")).toMatch(/rgb\(10 8 18 \/ 94%\)/);
    expect(
      rule(
        ".app-frame-workspace [data-workspace-content] .surface-panel,\n.app-frame-workspace [data-workspace-content] .work-card,\n.app-frame-workspace .team-roster-card,\n.app-frame-workspace .team-work-row,\n.app-frame-workspace .governance-page .surface-panel",
      ),
    ).toMatch(/rgb\(8 9 13 \/ 96%\)/);
    expect(rule(".app-frame")).toMatch(/rgb\(17 5 29 \/ 38%\)/);
  });

  it("frosts inner team cards and governance while keeping one root canvas", () => {
    expect(rule(".team-roster-card,\n.team-work-row")).toMatch(
      /background:\s*rgb\(8 9 13 \/ 62%\)/,
    );
    expect(rule(".team-roster-card,\n.team-work-row")).toMatch(
      /backdrop-filter:\s*blur\(12px\)/,
    );
    expect(rule(".governance-page .surface-panel")).toMatch(
      /background:\s*rgb\(8 9 13 \/ 96%\)/,
    );
    expect(rule(".governance-page .surface-panel")).toMatch(
      /backdrop-filter:\s*none/,
    );
    expect(governancePage).toContain("governance-page");
    expect(rootLayout.match(/<EditorialCanvasBackground \/>/g)).toHaveLength(1);
  });
});
