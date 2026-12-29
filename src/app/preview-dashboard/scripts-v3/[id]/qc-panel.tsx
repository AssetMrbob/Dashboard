"use client";

import { useContext, useState } from "react";
import { ScriptReviewContext } from "@/components/spv3/script-review-context";
import { ScriptCommentsContext } from "@/components/spv3/script-comments-context";
import { useRouter } from "next/navigation";
import {notifyOpenPageOwnChange} from "@/lib/use-open-page-version";
import { X } from "lucide-react";
import { QcRevisionPanelPreview } from "@/app/preview-dashboard/qc-v3/revision-panel";
import { canReviewQcItem } from "@/lib/request-qc-operational";
import type { QcItem } from "@/lib/qc";
import type { Profile } from "@/lib/types";

/**
 * Panel "Daftar Revisi & Penilaian" di samping naskah: QC menulis komentar di naskah
 * dan memutuskan ACC / Minta Revisi di halaman yang sama. Logika keputusan = panel QC yang sama.
 */
export function NaskahQcPanel({ me, item, targetLeaderRole, operational }: { me: Profile; item: QcItem; targetLeaderRole: string | null; operational: boolean }) {
  const router = useRouter();
  const scriptReview=useContext(ScriptReviewContext);
  const scriptComments=useContext(ScriptCommentsContext);
  const [toast, setToast] = useState("");
  const bisaMenilai = canReviewQcItem(me, item);
  const shown = item.rounds.at(-1) ?? null;
  return (
    <>
      {toast && (
        <div role="status" className="fixed top-3 inset-x-3 sm:inset-x-auto sm:right-6 sm:w-96 z-[60] p-3.5 rounded-2xl bg-[var(--s3-card)] border border-emerald-500/40 shadow-lg text-emerald-700 dark:text-emerald-400 font-bold text-xs flex items-center justify-between gap-3">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast("")} aria-label="Tutup" className="cursor-pointer"><X className="size-4" /></button>
        </div>
      )}
      <QcRevisionPanelPreview
        key={item.id + item.rounds.length + item.status + item.updated_at}
        item={item}
        viewerId={me.id}
        shownRound={shown}
        operational={operational}
        canReview={bisaMenilai}
        canForward={bisaMenilai && item.creator_id !== me.id && targetLeaderRole !== "super_admin"}
        canResubmit={item.creator_id === me.id || me.role === "super_admin"}
        annotations={[]}
        directScript={scriptReview??undefined}
        scriptComments={scriptComments}
        onDone={(m) => {
          if(scriptReview)notifyOpenPageOwnChange(scriptReview.kind==="ad"?"ad":"content",scriptReview.id);
          setToast(m);
          setTimeout(() => setToast(""), 6000);
          if (operational) router.refresh();
        }}
      />
    </>
  );
}
