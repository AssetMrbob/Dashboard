import { PageHeader } from "@/components/page-header";
import { Hammer } from "lucide-react";

export function Placeholder({ title, phase, desc }: { title: string; phase: number; desc: string }) {
  return (
    <>
      <PageHeader title={title} />
      <div className="card p-10 text-center">
        <Hammer className="size-6 mx-auto text-muted" strokeWidth={1.5} />
        <div className="mt-3 font-medium">Dibangun di Phase {phase}</div>
        <p className="text-sm text-muted mt-1 max-w-sm mx-auto">{desc}</p>
      </div>
    </>
  );
}
