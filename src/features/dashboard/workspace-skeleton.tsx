type Variant =
  "overview" | "captions" | "calendar" | "archive" | "projects" | "detail" | "team";

const cardCounts: Record<Variant, number> = {
  overview: 3,
  captions: 4,
  calendar: 7,
  archive: 4,
  projects: 4,
  detail: 3,
  team: 6,
};

export function WorkspaceSkeleton({ variant }: { variant: Variant }) {
  return (
    <main
      id="main-content"
      aria-busy="true"
      className="dashboard-main"
      data-loading-view={variant}
    >
      <div role="status" className="sr-only">
        Loading {variant} workspace
      </div>
      <div aria-hidden="true" className="mb-7 h-9 w-44 rounded bg-white/10" />
      <div
        className={
          variant === "calendar"
            ? "grid grid-cols-7 gap-2"
            : "grid gap-4 lg:grid-cols-2"
        }
        aria-hidden="true"
      >
        {Array.from({ length: cardCounts[variant] }, (_, index) => (
          <div key={index} className="surface-panel min-h-32 animate-pulse">
            <div className="h-4 w-1/3 rounded bg-white/10" />
            <div className="mt-5 h-3 w-3/4 rounded bg-white/8" />
            <div className="mt-3 h-3 w-1/2 rounded bg-white/8" />
          </div>
        ))}
      </div>
    </main>
  );
}
