"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { Menu, X, LogOut, ChevronDown, GraduationCap } from "lucide-react";
import clsx from "clsx";
import type { NavGroup, NavItem } from "@/lib/nav";
import { NavIcon } from "@/components/icon";
import { ThemeToggle } from "@/components/theme-toggle";
import { Avatar } from "@/components/avatar";
import { Dialog } from "@/components/dialog";
import { QuickLoginSwitch } from "@/components/quick-login-switch";
import type { QuickUser } from "@/lib/quick-login-users";

export { Avatar };

type Props = {
  groups: NavGroup[];
  user: { name: string; subtitle: string; avatar: string | null };
  topRight: React.ReactNode;
  /** Hanya diisi bila LOGIN CEPAT (MODE UJI) aktif; kosong = tidak ada jejak fitur di halaman. */
  quickLogin?: { users: QuickUser[]; currentNickname: string };
  /** Banner MODE UJI (juga hanya bila fitur aktif). */
  banner?: React.ReactNode;
};

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <span className="size-8 rounded-[10px] bg-kobalt text-white dark:text-black grid place-items-center" aria-hidden><GraduationCap className="size-[18px]" strokeWidth={2} /></span>
      <span className="leading-tight">
        <span className="block font-bold tracking-tight text-[15px]">Creative</span>
        <span className="block text-[11px] text-muted font-medium">Mr. Bob Kampung Inggris</span>
      </span>
    </Link>
  );
}

const isActive = (href: string, path: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));

