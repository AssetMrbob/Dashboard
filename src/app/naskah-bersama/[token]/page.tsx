import { headers } from "next/headers";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { clientIp } from "@/lib/rate-limit";
import { bacaNaskah } from "@/lib/naskah-bersama";
import { SharedScript } from "./shared-script";
import "@/components/spv3/theme.css";

export const metadata: Metadata = { title: "Naskah bersama", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Halaman tautan Bagikan naskah: tanpa login dashboard; "bisa edit" hanya mengubah isi naskah. */
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const naskah = await bacaNaskah(token, clientIp(await headers()));
  if (!naskah) notFound();
  return <SharedScript token={token} naskah={naskah} />;
}
