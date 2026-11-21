"use client";
import { useId } from "react";
import clsx from "clsx";

/**
 * Baris properti ala Notion. Bila `children` berupa fungsi, ia menerima id otomatis
 * (useId) untuk dipasang ke kontrol sehingga label tersambung lewat htmlFor.
 * Bila bukan fungsi, isinya dibungkus role="group" yang diberi nama oleh label.
 */
export function Prop({ icon: Icon, label, children, className }: {
  icon: React.ElementType;
  label: string;
  children: React.ReactNode | ((id: string) => React.ReactNode);
  className?: string;
}) {
  const id = useId();
  const labelId = `${id}-label`;
  const asFn = typeof children === "function";
  const labelCls = "flex items-center gap-2 text-[13px] text-muted";
  const content = (
    <>
      <Icon className="size-[15px] shrink-0" strokeWidth={1.75} aria-hidden />{label}
    </>
  );
  return (
    <div className={clsx("grid items-center gap-2 min-h-9 max-md:min-h-11", className ?? "grid-cols-[120px_minmax(0,1fr)] sm:grid-cols-[150px_minmax(0,1fr)]")}>
      {asFn
        ? <label id={labelId} htmlFor={id} className={labelCls}>{content}</label>
        : <span id={labelId} className={labelCls}>{content}</span>}
      <div className="min-w-0 flex flex-wrap items-center gap-2" role={asFn ? undefined : "group"} aria-labelledby={asFn ? undefined : labelId}>
        {asFn ? (children as (id: string) => React.ReactNode)(id) : children}
      </div>
    </div>
  );
}
