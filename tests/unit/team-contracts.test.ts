import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { availabilityInput, reassignInput } from "@/features/team/schemas";

const migration = readFileSync(
  resolve(
    process.cwd(),
    "supabase/migrations/20261130000100_phase_08_team_management.sql",
  ),
  "utf8",
);
const phase03 = readFileSync(
  resolve(
    process.cwd(),
    "supabase/migrations/20261025000100_phase_03_projects_content.sql",
  ),
  "utf8",
);
const id = "00000000-0000-4000-8000-000000000001";
const backupId = "00000000-0000-4000-8000-000000000002";

describe("team management contracts", () => {
  it("requires a backup only for delegation and a reason for every change", () => {
    const base = {
      membershipId: id,
      status: "available",
      reasonCategory: "other",
      reason: "Returned",
      returnAt: null,
      backupMembershipId: null,
    };
    expect(availabilityInput.safeParse(base).success).toBe(true);
    expect(
      availabilityInput.safeParse({ ...base, status: "delegated" }).success,
    ).toBe(false);
    expect(
      availabilityInput.safeParse({
        ...base,
        status: "delegated",
        backupMembershipId: backupId,
      }).success,
    ).toBe(true);
    expect(
      availabilityInput.safeParse({ ...base, backupMembershipId: backupId })
        .success,
    ).toBe(false);
    expect(availabilityInput.safeParse({ ...base, reason: "" }).success).toBe(
      false,
    );
  });

  it("rejects stale or incomplete reassignment requests at the input boundary", () => {
    const base = {
      assignmentId: id,
      targetAssignmentId: backupId,
      contentVersion: "3",
      reason: "Coverage",
    };
    expect(reassignInput.safeParse(base).success).toBe(true);
    expect(
      reassignInput.safeParse({ ...base, contentVersion: "0" }).success,
    ).toBe(false);
    expect(reassignInput.safeParse({ ...base, reason: " " }).success).toBe(
      false,
    );
  });

  it("keeps table writes behind RLS and trusted audited RPCs", () => {
    for (const table of [
      "organization_member_availability",
      "organization_member_availability_events",
    ]) {
      expect(migration).toContain(
        `alter table public.${table} enable row level security`,
      );
    }
    expect(migration).toContain(
      "foreign key (backup_membership_id, organization_id)",
    );
    expect(migration).toContain(
      "private.has_active_membership(v_member.organization_id)",
    );
    expect(migration).toContain(
      "v_backup.organization_id <> v_member.organization_id",
    );
    expect(migration).toContain(
      "v_member.user_id <> v_actor and not v_manager",
    );
    expect(migration).toContain("organization_member_availability_events");
    expect(migration).not.toContain("organization_member_functional_roles");
    expect(migration).not.toContain("member_functional_role");
    expect(migration).toContain("p_expected_content_version");
    expect(migration).toContain(
      "private.has_organization_role(v_item.organization_id, 'pro')",
    );
    expect(migration).toContain(
      "private.member_is_available(v_target.membership_id)",
    );
    expect(migration).toContain(
      "content_responsibility_granted', 'team_reassignment'",
    );
  });

  it("reuses the existing membership key and advances versions for draft reassignments", () => {
    expect(phase03).toContain(
      "add constraint organization_memberships_id_organization_unique",
    );
    expect(migration).not.toContain(
      "add constraint organization_memberships_id_organization_unique",
    );
    expect(migration).toContain(
      "private.is_current_project_assignment(v_old.project_assignment_id)",
    );
    expect(migration).toContain(
      "if (select record_version from public.content_items where id = v_item.id) = p_expected_content_version then",
    );
    expect(migration).toContain(
      "and ca.revoked_at is null and private.is_current_project_assignment(pa.id)",
    );
  });

  it("prevents an administrator from revoking their own or the final admin role", () => {
    expect(migration).toContain(
      "create or replace function public.revoke_organization_role(",
    );
    expect(migration).toContain("v_membership.user_id = v_actor or not exists");
    expect(migration).toContain(
      "other_role.role = 'org_admin' and other_role.revoked_at is null",
    );
    expect(migration).toContain(
      "'role_revoked', 'succeeded', 'organization_admin_role_revocation'",
    );
  });

  it("bounds legacy reasons during backfill and matches writer-only edit authority", () => {
    expect(migration).toContain("left(btrim(u.reason), 500), u.ends_at");
    const editCapability = migration.match(
      /'edit', exists \(select 1[\s\S]*?\),\n\s*'approve'/,
    )?.[0];
    expect(editCapability).toContain("ca.responsibility = 'writer'");
    expect(editCapability).toContain(
      "private.is_current_project_assignment(pa.id)",
    );
    expect(editCapability).toContain(
      "private.membership_has_role(m.id, 'junior_officer')",
    );
    expect(editCapability).toContain(
      "pa.role in ('publicity_head', 'co_project_head', 'project_head')",
    );
  });
});
