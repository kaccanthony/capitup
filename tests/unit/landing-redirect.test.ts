import { describe, expect, it, vi } from "vitest";

const { go } = vi.hoisted(() => ({ go: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: go }));

import Home from "@/app/page";

describe("default landing page", () => {
  it("redirects to the DB-backed projects workspace", () => {
    go.mockImplementation((path: string) => {
      throw new Error(`REDIRECT:${path}`);
    });

    expect(() => Home()).toThrow("REDIRECT:/projects");
    expect(go).toHaveBeenCalledWith("/projects");
  });
});
