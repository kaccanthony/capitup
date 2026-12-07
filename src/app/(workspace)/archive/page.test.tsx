import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { getData, requireMembership } = vi.hoisted(() => ({
  getData: vi.fn(),
  requireMembership: vi.fn(),
}));
vi.mock("@/features/dashboard/data", () => ({ getDashboardData: getData }));
vi.mock("@/lib/auth/authorization", () => ({
  requireActiveMembership: requireMembership,
}));

import ArchivePage from "./page";

const item = (id: string) => ({
  id,
  projectId: "project-1",
  title: `Caption ${id}`,
  status: "archived",
  updatedAt: "2026-12-01T00:00:00Z",
  scheduledAt: null,
});

beforeEach(() => {
  vi.clearAllMocks();
  requireMembership.mockResolvedValue({ userId: "user-1" });
});

describe("archive page", () => {
  it("shows the current page, exact total, and encoded next cursor", async () => {
    getData.mockResolvedValue({
      kind: "ready",
      organizationName: "CapItUp",
      archivePage: {
        items: Array.from({ length: 8 }, (_, index) => item(String(index + 1))),
        total: 17,
        nextCursor: "cursor+/=",
      },
    });
    render(
      await ArchivePage({ searchParams: Promise.resolve({ cursor: "first" }) }),
    );
    expect(getData).toHaveBeenCalledWith(
      { userId: "user-1" },
      { archiveCursor: "first" },
    );
    expect(screen.getByText("Showing 8 of 17 archived captions")).toBeVisible();
    expect(screen.getAllByRole("listitem")).toHaveLength(8);
    expect(screen.getByRole("link", { name: "Next page" })).toHaveAttribute(
      "href",
      "/archive?cursor=cursor%2B%2F%3D",
    );
  });

  it("hides next on the final page and keeps empty and error states", async () => {
    getData.mockResolvedValueOnce({
      kind: "ready",
      organizationName: "CapItUp",
      archivePage: { items: [item("last")], total: 9, nextCursor: null },
    });
    const final = render(
      await ArchivePage({ searchParams: Promise.resolve({}) }),
    );
    expect(screen.getByText("Showing 1 of 9 archived captions")).toBeVisible();
    expect(screen.queryByRole("link", { name: "Next page" })).toBeNull();
    final.unmount();

    getData.mockResolvedValueOnce({
      kind: "ready",
      organizationName: "CapItUp",
      archivePage: { items: [], total: 0, nextCursor: null },
    });
    const empty = render(
      await ArchivePage({ searchParams: Promise.resolve({}) }),
    );
    expect(
      screen.getByText("No archived captions are available."),
    ).toBeVisible();
    empty.unmount();

    getData.mockResolvedValueOnce({ kind: "error" });
    render(await ArchivePage({ searchParams: Promise.resolve({}) }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Workspace unavailable",
    );
  });
});
