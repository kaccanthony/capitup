import type { ReactNode } from "react";

export function ProjectWorkspace({
  eyebrow,
  title,
  description,
  actions,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="px-4 pb-24 pt-5 sm:px-7 md:px-10 md:pb-10">
      <header className="border-b border-white/8 pb-7">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="eyebrow">{eyebrow}</p>
            <h1 className="dashboard-title mt-2">{title}</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--text-secondary)] sm:text-base">
              {description}
            </p>
          </div>
          {actions && (
            <div className="flex flex-wrap items-center gap-3">{actions}</div>
          )}
        </div>
      </header>
      <main id="main-content" className="py-7">
        {children}
      </main>
    </div>
  );
}

export {
  fieldClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/features/projects/styles";
