import type { Metadata } from "next";
import Link from "next/link";
import { OfficeNotice } from "@/features/office/notice";
import { requireOfficeCapability } from "@/features/office/guard";
import { updateOrganizationDetailsAction } from "@/features/profile/actions";
import { getOrganizationDetails } from "@/features/profile/data";
import {
  fieldClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/features/projects/styles";

export const metadata: Metadata = { title: "Organization" };

export default async function OrganizationSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const { decision } = await requireOfficeCapability("organization");
  const organization = await getOrganizationDetails(decision.organizationId);
  const { notice } = await searchParams;

  return (
    <main id="main-content" className="dashboard-main space-y-6">
      <header className="surface-panel">
        <p className="eyebrow">ACMSynapse // ORGANIZATION</p>
        <h1 className="mt-2 text-3xl font-semibold">Organization settings</h1>
        <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)]">
          An Organization Admin can rename this workspace and update its
          description. The address slug stays fixed.
        </p>
        <Link className={`${secondaryButtonClassName} mt-4`} href="/office">
          Back to office
        </Link>
      </header>
      <OfficeNotice notice={notice} />
      {organization ? (
        <form
          action={updateOrganizationDetailsAction}
          className="surface-panel space-y-5"
        >
          <label className="block text-sm font-medium">
            Organization name
            <input
              className={fieldClassName}
              defaultValue={organization.display_name}
              maxLength={120}
              name="displayName"
              required
            />
          </label>
          <label className="block text-sm font-medium">
            Description
            <textarea
              className={fieldClassName}
              defaultValue={organization.description ?? ""}
              maxLength={500}
              name="description"
              rows={4}
            />
          </label>
          <label className="block text-sm font-medium">
            Slug
            <input
              aria-readonly="true"
              className={`${fieldClassName} cursor-not-allowed opacity-80`}
              disabled
              readOnly
              value={organization.slug}
            />
          </label>
          <button className={primaryButtonClassName} type="submit">
            Save organization
          </button>
        </form>
      ) : (
        <p className="surface-panel" role="alert">
          Organization details are unavailable.
        </p>
      )}
    </main>
  );
}
