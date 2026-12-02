import type { Metadata } from "next";
import Link from "next/link";
import { OfficeNotice } from "@/features/office/notice";
import { getOwnProfile } from "@/features/profile/data";
import { ProfileForm } from "@/features/profile/profile-form";
import { requireActiveMembership } from "@/lib/auth/authorization";
import { secondaryButtonClassName } from "@/features/projects/styles";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const decision = await requireActiveMembership();
  const profile = await getOwnProfile(decision.userId);
  const { notice } = await searchParams;
  const admin = decision.roles.includes("org_admin");

  return (
    <main id="main-content" className="dashboard-main space-y-6">
      <header className="surface-panel">
        <p className="eyebrow">ACMSynapse // PROFILE</p>
        <h1 className="mt-2 text-3xl font-semibold">Your profile</h1>
        <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)]">
          Update the name, bio, avatar, and theme other members see.
          Organization roles stay with the people authorized to grant them.
        </p>
        {admin && (
          <Link
            className={`${secondaryButtonClassName} mt-4`}
            href="/office/organization"
          >
            Organization settings
          </Link>
        )}
      </header>
      <OfficeNotice notice={notice} />
      {profile ? (
        <ProfileForm profile={profile} roles={decision.roles} />
      ) : (
        <p className="surface-panel" role="alert">
          Profile details are unavailable until the profile settings are present
          in this database.
        </p>
      )}
    </main>
  );
}
