"use client";

import { useState } from "react";

export function AvatarImage({
  url,
  name,
  className,
}: {
  url: string | null;
  name: string;
  className: string;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const parts = name.trim().split(/\s+/).slice(0, 2);
  const initials =
    parts.map((part) => part[0]?.toUpperCase() ?? "").join("") || "C";
  let validUrl = false;
  try {
    validUrl = !!url && new URL(url).protocol === "https:";
  } catch {
    validUrl = false;
  }

  if (validUrl && url && failedUrl !== url) {
    // The address is member supplied and is not a bundled asset.
    /* eslint-disable @next/next/no-img-element */
    return (
      <img
        alt=""
        className={className}
        src={url}
        referrerPolicy="no-referrer"
        onError={() => setFailedUrl(url)}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`${className} grid place-items-center bg-[var(--lavender)]/30 font-semibold`}
    >
      {initials}
    </span>
  );
}