function NavLink({ it, path, onNavigate, exact = false }: { it: NavItem; path: string; onNavigate?: () => void; exact?: boolean }) {
  const active = exact ? path === it.href : isActive(it.href, path);
  if (it.disabled) return (
    <li><span aria-disabled="true" className="flex h-9 items-center gap-3 rounded-xl px-3 text-[12.5px] text-muted opacity-60">
      <NavIcon name={it.icon} className="size-4 shrink-0" /><span className="truncate">{it.label}</span>
    </span></li>
  );
  return (
    <li>
      <Link
        href={it.href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={clsx(
          "relative flex items-center gap-3 rounded-xl px-3 h-11 lg:h-9 text-[13.5px] transition-colors",
          active ? "bg-kobalt-soft text-kobalt font-semibold" : "text-main/80 font-medium hover:text-main hover:bg-sunken",
        )}
      >
        {active && <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-kobalt" aria-hidden />}
        <NavIcon name={it.icon} className="size-[18px] shrink-0" />
        <span className="truncate">{it.label}</span>
      </Link>
    </li>
  );
}

function NavBranch({ it, path, onNavigate }: { it: NavItem; path: string; onNavigate?: () => void }) {
  const id = useId();
  const active = isActive(it.href, path);
  const [open, setOpen] = useState(active);
  return (
    <li>
      <div className={clsx("flex items-center rounded-xl", active && "bg-kobalt-soft text-kobalt")}>
        <Link href={it.href} onClick={() => { setOpen(true); onNavigate?.(); }}
          className={clsx("flex h-11 min-w-0 flex-1 items-center gap-3 rounded-xl px-3 text-[13.5px] font-semibold lg:h-9", active ? "text-kobalt" : "text-main/80 hover:bg-sunken hover:text-main")}>
          <NavIcon name={it.icon} className="size-[18px] shrink-0" />
          <span className="truncate">{it.label}</span>
        </Link>
        <button type="button" onClick={() => setOpen(!open)} aria-label={`${open ? "Tutup" : "Buka"} submenu ${it.label}`}
          aria-expanded={open} aria-controls={id} className="mr-1 grid size-9 shrink-0 place-items-center rounded-lg hover:bg-sunken">
          <ChevronDown className={clsx("size-4 transition-transform", open && "rotate-180")} aria-hidden />
        </button>
      </div>
      <ul id={id} hidden={!open} className="ml-5 mt-1 space-y-0.5 border-l border-line pl-2">
        {it.children?.map((child) => <NavLink key={child.href} it={child} path={path} onNavigate={onNavigate} exact={child.href === it.href} />)}
      </ul>
    </li>
  );
}

function NavGroupBlock({ group, path, onNavigate }: { group: NavGroup; path: string; onNavigate?: () => void }) {
  const id = useId();
  const active = group.items.some((it) => isActive(it.href, path) || it.children?.some((child) => isActive(child.href, path)));
  const [open, setOpen] = useState(active);
  return (
    <div>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls={id}
        className="mb-1 flex h-9 w-full items-center rounded-xl px-3 text-left text-xs font-semibold text-muted hover:bg-sunken hover:text-main">
        {group.label}
        <ChevronDown className={clsx("ml-auto size-4 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      <ul id={id} hidden={!open} className="space-y-0.5">
        {group.items.map((it) => it.children
          ? <NavBranch key={it.href} it={it} path={path} onNavigate={onNavigate} />
          : <NavLink key={it.href} it={it} path={path} onNavigate={onNavigate} />)}
      </ul>
    </div>
  );
}

function NavList({ groups, onNavigate }: { groups: NavGroup[]; onNavigate?: () => void }) {
  const path = usePathname();
  const soonId = useId();
  // Menu yang belum dibangun dikumpulkan di satu grup "Segera hadir" (BLUEPRINT bagian 7 tetap lengkap).
  const ready = groups.map((g) => ({ ...g, items: g.items.filter((i) => !i.soon) })).filter((g) => g.items.length);
  const soon = groups.flatMap((g) => g.items.filter((i) => i.soon));
  const onSoonPage = soon.some((i) => isActive(i.href, path));
  const [soonOpen, setSoonOpen] = useState(onSoonPage);
  useEffect(() => { if (onSoonPage) setSoonOpen(true); }, [onSoonPage]);

  return (
    <nav aria-label="Menu utama" className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
      {ready.map((g) => <NavGroupBlock key={`${g.label}:${path}`} group={g} path={path} onNavigate={onNavigate} />)}
      {soon.length > 0 && (
        <div>
          <button type="button" onClick={() => setSoonOpen(!soonOpen)} aria-expanded={soonOpen} aria-controls={soonId}
            className="w-full flex items-center gap-2 px-3 h-11 lg:h-8 rounded-xl text-xs font-semibold text-muted hover:text-main hover:bg-sunken cursor-pointer">
            Segera hadir
            <span className="chip">{soon.length}</span>
            <ChevronDown className={clsx("size-4 ml-auto transition-transform", soonOpen && "rotate-180")} aria-hidden />
          </button>
          <ul id={soonId} hidden={!soonOpen} className="space-y-0.5 mt-1">
            {soon.map((it) => <NavLink key={it.href} it={it} path={path} onNavigate={onNavigate} />)}
          </ul>
        </div>
      )}
    </nav>
  );
}

function UserBlock({ user, quickLogin }: Pick<Props, "user" | "quickLogin">) {
  return (
    <div className="m-3 space-y-2">
      {quickLogin && <QuickLoginSwitch users={quickLogin.users} currentNickname={quickLogin.currentNickname} />}
      <div className="p-2.5 rounded-2xl bg-sunken border border-line flex items-center gap-2.5">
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
    </div>
  );
}

export function AppShell({ groups, user, topRight, quickLogin, banner, children }: Props & { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const menuId = useId();
  useEffect(() => setOpen(false), [path]);

  return (
    <div className="min-h-dvh bg-app" style={{ "--banner-h": banner ? "1.75rem" : "0rem" } as React.CSSProperties}>
      <a href="#konten" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-xl focus:bg-kobalt focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white dark:focus:text-black">Lewati ke konten</a>
      {banner && <div className="sticky top-0 z-40">{banner}</div>}
      {/* Desktop */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-64 flex-col border-r border-line bg-sidebar" style={banner ? { top: "1.75rem" } : undefined}>
        <div className="h-16 flex items-center px-5"><Brand /></div>
        <NavList groups={groups} />
        <UserBlock user={user} quickLogin={quickLogin} />
      </aside>

      {/* HP & tablet */}
      <header className="lg:hidden sticky top-0 z-30 h-14 flex items-center gap-2 px-3 border-b border-line bg-sidebar/90 backdrop-blur" style={banner ? { top: "1.75rem" } : undefined}>
        <button className="btn-ghost h-9 px-2" onClick={() => setOpen(true)} aria-label="Buka menu" aria-expanded={open} aria-controls={menuId}>
          <Menu className="size-5" />
        </button>
        <Brand />
        <div className="ml-auto">{topRight}</div>
      </header>
      <Dialog id={menuId} open={open} onClose={() => setOpen(false)} title="Menu" hideTitle variant="drawer" className="lg:hidden">
        <div className="h-14 flex items-center justify-between px-4 shrink-0">
          <Brand />
          <button className="btn-ghost h-9 px-2" onClick={() => setOpen(false)} aria-label="Tutup menu"><X className="size-5" /></button>
        </div>
        <NavList groups={groups} onNavigate={() => setOpen(false)} />
        <UserBlock user={user} quickLogin={quickLogin} />
      </Dialog>

      <div className="lg:pl-64">
        <div className="hidden lg:flex h-16 items-center justify-end px-6 lg:px-8 xl:px-10">{topRight}</div>
        <main id="konten" tabIndex={-1} className="outline-none px-4 sm:px-6 lg:px-8 xl:px-10 pb-16 pt-5 lg:pt-0 w-full">{children}</main>
      </div>
    </div>
  );
}
