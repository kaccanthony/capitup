import type { Metadata } from "next";
import Link from "next/link";
import { requireActiveMembership } from "@/lib/auth/authorization";
import { officeCapabilities } from "@/features/office/capabilities";
import { getTeamData } from "@/features/team/data";
import { TeamConsole } from "@/features/team/team-console";
import { primaryButtonClassName } from "@/features/projects/styles";

export const metadata: Metadata = { title: "Team" };

export default async function TeamPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const decision = await requireActiveMembership();
  const data = await getTeamData(decision).catch(() => null);
  const { notice } = await searchParams;
  const office = officeCapabilities(decision.roles);
  return (
    <main id="main-content" className="dashboard-main space-y-6">
      <header className="surface-panel">
        <p className="eyebrow">ACMSynapse // TEAM</p>
        <h1 className="mt-2 text-3xl font-semibold">
          Team availability and coverage
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          Review recorded workload, update your status, and coordinate caption
          coverage.
        </p>
        {office.showOffice && (
          <Link className={`${primaryButtonClassName} mt-4`} href="/office">
            Open leadership office
          </Link>
        )}
      </header>
      {notice === "saved" && (
        <p role="status" className="surface-panel">
          Team change saved.
        </p>
      )}
      {notice === "failed" && (
        <p role="alert" className="surface-panel">
          Change could not be saved. Check the current assignment, permissions,
          and reason, then try again.
        </p>
      )}
      {data ? (
        <TeamConsole data={data} />
      ) : (
        <p role="alert" className="surface-panel">
          Team data is unavailable. Please try again later.
        </p>
      )}
    </main>
  );
}
