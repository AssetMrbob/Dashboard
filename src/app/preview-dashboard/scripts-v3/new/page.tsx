import { notFound } from "next/navigation";
import { getMe } from "@/lib/auth";
import { LocalScriptPreview } from "./preview";
import "@/components/spv3/theme.css";

export const metadata = { title: "Draft Script", robots: { index: false, follow: false } };

export default async function NewScriptPage({ searchParams }: { searchParams: Promise<{ draft?: string; tema?: string; mode?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { profile, team } = await getMe();
  const sp = await searchParams;
  return <LocalScriptPreview me={profile} teamSlug={team?.slug} draftId={/^[0-9a-f-]{36}$/i.test(sp.draft ?? "") ? sp.draft! : ""} theme={sp.tema === "gelap" ? "dark" : "light"} fixture={sp.mode === "fixture"} />;
}
