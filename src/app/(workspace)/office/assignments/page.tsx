import type { Metadata } from "next";
import Link from "next/link";
import {
  grantProjectRoleAction,
  revokeProjectRoleAction,
} from "@/features/office/actions";
import { getAssignmentDesk } from "@/features/office/data";
import { requireOfficeCapability } from "@/features/office/guard";
import { projectRoleLabels } from "@/features/office/labels";
import { OfficeNotice } from "@/features/office/notice";
import { projectRoles } from "@/features/office/schemas";
import {
  fieldClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/features/projects/styles";

export const metadata: Metadata = { title: "Project roles" };

export default async function ProjectRolesPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const { decision, client } = await requireOfficeCapability("assignments");
  const { notice } = await searchParams;
  const desk = await getAssignmentDesk(client, decision.organizationId);

  return (
    <main id="main-content" className="dashboard-main space-y-6">
      <header className="surface-panel">
        <p className="eyebrow">Project assignments</p>
        <h1 className="mt-2 text-3xl font-semibold">
          Add or remove project roles
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--text-secondary)]">
          A project role is separate from an organization role. A Publicity
          Director or Organization Admin can grant publicity head, co-project
          head, project head, writer, or viewer, and can revoke a current
          assignment with a reason.
        </p>
        <Link className={`${secondaryButtonClassName} mt-4`} href="/office">
          Back to office
        </Link>
      </header>
      <OfficeNotice notice={notice} />
      {!desk ? (
        <p className="surface-panel" role="alert">
          Project roles are unavailable.
        </p>
      ) : (
        <>
          <section
            className="surface-panel"
            aria-labelledby="grant-project-role"
          >
            <h2 id="grant-project-role" className="text-xl font-semibold">
              Grant a project role
            </h2>
            <form
              action={grantProjectRoleAction}
              className="mt-4 grid gap-3 sm:grid-cols-2"
            >
              <label className="text-sm">
                Project
                <select name="projectId" className={fieldClassName} required>
                  <option value="">Choose a project</option>
                  {desk.projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm">
                Officer
                <select name="membershipId" className={fieldClassName} required>
                  <option value="">Choose an officer</option>
                  {desk.members.map((member) => (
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
                <select
                  name="role"
                  className={fieldClassName}
                  defaultValue="writer"
                >
                  {projectRoles.map((role) => (
                    <option key={role} value={role}>
                      {projectRoleLabels[role]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm">
                Ends (optional, UTC)
                <input
                  type="datetime-local"
                  name="endsAt"
                  className={fieldClassName}
                />
              </label>
              <button
                className={`${primaryButtonClassName} w-fit`}
                type="submit"
              >
                Grant project role
              </button>
            </form>
          </section>
          <section
            className="surface-panel"
            aria-labelledby="current-project-roles"
          >
            <h2 id="current-project-roles" className="text-xl font-semibold">
              Current project roles
            </h2>
            <ul className="mt-4 space-y-3">
              {desk.assignments.map((assignment) => (
                <li className="team-work-row" key={assignment.id}>
                  <div>
                    <p className="font-medium">
                      {assignment.displayName} ·{" "}
                      {projectRoleLabels[assignment.role]}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {assignment.projectTitle}
                      {assignment.endsAt
                        ? ` · ends ${new Date(assignment.endsAt).toLocaleString()}`
                        : ""}
                    </p>
                  </div>
                  <form
                    action={revokeProjectRoleAction}
                    className="flex flex-wrap items-end gap-2"
                  >
                    <input
                      type="hidden"
                      name="assignmentId"
                      value={assignment.id}
                    />
                    <label className="text-sm">
                      Reason
                      <input
                        name="reason"
                        className="team-field mt-1"
                        required
                        maxLength={500}
                      />
                    </label>
                    <button className={secondaryButtonClassName} type="submit">
                      Remove role
                    </button>
                  </form>
                </li>
              ))}
              {desk.assignments.length === 0 && (
                <li className="text-sm text-[var(--text-secondary)]">
                  No current project roles are recorded.
                </li>
              )}
            </ul>
          </section>
        </>
      )}
    </main>
  );
}
