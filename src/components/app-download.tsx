"use client";

import { useEffect, useState } from "react";
import { Apple, Check, Copy, Download, Monitor } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { PwaSettings } from "@/components/pwa-settings";

/**
 * Download aplikasi desktop (Windows / Mac). Installer disimpan di folder Google Drive tim
 * (Windows .exe, Mac Apple .zip, Mac Intel .zip); semua tombol membuka folder itu.
 * HP tetap memakai PwaSettings (install ke layar utama). Di dalam aplikasi desktop tidak tampil.
 */
const DRIVE = "https://drive.google.com/drive/folders/1sKdYRnn9aArTEEk7FDprQ1pD5PESzeND?usp=sharing";
const MAC_COMMAND = `xattr -cr "/Applications/Creative Dashboard.app" && codesign --force --deep -s - "/Applications/Creative Dashboard.app" && open "/Applications/Creative Dashboard.app"`;

type Platform = "mac" | "windows" | "mobile" | "other";

export function AppDownload() {
  const [platform, setPlatform] = useState<Platform | null>(null);
  const [inApp, setInApp] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const ua = navigator.userAgent;
    const touchMac = /Macintosh/i.test(ua) && navigator.maxTouchPoints > 1; // iPad
    setPlatform(/iPhone|iPad|Android/i.test(ua) || touchMac ? "mobile" : /Macintosh/i.test(ua) ? "mac" : /Windows/i.test(ua) ? "windows" : "other");
    setInApp(!!(window as Window & { mrbobDesktop?: unknown }).mrbobDesktop);
  }, []);

  if (platform === null || inApp) return null;
  if (platform === "mobile") return <PwaSettings />;

  const copy = async () => {
    try { await navigator.clipboard.writeText(MAC_COMMAND); setCopied(true); window.setTimeout(() => setCopied(false), 2500); } catch { setCopied(false); }
  };

  return <Popover>
    <PopoverTrigger asChild>
      <button type="button" title="Download aplikasi" aria-label="Download aplikasi" className="s3-focus flex h-10 shrink-0 items-center gap-2 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] px-3 text-xs font-medium hover:bg-[var(--s3-nested)]">
        <Download className="size-4" aria-hidden />
        <span className="hidden sm:inline">Download aplikasi</span>
      </button>
    </PopoverTrigger>
    <PopoverContent align="end" className="w-[min(580px,calc(100vw-24px))] space-y-3 rounded-xl p-4 text-[var(--s3-text)]">
      <div>
        <h2 className="text-sm font-semibold">Download aplikasi</h2>
        <p className="text-xs text-[var(--s3-muted)]">Notifikasi QC muncul di atas layar walau dashboard tidak dibuka, dan aplikasi menyala sendiri saat komputer hidup.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <section aria-labelledby="dl-win" className={`flex flex-col gap-2.5 rounded-xl border p-3 ${platform === "windows" ? "border-[var(--s3-brand-border)] bg-[var(--s3-soft)]" : "border-[var(--s3-border)]"}`}>
          <h3 id="dl-win" className="flex items-center gap-2 text-sm font-semibold"><Monitor className="size-4" aria-hidden />Windows</h3>
          <Button asChild size="sm"><a href={DRIVE} target="_blank" rel="noopener noreferrer"><Download className="size-3.5" aria-hidden />Download untuk Windows</a></Button>
          <ol className="list-decimal space-y-1 pl-4 text-xs leading-5 text-[var(--s3-muted)]">
            <li>Di folder Drive, download <b className="text-[var(--s3-text)]">Creative-Dashboard-Windows.exe</b> lalu buka.</li>
            <li>Bila muncul &ldquo;Windows protected your PC&rdquo;, klik <b className="text-[var(--s3-text)]">More info</b> lalu <b className="text-[var(--s3-text)]">Run anyway</b>.</li>
            <li>Aplikasi terbuka sendiri. Login sekali, lalu ikuti pengaturan awal.</li>
          </ol>
        </section>
        <section aria-labelledby="dl-mac" className={`flex flex-col gap-2.5 rounded-xl border p-3 ${platform === "mac" ? "border-[var(--s3-brand-border)] bg-[var(--s3-soft)]" : "border-[var(--s3-border)]"}`}>
          <h3 id="dl-mac" className="flex items-center gap-2 text-sm font-semibold"><Apple className="size-4" aria-hidden />Mac</h3>
          <Button asChild size="sm"><a href={DRIVE} target="_blank" rel="noopener noreferrer"><Download className="size-3.5" aria-hidden />Download untuk Mac</a></Button>
          <ol className="list-decimal space-y-1 pl-4 text-xs leading-5 text-[var(--s3-muted)]">
            <li>Di folder Drive, download <b className="text-[var(--s3-text)]">Creative-Dashboard-Mac-Apple.zip</b>, buka, lalu seret <b className="text-[var(--s3-text)]">Creative Dashboard</b> ke folder <b className="text-[var(--s3-text)]">Applications</b>.</li>
            <li>Klik tombol di bawah, buka aplikasi <b className="text-[var(--s3-text)]">Terminal</b>, tempel (⌘V), lalu tekan Enter. Cukup sekali.</li>
          </ol>
          <Button type="button" size="sm" variant="secondary" onClick={() => void copy()}>{copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}{copied ? "Tersalin" : "Salin kode pemasangan"}</Button>
          <p className="text-[11px] leading-4 text-[var(--s3-muted)]">Mac lama dengan prosesor Intel? Pilih <b className="text-[var(--s3-text)]">Creative-Dashboard-Mac-Intel.zip</b> di folder yang sama.</p>
        </section>
      </div>
    </PopoverContent>
  </Popover>;
}
