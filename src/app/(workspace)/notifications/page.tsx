import type { Metadata } from "next";
import { NotificationCenter } from "@/features/notifications/notification-center";

export const metadata: Metadata = { title: "Notifications" };

export default function NotificationsPage() {
  return (
    <main id="main-content" className="dashboard-main space-y-6">
      <header className="surface-panel">
        <p className="eyebrow">Your workspace</p>
        <h1 className="mt-2 text-3xl font-semibold">Notifications</h1>
      </header>
      <NotificationCenter />
    </main>
  );
}
