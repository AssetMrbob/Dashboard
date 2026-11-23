import { PageHeader } from "@/components/page-header";
import { Hammer, type LucideIcon } from "lucide-react";

export function Placeholder({ title, desc, icon: Icon = Hammer, hint }: { title: string; desc: string; icon?: LucideIcon; hint?: string }) {
  return (
    <>
      <PageHeader title={title} />
      <div className="card p-10 text-center">
        <div className="size-12 rounded-2xl bg-sunken border border-line grid place-items-center mx-auto">
          <Icon className="size-5 text-muted" strokeWidth={1.5} aria-hidden />
        </div>
        <div className="mt-4 font-semibold">Sedang dibangun</div>
        <p className="text-sm text-muted mt-1.5 max-w-sm mx-auto">{desc}</p>
        {hint && <p className="text-xs text-muted/70 mt-3 max-w-xs mx-auto">{hint}</p>}
      </div>
    </>
  );
}
