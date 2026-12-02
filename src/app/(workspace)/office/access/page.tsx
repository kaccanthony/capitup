import type { Metadata } from "next";
import Link from "next/link";
import { organizationRoleLabel } from "@/lib/auth/role-label";
import {
  grantAccessRoleAction,
  inviteMemberAction,
  revokeAccessRoleAction,
  setMembershipStatusAction,
} from "@/features/office/actions";
import { getAccessDesk } from "@/features/office/data";
import { requireOfficeCapability } from "@/features/office/guard";
import { OfficeNotice } from "@/features/office/notice";
import { organizationRoles } from "@/features/office/schemas";
import {
  fieldClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/features/projects/styles";
import type { OrganizationRole } from "@/types/database";

export const metadata: Metadata = { title: "Organization access" };

export default async function OrganizationAccessPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const { decision, client } = await requireOfficeCapability("access");
  const { notice } = await searchParams;
  const desk = await getAccessDesk(client, decision.organizationId);

  return (
    <main id="main-content" className="dashboard-main space-y-6">
      <header className="surface-panel">
        <p className="eyebrow">Organization administration</p>
        <h1 className="mt-2 text-3xl font-semibold">
          Membership and organization roles
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--text-secondary)]">
          An Organization Admin invites a member, changes a claimed membership
          between active, suspended, and expired, and adds or removes
          organization roles. Those roles stay separate from project
          assignments.
        </p>
        <Link className={`${secondaryButtonClassName} mt-4`} href="/office">
          Back to office
        </Link>
      </header>
      <OfficeNotice notice={notice} />
      {!desk ? (
        <p className="surface-panel" role="alert">
          Organization access is unavailable.
        </p>
      ) : (
        <>
          <section className="surface-panel" aria-labelledby="invite-member">
            <h2 id="invite-member" className="text-xl font-semibold">
              Invite a member
            </h2>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              The initial role is applied when the invited person claims the
              membership.
            </p>
            <form
              action={inviteMemberAction}
              className="mt-4 grid gap-3 sm:grid-cols-2"
            >
              <label className="text-sm">
                Institutional email
                <input
                  name="email"
                  type="email"
                  required
                  className={fieldClassName}
                />
              </label>
              <label className="text-sm">
                Initial organization role
                <select
                  name="initialRole"
                  className={fieldClassName}
                  defaultValue="junior_officer"
                >
                  {organizationRoles.map((role) => (
                    <option key={role} value={role}>
                      {organizationRoleLabel([role])}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm">
                Invitation ends (optional, UTC)
                <input
                  type="datetime-local"
                  name="validUntil"
                  className={fieldClassName}
                />
              </label>
              <button
                className={`${primaryButtonClassName} w-fit self-end`}
                type="submit"
              >
                Send invitation
              </button>
            </form>
          </section>
          <ul className="grid gap-4">
            {desk.members.map((member) => (
              <li className="surface-panel" key={member.membershipId}>
                <h2 className="text-lg font-semibold">{member.displayName}</h2>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  {member.email ?? "No email recorded"} · {member.status}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {member.roles.length ? (
                    member.roles.map((role) => (
                      <span className="team-chip" key={role.id}>
                        {organizationRoleLabel([role.role])}
                      </span>
                    ))
                  ) : (
                    <span className="team-chip">
                      No active organization role
                    </span>
                  )}
                </div>
                {member.claimed ? (
                  <form
                    action={setMembershipStatusAction}
                    className="mt-4 flex flex-wrap items-end gap-2"
                  >
                    <input
                      type="hidden"
                      name="membershipId"
                      value={member.membershipId}
                    />
                    <label className="text-sm">
                      Membership status
                      <select
                        name="status"
                        className="team-field mt-1"
                        defaultValue={member.status}
                      >
                        <option value="active">Active</option>
                        <option value="suspended">Suspended</option>
                        <option value="expired">Expired</option>
                      </select>
                    </label>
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
                      Update status
                    </button>
                  </form>
                ) : null}
                {member.claimed ? (
                  <>
                    <form
                      action={grantAccessRoleAction}
                      className="mt-4 flex flex-wrap items-end gap-2"
                    >
                      <input
                        type="hidden"
                        name="membershipId"
                        value={member.membershipId}
                      />
                      <label className="text-sm">
                        Add organization role
                        <select name="role" className="team-field mt-1">
                          {organizationRoles.map((role) => (
                            <option key={role} value={role}>
                              {organizationRoleLabel([
                                role as OrganizationRole,
                              ])}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="text-sm">
                        Reason
                        <input
                          name="reason"
                          className="team-field mt-1"
                          required
                          maxLength={500}
                        />
                      </label>
                      <button className={primaryButtonClassName} type="submit">
                        Add role
                      </button>
                    </form>
                    {member.roles.map((role) => (
                      <form
                        key={role.id}
                        action={revokeAccessRoleAction}
                        className="mt-3 flex flex-wrap items-end gap-2"
                      >
                        <input
                          type="hidden"
                          name="assignmentId"
                          value={role.id}
                        />
                        <label className="text-sm">
                          Remove {organizationRoleLabel([role.role])} · reason
                          <input
                            name="reason"
                            className="team-field mt-1"
                            required
                            maxLength={500}
                          />
                        </label>
                        <button
                          className={secondaryButtonClassName}
                          type="submit"
                        >
                          Remove role
                        </button>
                      </form>
                    ))}
                  </>
                ) : (
                  <p className="mt-3 text-sm text-[var(--text-secondary)]">
                    This invitation applies its initial role when the person
                    claims membership.
                  </p>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
