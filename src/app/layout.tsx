import type { Metadata, Viewport } from "next";
import { ThemeProvider } from "next-themes";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";
import "@/components/ui/phone-overlays.css";

export const metadata: Metadata = {
  title: { default: "Creative Dashboard", template: "%s · Creative Dashboard" },
  description: "Dashboard kerja tim Creative Marketing",
  manifest: "/manifest.webmanifest",
  // iPhone/iPad: ikon dan judul saat dipasang lewat Safari "Tambah ke Layar Utama".
  icons: { apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }] },
  appleWebApp: { capable: true, title: "Creative", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body className="min-h-dvh font-sans text-[14px]">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
