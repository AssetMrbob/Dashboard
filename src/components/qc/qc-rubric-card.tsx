"use client";

import { useState } from "react";
import clsx from "clsx";
import { CheckCircle2, AlertTriangle, XCircle, Gauge, Sliders, ChevronDown, ChevronUp } from "lucide-react";
import type { QcStatus, RubricCriterion } from "@/lib/qc";

interface QcRubricCardProps {
  rubric: RubricCriterion[];
  currentStatus: QcStatus;
  currentScore?: number | null;
  onUpdateRubric: (rubric: RubricCriterion[], newScore: number) => void;
  onUpdateStatus: (status: QcStatus, finalNote?: string) => void;
  canEdit?: boolean;
}

export function QcRubricCard({
  rubric,
  currentStatus,
  currentScore,
  onUpdateRubric,
  onUpdateStatus,
  canEdit = true,
}: QcRubricCardProps) {
  const [items, setItems] = useState<RubricCriterion[]>(rubric);
  const [expanded, setExpanded] = useState(false);
  const [leaderNote, setLeaderNote] = useState("");

  // Kalkulasi skor terbobot ala qc-dashboard
  const totalWeight = items.reduce((acc, c) => acc + c.weight, 0);
  const weightedScore = Math.round(
    items.reduce((acc, c) => acc + (c.score * c.weight) / (totalWeight || 100), 0)
  );

  const handleScoreChange = (id: string, newScore: number) => {
    const updated = items.map((it) => (it.id === id ? { ...it, score: newScore } : it));
    setItems(updated);
    const newWeighted = Math.round(
      updated.reduce((acc, c) => acc + (c.score * c.weight) / (totalWeight || 100), 0)
    );
    onUpdateRubric(updated, newWeighted);
  };

  return (
    <div className="card p-5 sm:p-6 rounded-3xl border border-line bg-[var(--surface)] shadow-xs space-y-5">
      {/* Header Evaluasi & Skor */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Gauge className="size-5 text-kobalt" />
            <h3 className="text-base font-black text-main">Penilaian & Keputusan Leader (QC Rubrik)</h3>
          </div>
          <p className="text-xs text-muted">
            Rubrik evaluasi standar mutu konten (kompatibel dengan logika scoring qc-dashboard).
          </p>
        </div>

        {/* Skor Box */}
        <div className="flex items-center gap-3">
          <div className="text-right">
            <span className="text-[10px] font-bold text-muted uppercase tracking-wider block">Skor Mutu Konten</span>
            <div className="flex items-baseline justify-end gap-1">
              <span
                className={clsx(
                  "text-3xl font-black tabular-nums",
                  weightedScore >= 85
                    ? "text-emerald-500"
                    : weightedScore >= 70
                    ? "text-amber-500"
                    : "text-rose-500"
                )}
              >
                {weightedScore}
              </span>
              <span className="text-xs text-muted font-bold">/ 100</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setExpanded(!expanded)}
            className="btn-outline h-9 px-3 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Sliders className="size-3.5" />
            <span>{expanded ? "Tutup Rubrik" : "Atur Nilai"}</span>
            {expanded ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
          </button>
        </div>
      </div>

      {/* Accordion Parameter Rubrik */}
      {expanded && (
        <div className="pt-3 border-t border-line space-y-3 animate-in fade-in">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {items.map((criterion) => (
              <div
                key={criterion.id}
                className="p-3.5 rounded-2xl bg-sunken/60 border border-line space-y-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-main">{criterion.name}</span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-surface border border-line text-muted">
                    Bobot {criterion.weight}%
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    disabled={!canEdit}
                    value={criterion.score}
                    onChange={(e) => handleScoreChange(criterion.id, Number(e.target.value))}
                    className="flex-1 accent-kobalt cursor-pointer h-1.5 rounded-lg bg-surface"
                  />
                  <span className="font-mono font-black tabular-nums text-sm text-main w-8 text-right">
                    {criterion.score}
                  </span>
                </div>
                <p className="text-[11px] text-muted italic">{criterion.note}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Leader Decision Actions */}
      {canEdit && (
        <div className="pt-4 border-t border-line space-y-3">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
            <input
              type="text"
              value={leaderNote}
              onChange={(e) => setLeaderNote(e.target.value)}
              placeholder="Catatan umum kesimpulan leader (opsional)..."
              className="input text-xs flex-1 bg-sunken"
            />
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onUpdateStatus("acc", leaderNote)}
                className="btn bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold h-9 px-4 text-xs rounded-xl shadow-xs cursor-pointer inline-flex items-center gap-1.5"
              >
                <CheckCircle2 className="size-4" />
                <span>ACC Konten</span>
              </button>

              <button
                type="button"
                onClick={() => onUpdateStatus("revisi", leaderNote)}
                className="btn bg-rose-500 hover:bg-rose-600 text-white font-extrabold h-9 px-4 text-xs rounded-xl shadow-xs cursor-pointer inline-flex items-center gap-1.5"
              >
                <AlertTriangle className="size-4" />
                <span>Minta Revisi</span>
              </button>

              <button
                type="button"
                onClick={() => onUpdateStatus("ditolak", leaderNote)}
                className="btn-outline h-9 px-3 text-xs font-bold text-muted hover:text-rose-500 cursor-pointer inline-flex items-center gap-1"
              >
                <XCircle className="size-4" />
                <span>Tolak</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
