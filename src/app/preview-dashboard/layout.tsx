"use client";

import { useEffect } from "react";
import { ConfirmHost } from "@/components/spv3/confirm-dialog";
import { CreativeAiProvider } from "@/components/creative-ai/provider";
import { CreativeAiLauncher } from "@/components/creative-ai/launcher";
import { StackTableLabels } from "@/components/spv3/stack-table-labels";

// Realtime (DashboardRealtime) dimatikan sementara 16 Des 2026 untuk mengurangi beban database.
export default function PreviewDashboardLayout({ children }: { children: React.ReactNode }) {
  useEffect(() => () => {
    delete document.documentElement.dataset.spv3;
  }, []);

  return <CreativeAiProvider>{children}<CreativeAiLauncher /><ConfirmHost /><StackTableLabels /></CreativeAiProvider>;
}
