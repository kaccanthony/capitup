import type { Metadata } from "next";
import { ProtectedWorkspace } from "@/features/auth/protected-workspace";

export const metadata: Metadata = {
  title: "Overview",
};

export default function OverviewPage() {
  return <ProtectedWorkspace view="overview" />;
}
