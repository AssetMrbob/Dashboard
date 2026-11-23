import { Placeholder } from "@/components/placeholder";
import { ClipboardCheck } from "lucide-react";

export const metadata = { title: "Validasi KPI" };

export default function Page() {
  return (
    <Placeholder
      title="Validasi KPI"
      icon={ClipboardCheck}
      desc="Leader memberi catatan atau mengubah angka, validasi akhir oleh Bayu."
      hint="Proses validasi akan tersedia setelah modul KPI Scorecard selesai dibangun."
    />
  );
}
