import type { Metadata } from "next";
import Link from "next/link";
import {
  activateStyleVersionAction,
  appendStyleVersionAction,
  createStyleProfileAction,
} from "@/features/office/actions";
import { getStyleDesk } from "@/features/office/data";
import { requireOfficeCapability } from "@/features/office/guard";
import { OfficeNotice } from "@/features/office/notice";
import {
  fieldClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/features/projects/styles";

export const metadata: Metadata = { title: "Style profiles" };

export default async function StyleDeskPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const { decision, client, capabilities } =
    await requireOfficeCapability("styles");
  const { notice } = await searchParams;
  const desk = await getStyleDesk(client, decision.organizationId);

  return (
    <main id="main-content" className="dashboard-main space-y-6">
      <header className="surface-panel">
        <p className="eyebrow">Writing style</p>
        <h1 className="mt-2 text-3xl font-semibold">Style profiles</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--text-secondary)]">
          A Publicity Director or P.R.O. can author an organization or campaign
          profile. A Publicity Director, P.R.O., or Executive can activate a
          version. Activation is recorded and does not change captions already
          written.
        </p>
        <Link className={`${secondaryButtonClassName} mt-4`} href="/office">
          Back to office
        </Link>
      </header>
      <OfficeNotice notice={notice} />
      {!desk ? (
        <p className="surface-panel" role="alert">
          Style profiles are unavailable.
        </p>
      ) : (
        <>
          {capabilities.canAuthorStyles && (
            <section
              className="surface-panel"
              aria-labelledby="new-style-profile"
            >
              <h2 id="new-style-profile" className="text-xl font-semibold">
                New style profile
              </h2>
              <form
                action={createStyleProfileAction}
                className="mt-4 grid gap-3"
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
                <label className="text-sm">
                  Scope
                  <select
                    name="scope"
                    className={fieldClassName}
                    defaultValue="organization"
                  >
                    <option value="organization">Organization default</option>
                    <option value="campaign">Campaign</option>
                  </select>
                </label>
                <label className="text-sm">
                  Campaign project
                  <select
                    name="projectId"
                    className={fieldClassName}
                    defaultValue=""
                  >
                    <option value="">Organization-wide profile</option>
                    {desk.projects.map((project) => (
                      <option key={project.id} value={project.id}>
                        {project.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-sm">
                  Guidance
                  <textarea
                    name="guidance"
                    className={fieldClassName}
                    required
                    maxLength={4000}
                    rows={4}
                  />
                </label>
                <button
                  className={`${primaryButtonClassName} w-fit`}
                  type="submit"
                >
                  Create profile
                </button>
              </form>
            </section>
          )}
          <ul className="space-y-4">
            {desk.profiles.map((profile) => (
              <li className="surface-panel" key={profile.id}>
                <h2 className="text-lg font-semibold">{profile.name}</h2>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  {profile.scope}
                  {profile.projectTitle
                    ? ` · ${profile.projectTitle}`
                    : ""} · {profile.status}
                </p>
                <ul className="mt-3 space-y-2">
                  {profile.versions.map((version) => (
                    <li
                      className="flex flex-wrap items-center gap-3"
                      key={version.id}
                    >
                      <span className="text-sm">
                        Version {version.number}
                        {version.active ? " · active" : ""}
                      </span>
                      {!version.active && (
                        <form action={activateStyleVersionAction}>
                          <input
                            type="hidden"
                            name="profileId"
                            value={profile.id}
                          />
                          <input
                            type="hidden"
                            name="versionId"
                            value={version.id}
                          />
                          <button
                            className={secondaryButtonClassName}
                            type="submit"
                          >
                            Activate version
                          </button>
                        </form>
                      )}
                    </li>
                  ))}
                </ul>
                {capabilities.canAuthorStyles && (
                  <form
                    action={appendStyleVersionAction}
                    className="mt-4 space-y-3"
                  >
                    <input type="hidden" name="profileId" value={profile.id} />
                    <label className="block text-sm">
                      New version guidance
                      <textarea
                        name="guidance"
                        className={fieldClassName}
                        required
                        maxLength={4000}
                        rows={3}
                      />
                    </label>
                    <button
                      className={`${primaryButtonClassName} w-fit`}
                      type="submit"
                    >
                      Add version
                    </button>
                  </form>
                )}
              </li>
            ))}
            {desk.profiles.length === 0 && (
              <li className="text-sm text-[var(--text-secondary)]">
                No style profiles are visible for this organization.
              </li>
            )}
          </ul>
        </>
      )}
    </main>
  );
}
