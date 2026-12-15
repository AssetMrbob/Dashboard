"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Cloud, LogOut, Moon, Search, Settings, UserRound } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { AppDownload } from "@/components/app-download";
import type { Role } from "@/lib/types";
import { getRoleNavItems, type NavItemDef } from "@/lib/role-nav";
import type { StoredSearchResult } from "@/lib/dashboard-search";
import { createClient } from "@/lib/supabase/client";
import { V3NotificationBell } from "./notification-center";

export type DashboardSearchItem = {
  id: string;
  label: string;
  group: string;
  keywords?: string;
  onSelect: () => void;
  /** Alamat halaman bila hasil ini membuka halaman (untuk "Buka di tab baru"). */
  href?: string;
};

export function DashboardPreviewHeader({ role, teamSlug, theme, onTheme, onNav, hrefOf, profile, searchItems, reminder, canSeeLeaderboard=true }: {
  role: Role;
  teamSlug?: string;
  theme: "light" | "dark";
  onTheme: () => void;
  onNav: (item: NavItemDef | string) => void;
  /** Alamat tujuan halaman untuk "Buka di tab baru" (aplikasi desktop). */
  hrefOf?: (href: string) => string | undefined;
  profile: { name: string; avatar: string | null };
  searchItems: DashboardSearchItem[];
  reminder?: React.ReactNode;
  canSeeLeaderboard?: boolean;
}) {
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [profileOpen, setProfileOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [storedResults, setStoredResults] = React.useState<StoredSearchResult[]>([]);
  const [searching, setSearching] = React.useState(false);
  const [searchError, setSearchError] = React.useState("");
  const [resolvedProfile, setResolvedProfile] = React.useState<{ name: string; avatar: string | null } | null>(null);
  // Foto & nama selalu dibaca dari database (profiles), dan dimuat ulang setelah foto profil diganti.
  const displayProfile = resolvedProfile ?? profile;
  const router = useRouter();
  const searchParams = useSearchParams();
  React.useEffect(() => {
    let active = true;
    const db = createClient();
    const load = () => void db.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return;
      const { data } = await db.from("profiles").select("nickname,avatar_url").eq("id", user.id).maybeSingle();
      if (active && data) setResolvedProfile({ name: data.nickname, avatar: data.avatar_url });
    });
    load();
    window.addEventListener("mrbob:profile-changed", load);
    return () => { active = false; window.removeEventListener("mrbob:profile-changed", load); };
  }, []);
  const nav = React.useMemo(() => {
    const { mainItems, moreItems } = getRoleNavItems(role, teamSlug, true, canSeeLeaderboard);
    return [...mainItems, ...moreItems];
  }, [role, teamSlug, canSeeLeaderboard]);
  const results = React.useMemo(() => {
    const all: DashboardSearchItem[] = [
      ...nav.map((item) => ({ id: `nav-${item.href}`, label: item.label, group: "Halaman", href: hrefOf?.(item.href), onSelect: () => onNav(item) })),
      ...searchItems.filter(item=>canSeeLeaderboard||!item.href?.includes("leaderboard")),
    ];
    const term = query.trim().toLocaleLowerCase("id-ID");
    return (term ? all.filter((item) => `${item.label} ${item.group} ${item.keywords ?? ""}`.toLocaleLowerCase("id-ID").includes(term)) : all).slice(0, 16);
  }, [nav, onNav, hrefOf, query, searchItems, canSeeLeaderboard]);

  React.useEffect(() => {
    const term = query.trim();
    if (!searchOpen || term.length < 2) { setStoredResults([]); setSearching(false); setSearchError(""); return; }
    const controller = new AbortController();
    setStoredResults([]);
    setSearching(true);
    setSearchError("");
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch("/api/dashboard-search", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", cache: "no-store", body: JSON.stringify({ query: term }), signal: controller.signal });
        if (!response.ok) throw new Error("Pencarian belum dapat dimuat.");
        const payload = await response.json() as { results: StoredSearchResult[] };
        if (!controller.signal.aborted) setStoredResults(payload.results);
      } catch {
        if (!controller.signal.aborted) setSearchError("Pencarian belum dapat dimuat.");
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 300);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [query, searchOpen]);

  const openStoredResult = (result: StoredSearchResult) => {
    if (!result.href.startsWith("/preview-dashboard/")||(!canSeeLeaderboard&&result.href.includes("leaderboard"))) return;
    const url = new URL(result.href, window.location.origin);
    if (searchParams.get("mode") === "operasional") url.searchParams.set("mode", "operasional");
    if (theme === "dark") url.searchParams.set("tema", "gelap");
    setSearchOpen(false);
    router.push(url.pathname + url.search);
  };

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const settings = nav.find((item) => item.href === "/pengaturan");
  const openSettings = () => { if (settings) onNav(settings); setProfileOpen(false); };

  return <div className="s3-surface s3-premium-rail s3-preview-topbar flex min-h-[64px] items-center justify-between gap-3 px-3 sm:px-4">
    <Popover open={searchOpen} onOpenChange={(open) => { setSearchOpen(open); if (!open) setQuery(""); }}>
      <PopoverTrigger asChild>
        <button type="button" aria-label="Cari di dashboard" className="s3-control s3-focus s3-dashboard-search-trigger flex h-10 min-w-0 w-[min(320px,48vw)] items-center gap-2.5 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)]/70 px-3 text-left text-[12px] text-[var(--s3-muted)] shadow-sm cursor-pointer">
          <Search className="size-4 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1 truncate">Cari apa saja</span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="s3-dashboard-search w-[min(480px,calc(100vw-32px))] p-2">
        <label className="s3-control s3-dashboard-search-field flex items-center gap-2 rounded-lg border border-[var(--s3-border)] px-3">
          <Search className="size-4 shrink-0 text-[var(--s3-muted)]" aria-hidden />
          <input autoFocus aria-label="Cari seluruh dashboard" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari naskah, isi, project, request…" className="s3-dashboard-search-input h-11 min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-[var(--s3-muted)]" />
        </label>
        <div className="mt-2 max-h-[min(55dvh,420px)] overflow-y-auto">
          {results.map((item) => <button key={item.id} type="button" data-open-href={item.href} onClick={() => { setSearchOpen(false); item.onSelect(); }} className="s3-focus flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] hover:bg-[var(--s3-nested)] focus-visible:bg-[var(--s3-nested)]">
            <span className="min-w-0 truncate font-medium">{item.label}</span><span className="shrink-0 text-[11px] text-[var(--s3-muted)]">{item.group}</span>
          </button>)}
          {storedResults.filter(item=>canSeeLeaderboard||!item.href.includes("leaderboard")).map((item) => <button key={item.id} type="button" onClick={() => openStoredResult(item)} className="s3-focus flex w-full cursor-pointer flex-col gap-1 rounded-lg px-3 py-2.5 text-left text-[13px] hover:bg-[var(--s3-nested)] focus-visible:bg-[var(--s3-nested)]">
            <span className="flex w-full items-center justify-between gap-3"><span className="min-w-0 truncate font-medium">{item.title}</span><span className="shrink-0 text-[11px] text-[var(--s3-muted)]">{item.group}</span></span>
            {item.snippet !== item.title && <span className="w-full truncate text-[11px] text-[var(--s3-muted)]">{item.snippet}</span>}
          </button>)}
          {searching && <p role="status" className="px-3 py-3 text-[12px] text-[var(--s3-muted)]">Mencari di semua data…</p>}
          {searchError && <p role="alert" className="px-3 py-3 text-[12px] text-[var(--s3-bad)]">{searchError}</p>}
          {!results.length && !storedResults.length && !searching && !searchError && <p className="px-3 py-5 text-center text-[12px] text-[var(--s3-muted)]">Tidak ada hasil.</p>}
        </div>
      </PopoverContent>
    </Popover>

    <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
      <button type="button" role="switch" aria-checked={theme === "dark"} aria-label="Mode gelap" onClick={onTheme} className="s3-focus s3-preview-theme relative flex h-9 w-[76px] cursor-pointer items-center justify-between rounded-full border border-[var(--s3-border)] px-2 text-[var(--s3-muted)]">
        <span aria-hidden className={`absolute top-[3px] left-[3px] size-[28px] rounded-full shadow-sm transition-transform duration-200 ${theme === "dark" ? "translate-x-[40px]" : "translate-x-0"}`} />
        <Cloud className="relative z-10 size-4" strokeWidth={1.8} aria-hidden />
        <Moon className="relative z-10 size-4" strokeWidth={1.8} aria-hidden />
      </button>
      {reminder}
      <V3NotificationBell role={role} theme={theme} />
      <button type="button" aria-label="Pengaturan" title="Pengaturan" onClick={openSettings} className="s3-focus s3-preview-icon grid size-10 cursor-pointer place-items-center rounded-xl"><Settings className="size-[18px]" strokeWidth={1.8} aria-hidden /></button>
      <Popover open={profileOpen} onOpenChange={setProfileOpen}>
        <PopoverTrigger asChild><button type="button" aria-label={`Profil ${displayProfile.name}`} className="s3-focus grid size-10 cursor-pointer place-items-center rounded-full border border-[var(--s3-border)] p-0.5"><Avatar name={displayProfile.name} src={displayProfile.avatar} size={32} /></button></PopoverTrigger>
        <PopoverContent align="end" className="w-56 space-y-1 p-2">
          <p className="truncate border-b border-[var(--s3-border)] px-2 py-2 text-[12px] font-semibold">{displayProfile.name}</p>
          <button type="button" onClick={openSettings} className="s3-focus flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-left text-[12px] hover:bg-[var(--s3-soft)]"><UserRound className="size-4" aria-hidden /> Ganti foto profil</button>
          <div className="py-1 empty:hidden"><AppDownload /></div>
          <form action="/auth/logout" method="post"><button type="submit" className="s3-focus flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-left text-[12px] text-[var(--s3-bad)] hover:bg-[var(--s3-soft)]"><LogOut className="size-4" aria-hidden /> Keluar / ganti akun</button></form>
        </PopoverContent>
      </Popover>
    </div>
  </div>;
}
