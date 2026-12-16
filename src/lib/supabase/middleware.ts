import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { classicToV3 } from "@/lib/preview-navigation";

export async function updateSession(request: NextRequest) {
  const isLogin = request.nextUrl.pathname.startsWith("/login");
  const isPreview = (request.nextUrl.pathname.startsWith("/preview-dashboard") && !request.nextUrl.pathname.startsWith("/preview-dashboard/spv-live")) ||
                    request.nextUrl.pathname.startsWith("/dev");
  const isPublicRequest = request.nextUrl.pathname === "/form-request" || request.nextUrl.pathname === "/tracking-request" || request.nextUrl.pathname === "/api/public-request" || request.nextUrl.pathname === "/booking-publik" || request.nextUrl.pathname === "/api/public-booking" ||
    // Recovery 8 Des: masuk pemohon cukup email, dan tautan naskah bersama (tanpa login dashboard).
    request.nextUrl.pathname === "/api/pemohon" || request.nextUrl.pathname === "/api/naskah-bersama" || request.nextUrl.pathname.startsWith("/naskah-bersama/") ||
    // Cron Vercel: tanpa sesi login, dijaga CRON_SECRET di dalam route.
    (request.nextUrl.pathname === "/api/cron/meta-instagram" || request.nextUrl.pathname === "/api/cron/qc-design-cleanup" || request.nextUrl.pathname === "/api/meeting-ai/jobs/worker");

  if (isPreview || isPublicRequest) {
    return NextResponse.next({ request });
  }

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list: { name: string; value: string; options: CookieOptions }[]) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  // Verifikasi token secara lokal (kunci publik Supabase); juga memperbarui cookie sesi bila token kedaluwarsa.
  const { data: claimsData } = await supabase.auth.getClaims();
  const claimSub = claimsData?.claims?.sub;
  const user = typeof claimSub === "string" ? { id: claimSub } : null;

  if (!user && !isLogin && !isPublicRequest) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }
  // Tampilan klasik sudah dihapus: "/", halaman login (saat sudah masuk) dan alamat lama dialihkan ke V3.
  if (user) {
    const path = request.nextUrl.pathname;
    const sasaran = isLogin || path === "/" || classicToV3(path, request.nextUrl.searchParams, "member") !== null;
    if (sasaran) {
      const { data: profile } = await supabase.from("profiles").select("role,active,qa_only").eq("id",user.id).maybeSingle();
      if (profile?.active && ["super_admin","leader","member"].includes(profile.role)) {
        if(profile.qa_only){
          const redirect=NextResponse.redirect(new URL("/preview-dashboard/qc-v3?mode=operasional",request.url));
          response.cookies.getAll().forEach(cookie=>redirect.cookies.set(cookie));
          return redirect;
        }
        const tujuan = classicToV3(isLogin ? "/" : path, request.nextUrl.searchParams, profile.role);
        if (tujuan) {
          const redirect = NextResponse.redirect(new URL(tujuan, request.url));
          response.cookies.getAll().forEach(cookie=>redirect.cookies.set(cookie));
          return redirect;
        }
      }
    }
  }
  if (user && isLogin) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }
  return response;
}
