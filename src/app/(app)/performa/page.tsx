import { Placeholder } from "@/components/placeholder";
import { TrendingUp } from "lucide-react";

export const metadata = { title: "Performa Konten" };

export default function Page() {
  return (
    <Placeholder
      title="Performa Konten"
      icon={TrendingUp}
      desc="Angka performa Instagram masuk otomatis, TikTok diisi manual oleh tim."
      hint="Integrasi data sosial media sedang dalam proses konfigurasi."
    />
  );
}
