"use client";

import { Suspense, useEffect } from "react";
import { DashboardRealtime } from "@/components/spv3/dashboard-realtime";
import { ConfirmHost } from "@/components/spv3/confirm-dialog";
import { CreativeAiProvider } from "@/components/creative-ai/provider";
import { CreativeAiLauncher } from "@/components/creative-ai/launcher";
import { StackTableLabels } from "@/components/spv3/stack-table-labels";

export default function PreviewDashboardLayout({ children }: { children: React.ReactNode }) {
  useEffect(() => () => {
    delete document.documentElement.dataset.spv3;
  }, []);

  return <CreativeAiProvider>{children}<CreativeAiLauncher /><ConfirmHost /><StackTableLabels /><Suspense fallback={null}><DashboardRealtime /></Suspense></CreativeAiProvider>;
}
