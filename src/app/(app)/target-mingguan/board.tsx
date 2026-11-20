"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Profile, Project } from "@/lib/types";
import { ProjectBoard } from "@/components/project-board";

export function BoardPage({ me, members, filterUser, initial, today }: {
  me: Profile; members: Profile[]; filterUser: string; initial: Project[]; today: string;
}) {
  const router = useRouter();
  const [, start] = useTransition();
  const owner = members.find((m) => m.id === filterUser) ?? me;
  return (
    <div>
      <div className="mb-5">
        <h1 className="text-[26px] font-extrabold tracking-tight">Target Mingguan</h1>
        <p className="text-sm text-muted mt-0.5">Project dan campaign yang sedang dikerjakan. Centang Arsip untuk memindahkan yang sudah tidak aktif.</p>
      </div>
      <ProjectBoard
        initial={initial}
        today={today}
        owner={owner}
        members={members}
        canEdit={owner.id === me.id || me.role !== "member"}
        toolbar={members.length > 1 && (
          <select className="input w-auto h-9" value={filterUser}
            onChange={(e) => start(() => router.push(`/target-mingguan${e.target.value === "semua" ? "" : `?u=${e.target.value}`}`))}>
            <option value="semua">Semua anggota</option>
            {members.map((m) => <option key={m.id} value={m.id}>{m.id === me.id ? `${m.nickname} (saya)` : m.nickname}</option>)}
          </select>
        )}
      />
    </div>
  );
}
