"use client";

import { Suspense, useEffect } from "react";
import { DashboardRealtime } from "@/components/spv3/dashboard-realtime";
import { ConfirmHost } from "@/components/spv3/confirm-dialog";

export default function PreviewDashboardLayout({ children }: { children: React.ReactNode }) {
  useEffect(() => () => {
    delete document.documentElement.dataset.spv3;
  }, []);

  return <>{children}<ConfirmHost /><Suspense fallback={null}><DashboardRealtime /></Suspense></>;
}
