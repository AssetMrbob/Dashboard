import { Placeholder } from "@/components/placeholder";
import { Trophy } from "lucide-react";

export const metadata = { title: "Leaderboard" };

export default function Page() {
  return (
    <Placeholder
      title="Leaderboard"
      icon={Trophy}
      desc="Ranking gabungan semua tim berdasarkan skor KPI mingguan."
      hint="Fitur ini akan aktif setelah data KPI terkumpul selama minimal 1 bulan."
    />
  );
}
