import { Placeholder } from "@/components/placeholder";
import { BarChart3 } from "lucide-react";

export const metadata = { title: "KPI Scorecard" };

export default function Page() {
  return (
    <Placeholder
      title="KPI Scorecard"
      icon={BarChart3}
      desc="Skor KPI per orang, status pencapaian, dan kalender disiplin laporan."
      hint="Scorecard akan tersedia setelah sistem pengumpulan data KPI berjalan stabil."
    />
  );
}
