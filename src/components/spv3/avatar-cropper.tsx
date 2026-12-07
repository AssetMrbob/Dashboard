"use client";
import { useCallback, useEffect, useState } from "react";
import Cropper, { type Area } from "react-easy-crop";
import { RotateCcw, RotateCw, ZoomIn, ZoomOut } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

/** Hasil foto profil: persegi 512 px WebP (kecil, tajam di semua ukuran avatar). */
const OUT = 512;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Gambar tidak bisa dibuka."));
    img.src = src;
  });
}

/** Potong area terpilih (dengan rotasi) ke kanvas persegi. */
export async function cropToBlob(src: string, area: Area, rotation: number): Promise<Blob> {
  const img = await loadImage(src);
  const rad = (rotation * Math.PI) / 180;
  const sin = Math.abs(Math.sin(rad)), cos = Math.abs(Math.cos(rad));
  const bw = img.width * cos + img.height * sin, bh = img.width * sin + img.height * cos;
  // 1) gambar diputar di kanvas sebesar bounding box
  const rot = document.createElement("canvas");
  rot.width = Math.round(bw); rot.height = Math.round(bh);
  const rc = rot.getContext("2d");
  if (!rc) throw new Error("Browser tidak mendukung kanvas.");
  rc.translate(bw / 2, bh / 2); rc.rotate(rad); rc.drawImage(img, -img.width / 2, -img.height / 2);
  // 2) ambil area crop, skala ke 512 px
  const out = document.createElement("canvas");
  out.width = OUT; out.height = OUT;
  const oc = out.getContext("2d");
  if (!oc) throw new Error("Browser tidak mendukung kanvas.");
  oc.imageSmoothingQuality = "high";
  oc.drawImage(rot, area.x, area.y, area.width, area.height, 0, 0, OUT, OUT);
  return new Promise((resolve, reject) => out.toBlob((b) => (b ? resolve(b) : reject(new Error("Gagal memproses foto."))), "image/webp", 0.9));
}

/** Editor foto profil: geser untuk memilih area, zoom, dan putar; hasil lingkaran seperti avatar. */
export function AvatarCropper({ file, onCancel, onDone, busy }: { file: File | null; onCancel: () => void; onDone: (blob: Blob) => void; busy?: boolean }) {
  const [src, setSrc] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [area, setArea] = useState<Area | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!file) { setSrc(null); return; }
    const url = URL.createObjectURL(file);
    setSrc(url); setCrop({ x: 0, y: 0 }); setZoom(1); setRotation(0); setError("");
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const onComplete = useCallback((_: Area, px: Area) => setArea(px), []);
  const save = async () => {
    if (!src || !area) return;
    try { onDone(await cropToBlob(src, area, rotation)); } catch (e) { setError(e instanceof Error ? e.message : "Gagal memproses foto."); }
  };

  return (
    <Dialog open={!!file} onOpenChange={(v) => { if (!v && !busy) onCancel(); }}>
      <DialogContent open={!!file} size="lg" title="Atur foto profil" className="md:max-w-[440px] lg:max-w-[440px]">
        <div className="space-y-4 p-5">
          <div className="relative h-[300px] overflow-hidden rounded-xl bg-[var(--s3-nested)]">
            {src ? <Cropper image={src} crop={crop} zoom={zoom} rotation={rotation} aspect={1} cropShape="round" showGrid={false}
              minZoom={1} maxZoom={4} zoomSpeed={0.2} onCropChange={setCrop} onZoomChange={setZoom} onRotationChange={setRotation} onCropComplete={onComplete} /> : null}
          </div>
          <label className="flex items-center gap-3 text-[13px]">
            <ZoomOut className="size-4 shrink-0 text-[var(--s3-muted)]" aria-hidden />
            <input type="range" min={1} max={4} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} aria-label="Zoom" className="w-full accent-[var(--s3-brand)]" />
            <ZoomIn className="size-4 shrink-0 text-[var(--s3-muted)]" aria-hidden />
          </label>
          <div className="flex items-center gap-2">
            <Button type="button" size="sm" variant="secondary" aria-label="Putar ke kiri" onClick={() => setRotation((r) => (r - 90) % 360)}><RotateCcw className="size-4" /></Button>
            <Button type="button" size="sm" variant="secondary" aria-label="Putar ke kanan" onClick={() => setRotation((r) => (r + 90) % 360)}><RotateCw className="size-4" /></Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => { setCrop({ x: 0, y: 0 }); setZoom(1); setRotation(0); }}>Reset</Button>
          </div>
          {error ? <p role="alert" className="text-[13px] text-[var(--s3-bad)]">{error}</p> : null}
          <div className="flex justify-end gap-2 border-t border-[var(--s3-border)] pt-3">
            <Button type="button" variant="ghost" disabled={busy} onClick={onCancel}>Batal</Button>
            <Button type="button" disabled={busy || !area} onClick={() => void save()}>{busy ? "Menyimpan…" : "Simpan foto"}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
