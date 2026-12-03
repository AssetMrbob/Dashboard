import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { previewRoleHome } from "@/lib/preview-navigation";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const { profile } = await getMe();
  redirect(previewRoleHome(profile.role));
}
