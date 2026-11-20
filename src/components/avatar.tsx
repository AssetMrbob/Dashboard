import clsx from "clsx";

// Warna avatar tetap per orang (dari nama), supaya mudah dikenali sekilas.
const HUES = [
  ["#e0e7ff", "#3346c9"], ["#fde7d8", "#b4531a"], ["#dcf3e8", "#13774d"], ["#f6e1f5", "#9a2f93"],
  ["#fff1c9", "#8a5c00"], ["#dff1fb", "#1e6f98"], ["#ffe1e4", "#b3273a"], ["#e9e4ff", "#5b3fd1"],
];

export function avatarColor(name: string) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return HUES[h % HUES.length];
}

export function Avatar({ name, url, size = 28, dim = false, className }: {
  name: string; url: string | null; size?: number; dim?: boolean; className?: string;
}) {
  const style = { width: size, height: size };
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" width={size} height={size} className={clsx("rounded-full object-cover shrink-0", dim && "opacity-40 grayscale", className)} style={style} />;
  }
  const [bg, fg] = avatarColor(name);
  return (
    <div
      aria-hidden
      className={clsx("rounded-full grid place-items-center font-bold shrink-0 select-none", className)}
      style={{ ...style, fontSize: Math.max(10, size * 0.4), background: dim ? "transparent" : bg, color: dim ? "var(--muted)" : fg, boxShadow: dim ? "inset 0 0 0 1.5px var(--border)" : undefined }}
    >
      {name.slice(0, 1).toUpperCase()}
    </div>
  );
}

export function TeamPill({ slug, name }: { slug: string | null | undefined; name: string }) {
  return (
    <span className={clsx(
      "inline-flex items-center gap-1.5 h-6 px-2 rounded-full text-xs font-semibold",
      slug === "sosmed" && "bg-sosmed-soft text-sosmed",
      slug === "marketing" && "bg-marketing-soft text-marketing",
      !slug && "bg-sunken text-muted",
    )}>
      <span className="size-1.5 rounded-full bg-current" />{name}
    </span>
  );
}

type Tone = "neutral" | "good" | "warn" | "bad" | "info";
export function Pill({ tone = "neutral", children, dot = true }: { tone?: Tone; children: React.ReactNode; dot?: boolean }) {
  return (
    <span className={clsx(
      "inline-flex items-center gap-1.5 h-6 px-2 rounded-full text-xs font-semibold whitespace-nowrap tabular-nums",
      tone === "neutral" && "bg-sunken text-muted",
      tone === "good" && "bg-hijau-soft text-hijau",
      tone === "warn" && "bg-kunyit-soft text-[#9a6a00] dark:text-kunyit",
      tone === "bad" && "bg-merah-soft text-merah",
      tone === "info" && "bg-kobalt-soft text-kobalt",
    )}>
      {dot && <span className="size-1.5 rounded-full bg-current" />}{children}
    </span>
  );
}
