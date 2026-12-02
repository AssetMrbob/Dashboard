import type { Metadata } from "next";
import { notFound } from "next/navigation";
import "@/components/spv3/theme.css";
import { DesignSystemView } from "./design-system-view";

export const metadata: Metadata = {
  title: "SPV v3 Design System — Component Library & Documentation",
  robots: { index: false, follow: false },
};

/**
 * Halaman dokumentasi & katalog komponen Design System SPV v3.
 * Terkunci khusus lingkungan pengembangan (development/staging).
 * Mengembalikan HTTP 404 pada produksi (NODE_ENV === "production").
 */
export default function DesignSystemPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return <DesignSystemView />;
}
