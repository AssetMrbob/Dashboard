"use client";
import { useId, useState } from "react";
import { Users } from "lucide-react";
import { Dialog } from "@/components/dialog";
import { QuickLoginPicker } from "@/components/quick-login-picker";
import type { QuickUser } from "@/lib/quick-login-users";

/** Tombol "Ganti pengguna" + dialog pilihan akun (hanya dirender bila fitur aktif). */
export function QuickLoginSwitch({ users, currentNickname }: { users: QuickUser[]; currentNickname: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-controls={id}
        className="btn-outline w-full justify-start h-11 md:h-9">
        <Users className="size-4" aria-hidden /> Ganti pengguna
      </button>
      <Dialog id={id} open={open} onClose={() => setOpen(false)} title="Ganti pengguna" description="Mode uji: pilih akun, tanpa password.">
        <div className="p-5 pt-3">
          <QuickLoginPicker users={users} mode="switch" currentNickname={currentNickname} />
        </div>
      </Dialog>
    </>
  );
}
