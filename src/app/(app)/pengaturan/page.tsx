import { getMe, roleLabel } from "@/lib/auth";
import { Settings } from "./settings";

export const metadata = { title: "Pengaturan" };

export default async function PengaturanPage() {
  const { profile, team } = await getMe();
  return <Settings me={profile} teamName={team?.name ?? "Semua tim"} role={roleLabel(profile)} />;
}
