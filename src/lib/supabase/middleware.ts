import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { v3DefaultEnabled } from "@/lib/todo-operational";
import { previewRoleHome } from "@/lib/preview-navigation";

export async function updateSession(request: NextRequest) {
  const isLogin = request.nextUrl.pathname.startsWith("/login");
  const isPreview = request.nextUrl.pathname.startsWith("/uji-login-fullscreen") ||
                    request.nextUrl.pathname.startsWith("/uji-dashboard-preview") ||
                    (request.nextUrl.pathname.startsWith("/preview-dashboard") && !request.nextUrl.pathname.startsWith("/preview-dashboard/spv-live")) ||
                    request.nextUrl.pathname.startsWith("/dev");
  const isPublicRequest = request.nextUrl.pathname === "/form-request" || request.nextUrl.pathname === "/tracking-request" || request.nextUrl.pathname === "/api/public-request" || request.nextUrl.pathname === "/booking-publik" || request.nextUrl.pathname === "/api/public-booking";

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

  const { data: { user } } = await supabase.auth.getUser();

  if (!user && !isLogin && !isPublicRequest) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }
  if (user && (isLogin || request.nextUrl.pathname === "/") && v3DefaultEnabled(process.env.NODE_ENV)) {
    const { data: profile } = await supabase.from("profiles").select("role,active").eq("id",user.id).maybeSingle();
    if (profile?.active && ["super_admin","leader","member"].includes(profile.role)) {
      const url = new URL(previewRoleHome(profile.role),request.url);
      if(request.nextUrl.searchParams.get("tema")==="gelap")url.searchParams.set("tema","gelap");
      const redirect = NextResponse.redirect(url);
      response.cookies.getAll().forEach(cookie=>redirect.cookies.set(cookie));
      return redirect;
    }
  }
  if (user && isLogin) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }
  return response;
}
