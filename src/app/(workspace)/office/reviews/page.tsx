import type { Metadata } from "next";
import Link from "next/link";
import { requireOfficeCapability } from "@/features/office/guard";
import { getReviewQueue } from "@/features/office/data";
import { stepKindLabels } from "@/features/office/labels";
import { OfficeNotice } from "@/features/office/notice";
import { ReviewDecisionForm } from "@/features/office/review-decision";
import { secondaryButtonClassName } from "@/features/projects/styles";

export const metadata: Metadata = { title: "Review decisions" };

export default async function ReviewDeskPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const { decision, client, capabilities } =
    await requireOfficeCapability("reviews");
  const { notice } = await searchParams;
  const queue = await getReviewQueue(client, decision.organizationId);

  return (
    <main id="main-content" className="dashboard-main space-y-6">
      <header className="surface-panel">
        <p className="eyebrow">Workflow decisions</p>
        <h1 className="mt-2 text-3xl font-semibold">Captions in review</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--text-secondary)]">
          A Publicity Director recommends a version or requests changes. The
          P.R.O. gives final approval. An eligible President or project head
          records the step assigned to them. A Director Override is labeled
          separately and requires a reason.
        </p>
        <Link className={`${secondaryButtonClassName} mt-4`} href="/office">
          Back to office
        </Link>
      </header>
      <OfficeNotice notice={notice} />
      {!queue ? (
        <p className="surface-panel" role="alert">
          The review queue is unavailable.
        </p>
      ) : (
        <ul className="space-y-4">
          {queue.map((item) => (
            <li className="surface-panel" key={item.contentId}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">{item.title}</h2>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    {item.projectTitle} · {item.status.replaceAll("_", " ")}
                    {item.workflow
                      ? ` · ${stepKindLabels[item.workflow.stepKind]}`
                      : ""}
                  </p>
                </div>
                <Link
                  className={secondaryButtonClassName}
                  href={`/projects/${item.projectId}/content/${item.contentId}`}
                >
                  Open caption
                </Link>
              </div>
              {item.workflow ? (
                <ReviewDecisionForm
                  instanceId={item.workflow.instanceId}
                  stepId={item.workflow.stepId}
                  stepKind={item.workflow.stepKind}
                  returnTo="/office/reviews"
                  canDirectOverride={capabilities.canDirectOverride}
                />
              ) : (
                <p className="mt-3 text-sm text-[var(--text-secondary)]">
                  This caption has no pending step to decide.
                </p>
              )}
            </li>
          ))}
          {queue.length === 0 && (
            <li className="surface-panel text-sm text-[var(--text-secondary)]">
              No captions are waiting for review in the projects you can see.
            </li>
          )}
        </ul>
      )}
    </main>
  );
}
