import type { Metadata } from "next";
import Link from "next/link";
import { requireActiveMembership } from "@/lib/auth/authorization";
import {
  officeCapabilities,
  officeLinks,
} from "@/features/office/capabilities";
import { OfficeNotice } from "@/features/office/notice";
import { primaryButtonClassName } from "@/features/projects/styles";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Office" };

export default async function OfficePage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const decision = await requireActiveMembership();
  const capabilities = officeCapabilities(decision.roles);
  if (!capabilities.showOffice) redirect("/overview");
  const { notice } = await searchParams;
  const links = officeLinks(capabilities);

  return (
    <main id="main-content" className="dashboard-main space-y-6">
      <header className="surface-panel">
        <p className="eyebrow">Leadership office</p>
        <h1 className="mt-2 text-3xl font-semibold">
          Director, P.R.O., and executive tools
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--text-secondary)]">
          Each button opens a function your current organization role can use.
          The server still checks the action when you submit it.
        </p>
      </header>
      <OfficeNotice notice={notice} />
      <ul className="grid gap-4 lg:grid-cols-2">
        {links.map((link) => (
          <li className="surface-panel flex flex-col" key={link.href}>
            <h2 className="text-lg font-semibold">{link.label}</h2>
            <p className="mt-2 flex-1 text-sm leading-6 text-[var(--text-secondary)]">
              {link.description}
            </p>
            <Link
              className={`${primaryButtonClassName} mt-4 w-fit`}
              href={link.href}
            >
              Open {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
