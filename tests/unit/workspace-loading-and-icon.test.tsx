import { stat } from "node:fs/promises";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/font/google", () => ({
  Inter: () => ({ variable: "--font-body" }),
  Space_Grotesk: () => ({ variable: "--font-heading" }),
}));

import { metadata } from "@/app/layout";
import Loading from "@/app/loading";

describe("workspace loading and favicon", () => {
  it("renders a neutral loading skeleton without fixture markup", () => {
    render(<Loading />);

    expect(screen.getByRole("status")).toHaveTextContent("Loading workspace");
    expect(document.body).not.toHaveTextContent(
      /Innovation Week|Mika Cruz|Preview workspace|sample data|3 active/i,
    );
  });

  it("uses the existing brand PNG as the root icon", async () => {
    expect(metadata.icons).toEqual({ icon: "/brand/capitup.png" });
    expect((await stat("public/brand/capitup.png")).isFile()).toBe(true);
  });
});
