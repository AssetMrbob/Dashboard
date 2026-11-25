"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import type { Profile, Project } from "@/lib/types";
import { ProjectBoard } from "@/components/project-board";
import { PageHeader } from "@/components/page-header";
import { CustomDropdown } from "@/components/custom-dropdown";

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
            <div className="w-48 sm:w-56">
              <CustomDropdown
                value={filterUser}
                onChange={(val) => {
                  if (val) start(() => router.push(`/target-mingguan${val === "semua" ? "" : `?u=${val}`}`));
                }}
                options={[
                  { value: "semua", label: "Semua anggota" },
                  ...members.map((m) => ({
                    value: m.id,
                    label: m.id === me.id ? `${m.nickname} (saya)` : m.nickname,
                  })),
                ]}
                clearable={false}
                size="sm"
                triggerClassName="h-9 font-semibold"
              />
            </div>
          )}
        />
      </div>
    </div>
  );
}
