import type {Role} from "@/lib/types";

export type PreviewNavigationContext = {
  role:Role; pathname:string; mode:string|null; fixture:boolean; theme:"light"|"dark";
  memberId?:string|null; teamSlug?:string|null;
};

/** Safe return path for restricted V3 pages; never enter classic pages that can write on render. */
export function previewRoleHome(role: Role): string {
  return role === "member" ? "/preview-dashboard/staff-v3?mode=live" : role === "leader" ? "/preview-dashboard/leader-v3?mode=live" : "/preview-dashboard/spv-live";
}

/** A single routing policy for the preview shell. Never promote a fixture to a write mode. */
export function resolvePreviewNavigation(href:string,ctx:PreviewNavigationContext):string|null {
  const fixture=ctx.fixture||ctx.mode==="fixture"||ctx.pathname==="/preview-dashboard/spv-v3"||ctx.pathname==="/preview-dashboard/todo-v3-fixture";
  const operational=!fixture&&ctx.mode==="operasional";
  const root=ctx.role==="member"?"staff-v3":ctx.role==="leader"?"leader-v3":fixture?"spv-v3":"spv-live";
  const paths:Record<string,string>={
    "/":root, "/todo":fixture?"todo-v3-fixture":"todo-v3", "/project":"project-v3", "/meeting-ai":"meeting-ai", "/creative-ai":"creative-ai", "/creative-ai-management":"creative-ai-management",
    "/laporan":ctx.role==="member"?"reporting-v3":"laporan-v3",
    "/laporan-harian":"reporting-v3", "/absen":"absen-v3",
    "/target-kpi":ctx.role==="member"?"kpi-v3":"kpi-management-v3?tab=target",
    "/scorecard":"kpi-v3", "/validasi":"kpi-management-v3",
    "/anggota":"anggota-v3", "/leaderboard":"leaderboard-v3", "/panduan":"panduan-v3",
    "/ai-usage":"ai-usage", "/pengaturan":"pengaturan-v3", "/request":"request-v3", "/qc":"qc-v3",
    "/booking":"booking-v3", "/kalender":"calendar-v3", "/naskah":"scripts-v3", "/target-mingguan":"weekly-target-v3",
    "/performa-clean?platform=instagram":"social-v3?platform=instagram",
    "/performa-clean?platform=tiktok":"social-v3?platform=tiktok",
    "/preview-dashboard/trend-radar":"trend-radar",
    "/marketing-calendar":"marketing-calendar", "/performa/creative":"creative-v3", "/performa/youtube":"youtube-v3",
  };
  if(href==="/marketing-calendar"&&ctx.role!=="super_admin"&&ctx.teamSlug!=="marketing")return null;
  if((href==="/ai-usage"||href==="/creative-ai-management")&&ctx.role!=="super_admin")return null;
  const target=paths[href];if(!target)return null;
  const [path,query]=target.split("?");
  // Only guaranteed fixture routes may be opened without moving to actual data.
  if(fixture&&!["staff-v3","leader-v3","spv-v3","todo-v3-fixture","reporting-v3","kpi-v3","qc-v3","calendar-v3","scripts-v3","weekly-target-v3"].includes(path))return null;
  const params=new URLSearchParams(query);
  if(fixture){
    params.set("mode","fixture");
    if((path==="staff-v3"||path==="todo-v3-fixture")&&ctx.memberId)params.set("u",ctx.memberId);
    if(path==="leader-v3"&&ctx.teamSlug)params.set("tim",ctx.teamSlug);
    if(path==="reporting-v3"||path==="kpi-v3")params.set("role",ctx.role==="leader"?"leader":ctx.role==="member"?"staff":"spv");
  }else if(operational)params.set("mode","operasional");
  // Explicit light avoids a saved dark theme overriding navigation.
  if(ctx.theme==="dark")params.set("tema","gelap");else if(operational)params.set("tema","terang");
  const q=params.toString();
  return "/preview-dashboard/"+path+(q?"?"+q:"");
}

const KLASIK_LANGSUNG = new Set([
  "/todo", "/project", "/meeting-ai", "/creative-ai", "/laporan", "/laporan-harian", "/target-kpi", "/scorecard", "/validasi", "/anggota", "/leaderboard",
  "/panduan", "/pengaturan", "/request", "/qc", "/booking", "/kalender", "/naskah", "/target-mingguan",
  "/marketing-calendar", "/performa/creative", "/performa/youtube",
]);
const KLASIK_LAIN = /^\/(performa|performa-clean|scorecard|uji-dashboard|uji-dashboard-preview|uji-login|uji-login-fullscreen)(\/|$)/;

/**
 * Tampilan klasik sudah dihapus (7 Des 2026). Alamat lama (bookmark, push, link lama)
 * dialihkan ke halaman V3 yang setara. null = bukan alamat klasik.
 */
export function classicToV3(pathname: string, search: URLSearchParams, role: Role): string | null {
  const theme: "light" | "dark" = search.get("tema") === "gelap" ? "dark" : "light";
  const ctx: PreviewNavigationContext = { role, pathname, mode: null, fixture: false, theme };
  const home = () => previewRoleHome(role) + (theme === "dark" ? "&tema=gelap" : "");
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (path === "/") return home();
  if (KLASIK_LANGSUNG.has(path)) return resolvePreviewNavigation(path, ctx) ?? home();
  const detail = path.match(/^\/(naskah|target-mingguan)\/([^/]+)$/);
  if (detail) {
    const id = encodeURIComponent(decodeURIComponent(detail[2]));
    return `/preview-dashboard/${detail[1] === "naskah" ? "scripts-v3" : "weekly-target-v3"}/${id}`;
  }
  if (/^\/kalender\/[^/]+$/.test(path)) return resolvePreviewNavigation("/kalender", ctx) ?? home();
  const sosmed = path.match(/^\/performa(?:-clean)?(?:\/(instagram|tiktok))?(?:\/.*)?$/);
  if (sosmed && !path.startsWith("/performa/creative") && !path.startsWith("/performa/youtube")) {
    const platform = sosmed[1] ?? (search.get("platform") === "tiktok" ? "tiktok" : "instagram");
    return resolvePreviewNavigation(`/performa-clean?platform=${platform}`, ctx) ?? home();
  }
  if (KLASIK_LAIN.test(path)) return home();
  return null;
}
