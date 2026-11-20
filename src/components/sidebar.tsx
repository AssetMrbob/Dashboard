"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X, LogOut } from "lucide-react";
import clsx from "clsx";
import type { NavGroup } from "@/lib/nav";
import { NavIcon } from "@/components/icon";
import { ThemeToggle } from "@/components/theme-toggle";

type Props = {
  groups: NavGroup[];
  user: { name: string; subtitle: string; avatar: string | null };
  topRight: React.ReactNode;
};

function NavList({ groups, onNavigate }: { groups: NavGroup[]; onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-5">
      {groups.map((g) => (
        <div key={g.label}>
          <div className="px-2 mb-1 text-[11px] font-medium uppercase tracking-wider text-muted/80">{g.label}</div>
          <ul className="space-y-0.5">
            {g.items.map((it) => {
              const active = it.href === "/" ? path === "/" : path.startsWith(it.href);
              return (
                <li key={it.href}>
                  <Link
                    href={it.href}
                    onClick={onNavigate}
                    className={clsx(
                      "flex items-center gap-2.5 rounded-lg px-2 h-8 text-[13px] transition-colors",
                      active
                        ? "bg-black/[.05] text-main font-medium dark:bg-white/[.07]"
                        : "text-muted hover:text-main hover:bg-black/[.03] dark:hover:bg-white/[.04]",
                    )}
                  >
                    <NavIcon name={it.icon} className="size-4 shrink-0" />
                    <span className="truncate">{it.label}</span>
                    {it.phase && <span className="ml-auto text-[10px] text-muted/70">P{it.phase}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function UserBlock({ user }: Pick<Props, "user">) {
  return (
    <div className="border-t border-line p-3 flex items-center gap-2.5">
      <Avatar name={user.name} url={user.avatar} />
      <div className="min-w-0 flex-1">
        <div className="text-[13px] font-medium truncate">{user.name}</div>
        <div className="text-[11px] text-muted truncate">{user.subtitle}</div>
      </div>
      <ThemeToggle />
      <form action="/auth/logout" method="post">
        <button className="btn-ghost h-8 px-2" title="Keluar" aria-label="Keluar"><LogOut className="size-4" /></button>
      </form>
    </div>
  );
}

export function Avatar({ name, url, size = 28 }: { name: string; url: string | null; size?: number }) {
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" width={size} height={size} className="rounded-full object-cover shrink-0" style={{ width: size, height: size }} />;
  }
  return (
    <div className="rounded-full bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 grid place-items-center text-[11px] font-semibold shrink-0" style={{ width: size, height: size }}>
      {name.slice(0, 1).toUpperCase()}
    </div>
  );
}

export function AppShell({ groups, user, topRight, children }: Props & { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);

  return (
    <div className="min-h-dvh bg-app">
      {/* Desktop */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-60 flex-col border-r border-line bg-surface">
        <div className="h-14 flex items-center px-5 font-semibold tracking-tight">Creative<span className="text-muted font-normal ml-1">Dashboard</span></div>
        <NavList groups={groups} />
        <UserBlock user={user} />
      </aside>

      {/* Mobile */}
      <header className="lg:hidden sticky top-0 z-30 h-14 flex items-center gap-2 px-3 border-b border-line bg-surface/90 backdrop-blur">
        <button className="btn-ghost h-9 px-2" onClick={() => setOpen(true)} aria-label="Buka menu"><Menu className="size-5" /></button>
        <div className="font-semibold tracking-tight">Creative</div>
        <div className="ml-auto">{topRight}</div>
      </header>
      {open && (
        <div className="lg:hidden fixed inset-0 z-40">
          <div className="absolute inset-0 bg-black/30" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] flex flex-col bg-surface border-r border-line">
            <div className="h-14 flex items-center justify-between px-4">
              <span className="font-semibold">Creative<span className="text-muted font-normal ml-1">Dashboard</span></span>
              <button className="btn-ghost h-9 px-2" onClick={() => setOpen(false)} aria-label="Tutup menu"><X className="size-5" /></button>
            </div>
            <NavList groups={groups} onNavigate={() => setOpen(false)} />
            <UserBlock user={user} />
          </aside>
        </div>
      )}

      <div className="lg:pl-60">
        <div className="hidden lg:flex h-14 items-center justify-end px-8">{topRight}</div>
        <main className="px-4 sm:px-6 lg:px-8 pb-16 pt-4 lg:pt-0 max-w-5xl mx-auto">{children}</main>
      </div>
    </div>
  );
}
