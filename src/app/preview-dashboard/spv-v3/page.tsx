import { notFound } from "next/navigation";
import type { Metadata } from "next";
import "@/components/spv3/theme.css";
import { Spv3Dashboard } from "@/components/spv3/spv3-dashboard";

export const metadata: Metadata = {
  title: "Prototipe Dashboard SPV v3 (data contoh)",
  robots: { index: false, follow: false },
};

/** Prototipe tanpa login (rute /preview-dashboard sudah publik di middleware). Hanya DATA CONTOH. ?tema=gelap untuk mode gelap. */
export default async function Spv3PreviewPage({ searchParams }: { searchParams: Promise<{ tema?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { tema } = await searchParams;
  return <Spv3Dashboard initialTheme={tema === "gelap" ? "dark" : "light"} />;
}
