import { PageHeader } from "@/components/page-header";
import { Hammer } from "lucide-react";

export function Placeholder({ title, desc }: { title: string; desc: string }) {
  return (
    <>
      <PageHeader title={title} />
      <div className="card p-10 text-center">
        <Hammer className="size-6 mx-auto text-muted" strokeWidth={1.5} aria-hidden />
        <div className="mt-3 font-medium">Segera hadir</div>
        <p className="text-sm text-muted mt-1 max-w-sm mx-auto">{desc} Halaman ini dibangun di tahap berikutnya.</p>
      </div>
    </>
  );
}
