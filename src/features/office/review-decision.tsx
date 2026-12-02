import {
  decideReviewStepAction,
  directorOverrideAction,
} from "@/features/office/actions";
import { approvalButtonLabel, stepKindLabels } from "@/features/office/labels";
import {
  fieldClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/features/projects/styles";
import type { WorkflowStepKind } from "@/types/database";

export function ReviewDecisionForm({
  instanceId,
  stepId,
  stepKind,
  returnTo,
  canDirectOverride,
}: {
  instanceId: string;
  stepId: string;
  stepKind: WorkflowStepKind;
  returnTo: string;
  canDirectOverride: boolean;
}) {
  return (
    <div className="mt-4 space-y-4 border-t border-white/10 pt-4">
      <p className="text-sm text-[var(--text-secondary)]">
        Current step: {stepKindLabels[stepKind]}. The decision applies to this
        submitted version.
      </p>
      <form action={decideReviewStepAction} className="space-y-3">
        <input type="hidden" name="instanceId" value={instanceId} />
        <input type="hidden" name="stepId" value={stepId} />
        <input type="hidden" name="returnTo" value={returnTo} />
        <input type="hidden" name="action" value="approve" />
        <label className="block text-sm">
          Remark
          <input name="reason" className={fieldClassName} maxLength={500} />
        </label>
        <button className={primaryButtonClassName} type="submit">
          {approvalButtonLabel(stepKind)}
        </button>
      </form>
      <form action={decideReviewStepAction} className="space-y-3">
        <input type="hidden" name="instanceId" value={instanceId} />
        <input type="hidden" name="stepId" value={stepId} />
        <input type="hidden" name="returnTo" value={returnTo} />
        <input type="hidden" name="action" value="request_changes" />
        <label className="block text-sm">
          What needs to change
          <textarea
            name="reason"
            className={fieldClassName}
            required
            maxLength={500}
            rows={3}
          />
        </label>
        <button className={secondaryButtonClassName} type="submit">
          Request changes
        </button>
      </form>
      {canDirectOverride && (
        <form
          action={directorOverrideAction}
          className="space-y-3 rounded-xl border border-[var(--attention)]/40 p-3"
        >
          <p className="text-sm font-semibold">Director Override</p>
          <p className="text-xs leading-5 text-[var(--text-secondary)]">
            Final approval by the Publicity Director. The workflow template must
            allow an override, and the P.R.O. is notified.
          </p>
          <input type="hidden" name="instanceId" value={instanceId} />
          <input type="hidden" name="returnTo" value={returnTo} />
          <label className="block text-sm">
            Override reason
            <textarea
              name="reason"
              className={fieldClassName}
              required
              maxLength={500}
              rows={3}
            />
          </label>
          <button className={primaryButtonClassName} type="submit">
            Record Director Override
          </button>
        </form>
      )}
    </div>
  );
}
