export function OfficeNotice({ notice }: { notice?: string }) {
  if (!notice) return null;
  if (
    notice === "saved" ||
    notice === "granted" ||
    notice === "revoked" ||
    notice === "unavailable-marked" ||
    notice === "unavailable-revoked"
  ) {
    return (
      <p className="surface-panel" role="status">
        Change saved.
      </p>
    );
  }
  return (
    <p className="surface-panel" role="alert">
      The change could not be saved. Check the current record, the reason, and
      your role, then try again.
    </p>
  );
}
