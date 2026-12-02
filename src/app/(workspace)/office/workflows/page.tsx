import type { Metadata } from "next";
import Link from "next/link";
import {
  addWorkflowStepAction,
  createStandardWorkflowAction,
  createWorkflowTemplateAction,
} from "@/features/office/actions";
import { getWorkflowDesk } from "@/features/office/data";
import { requireOfficeCapability } from "@/features/office/guard";
import { stepKindLabels } from "@/features/office/labels";
import { OfficeNotice } from "@/features/office/notice";
import { workflowStepKinds } from "@/features/office/schemas";
import {
  fieldClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/features/projects/styles";

export const metadata: Metadata = { title: "Review workflows" };

export default async function WorkflowDeskPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const { decision, client } = await requireOfficeCapability("workflows");
  const { notice } = await searchParams;
  const desk = await getWorkflowDesk(client, decision.organizationId);

  return (
    <main id="main-content" className="dashboard-main space-y-6">
      <header className="surface-panel">
        <p className="eyebrow">Approval paths</p>
        <h1 className="mt-2 text-3xl font-semibold">Review workflows</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--text-secondary)]">
          A Publicity Director or Organization Admin creates the template a
          caption uses when it is submitted. The standard path is Publicity
          Director review, then P.R.O. final approval. Turn on Director Override
          only when that template should allow an audited final approval by the
          Director.
        </p>
        <Link className={`${secondaryButtonClassName} mt-4`} href="/office">
          Back to office
        </Link>
      </header>
      <OfficeNotice notice={notice} />
      {!desk ? (
        <p className="surface-panel" role="alert">
          Workflow templates are unavailable.
        </p>
      ) : (
        <>
          <section
            className="surface-panel"
            aria-labelledby="standard-workflow"
          >
            <h2 id="standard-workflow" className="text-xl font-semibold">
              Standard Director then P.R.O. workflow
            </h2>
            <form
              action={createStandardWorkflowAction}
              className="mt-4 grid gap-3 sm:grid-cols-2"
            >
              <label className="text-sm">
                Name
                <input
                  name="name"
                  className={fieldClassName}
                  required
                  maxLength={120}
                />
              </label>
              <label className="flex items-center gap-2 self-end text-sm">
                <input name="allowDirectorOverride" type="checkbox" />
                Allow Director Override
              </label>
              <button
                className={`${primaryButtonClassName} w-fit`}
                type="submit"
              >
                Create standard workflow
              </button>
            </form>
          </section>
          <section className="surface-panel" aria-labelledby="blank-workflow">
            <h2 id="blank-workflow" className="text-xl font-semibold">
              Blank workflow
            </h2>
            <form
              action={createWorkflowTemplateAction}
              className="mt-4 grid gap-3 sm:grid-cols-2"
            >
              <label className="text-sm">
                Name
                <input
                  name="name"
                  className={fieldClassName}
                  required
                  maxLength={120}
                />
              </label>
              <label className="flex items-center gap-2 self-end text-sm">
                <input name="allowDirectorOverride" type="checkbox" />
                Allow Director Override
              </label>
              <button
                className={`${secondaryButtonClassName} w-fit`}
                type="submit"
              >
                Create blank workflow
              </button>
            </form>
          </section>
          <ul className="space-y-4">
            {desk.templates.map((template) => (
              <li className="surface-panel" key={template.id}>
                <h2 className="text-lg font-semibold">{template.name}</h2>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  {template.active ? "Active" : "Inactive"}
                  {template.allowDirectorOverride
                    ? " · Director Override allowed"
                    : " · Director Override off"}
                </p>
                <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
                  {template.steps.map((step) => (
                    <li key={step.id}>
                      {stepKindLabels[step.kind]}
                      {step.required ? "" : " · optional"}
                    </li>
                  ))}
                  {template.steps.length === 0 && (
                    <li className="list-none -ml-5 text-[var(--text-secondary)]">
                      No steps yet.
                    </li>
                  )}
                </ol>
                <form
                  action={addWorkflowStepAction}
                  className="mt-4 grid gap-3 sm:grid-cols-2"
                >
                  <input type="hidden" name="templateId" value={template.id} />
                  <label className="text-sm">
                    Step order
                    <input
                      name="order"
                      type="number"
                      min={1}
                      max={20}
                      defaultValue={template.steps.length + 1}
                      className={fieldClassName}
                      required
                    />
                  </label>
                  <label className="text-sm">
                    Step
                    <select name="kind" className={fieldClassName}>
                      {workflowStepKinds.map((kind) => (
                        <option key={kind} value={kind}>
                          {stepKindLabels[kind]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input name="required" type="checkbox" defaultChecked />
                    Required
                  </label>
                  <button
                    className={`${primaryButtonClassName} w-fit`}
                    type="submit"
                  >
                    Add step
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
