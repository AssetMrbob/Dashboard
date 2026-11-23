import { Placeholder } from "@/components/placeholder";
import { BookOpen } from "lucide-react";

export const metadata = { title: "Panduan KPI" };

export default function Page() {
  return (
    <Placeholder
      title="Panduan KPI"
      icon={BookOpen}
      desc="Cara skor dihitung, status, dan sumber tiap indikator dijelaskan di sini."
      hint="Panduan akan diterbitkan bersamaan dengan peluncuran KPI Scorecard."
    />
  );
}
