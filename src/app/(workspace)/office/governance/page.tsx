import type { Metadata } from "next";
import Link from "next/link";
import { getGovernanceOverviewAction } from "@/features/governance/actions";
import { requireOfficeCapability } from "@/features/office/guard";
import { OfficeNotice } from "@/features/office/notice";
import { GovernancePanel } from "@/features/governance/governance-panel";
import { secondaryButtonClassName } from "@/features/projects/styles";

export const metadata: Metadata = { title: "Governance" };

export default async function OfficeGovernancePage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const { decision } = await requireOfficeCapability("governance");
  const { notice } = await searchParams;
  let overview: Awaited<ReturnType<typeof getGovernanceOverviewAction>>;
  try {
    const formData = new FormData();
    formData.set("organizationId", decision.organizationId);
    overview = await getGovernanceOverviewAction(formData);
  } catch {
    overview = { error: "Governance unavailable" };
  }

  return (
    <main
      id="main-content"
      className="dashboard-main governance-page space-y-6"
    >
      <header className="surface-panel">
        <p className="eyebrow">Executive authorization</p>
        <h1 className="mt-2 text-3xl font-semibold">
          President and availability
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--text-secondary)]">
          The website owner grants the President designation. The owner or a
          Publicity Director may revoke it. A Publicity Director or P.R.O. may
          mark a Junior Officer temporarily unavailable. Each change keeps an
          audit record.
        </p>
        <Link className={`${secondaryButtonClassName} mt-4`} href="/office">
          Back to office
        </Link>
      </header>
      <OfficeNotice notice={notice} />
      {"error" in overview ? (
        <p className="surface-panel" role="alert">
          Governance records are unavailable.
        </p>
      ) : (
        <GovernancePanel
          organizationId={decision.organizationId}
          overview={overview}
          members={overview.members}
        />
      )}
    </main>
  );
}
