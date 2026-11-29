export default function Loading() {
  return (
    <main className="app-background" aria-busy="true">
      <div className="surface-panel mx-auto mt-16 max-w-3xl" role="status">
        <span className="sr-only">Loading workspace</span>
        <div className="h-7 w-44 rounded bg-white/10" aria-hidden="true" />
        <div className="mt-6 h-4 w-3/4 rounded bg-white/8" aria-hidden="true" />
        <div className="mt-3 h-4 w-1/2 rounded bg-white/8" aria-hidden="true" />
      </div>
    </main>
  );
}
