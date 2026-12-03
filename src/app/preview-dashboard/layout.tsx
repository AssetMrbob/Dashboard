"use client";

import { useEffect } from "react";
import { ConfirmHost } from "@/components/spv3/confirm-dialog";

export default function PreviewDashboardLayout({ children }: { children: React.ReactNode }) {
  useEffect(() => () => {
    delete document.documentElement.dataset.spv3;
  }, []);

  return <>{children}<ConfirmHost /></>;
}
