"use client";
import { useEffect, useState } from "react";
import clsx from "clsx";
import { isStorageRef, resolveStorageUrl } from "@/lib/storage-url";

/**
 * Gambar dari referensi `storage://konten/...` (privat, diubah ke signed URL)
 * atau URL http biasa (data lama). Atribut lain diteruskan ke <img>.
 */
export function StorageImage({ src, alt, fallback = null, ...rest }: Omit<React.ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  src: string | null | undefined;
  alt: string;
  /** Ditampilkan bila gambar gagal dimuat. */
  fallback?: React.ReactNode;
}) {
  const [state, setState] = useState<{ src: string | null | undefined; url: string; failed: boolean }>(() => ({
    src, url: src && !isStorageRef(src) ? src : "", failed: false,
  }));

  useEffect(() => {
    let alive = true;
    resolveStorageUrl(src)
      .then((url) => alive && setState({ src, url, failed: !url }))
      .catch(() => alive && setState({ src, url: "", failed: true }));
    return () => { alive = false; };
  }, [src]);

  const current = state.src === src ? state : { src, url: "", failed: false };
  if (current.failed) return <>{fallback}</>;
  if (!current.url) return <span aria-hidden className={clsx("inline-block min-w-20 bg-sunken animate-pulse", rest.className)} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img {...rest} src={current.url} alt={alt} onError={() => setState({ src, url: "", failed: true })} />;
}
