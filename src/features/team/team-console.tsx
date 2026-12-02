"use client";

import { useRef, useState } from "react";
import { organizationRoleLabel } from "@/lib/auth/role-label";
import {
  assignTemporaryCoverageAction,
  grantOrganizationRoleAction,
  reassignCaptionAction,
  revokeOrganizationRoleAction,
} from "./actions";
import type { TeamData, CoverageWork } from "./data";
import { AvailabilityControl } from "./availability-control";

export function TeamConsole({ data }: { data: TeamData }) {
  const current = data.members.find(
    (member) => member.membershipId === data.currentMembershipId,
  );
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState<CoverageWork | null>(null);
  const reassignmentTargets = selected
    ? data.assignments.filter(
        (assignment) =>
          assignment.projectId === selected.projectId &&
          assignment.id !== selected.currentProjectAssignmentId,
      )
    : [];

  const openReassignment = (item: CoverageWork) => {
    setSelected(item);
    dialogRef.current?.showModal();
  };

  return (
    <div className="space-y-6">
      {current && (
        <section
          id="my-availability"
          className="surface-panel"
          aria-labelledby="my-availability-title"
        >
          <p className="eyebrow">Self service</p>
          <h2 id="my-availability-title" className="mt-2 text-xl font-semibold">
            My availability
          </h2>
          <p className="my-3 text-sm text-[var(--text-secondary)]">
            Your current status: {current.availability}.
          </p>
          <AvailabilityControl
            key={current.availability}
            member={current}
            members={data.members}
          />
        </section>
      )}
      <section className="surface-panel" aria-labelledby="roster-title">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="eyebrow">{"// PUBLICITY"}</p>
            <h2 id="roster-title" className="mt-2 text-xl font-semibold">
              Team roster
            </h2>
          </div>
          <span className="team-chip">
            {data.members.length} active members
          </span>
        </div>
        <ul className="mt-5 grid gap-4 xl:grid-cols-2">
          {data.members.map((member) => (
            <li key={member.membershipId} className="team-roster-card">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-semibold">{member.displayName}</h3>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {member.president && (
                      <span className="team-chip">President</span>
                    )}
                    {member.roles.length ? (
                      member.roles.map((role) => (
                        <span key={role} className="team-chip">
                          {organizationRoleLabel([role])}
                        </span>
                      ))
                    ) : (
                      <span className="team-chip">Member</span>
                    )}
                  </div>
                </div>
                <span className="team-chip">{member.availability}</span>
              </div>
              <p className="mt-3 text-sm text-[var(--text-secondary)]">
                {member.workload} active assignments · Last recorded activity:{" "}
                {member.lastRecordedActivity
                  ? new Date(member.lastRecordedActivity).toLocaleDateString()
                  : "None recorded"}
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Current scope: {member.capabilities.draft ? "Draft" : "—"} ·{" "}
                {member.capabilities.edit ? "Edit" : "—"} ·{" "}
                {member.capabilities.approve ? "Approve" : "—"}
              </p>
              {(member.returnAt || member.coverageName) && (
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  {member.returnAt
                    ? `Return: ${new Date(member.returnAt).toLocaleDateString()}`
                    : ""}
                  {member.coverageName
                    ? ` · Backup: ${member.coverageName}`
                    : ""}
                </p>
              )}
              {!member.coverageValid && (
                <p className="mt-2 text-xs text-[var(--attention)]">
                  Backup coverage needs a new available officer.
                </p>
              )}
              {(data.canManage || data.canManageRoles) &&
                member.membershipId !== data.currentMembershipId && (
                  <details className="mt-4 border-t border-white/10 pt-3">
                    <summary className="cursor-pointer text-sm font-medium">
                      Manage member
                    </summary>
                    <div className="mt-4 space-y-5">
                      {data.canManage && (
                        <AvailabilityControl
                          key={member.availability}
                          member={member}
                          members={data.members}
                          managed
                        />
                      )}
                      {data.canManageRoles && (
                        <form
                          action={grantOrganizationRoleAction}
                          className="grid gap-3 sm:grid-cols-2 border-t border-white/10 pt-4"
                        >
                          <input
                            type="hidden"
                            name="membershipId"
                            value={member.membershipId}
                          />
                          <label className="text-sm">
                            Organization role
                            <select name="role" className="team-field mt-1">
                              {[
                                "junior_officer",
                                "publicity_director",
                                "pro",
                                "executive",
                                "org_admin",
                              ].map((role) => (
                                <option key={role} value={role}>
                                  {organizationRoleLabel([
                                    role as (typeof member.roles)[number],
                                  ])}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="text-sm">
                            Reason
                            <input
                              name="reason"
                              required
                              maxLength={500}
                              className="team-field mt-1"
                            />
                          </label>
                          <button
                            className="auth-workspace-action w-fit"
                            type="submit"
                          >
                            Grant organization role
                          </button>
                        </form>
                      )}
                      {data.canManageRoles &&
                        member.roleAssignments.map(({ id, role }) => (
                          <form
                            key={id}
                            action={revokeOrganizationRoleAction}
                            className="flex flex-wrap items-end gap-2"
                          >
                            <input
                              type="hidden"
                              name="assignmentId"
                              value={id}
                            />
                            <label className="text-sm">
                              Revoke {organizationRoleLabel([role])} · reason
                              <input
                                name="reason"
                                required
                                maxLength={500}
                                className="team-field mt-1"
                              />
                            </label>
                            <button
                              className="auth-workspace-action"
                              type="submit"
                            >
                              Revoke
                            </button>
                          </form>
                        ))}
                    </div>
                  </details>
                )}
            </li>
          ))}
        </ul>
      </section>
      {data.canManage && (
        <section className="surface-panel" aria-labelledby="coverage-title">
          <p className="eyebrow">Coverage management</p>
          <h2 id="coverage-title" className="mt-2 text-xl font-semibold">
            Active captions
          </h2>
          <ul className="mt-4 space-y-2">
            {data.work.map((item) => (
              <li key={item.assignmentId} className="team-work-row">
                <div>
                  <p className="font-medium">{item.title}</p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {item.projectTitle} · {item.responsibility} ·{" "}
                    {item.assigneeName ?? "Officer"}
                  </p>
                </div>
                <button
                  className="auth-workspace-action"
                  type="button"
                  onClick={() => openReassignment(item)}
                >
                  Reassign
                </button>
              </li>
            ))}
            {data.work.length === 0 && (
              <li className="text-sm text-[var(--text-secondary)]">
                No active caption assignments to transfer.
              </li>
            )}
          </ul>
          <details className="mt-5 border-t border-white/10 pt-4">
            <summary className="cursor-pointer font-medium">
              Add temporary project coverage
            </summary>
            <form
              action={assignTemporaryCoverageAction}
              className="mt-4 grid gap-3 sm:grid-cols-2"
            >
              <label className="text-sm">
                Project
                <select name="projectId" className="team-field mt-1" required>
                  <option value="">Choose a project</option>
                  {data.projects.map(({ id, title }) => (
                    <option key={id} value={id}>
                      {title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm">
                Officer
                <select
                  name="membershipId"
                  className="team-field mt-1"
                  required
                >
                  {data.members
                    .filter(
                      (member) =>
                        member.availability === "available" &&
                        (member.roles.includes("junior_officer") ||
                          member.roles.includes("publicity_director")),
                    )
                    .map((member) => (
                      <option
                        key={member.membershipId}
                        value={member.membershipId}
                      >
                        {member.displayName}
                      </option>
                    ))}
                </select>
              </label>
              <label className="text-sm">
                Project role
                <select name="role" className="team-field mt-1">
                  <option value="writer">Writer</option>
                </select>
              </label>
              <label className="text-sm">
                Coverage ends (UTC)
                <input
                  type="datetime-local"
                  name="endsAt"
                  className="team-field mt-1"
                  required
                />
              </label>
              <label className="text-sm sm:col-span-2">
                Reason
                <input
                  name="reason"
                  className="team-field mt-1"
                  maxLength={500}
                  required
                />
              </label>
              <button className="auth-workspace-action w-fit" type="submit">
                Add coverage
              </button>
            </form>
          </details>
        </section>
      )}
      <p className="text-xs text-[var(--text-muted)]">
        Notion sync is unavailable while the integration is paused. Functional
        labels and backup status never grant approval access.
      </p>
      <dialog
        ref={dialogRef}
        className="team-dialog"
        aria-labelledby="reassignment-dialog-title"
        onClose={() => setSelected(null)}
      >
        {selected && (
          <form action={reassignCaptionAction} className="space-y-4">
            <h2
              id="reassignment-dialog-title"
              className="text-xl font-semibold"
            >
              Reassign {selected.title}
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Choose an available officer with an active assignment to this
              project. Existing approvals are invalidated.
            </p>
            <input
              type="hidden"
              name="assignmentId"
              value={selected.assignmentId}
            />
            <input
              type="hidden"
              name="contentVersion"
              value={selected.contentVersion}
            />
            <label className="block text-sm">
              New assignee
              <select
                className="team-field mt-1"
                name="targetAssignmentId"
                required
              >
                <option value="">Choose an officer</option>
                {reassignmentTargets.map((assignment) => (
                  <option key={assignment.id} value={assignment.id}>
                    {assignment.displayName ?? "Officer"} · {assignment.role}
                  </option>
                ))}
              </select>
            </label>
            {reassignmentTargets.length === 0 && (
              <p className="text-sm text-[var(--text-secondary)]" role="status">
                No available assigned officer for this project. Add temporary
                project coverage before reassigning this caption.
              </p>
            )}
            <label className="block text-sm">
              Reason
              <input
                name="reason"
                className="team-field mt-1"
                maxLength={500}
                required
              />
            </label>
            <div className="flex gap-3">
              <button
                className="auth-workspace-action"
                type="submit"
                disabled={reassignmentTargets.length === 0}
              >
                Confirm reassignment
              </button>
              <button
                className="auth-workspace-action"
                type="button"
                onClick={() => dialogRef.current?.close()}
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </dialog>
    </div>
  );
}
