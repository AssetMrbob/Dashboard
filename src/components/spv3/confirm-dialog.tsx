"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";

type Options = { title: string; message?: string; confirmLabel?: string; cancelLabel?: string; danger?: boolean };

/** Pengganti window.confirm: dialog in-app bertema V3. Pakai: const [confirm, dialog] = useConfirm(); if (!(await confirm({...}))) return; ... render {dialog}. */
export function useConfirm(): [(o: Options) => Promise<boolean>, ReactNode] {
  const [opts, setOpts] = useState<Options | null>(null);
  const resolver = useRef<((v: boolean) => void) | null>(null);
  const confirm = useCallback((o: Options) => new Promise<boolean>((resolve) => { resolver.current?.(false); resolver.current = resolve; setOpts(o); }), []);
  const close = (v: boolean) => { resolver.current?.(v); resolver.current = null; setOpts(null); };
  const dialog = <Dialog open={!!opts} onOpenChange={(o) => { if (!o) close(false); }}>
    <DialogContent open={!!opts} title={opts?.title ?? ""} size="lg" className="md:w-[460px] lg:w-[460px]">
      <div className="space-y-4">
        {opts?.message && <p className="text-sm text-[var(--s3-muted)]">{opts.message}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" size="sm" onClick={() => close(false)}>{opts?.cancelLabel ?? "Batal"}</Button>
          <Button size="sm" variant={opts?.danger ? "danger" : "primary"} onClick={() => close(true)}>{opts?.confirmLabel ?? "Lanjutkan"}</Button>
        </div>
      </div>
    </DialogContent>
  </Dialog>;
  return [confirm, dialog];
}

/** Versi imperatif: `if (!(await askConfirm("Hapus?"))) return;` — dialog dirender oleh <ConfirmHost/> di layout preview-dashboard. */
let hostHandler: ((o: Options) => Promise<boolean>) | null = null;
export function askConfirm(o: string | Options): Promise<boolean> {
  const opts: Options = typeof o === "string" ? { title: o } : o;
  return hostHandler ? hostHandler(opts) : Promise.resolve(false);
}
export function ConfirmHost(): ReactNode {
  const [confirm, dialog] = useConfirm();
  useEffect(() => { hostHandler = confirm; return () => { if (hostHandler === confirm) hostHandler = null; }; }, [confirm]);
  return dialog;
}
