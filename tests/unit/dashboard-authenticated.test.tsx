import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DashboardShell } from "@/features/dashboard/dashboard-shell";
import type { DashboardData } from "@/features/dashboard/data";

const emptyData: Extract<DashboardData, { kind: "ready" }> = {
  kind: "ready",
  displayName: "member@example.org",
  organizationName: "Actual Organization",
  projectCount: 0,
  contentCount: 0,
  scheduledCount: 0,
  archivedCount: 0,
  projects: [],
  recentContent: [],
  scheduledContent: [],
  archivedContent: [],
  canCreateProject: false,
  createContentProjectId: null,
};

describe("authenticated dashboard", () => {
  it("shows real zero counts and empty states without any fixture content", () => {
    render(
      <DashboardShell mode="authenticated" view="overview" data={emptyData} />,
    );

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "member@example.org",
    );
    const totals = screen.getByRole("region", { name: "Workspace totals" });
    expect(within(totals).getAllByText("0")).toHaveLength(2);
    expect(screen.getByText("No accessible projects yet.")).toBeVisible();
    expect(screen.getByText("No accessible captions yet.")).toBeVisible();
    expect(document.body).not.toHaveTextContent(
      /Innovation Week|Mika Cruz|Student spotlight|Preview workspace|sample data/i,
    );
    expect(screen.queryByRole("link", { name: "New project" })).toBeNull();
    expect(screen.queryByRole("link", { name: "New caption" })).toBeNull();
  });

  it.each([
    ["captions", "No accessible captions yet."],
    ["projects", "No accessible projects yet."],
    ["calendar", "No upcoming dated captions are available."],
    ["archive", "No archived captions are available."],
  ] as const)("shows a truthful empty %s view", (view, message) => {
    render(
      <DashboardShell mode="authenticated" view={view} data={emptyData} />,
    );

    expect(screen.getByText(message)).toBeVisible();
    expect(document.body).not.toHaveTextContent(
      /Innovation Week|Mika Cruz|Student spotlight|Preview workspace|sample data/i,
    );
  });

  it("renders only supplied RLS-scoped records and permission-aware actions", () => {
    const data: DashboardData = {
      ...emptyData,
      projectCount: 1,
      contentCount: 1,
      projects: [
        {
          id: "project-1",
          title: "Actual project",
          updatedAt: "2026-11-29T00:00:00Z",
        },
      ],
      recentContent: [
        {
          id: "caption-1",
          projectId: "project-1",
          title: "Actual caption",
          status: "draft",
          updatedAt: "2026-11-29T00:00:00Z",
          scheduledAt: null,
        },
      ],
      canCreateProject: true,
      createContentProjectId: "project-1",
    };
    render(<DashboardShell mode="authenticated" view="overview" data={data} />);

    expect(
      screen.getByRole("link", { name: "Actual project" }),
    ).toHaveAttribute("href", "/projects/project-1");
    expect(
      screen.getByRole("link", { name: "Actual caption" }),
    ).toHaveAttribute("href", "/projects/project-1/content/caption-1");
    expect(screen.getByRole("link", { name: "New project" })).toHaveAttribute(
      "href",
      "/projects/new",
    );
    expect(screen.getByRole("link", { name: "New caption" })).toHaveAttribute(
      "href",
      "/projects/project-1/content/new",
    );
    expect(document.body).not.toHaveTextContent(/Innovation Week|Mika Cruz/);
  });

  it("shows a safe failure state without fixture or zero-count fallback", () => {
    render(
      <DashboardShell
        mode="authenticated"
        view="overview"
        data={{ kind: "error" }}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "We could not load your workspace data.",
    );
    expect(
      screen.queryByRole("region", { name: "Workspace totals" }),
    ).toBeNull();
    expect(document.body).not.toHaveTextContent(
      /Innovation Week|Mika Cruz|Preview workspace|sample data/i,
    );
  });
});
