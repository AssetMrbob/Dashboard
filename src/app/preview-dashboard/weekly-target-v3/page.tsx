import { redirect } from "next/navigation";

/** REV-006: Project kini tampil langsung di bawah To-do. Rute lama dialihkan agar tautan/bookmark/notifikasi tetap bekerja. */
export default async function WeeklyTargetV3Page({ searchParams }: { searchParams: Promise<{ tema?: string; mode?: string }> }) {
  const sp = await searchParams;
  const q = new URLSearchParams();
  if (sp.tema) q.set("tema", sp.tema);
  if (sp.mode && sp.mode !== "fixture") q.set("mode", sp.mode);
  redirect(`/preview-dashboard/todo-v3${q.size ? `?${q}` : ""}#project`);
}
