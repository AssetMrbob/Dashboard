/** Judul halaman bersama: satu gaya untuk semua halaman. */
export function PageHeader({ title, subtitle, eyebrow, action }: {
  title: string; subtitle?: React.ReactNode; eyebrow?: React.ReactNode; action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
      <div className="min-w-0">
        {eyebrow && <p className="text-sm text-muted font-medium">{eyebrow}</p>}
        <h1 className="text-2xl sm:text-[26px] leading-tight font-extrabold tracking-tight">{title}</h1>
        {subtitle && <div className="text-sm text-muted mt-1">{subtitle}</div>}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
    </div>
  );
}

