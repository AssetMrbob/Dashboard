import Link from "next/link";
import { getMe, roleLabel } from "@/lib/auth";
import { buildNav } from "@/lib/nav";
import { quickLoginUsers } from "@/lib/quick-login";
import { QuickLoginBanner } from "@/components/quick-login-banner";
import { AppShell } from "@/components/sidebar";
import { NotificationBell } from "@/components/notification-bell";
import { isWeekend, nowWib, todayWib, REPORT_DEADLINE_MIN, REPORT_REMINDER_MIN } from "@/lib/date";
import type { Notification } from "@/lib/types";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, profile, team } = await getMe();
  const groups = buildNav(profile, team);

  const { data: notifs } = await supabase
    .from("notifications").select("*").eq("user_id", profile.id)
    .order("created_at", { ascending: false }).limit(20).returns<Notification[]>();

  // Pengingat 16.00 (dihitung langsung, tidak menunggu cron)
  let reminder: "pengingat" | "terlambat" | null = null;
  const today = todayWib();
  if (profile.fills_daily && !isWeekend(today)) {
    const { minutes } = nowWib();
    if (minutes >= REPORT_REMINDER_MIN) {
      const { count } = await supabase.from("daily_reports")
        .select("id", { count: "exact", head: true }).eq("user_id", profile.id).eq("date", today);
      if (!count) reminder = minutes > REPORT_DEADLINE_MIN ? "terlambat" : "pengingat";
    }
  }

  const subtitle = [profile.job_title || roleLabel(profile), team?.name].filter(Boolean).join(" · ");

  // LOGIN CEPAT (MODE UJI): diputuskan di server; kalau tidak aktif, tidak ada yang dikirim ke klien.
  const quickUsers = quickLoginUsers();
  const quick = quickUsers.length > 0;

  return (
    <AppShell
      quickLogin={quick ? { users: quickUsers, currentNickname: profile.nickname } : undefined}
      banner={quick ? <QuickLoginBanner /> : undefined}
      groups={groups}
      user={{ name: profile.nickname, subtitle, avatar: profile.avatar_url }}
      topRight={<NotificationBell initial={notifs ?? []} />}
    >
      {reminder && (
        <Link href="/laporan" className={`mb-5 flex items-center gap-3 rounded-xl px-4 py-3 text-sm border ${reminder === "terlambat" ? "border-merah/30 bg-merah-soft text-merah" : "border-kunyit/40 bg-kunyit-soft text-kunyit-text"}`}>
          <span className="size-2 rounded-full bg-current shrink-0" aria-hidden />
          <span className="flex-1">
            {reminder === "terlambat"
              ? "Laporan harian belum dikirim dan sudah lewat 16.30. Kirim sekarang (tercatat terlambat)."
              : "Laporan harian belum dikirim. Batas pukul 16.30 WIB."}
          </span>
          <span className="font-medium underline underline-offset-2">Kirim laporan</span>
        </Link>
      )}
      {children}
    </AppShell>
  );
}
