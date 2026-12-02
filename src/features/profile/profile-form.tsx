import { organizationRoleLabel } from "@/lib/auth/role-label";
import type { OrganizationRole } from "@/types/database";
import {
  fieldClassName,
  primaryButtonClassName,
} from "@/features/projects/styles";
import { updateOwnProfileAction } from "./actions";
import type { ownProfileSchema } from "./schemas";
import type { z } from "zod";

type ProfileRecord = z.infer<typeof ownProfileSchema>;

function initials(name: string) {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((part) => part[0]?.toUpperCase() ?? "").join("") || "C";
}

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
  const avatarIsHttps = profile.avatar_url?.startsWith("https://") ?? false;

  return (
    <form action={updateOwnProfileAction} className="surface-panel space-y-5">
      <div className="flex items-center gap-4">
        {avatarIsHttps && profile.avatar_url ? (
          // The address is a member-supplied https image. It is not a bundled asset.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            alt=""
            className="size-16 rounded-full object-cover"
            height={64}
            referrerPolicy="no-referrer"
            src={profile.avatar_url}
            width={64}
          />
        ) : (
          <span
            aria-hidden="true"
            className="grid size-16 place-items-center rounded-full bg-[var(--lavender)]/30 text-sm font-semibold"
          >
            {initials(profile.display_name)}
          </span>
        )}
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
      <label className="block text-sm font-medium">
        Avatar image address
        <input
          className={fieldClassName}
          defaultValue={profile.avatar_url ?? ""}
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
