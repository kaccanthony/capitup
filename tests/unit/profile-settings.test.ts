import { readFileSync } from "node:fs";
import { createElement } from "react";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ProfileForm } from "@/features/profile/profile-form";
import {
  organizationDetailsInput,
  profileInput,
} from "@/features/profile/schemas";

const migration = readFileSync(
  resolve(
    process.cwd(),
    "supabase/migrations/20261202000100_profile_organization_settings.sql",
  ),
  "utf8",
);

describe("profile and organization settings", () => {
  it("previews a typed HTTPS avatar and falls back to initials for an invalid address", () => {
    render(
      createElement(ProfileForm, {
        profile: {
          display_name: "Ada Lovelace",
          bio: null,
          avatar_url: null,
          theme: "synapse",
          institutional_identifier: null,
        },
        roles: ["junior_officer"],
      }),
    );
    const field = screen.getByRole("textbox", { name: "Avatar image address" });
    fireEvent.change(field, {
      target: { value: "https://example.com/avatar.png" },
    });
    expect(
      document.querySelector('img[src="https://example.com/avatar.png"]'),
    ).not.toBeNull();
    fireEvent.change(field, {
      target: { value: "http://example.com/avatar.png" },
    });
    expect(screen.getByText("AL")).toBeVisible();
  });
  it("accepts a personal profile and rejects a role change field", () => {
    const parsed = profileInput.safeParse({
      displayName: "Kent Capuno",
      bio: "Publicity writer",
      avatarUrl: "https://example.com/avatar.png",
      theme: "quiet",
      role: "org_admin",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).not.toHaveProperty("role");
    }
    expect(
      profileInput.safeParse({
        displayName: "Kent",
        bio: "",
        avatarUrl: "http://example.com/a.png",
        theme: "synapse",
      }).success,
    ).toBe(false);
  });

  it("keeps organization edits on name and description", () => {
    expect(
      organizationDetailsInput.safeParse({
        organizationId: "00000000-0000-4000-8000-000000000001",
        displayName: "FEU Tech ACM Student Chapter",
        description: "",
      }).success,
    ).toBe(true);
  });

  it("updates only the signed-in profile and requires an organization admin", () => {
    const ownProfile = migration.slice(
      migration.indexOf("function public.update_own_profile"),
      migration.indexOf("function public.update_organization_details"),
    );
    expect(ownProfile).toContain("where user_id = v_actor");
    expect(ownProfile).not.toContain("organization_role_assignments");
    expect(migration).toContain(
      "private.has_organization_role(p_organization_id, 'org_admin')",
    );
    expect(migration).not.toContain(
      "update public.organization_role_assignments",
    );
    expect(migration).not.toContain("set slug");
  });
});
