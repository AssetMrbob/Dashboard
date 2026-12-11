import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { previewRoleHome } from "@/lib/preview-navigation";

// Tampilan klasik sudah dihapus. Middleware biasanya sudah mengalihkan "/";
// halaman ini cadangan (mis. akun pemohon dialihkan getMe ke /tracking-request).
export default async function Beranda() {
  const { profile } = await getMe();
  redirect(profile.qa_only?"/preview-dashboard/qc-v3?mode=operasional":previewRoleHome(profile.role));
}
