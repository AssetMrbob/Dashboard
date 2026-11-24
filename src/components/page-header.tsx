import clsx from "clsx";

/** Judul halaman bersama: satu gaya konsisten, rapi, dan modern untuk semua halaman. */
export function PageHeader({
  title,
  subtitle,
  eyebrow,
  action,
  className,
}: {
  title: string;
  subtitle?: React.ReactNode;
  eyebrow?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={clsx("flex flex-wrap items-end justify-between gap-4 mb-6", className)}>
      <div className="min-w-0 flex-1">
        {eyebrow && (
          <div className="text-xs sm:text-[13px] font-bold text-kobalt uppercase tracking-wider mb-1">
            {eyebrow}
          </div>
        )}
        <h1 className="text-2xl sm:text-[28px] leading-tight font-black tracking-tight text-main">
          {title}
        </h1>
        {subtitle && (
          <div className="text-xs sm:text-sm text-muted mt-1 leading-relaxed max-w-3xl">
            {subtitle}
          </div>
        )}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{action}</div>}
    </div>
  );
}
