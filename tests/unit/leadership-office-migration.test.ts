import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  resolve(
    process.cwd(),
    "supabase/migrations/20261201000100_leadership_office.sql",
  ),
  "utf8",
);

describe("leadership workflow template listing", () => {
  it("limits template listing to a director or organization admin", () => {
    expect(migration).toContain(
      "create or replace function public.list_organization_workflow_templates",
    );
    expect(migration).toContain(
      "private.has_organization_role(p_organization_id, 'publicity_director')",
    );
    expect(migration).toContain(
      "private.has_organization_role(p_organization_id, 'org_admin')",
    );
    expect(migration).toContain("raise exception 'access denied'");
  });
});
