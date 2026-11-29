"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

export function VersionVisibilityToggle() {
  const [visible, setVisible] = useState(true);

  return (
    <div className="version-visibility">
      {visible && <span className="version-visibility__label">V 0.8.5</span>}
      <button
        type="button"
        className="version-visibility__button"
        aria-label={visible ? "Hide version number" : "Show version number"}
        aria-pressed={visible}
        onClick={() => setVisible((current) => !current)}
      >
        {visible ? (
          <EyeOff size={15} aria-hidden="true" />
        ) : (
          <Eye size={15} aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
