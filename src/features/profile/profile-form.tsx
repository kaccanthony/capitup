"use client";

import { useState } from "react";
import { organizationRoleLabel } from "@/lib/auth/role-label";
import type { OrganizationRole } from "@/types/database";
import {
  fieldClassName,
  primaryButtonClassName,
} from "@/features/projects/styles";
import { updateOwnProfileAction } from "./actions";
import type { ownProfileSchema } from "./schemas";
import type { z } from "zod";
import { AvatarImage } from "./avatar-image";

type ProfileRecord = z.infer<typeof ownProfileSchema>;

export function ProfileForm({
  profile,
  roles,
}: {
  profile: ProfileRecord;
  roles: readonly OrganizationRole[];
}) {
  const roleText = roles
    .map((role) => organizationRoleLabel([role]))
    .join(", ");
  const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url ?? "");
  const [displayName, setDisplayName] = useState(profile.display_name);

  return (
    <form action={updateOwnProfileAction} className="surface-panel space-y-5">
      <div className="flex items-center gap-4">
        <AvatarImage
          url={avatarUrl}
          name={displayName}
          className="size-16 rounded-full object-cover text-sm"
        />
        <div>
          <h2 className="text-lg font-semibold">{profile.display_name}</h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Personal details are yours. Your organization role is assigned.
          </p>
        </div>
      </div>
      <label className="block text-sm font-medium">
        Display name
        <input
          className={fieldClassName}
          defaultValue={profile.display_name}
          onChange={(event) => setDisplayName(event.target.value)}
          maxLength={120}
          name="displayName"
          required
        />
      </label>
      <label className="block text-sm font-medium">
        Bio
        <textarea
          className={fieldClassName}
          defaultValue={profile.bio ?? ""}
          maxLength={500}
          name="bio"
          rows={4}
        />
      </label>
      <label id="avatar" className="block scroll-mt-24 text-sm font-medium">
        Avatar image address
        <input
          className={fieldClassName}
          value={avatarUrl}
          onChange={(event) => setAvatarUrl(event.target.value)}
          inputMode="url"
          maxLength={500}
          name="avatarUrl"
          placeholder="https://"
        />
      </label>
      <p className="text-xs text-[var(--text-muted)]">
        Use an https image address, or leave this empty to keep your initials.
        Opening the profile asks that image host for the picture.
      </p>
      <label className="block text-sm font-medium">
        Workspace theme
        <select
          className={fieldClassName}
          defaultValue={profile.theme}
          name="theme"
        >
          <option value="synapse">Synapse — editorial canvas</option>
          <option value="quiet">Quiet — solid reading surfaces</option>
        </select>
      </label>
      <label className="block text-sm font-medium">
        Organization role
        <input
          aria-readonly="true"
          className={`${fieldClassName} cursor-not-allowed opacity-80`}
          disabled
          readOnly
          value={roleText || "Member"}
        />
      </label>
      {profile.institutional_identifier && (
        <label className="block text-sm font-medium">
          Institutional identifier
          <input
            aria-readonly="true"
            className={`${fieldClassName} cursor-not-allowed opacity-80`}
            disabled
            readOnly
            value={profile.institutional_identifier}
          />
        </label>
      )}
      <button className={primaryButtonClassName} type="submit">
        Save profile
      </button>
    </form>
  );
}
