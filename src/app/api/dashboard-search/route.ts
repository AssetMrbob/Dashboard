import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { matchSearchRow, type StoredSearchResult } from "@/lib/dashboard-search";

export const dynamic = "force-dynamic";

const sources = [
  { table: "content_items", columns: "id,title,content,pillar,talent,reference,assets,platform,updated_at", fields: ["content", "pillar", "talent", "reference", "assets", "platform"], group: "Naskah", href: (id: string) => `/preview-dashboard/scripts-v3/${id}` },
  { table: "ad_scripts", columns: "id,title,content,platform,updated_at", fields: ["content", "platform"], group: "Naskah Iklan", href: (id: string) => `/preview-dashboard/scripts-v3/ads/${id}` },
  { table: "projects", columns: "id,title,content,kind,status,updated_at", fields: ["content", "kind", "status"], group: "Project", href: (id: string) => `/preview-dashboard/weekly-target-v3/${id}` },
  { table: "project_tasks", columns: "id,title,project_id,status,updated_at", fields: ["status"], group: "Tugas Project", href: (_id: string, row: Record<string, unknown>) => `/preview-dashboard/weekly-target-v3/${row.project_id}` },
  { table: "marketing_requests", columns: "id,title,brief,request_type,quantity,deliverable,purpose,review_note,requester_name,division,updated_at", fields: ["brief", "request_type", "quantity", "deliverable", "purpose", "review_note", "requester_name", "division"], group: "Request", href: (id: string) => `/preview-dashboard/request-v3?r=${id}` },
  { table: "todos", columns: "id,title,notes,category,output_type,user_id,date,updated_at", fields: ["notes", "category", "output_type"], group: "To-do", href: (_id: string, row: Record<string, unknown>) => `/preview-dashboard/todo-v3?u=${row.user_id}&d=${row.date}` },
  { table: "qc_items", columns: "id,title,type,format,creator_name,status,updated_at", fields: ["type", "format", "creator_name", "status"], group: "Quality Control", href: () => "/preview-dashboard/qc-v3" },
] as const;

export async function POST(request: Request) {
  let query: unknown;
  try { query = (await request.json()).query; } catch { return NextResponse.json({ error: "Permintaan tidak valid" }, { status: 400 }); }
  if (typeof query !== "string" || query.trim().length < 2 || query.length > 100) {
    return NextResponse.json({ error: "Kata pencarian harus 2–100 karakter" }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Silakan masuk kembali" }, { status: 401 });
  const { data: profile, error: profileError } = await supabase.from("profiles").select("active").eq("id", user.id).maybeSingle();
  if (profileError || !profile?.active) return NextResponse.json({ error: "Akses tidak tersedia" }, { status: 403 });

  try {
    const groups = await Promise.all(sources.map(async (source) => {
      const found: StoredSearchResult[] = [];
      const pageSize = 100;
      for (let offset = 0; found.length < 6; offset += pageSize) {
        const { data, error } = await supabase.from(source.table).select(source.columns).order("updated_at", { ascending: false }).range(offset, offset + pageSize - 1);
        if (error) throw error;
        const rows = (data ?? []) as unknown as Array<Record<string, unknown> & { id: string; title: string }>;
        for (const row of rows) {
          const snippet = matchSearchRow(row, source.fields, query.trim());
          if (snippet !== null) found.push({ id: `${source.table}-${row.id}`, title: row.title, group: source.group, snippet, href: source.href(row.id, row) });
          if (found.length >= 6) break;
        }
        if (rows.length < pageSize) break;
      }
      return found;
    }));
    return NextResponse.json({ results: groups.flat().slice(0, 30) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Pencarian belum dapat dimuat" }, { status: 503, headers: { "Cache-Control": "private, no-store" } });
  }
}
