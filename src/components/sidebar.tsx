"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X, LogOut } from "lucide-react";
import clsx from "clsx";
import type { NavGroup } from "@/lib/nav";
import { NavIcon } from "@/components/icon";
import { ThemeToggle } from "@/components/theme-toggle";
import { Avatar } from "@/components/avatar";

export { Avatar };

type Props = {
  groups: NavGroup[];
  user: { name: string; subtitle: string; avatar: string | null };
  topRight: React.ReactNode;
};

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <span className="size-8 rounded-[10px] bg-kobalt text-white dark:text-[#0b1424] grid place-items-center font-extrabold text-[15px] tracking-tight">C</span>
      <span className="leading-tight">
        <span className="block font-bold tracking-tight text-[15px]">Creative</span>
        <span className="block text-[11px] text-muted font-medium">Mr. Bob Kampung Inggris</span>
      </span>
    </Link>
  );
}

function NavList({ groups, onNavigate }: { groups: NavGroup[]; onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
      {groups.map((g) => (
        <div key={g.label}>
          <div className="px-3 mb-1.5 text-xs font-semibold text-muted">{g.label}</div>
          <ul className="space-y-0.5">
            {g.items.map((it) => {
              const active = it.href === "/" ? path === "/" : path.startsWith(it.href);
              const soon = Boolean(it.phase);
              return (
                <li key={it.href}>
                  <Link
                    href={it.href}
                    onClick={onNavigate}
                    className={clsx(
                      "relative flex items-center gap-3 rounded-xl px-3 h-9 text-[13.5px] transition-colors",
                      active
                        ? "bg-kobalt-soft text-kobalt font-semibold"
                        : soon
                          ? "text-muted/70 hover:text-muted hover:bg-sunken"
                          : "text-main/80 font-medium hover:text-main hover:bg-sunken",
                    )}
                  >
                    {active && <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-kobalt" />}
                    <NavIcon name={it.icon} className="size-[18px] shrink-0" />
                    <span className="truncate">{it.label}</span>
                    {soon && <span className="ml-auto text-[10px] font-semibold rounded-md px-1.5 py-0.5 bg-sunken text-muted">Segera</span>}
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
    <div className="m-3 p-2.5 rounded-2xl bg-sunken border border-line flex items-center gap-2.5">
      <Avatar name={user.name} url={user.avatar} size={34} />
      <div className="min-w-0 flex-1">
        <div className="text-[13px] font-bold truncate">{user.name}</div>
        <div className="text-[11px] text-muted truncate">{user.subtitle}</div>
      </div>
      <ThemeToggle />
      <form action="/auth/logout" method="post">
        <button className="btn-ghost h-8 px-2" title="Keluar" aria-label="Keluar"><LogOut className="size-4" /></button>
      </form>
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
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-64 flex-col border-r border-line bg-sidebar">
        <div className="h-16 flex items-center px-5"><Brand /></div>
        <NavList groups={groups} />
        <UserBlock user={user} />
      </aside>

      {/* Mobile */}
      <header className="lg:hidden sticky top-0 z-30 h-14 flex items-center gap-2 px-3 border-b border-line bg-sidebar/90 backdrop-blur">
        <button className="btn-ghost h-9 px-2" onClick={() => setOpen(true)} aria-label="Buka menu"><Menu className="size-5" /></button>
        <Brand />
        <div className="ml-auto">{topRight}</div>
      </header>
      {open && (
        <div className="lg:hidden fixed inset-0 z-40">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] flex flex-col bg-sidebar border-r border-line">
            <div className="h-14 flex items-center justify-between px-4">
              <Brand />
              <button className="btn-ghost h-9 px-2" onClick={() => setOpen(false)} aria-label="Tutup menu"><X className="size-5" /></button>
            </div>
            <NavList groups={groups} onNavigate={() => setOpen(false)} />
            <UserBlock user={user} />
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <div className="hidden lg:flex h-16 items-center justify-end px-8">{topRight}</div>
        <main className="px-4 sm:px-6 lg:px-10 pb-16 pt-5 lg:pt-0 max-w-6xl mx-auto">{children}</main>
      </div>
    </div>
  );
}
