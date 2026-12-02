"use client";

import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type IssueTab = "active" | "history";
export type TeamIssueItem = {
  id: string;
  teamSlug?: string;
  title: string;
  category: string;
  pic: string;
  priority: string;
  status: string;
  description: string;
  impact?: string;
  solution?: string;
  help?: string;
  response?: string;
  history?: { at: string; status: string; note: string }[];
};

const issueStatusClass: Record<string, string> = {
  Open: "text-[var(--s3-muted)]",
  "On Progress": "text-[var(--s3-action-text)]",
  "On Hold": "text-[var(--s3-warn)]",
  Solved: "text-[var(--s3-ok)]",
};

const issueColumns = "lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1.2fr)_90px_130px]";

function IssueRow({ issue }: { issue: TeamIssueItem }) {
  return (
    <details name="team-issues" className="group min-w-0 border-b border-[var(--s3-border)] last:border-b-0">
      <summary className={`s3-focus grid min-h-[60px] cursor-pointer list-none grid-cols-2 items-center gap-x-3 gap-y-2 px-4 py-3 hover:bg-[var(--s3-nested)] ${issueColumns} [&::-webkit-details-marker]:hidden`}>
        <span className="col-span-2 min-w-0 lg:col-span-1"><strong className="block truncate text-[13px]">{issue.title}</strong><span className="block text-[11px] text-[var(--s3-muted)]">{issue.teamSlug === "sosmed" ? "Sosmed" : issue.teamSlug === "marketing" ? "Marketing" : "—"}</span></span>
        <span className="min-w-0 truncate text-[12px] text-[var(--s3-muted)]">{issue.category}</span>
        <span className="flex min-w-0 items-center gap-2 text-[12px]"><Avatar name={issue.pic} size={24} /><span className="truncate">{issue.pic}</span></span>
        <span className={`text-[11px] font-semibold ${(issue.priority === "Tinggi" || issue.priority === "Urgent") ? "text-[var(--s3-bad)]" : issue.priority === "Sedang" ? "text-[var(--s3-warn)]" : "text-[var(--s3-muted)]"}`}>{issue.priority}</span>
        <span className="flex items-center justify-between gap-2 text-[11px] font-semibold"><span className={issueStatusClass[issue.status] ?? "text-[var(--s3-muted)]"}>{issue.status}</span><ChevronDown className="size-4 shrink-0 text-[var(--s3-muted)] transition-transform group-open:rotate-180" /></span>
      </summary>
      <div className="grid gap-3 border-t border-[var(--s3-border)] bg-[var(--s3-card)] p-4 text-[13px] lg:grid-cols-2">
        {[["Deskripsi", issue.description], ["Dampak", issue.impact], ["Solusi", issue.solution], ["Bantuan", issue.help], ["Tanggapan", issue.response]].map(([label, value]) => <div key={label} className="s3-nested p-3"><strong>{label}</strong><p className="mt-1 text-[var(--s3-muted)]">{value || "—"}</p></div>)}
        <div className="s3-nested p-3"><strong>Histori status</strong>{!issue.history?.length && <p className="mt-1 text-[var(--s3-muted)]">Belum ada histori.</p>}<ol className="mt-1 space-y-2">{(issue.history ?? []).map((event, index) => <li key={index}><span className="s3-tnum text-[var(--s3-muted)]">{event.at}</span> · <strong>{event.status}</strong><span className="block text-[var(--s3-muted)]">{event.note}</span></li>)}</ol></div>
      </div>
    </details>
  );
}

export function TeamIssueUnavailable() {
  return <section id="team-issues"><Card><div className="border-b border-[var(--s3-border)] px-4 py-3"><h2 className="text-[14px] font-medium">Team Issue Report</h2></div><p className="px-4 py-4 text-[13px] text-[var(--s3-muted)]">Penyimpanan masalah tim dan histori belum tersedia. Kendala individu tetap dapat dibaca dari laporan harian.</p></Card></section>;
}

export function TeamIssueReport({ issues, issueTab, issuePage, onTabChange, onPageChange, action }: {
  issues: readonly TeamIssueItem[];
  issueTab: IssueTab;
  issuePage: number;
  onTabChange: (tab: IssueTab) => void;
  onPageChange: (page: number) => void;
  action?: ReactNode;
}) {
  const activeIssues = issues.filter((issue) => issue.status !== "Solved");
  const historyIssues = issues.filter((issue) => issue.status === "Solved");
  const tabIssues = issueTab === "active" ? activeIssues : historyIssues;
  const issuePageCount = Math.ceil(tabIssues.length / 5);
  const displayedIssues = tabIssues.slice((issuePage - 1) * 5, issuePage * 5);
  return <section id="team-issues"><Card><div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--s3-border)] px-4 py-3"><h2 className="text-[14px] font-medium">Team Issue Report <span className="ml-1 text-[11px] text-[var(--s3-muted)]">Data contoh</span></h2><div className="flex flex-wrap items-center gap-3"><Tabs value={issueTab} onValueChange={(value) => { onTabChange(value as IssueTab); onPageChange(1); }}><TabsList className="!gap-0 !bg-transparent !p-0" aria-label="Status issue"><TabsTrigger value="active" className="!h-auto !bg-transparent !px-1.5 !py-1 !text-[11px] !shadow-none">Aktif ({activeIssues.length})</TabsTrigger><span className="self-center text-[var(--s3-muted)]">·</span><TabsTrigger value="history" className="!h-auto !bg-transparent !px-1.5 !py-1 !text-[11px] !shadow-none">Histori ({historyIssues.length})</TabsTrigger></TabsList></Tabs>{action}</div></div><div className={`hidden grid-cols-2 gap-3 border-b border-[var(--s3-border)] px-4 py-2 text-[11px] font-semibold text-[var(--s3-muted)] lg:grid ${issueColumns}`}><span>Masalah</span><span>Kategori</span><span>PIC</span><span>Prioritas</span><span>Status</span></div><div>{displayedIssues.map((issue) => <IssueRow key={issue.id} issue={issue} />)}{!tabIssues.length && <p className="px-4 py-8 text-center text-[13px] text-[var(--s3-muted)]">{issueTab === "active" ? "Tidak ada masalah aktif untuk tim ini." : "Belum ada masalah selesai untuk tim ini."}</p>}</div>{issuePageCount > 1 && <div className="flex items-center justify-between gap-3 border-t border-[var(--s3-border)] px-4 py-3 text-[12px]"><Button variant="secondary" size="sm" disabled={issuePage === 1} onClick={() => onPageChange(issuePage - 1)}>Sebelumnya</Button><span className="s3-tnum text-[var(--s3-muted)]">Halaman {issuePage} dari {issuePageCount}</span><Button variant="secondary" size="sm" disabled={issuePage === issuePageCount} onClick={() => onPageChange(issuePage + 1)}>Berikutnya</Button></div>}</Card></section>;
}
