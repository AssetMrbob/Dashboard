"use client";

import { useEffect } from "react";
import { ConfirmHost } from "@/components/spv3/confirm-dialog";
import { CreativeAiProvider } from "@/components/creative-ai/provider";
import { CreativeAiLauncher } from "@/components/creative-ai/launcher";

export default function PreviewDashboardLayout({ children }: { children: React.ReactNode }) {
  useEffect(() => () => {
    delete document.documentElement.dataset.spv3;
  }, []);

  return <CreativeAiProvider>{children}<CreativeAiLauncher /><ConfirmHost /></CreativeAiProvider>;
}
