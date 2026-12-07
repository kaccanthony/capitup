import type { Metadata } from "next";
import Link from "next/link";
import { getDashboardData } from "@/features/dashboard/data";
import { requireActiveMembership } from "@/lib/auth/authorization";

export const metadata: Metadata = { title: "Archive" };

function displayDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : new Intl.DateTimeFormat("en-US", {
        dateStyle: "medium",
        timeZone: "Asia/Manila",
      }).format(date);
}

export default async function ArchivePage({
  searchParams,
}: {
  searchParams: Promise<{ cursor?: string | string[] }>;
}) {
  const params = await searchParams;
  const cursor = Array.isArray(params.cursor)
    ? "invalid-duplicate-cursor"
    : (params.cursor ?? null);
  const decision = await requireActiveMembership();
  const data = await getDashboardData(decision, { archiveCursor: cursor });
  const page = data.kind === "ready" ? data.archivePage : undefined;

  return (
    <div>
      <header className="dashboard-header">
        <p className="eyebrow">
          {data.kind === "ready"
            ? data.organizationName
            : "Authorized workspace"}
        </p>
        <h1 id="archive-title" className="dashboard-title">
          Archive
        </h1>
        <p className="mt-3 text-sm text-[var(--text-secondary)]">
          Captions available to your current membership.
        </p>
      </header>
      <main
        id="main-content"
        aria-labelledby="archive-title"
        className="dashboard-main space-y-5"
      >
        {!page ? (
          <section className="surface-panel" role="alert">
            <h2 className="text-xl font-semibold">Workspace unavailable</h2>
            <p className="mt-3 text-sm text-[var(--text-secondary)]">
              We could not load your workspace data. Refresh the page or try
              again later.
            </p>
          </section>
        ) : (
          <section
            className="surface-panel"
            aria-labelledby="archived-captions-title"
          >
            <h2 id="archived-captions-title" className="text-xl font-semibold">
              Archived captions
            </h2>
            <p
              className="mt-2 text-sm text-[var(--text-secondary)]"
              aria-live="polite"
            >
              Showing {page.items.length} of {page.total} archived captions
            </p>
            {page.items.length === 0 ? (
              <p className="mt-4 text-sm text-[var(--text-secondary)]">
                No archived captions are available.
              </p>
            ) : (
              <ul className="mt-5 space-y-3">
                {page.items.map((item) => (
                  <li
                    key={item.id}
                    className="border-b border-white/10 pb-3 last:border-0 last:pb-0"
                  >
                    <Link
                      className="rounded-sm text-sm font-semibold text-[var(--lavender-soft)] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lavender-soft)]"
                      href={`/projects/${encodeURIComponent(item.projectId)}/content/${encodeURIComponent(item.id)}`}
                    >
                      {item.title}
                    </Link>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      Updated {displayDate(item.updatedAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
            {page.nextCursor && (
              <nav
                aria-label="Archive pages"
                className="mt-5 border-t border-white/10 pt-5"
              >
                <Link
                  href={`/archive?${new URLSearchParams({ cursor: page.nextCursor }).toString()}`}
                  className="inline-flex min-h-11 items-center rounded-lg border border-white/20 px-4 text-sm font-semibold text-[var(--lavender-soft)] transition-colors hover:border-[var(--lavender-soft)] hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lavender-soft)]"
                >
                  Next page
                </Link>
              </nav>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
