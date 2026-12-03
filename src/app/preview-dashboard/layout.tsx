"use client";

import { useEffect } from "react";

export default function PreviewDashboardLayout({ children }: { children: React.ReactNode }) {
  useEffect(() => () => {
    delete document.documentElement.dataset.spv3;
  }, []);

  return children;
}
