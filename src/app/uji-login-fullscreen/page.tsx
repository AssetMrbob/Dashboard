import type { Metadata } from "next";
import { AntiSlopLoginView } from "@/components/anti-slop-login-view";

export const metadata: Metadata = {
  title: "Preview Layar Penuh • Login Anti-Slop",
  description: "Uji coba visual tampilan login baru tanpa slop AI untuk Creative Dashboard Mr. Bob Kampung Inggris",
};

export default function UjiLoginFullscreenPage() {
  return (
    <main className="min-h-screen bg-app">
      <AntiSlopLoginView isStandalone={true} />
    </main>
  );
}
