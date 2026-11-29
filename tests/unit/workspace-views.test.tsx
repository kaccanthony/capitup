import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ usePathname: () => "/projects" }));
import {
  DashboardShell,
  type WorkspaceView,
} from "@/features/dashboard/dashboard-shell";
import { ProjectWorkspace } from "@/features/projects/project-workspace";
import { WorkspaceFrame } from "@/features/dashboard/workspace-frame";

describe("Phase 01 route-level workspace previews", () => {
  it("keeps the Overview sample notice and active navigation state", () => {
    render(<DashboardShell mode="preview" view="overview" />);

    expect(screen.getByText(/Preview workspace/)).toBeVisible();
    expect(
      screen.getByRole("region", { name: "Good morning, team. preview" }),
    ).toBeVisible();
    for (const name of ["Primary navigation", "Mobile navigation"]) {
      expect(
        within(screen.getByRole("navigation", { name })).getByRole("link", {
          name: /^Overview/,
        }),
      ).toHaveAttribute("aria-current", "page");
    }
  });

  it.each([
    ["Captions", "captions"],
    ["Projects", "projects"],
  ] as const)("renders the %s workspace preview", (title, view) => {
    render(<DashboardShell mode="preview" view={view as WorkspaceView} />);

    expect(
      screen.getByRole("heading", { level: 1, name: title }),
    ).toBeVisible();
    expect(
      within(
        screen.getByRole("navigation", { name: "Primary navigation" }),
      ).getByRole("link", { name: new RegExp(`^${title}`) }),
    ).toHaveAttribute("aria-current", "page");
    expect(screen.getByText(/Preview workspace/)).toBeVisible();
  });

  it.each([
    [
      "Calendar",
      "calendar",
      /Static sample dates · no calendar service connected/,
    ],
    ["Archive", "archive", /Archive records are not connected yet/],
  ] as const)(
    "shows %s fixture status without preview wording",
    (title, view, notice) => {
      render(<DashboardShell mode="preview" view={view} />);

      expect(
        screen.getByRole("heading", { level: 1, name: title }),
      ).toBeVisible();
      expect(
        screen.getByRole("region", { name: `${title} workspace` }),
      ).toBeVisible();
      expect(screen.getByText(notice)).toBeVisible();
      expect(document.body).not.toHaveTextContent(/preview/i);
    },
  );

  it("links Overview to its protected route in both dashboard navs", () => {
    render(<DashboardShell mode="preview" view="overview" />);

    for (const name of ["Primary navigation", "Mobile navigation"]) {
      expect(
        within(screen.getByRole("navigation", { name })).getByRole("link", {
          name: /^Overview/,
        }),
      ).toHaveAttribute("href", "/overview");
    }
  });

  it("links Overview to its protected route in both project navs while Projects stays active", () => {
    render(
      <WorkspaceFrame roleLabel="Junior Officer">
        <ProjectWorkspace
          eyebrow="Projects"
          title="Projects"
          description="Fixture"
        >
          Project content
        </ProjectWorkspace>
      </WorkspaceFrame>,
    );

    for (const name of ["Primary navigation", "Mobile navigation"]) {
      const nav = within(screen.getByRole("navigation", { name }));
      expect(nav.getByRole("link", { name: "Overview" })).toHaveAttribute(
        "href",
        "/overview",
      );
      expect(nav.getByRole("link", { name: "Projects" })).toHaveAttribute(
        "aria-current",
        "page",
      );
    }
  });
});
