import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TeamConsole } from "@/features/team/team-console";
import type { TeamData } from "@/features/team/data";

vi.mock("@/features/team/actions", () => ({
  setMemberAvailabilityAction: vi.fn(),
  setOwnAvailabilityAction: vi.fn(),
  assignTemporaryCoverageAction: vi.fn(),
  grantOrganizationRoleAction: vi.fn(),
  revokeOrganizationRoleAction: vi.fn(),
  reassignCaptionAction: vi.fn(),
}));

const ownId = "00000000-0000-4000-8000-000000000001";
const officerId = "00000000-0000-4000-8000-000000000002";
const projectId = "00000000-0000-4000-8000-000000000003";
const assignmentId = "00000000-0000-4000-8000-000000000004";
const targetAssignmentId = "00000000-0000-4000-8000-000000000005";

const data: TeamData = {
  currentMembershipId: ownId,
  canManage: false,
  canManageRoles: false,
  projects: [],
  work: [],
  assignments: [],
  members: [
    {
      membershipId: ownId,
      displayName: "Alex",
      roles: ["executive"],
      roleAssignments: [],
      president: false,
      availability: "available",
      returnAt: null,
      backupMembershipId: null,
      coverageName: null,
      coverageValid: true,
      workload: 0,
      capabilities: { draft: false, edit: false, approve: false },
      lastRecordedActivity: null,
    },
    {
      membershipId: officerId,
      displayName: "Riley",
      roles: ["junior_officer"],
      roleAssignments: [],
      president: false,
      availability: "busy",
      returnAt: null,
      backupMembershipId: null,
      coverageName: null,
      coverageValid: true,
      workload: 2,
      capabilities: { draft: true, edit: true, approve: false },
      lastRecordedActivity: null,
    },
  ],
};

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
});

describe("team console", () => {
  it("shows a same-organization roster and self-service without exposing member IDs", () => {
    const { container } = render(<TeamConsole data={data} />);
    expect(screen.getByText("Executive")).toBeInTheDocument();
    expect(screen.getByText("Junior Officer")).toBeInTheDocument();
    expect(screen.getByText(/2 active assignments/)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Save availability" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Manage member")).toBeNull();
    expect(container.textContent).not.toContain(officerId);
  });

  it("opens a reasoned reassignment dialog for managers", () => {
    Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
      configurable: true,
      value: function (this: HTMLDialogElement) {
        this.open = true;
      },
    });
    render(
      <TeamConsole
        data={{
          ...data,
          canManage: true,
          projects: [{ id: projectId, title: "Launch" }],
          assignments: [
            {
              id: targetAssignmentId,
              projectId,
              membershipId: officerId,
              displayName: "Riley",
              role: "writer",
            },
          ],
          work: [
            {
              assignmentId,
              currentProjectAssignmentId: ownId,
              contentId: officerId,
              contentVersion: 2,
              title: "Launch caption",
              projectId,
              projectTitle: "Launch",
              responsibility: "writer",
              assigneeName: "Alex",
            },
          ],
        }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Reassign" }));
    expect(
      screen.getByRole("dialog", { name: "Reassign Launch caption" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Existing approvals are invalidated/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Confirm reassignment" }),
    ).toBeInTheDocument();
  });

  it("explains when reassignment has no available project assignee", () => {
    Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
      configurable: true,
      value: function (this: HTMLDialogElement) {
        this.open = true;
      },
    });
    render(
      <TeamConsole
        data={{
          ...data,
          canManage: true,
          work: [
            {
              assignmentId,
              currentProjectAssignmentId: ownId,
              contentId: officerId,
              contentVersion: 2,
              title: "Launch caption",
              projectId,
              projectTitle: "Launch",
              responsibility: "writer",
              assigneeName: "Alex",
            },
          ],
        }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Reassign" }));
    expect(screen.getByRole("status")).toHaveTextContent(
      "No available assigned officer",
    );
    expect(
      screen.getByRole("button", { name: "Confirm reassignment" }),
    ).toBeDisabled();
  });
});
