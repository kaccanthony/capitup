"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Archive,
  Bell,
  CalendarDays,
  FileText,
  FolderKanban,
  House,
  ShieldCheck,
  UsersRound,
} from "lucide-react";
import { BrandMark } from "@/components/capitup/brand-mark";
import { LogoutButton } from "@/features/auth/logout-button";
import { AvatarImage } from "@/features/profile/avatar-image";
import { useUnreadNotificationCount } from "@/hooks/use-unread-notification-count";
import type { ProfileTheme } from "@/types/database";

function prefersOpenNav() {
  if (typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(min-width: 1100px)").matches;
}

const baseNavigation = [
  { href: "/overview", label: "Overview", icon: House },
  { href: "/captions", label: "Captions", icon: FileText },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/archive", label: "Archive", icon: Archive },
  { href: "/team", label: "Team", icon: UsersRound },
  { href: "/notifications", label: "Notifications", icon: Bell },
];

export function WorkspaceFrame({
  children,
  roleLabel,
  showOffice = false,
  theme = "synapse",
  displayName = null,
  avatarUrl = null,
  userId,
  initialUnreadCount = null,
}: {
  children: ReactNode;
  roleLabel: string;
  showOffice?: boolean;
  theme?: ProfileTheme;
  displayName?: string | null;
  avatarUrl?: string | null;
  userId?: string;
  initialUnreadCount?: number | null;
}) {
  const pathname = usePathname();
  const unreadCount = useUnreadNotificationCount(userId, initialUnreadCount);
  const overview = pathname === "/overview";
  const navigation = showOffice
    ? [
        ...baseNavigation,
        { href: "/office", label: "Office", icon: ShieldCheck },
      ]
    : baseNavigation;
  const activeHref = navigation.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
  )?.href;
  const [open, setOpen] = useState(false);
  const [legalDockSlotReady, setLegalDockSlotReady] = useState(false);
  const [profileMenu, setProfileMenu] = useState({
    open: false,
    path: pathname,
  });
  const profileOpen = profileMenu.open && profileMenu.path === pathname;
  const setProfileOpen = (next: boolean | ((current: boolean) => boolean)) =>
    setProfileMenu({
      open: typeof next === "function" ? next(profileOpen) : next,
      path: pathname,
    });
  const profileRef = useRef<HTMLDivElement>(null);
  const profileTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // Wait until this subtree hydrates before the root legal dock portals into it.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLegalDockSlotReady(true);
  }, []);

  useEffect(() => {
    if (profileMenu.path === pathname) return;
    // Clear the saved flag so returning to this route cannot reopen the menu.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setProfileMenu({ open: false, path: pathname });
  }, [pathname, profileMenu.path]);

  useEffect(() => {
    if (!profileOpen) return;
    const onPointer = (event: PointerEvent) => {
      if (!profileRef.current?.contains(event.target as Node))
        setProfileMenu({ open: false, path: pathname });
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setProfileMenu({ open: false, path: pathname });
        profileTriggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [profileOpen, pathname]);

  useEffect(() => {
    // Existing responsive navigation reset follows route changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!prefersOpenNav()) setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const toggleNav = () => setOpen((current) => !current);
  const unreadDescription =
    unreadCount === null
      ? "Unread count unavailable"
      : unreadCount === 0
        ? "No unread notifications"
        : `${unreadCount} unread notification${unreadCount === 1 ? "" : "s"}`;

  return (
    <div
      className="app-background"
      data-user-id={userId}
      data-initial-unread-count={initialUnreadCount ?? undefined}
    >
      <a className="skip-link" href="#main-content">
        Skip to workspace
      </a>
      <div
        className={`app-frame app-frame-authenticated ${overview ? "app-frame-overview" : "app-frame-workspace"}`}
        data-theme={theme}
        data-nav={open ? "open" : "closed"}
      >
        <div className="workspace-column min-w-0">
          <header className="dashboard-header" data-workspace-header>
            <div className="workspace-header-row flex w-full items-center justify-between">
              <div className="logo-slot">
                <button
                  type="button"
                  className="logo-toggle"
                  aria-expanded={open}
                  aria-controls="workspace-nav"
                  aria-label={open ? "Hide navigation" : "Show navigation"}
                  onClick={toggleNav}
                >
                  <BrandMark compact />
                </button>
              </div>
              <div className="workspace-header-copy">
                <p className="eyebrow">Your workspace</p>
                <p className="workspace-header-title">
                  Welcome, {roleLabel}.
                </p>
                {showOffice && (
                  <nav aria-label="Account" className="workspace-header-account">
                    <Link
                      href="/office"
                      className="text-xs text-[var(--lavender-soft)] hover:underline"
                    >
                      Open leadership office
                    </Link>
                  </nav>
                )}
              </div>
              <div className="workspace-header-actions">
                <div className="profile-menu" ref={profileRef}>
                  <button
                    ref={profileTriggerRef}
                    type="button"
                    className="profile-trigger"
                    aria-label="Open profile menu"
                    aria-haspopup="true"
                    aria-expanded={profileOpen}
                    aria-controls="profile-popover"
                    onClick={() => setProfileOpen((current) => !current)}
                  >
                    <AvatarImage
                      url={avatarUrl}
                      name={displayName?.trim() || roleLabel}
                      className="profile-trigger-image"
                    />
                  </button>
                  {profileOpen && (
                    <nav
                      id="profile-popover"
                      className="profile-popover"
                      aria-label="Profile menu"
                    >
                      <Link
                        href="/profile#avatar"
                        onClick={() => setProfileOpen(false)}
                      >
                        Profile
                      </Link>
                      <Link
                        href="/team#my-availability"
                        onClick={() => setProfileOpen(false)}
                      >
                        Update my availability
                      </Link>
                      <Link
                        href="/notifications"
                        aria-label="Notifications"
                        aria-describedby="workspace-profile-unread-description"
                        className="flex items-center justify-between gap-2"
                        onClick={() => setProfileOpen(false)}
                      >
                        <span>Notifications</span>
                        {unreadCount !== null && unreadCount > 0 && (
                          <span
                            aria-hidden="true"
                            className="inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-[var(--lavender-soft)] px-1.5 text-xs font-bold text-[#160b26]"
                          >
                            {unreadCount}
                          </span>
                        )}
                        <span
                          id="workspace-profile-unread-description"
                          className="sr-only"
                        >
                          {unreadDescription}
                        </span>
                      </Link>
                      <Link
                        href="/profile"
                        onClick={() => setProfileOpen(false)}
                      >
                        Settings
                      </Link>
                    </nav>
                  )}
                </div>
              </div>
            </div>
          </header>
          <div className="workspace-stage">
            <button
              type="button"
              className={open ? "nav-backdrop nav-backdrop-open" : "nav-backdrop"}
              aria-label="Hide navigation"
              aria-hidden={!open}
              tabIndex={open ? 0 : -1}
              onClick={() => setOpen(false)}
            />
            <nav
              id="workspace-nav"
              className={open ? "nav-drawer nav-drawer-open" : "nav-drawer"}
              aria-label="Primary navigation"
              inert={!open}
            >
              <p className="eyebrow">Navigate</p>
              <div className="nav-drawer-links">
                {navigation.map((item) => {
                  const Icon = item.icon;
                  const active = item.href === activeHref;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-label={
                        item.href === "/notifications" ? "Notifications" : undefined
                      }
                      aria-current={active ? "page" : undefined}
                      aria-describedby={
                        item.href === "/notifications"
                          ? "workspace-nav-unread-description"
                          : undefined
                      }
                      className={`nav-drawer-link ${active ? "nav-drawer-link-active" : ""}`}
                      onClick={() => {
                        if (!prefersOpenNav()) setOpen(false);
                      }}
                    >
                      <Icon
                        aria-hidden="true"
                        className="size-5"
                        strokeWidth={1.7}
                      />
                      <span>{item.label}</span>
                      {item.href === "/notifications" && (
                        <>
                          {unreadCount !== null && unreadCount > 0 && (
                            <span
                              aria-hidden="true"
                              className="ml-auto inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-[var(--lavender-soft)] px-1.5 text-xs font-bold text-[#160b26]"
                            >
                              {unreadCount}
                            </span>
                          )}
                          <span
                            id="workspace-nav-unread-description"
                            className="sr-only"
                          >
                            {unreadDescription}
                          </span>
                        </>
                      )}
                    </Link>
                  );
                })}
              </div>
              <div className="nav-drawer-logout">
                <LogoutButton />
              </div>
              {legalDockSlotReady && (
                <div id="legal-dock-slot" className="nav-drawer-legal" />
              )}
            </nav>
            <div data-workspace-content>{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
