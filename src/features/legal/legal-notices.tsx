"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { legalNotices, type LegalNotice } from "./notices";

export function LegalNotices() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [noticeId, setNoticeId] = useState<LegalNotice["id"] | null>(null);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const notice = legalNotices.find((item) => item.id === noticeId) ?? null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (notice && !dialog.open) dialog.showModal();
    if (!notice && dialog.open) dialog.close();
  }, [notice]);

  useEffect(() => {
    const findSlot = () => {
      const next = document.getElementById("legal-dock-slot");
      setSlot((current) => (current === next ? current : next));
    };
    findSlot();
    const observer = new MutationObserver(findSlot);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  const dock = (
    <div className="legal-dock" hidden={notice !== null}>
      {legalNotices.map((item) => (
        <button
          className="legal-dock__button"
          key={item.id}
          onClick={() => setNoticeId(item.id)}
          type="button"
        >
          {item.label}
        </button>
      ))}
    </div>
  );

  return (
    <>
      {slot ? createPortal(dock, slot) : dock}
      <dialog
        aria-labelledby={titleId}
        className="legal-dialog"
        onClose={() => setNoticeId(null)}
        ref={dialogRef}
      >
        {notice && (
          <>
            <h2 id={titleId}>{notice.title}</h2>
            <div className="legal-dialog__body">
              {notice.sections.map((section) => (
                <section key={section.heading}>
                  <h3>{section.heading}</h3>
                  {section.paragraphs.map((paragraph) => (
                    <p key={paragraph}>{paragraph}</p>
                  ))}
                </section>
              ))}
            </div>
            <button
              className="legal-dialog__close"
              onClick={() => dialogRef.current?.close()}
              type="button"
            >
              Close
            </button>
          </>
        )}
      </dialog>
    </>
  );
}
