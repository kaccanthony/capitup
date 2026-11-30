"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Archive,
  CalendarDays,
  FileText,
  FolderKanban,
  House,
} from "lucide-react";
import { BrandMark } from "@/components/capitup/brand-mark";
import { LogoutButton } from "@/features/auth/logout-button";
import { NotificationCenter } from "@/features/notifications/notification-center";

const navigation = [
  { href: "/overview", label: "Overview", icon: House },
  { href: "/captions", label: "Captions", icon: FileText },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/archive", label: "Archive", icon: Archive },
];

export function WorkspaceFrame({
  children,
  roleLabel,
}: {
  children: ReactNode;
  roleLabel: string;
}) {
  const pathname = usePathname();
  const activeHref = navigation.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
  )?.href;

  return (
    <div className="app-background">
      <a className="skip-link" href="#main-content">
        Skip to workspace
      </a>
      <NotificationCenter />
      <div
        className={`app-frame app-frame-authenticated${pathname === "/overview" ? " app-frame-overview" : ""}`}
      >
        <nav className="nav-rail" aria-label="Primary navigation">
          <div className="flex justify-center py-1">
            <BrandMark compact />
          </div>
          <div className="mt-5 flex flex-col items-center gap-2">
            {navigation.map((item) => {
              const Icon = item.icon;
              const active = item.href === activeHref;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`nav-item group ${active ? "nav-item-active" : ""}`}
                >
                  <Icon
                    aria-hidden="true"
                    className="size-5"
                    strokeWidth={1.7}
                  />
                  <span className="nav-label">{item.label}</span>
                  <span className="nav-tooltip" aria-hidden="true">
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </nav>
        <div className="workspace-column min-w-0">
          <header className="dashboard-header" data-workspace-header>
            <div className="mb-4 flex items-center justify-between md:hidden">
              <BrandMark />
              <LogoutButton />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="eyebrow">Your workspace</p>
                <p className="text-xl font-semibold tracking-tight">
                  Welcome, {roleLabel}.
                </p>
              </div>
              <span className="hidden md:inline-flex">
                <LogoutButton />
              </span>
            </div>
          </header>
          <div data-workspace-content>{children}</div>
        </div>
      </div>
      <nav className="mobile-navigation" aria-label="Mobile navigation">
        {navigation.slice(0, 4).map((item) => {
          const Icon = item.icon;
          const active = item.href === activeHref;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`mobile-nav-item ${active ? "mobile-nav-item-active" : ""}`}
            >
              <Icon aria-hidden="true" className="size-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
