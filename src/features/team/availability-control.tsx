"use client";

import { useState } from "react";
import {
  setMemberAvailabilityAction,
  setOwnAvailabilityAction,
} from "./actions";
import type { TeamMember } from "./data";

export function AvailabilityControl({
  member,
  members,
  managed = false,
}: {
  member: TeamMember;
  members: TeamMember[];
  managed?: boolean;
}) {
  const [status, setStatus] = useState(member.availability);
  return (
    <form
      action={managed ? setMemberAvailabilityAction : setOwnAvailabilityAction}
      className="grid gap-3 sm:grid-cols-2"
    >
      {managed && (
        <input type="hidden" name="membershipId" value={member.membershipId} />
      )}
      <label className="text-sm">
        Status
        <select
          name="status"
          value={status}
          onChange={(event) =>
            setStatus(event.target.value as TeamMember["availability"])
          }
          className="team-field mt-1"
          required
        >
          <option value="available">Available</option>
          <option value="unavailable">Unavailable</option>
          <option value="busy">Busy</option>
          <option value="delegated">Delegated</option>
        </select>
      </label>
      <label className="text-sm">
        Reason category
        <select
          name="reasonCategory"
          defaultValue="other"
          className="team-field mt-1"
          required
        >
          <option value="academic">Academic</option>
          <option value="personal">Personal</option>
          <option value="other">Other</option>
        </select>
      </label>
      <label className="text-sm sm:col-span-2">
        Reason
        <input
          name="reason"
          className="team-field mt-1"
          maxLength={500}
          required
          placeholder="Brief reason for the change"
        />
      </label>
      <label className="text-sm">
        Return date and time, UTC (optional)
        <input
          name="returnAt"
          type="datetime-local"
          className="team-field mt-1"
        />
      </label>
      <label className="text-sm">
        Backup for delegated status
        <select
          name="backupMembershipId"
          defaultValue={member.backupMembershipId ?? ""}
          disabled={status !== "delegated"}
          required={status === "delegated"}
          className="team-field mt-1"
        >
          <option value="">No backup</option>
          {members
            .filter(
              (candidate) =>
                candidate.membershipId !== member.membershipId &&
                candidate.availability === "available",
            )
            .map((candidate) => (
              <option
                key={candidate.membershipId}
                value={candidate.membershipId}
              >
                {candidate.displayName}
              </option>
            ))}
        </select>
      </label>
      <p className="text-xs text-[var(--text-muted)] sm:col-span-2">
        A backup is required for Delegated. Coverage does not grant project or
        approval permissions.
      </p>
      <button className="auth-workspace-action w-fit" type="submit">
        Save availability
      </button>
    </form>
  );
}
