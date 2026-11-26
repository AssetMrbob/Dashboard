import type { Metadata } from "next";
import { TaskDasherView } from "@/components/task-dasher-view";

export const metadata: Metadata = {
  title: "Preview Task Dasher • Playful Anti-Slop Dashboard",
  description: "Uji coba dashboard dengan gaya visual fun, vibrant, dan berkarakter persis seperti Task Dasher Webflow template.",
};

export default function UjiDashboardPreviewPage() {
  return (
    <main className="min-h-screen bg-[#f6f8fb]">
      <TaskDasherView isStandalone={true} />
    </main>
  );
}
