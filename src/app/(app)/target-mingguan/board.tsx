"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import type { Profile, Project } from "@/lib/types";
import { ProjectBoard } from "@/components/project-board";
import { PageHeader } from "@/components/page-header";

export function BoardPage({ me, members, filterUser, initial, today }: {
  me: Profile; members: Profile[]; filterUser: string; initial: Project[]; today: string;
}) {
  const router = useRouter();
  const [isPending, start] = useTransition();
  const owner = members.find((m) => m.id === filterUser) ?? me;
  return (
    <div>
      <PageHeader title="Target Mingguan" subtitle="Project dan campaign yang sedang dikerjakan. Centang Arsip untuk memindahkan yang sudah tidak aktif." />
      <div className={clsx("transition-opacity", isPending && "opacity-60")} aria-busy={isPending}>
        <ProjectBoard
          initial={initial}
          today={today}
          owner={owner}
          members={members}
          canEdit={owner.id === me.id || me.role !== "member"}
          toolbar={members.length > 1 && (
            <select className="input w-auto h-9" value={filterUser} aria-label="Tampilkan project milik"
              onChange={(e) => start(() => router.push(`/target-mingguan${e.target.value === "semua" ? "" : `?u=${e.target.value}`}`))}>
              <option value="semua">Semua anggota</option>
              {members.map((m) => <option key={m.id} value={m.id}>{m.id === me.id ? `${m.nickname} (saya)` : m.nickname}</option>)}
            </select>
          )}
        />
      </div>
    </div>
  );
}
