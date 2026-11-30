import { describe, expect, it } from "vitest";
import { computeSummary } from "@/lib/spv-live-loader";
import { generateDeterministicInsights } from "@/lib/spv-deterministic-insights";
import { REPORT_DEADLINE_MIN } from "@/lib/date";
import { isLeaderOrAdmin } from "@/lib/auth";
import type { Profile, Todo } from "@/lib/types";
import type { SpvMemberStat, SpvSummary, SpvTeamSummary } from "@/lib/spv-live-types";
import * as fs from "node:fs";
import * as path from "node:path";

function mockMemberStat(overrides: Partial<SpvMemberStat> = {}): SpvMemberStat {
  return {
    id: "u-1",
    profile: {
      id: "u-1",
      email: "member1@test.com",
      full_name: "Member Satu",
      nickname: "Budi",
      job_title: "Copywriter",
      role: "member",
      team_id: "t-1",
      avatar_url: null,
      active: true,
      fills_daily: true,
    },
    nickname: "Budi",
    job: "Copywriter",
    avatar: null,
    teamId: "t-1",
    teamSlug: "marketing",
    teamName: "Marketing",
    todayDone: 3,
    todayTotal: 4,
    todayReport: {
      id: "r-1",
      user_id: "u-1",
      date: "2026-11-30",
      submitted_at: "2026-11-30T09:15:00Z",
      on_time: true,
      todo_summary: [],
      notes: "",
      problems: "",
      extras: {},
    },
    periodDone: 35,
    periodTotal: 40,
    outputs: 10,
    approved: 9,
    ideas: 3,
    reported: 15,
    onTime: 14,
    expected: 15,
    discipline: 93,
    days: {},
    spark: [2, 3, 2, 4, 3, 2, 3, 4, 3, 3],
    ...overrides,
  };
}

describe("SPV Live Data Adapter & Business Logic", () => {
  describe("computeSummary", () => {
    it("menangani daftar anggota kosong dengan aman", () => {
      const summary = computeSummary([]);
      expect(summary.members).toBe(0);
      expect(summary.sent).toBe(0);
      expect(summary.onTimeToday).toBe(0);
      expect(summary.lateToday).toBe(0);
      expect(summary.missingToday).toBe(0);
      expect(summary.discipline).toBe(0);
      expect(summary.todayDone).toBe(0);
      expect(summary.periodDone).toBe(0);
    });

    it("menghitung konsistensi laporan: sent = tepat + terlambat, sent + missing = total members", () => {
      const s1 = mockMemberStat({
        todayReport: {
          id: "r-1",
          user_id: "u-1",
          date: "2026-11-30",
          submitted_at: "2026-11-30T09:15:00Z",
          on_time: true,
          todo_summary: [],
          notes: "",
          problems: "",
          extras: {},
        },
        discipline: 90,
      });

      const s2 = mockMemberStat({
        id: "u-2",
        profile: { ...s1.profile, id: "u-2", nickname: "Siti" },
        nickname: "Siti",
        todayReport: {
          id: "r-2",
          user_id: "u-2",
          date: "2026-11-30",
          submitted_at: "2026-11-30T17:05:00Z",
          on_time: false, // Terlambat
          todo_summary: [],
          notes: "",
          problems: "",
          extras: {},
        },
        discipline: 70,
      });

      const s3 = mockMemberStat({
        id: "u-3",
        profile: { ...s1.profile, id: "u-3", nickname: "Agus" },
        nickname: "Agus",
        todayReport: null, // Belum lapor
        discipline: 80,
      });

      const summary = computeSummary([s1, s2, s3]);
      expect(summary.members).toBe(3);
      expect(summary.sent).toBe(2);
      expect(summary.onTimeToday).toBe(1);
      expect(summary.lateToday).toBe(1);
      expect(summary.missingToday).toBe(1);
      expect(summary.sent).toBe(summary.onTimeToday + summary.lateToday);
      expect(summary.sent + summary.missingToday).toBe(summary.members);
      expect(summary.discipline).toBe(Math.round((90 + 70 + 80) / 3)); // 80%
    });

    it("menjumlahkan to-do, output, dan ide dengan benar", () => {
      const s1 = mockMemberStat({ todayDone: 2, todayTotal: 3, periodDone: 20, periodTotal: 25, outputs: 6, approved: 5, ideas: 2 });
      const s2 = mockMemberStat({ todayDone: 4, todayTotal: 5, periodDone: 30, periodTotal: 35, outputs: 8, approved: 7, ideas: 1 });

      const summary = computeSummary([s1, s2]);
      expect(summary.todayDone).toBe(6);
      expect(summary.todayTotal).toBe(8);
      expect(summary.periodDone).toBe(50);
      expect(summary.periodTotal).toBe(60);
      expect(summary.outputs).toBe(14);
      expect(summary.approved).toBe(12);
      expect(summary.ideas).toBe(3);
    });
  });

  describe("Batas Waktu Laporan (16:30 WIB)", () => {
    it("REPORT_DEADLINE_MIN terdefinisi tepat pada 16:30 WIB (990 menit)", () => {
      expect(REPORT_DEADLINE_MIN).toBe(16 * 60 + 30);
      expect(REPORT_DEADLINE_MIN).toBe(990);
    });
  });

  describe("generateDeterministicInsights", () => {
    const baseSummary: SpvSummary = {
      members: 2,
      sent: 2,
      onTimeToday: 2,
      lateToday: 0,
      missingToday: 0,
      todayDone: 6,
      todayTotal: 8,
      periodDone: 50,
      periodTotal: 60,
      outputs: 14,
      approved: 12,
      ideas: 3,
      discipline: 90,
    };

    const baseTeamSummaries: SpvTeamSummary[] = [
      {
        team: { id: "t-1", name: "Marketing", slug: "marketing", leader_id: null },
        summary: baseSummary,
        stats: [],
      },
    ];

    it("menghasilkan insight disiplin rendah jika ada anggota dengan kepatuhan < 80%", () => {
      const stats = [
        mockMemberStat({ id: "u-budi", nickname: "Budi", discipline: 65 }),
        mockMemberStat({ id: "u-siti", nickname: "Siti", discipline: 95 }),
      ];

      const insights = generateDeterministicInsights({
        stats,
        summary: { ...baseSummary, discipline: 80 },
        teamSummaries: baseTeamSummaries,
        trend: [],
        pendingTodos: [],
        today: "2026-11-30",
        nowTimeText: "14:00 WIB",
        isPastDeadline: false,
        period: null,
      });

      const lowDisciplineInsight = insights.find((i) => i.id === "insight-disiplin-rendah");
      expect(lowDisciplineInsight).toBeDefined();
      expect(lowDisciplineInsight?.severity).toBe("bad");
      expect(lowDisciplineInsight?.affected).toContain("Budi");
      expect(lowDisciplineInsight?.facts.some((f) => f.label === "Budi" && f.value === "65%")).toBe(true);
    });

    it("menghasilkan insight antrean ACC jika terdapat to-do menunggu persetujuan", () => {
      const pending: Todo[] = [
        {
          id: "td-1",
          user_id: "u-1",
          team_id: "t-1",
          date: "2026-11-30",
          title: "Desain Feed Promo",
          notes: "",
          progress: 100,
          done: true,
          done_at: "2026-11-30T10:00:00Z",
          deadline: null,
          output_type: "Desain Feed",
          category: null,
          is_idea: false,
          approval: "menunggu",
          approved_by: null,
          carried_from: null,
          start_time: null,
          sort_order: 0,
        },
      ];

      const insights = generateDeterministicInsights({
        stats: [mockMemberStat({ discipline: 90 })],
        summary: baseSummary,
        teamSummaries: baseTeamSummaries,
        trend: [],
        pendingTodos: pending,
        today: "2026-11-30",
        nowTimeText: "14:00 WIB",
        isPastDeadline: false,
        period: null,
      });

      const accInsight = insights.find((i) => i.id === "insight-antrean-acc");
      expect(accInsight).toBeDefined();
      expect(accInsight?.severity).toBe("warn");
      expect(accInsight?.facts.some((f) => f.label === "Total menunggu ACC" && f.value === "1 tugas")).toBe(true);
    });

    it("menghasilkan peringatan sebelum batas 16:30 WIB dengan severity warn (pengingat ramah)", () => {
      const stats = [mockMemberStat({ id: "u-1", nickname: "Budi", todayReport: null })];

      const insights = generateDeterministicInsights({
        stats,
        summary: { ...baseSummary, sent: 0, missingToday: 1 },
        teamSummaries: baseTeamSummaries,
        trend: [],
        pendingTodos: [],
        today: "2026-11-30",
        nowTimeText: "14:15 WIB",
        isPastDeadline: false, // Sebelum 16:30
        period: null,
      });

      const missingTodayInsight = insights.find((i) => i.id === "insight-laporan-hari-ini");
      expect(missingTodayInsight).toBeDefined();
      expect(missingTodayInsight?.severity).toBe("warn");
      expect(missingTodayInsight?.hint).toContain("16:30 WIB");
    });

    it("memicu alarm belum lapor hari ini dengan severity bad SETELAH batas 16:30 WIB terlewati", () => {
      const stats = [mockMemberStat({ id: "u-joko", nickname: "Joko", todayReport: null })];

      const insights = generateDeterministicInsights({
        stats,
        summary: { ...baseSummary, sent: 0, missingToday: 1 },
        teamSummaries: baseTeamSummaries,
        trend: [],
        pendingTodos: [],
        today: "2026-11-30",
        nowTimeText: "17:15 WIB",
        isPastDeadline: true, // Melewati 16:30
        period: null,
      });

      const missingTodayInsight = insights.find((i) => i.id === "insight-laporan-hari-ini");
      expect(missingTodayInsight).toBeDefined();
      expect(missingTodayInsight?.severity).toBe("bad");
      expect(missingTodayInsight?.affected).toContain("Joko");
    });
  });

  describe("Otorisasi Peran (Role Guard)", () => {
    it("mengizinkan role super_admin atau leader", () => {
      const admin: Profile = {
        id: "p-admin",
        email: "admin@test.com",
        full_name: "Super Admin",
        nickname: "Admin",
        job_title: "Head of Marketing",
        role: "super_admin",
        team_id: "t-1",
        avatar_url: null,
        active: true,
        fills_daily: false,
      };
      expect(isLeaderOrAdmin(admin)).toBe(true);

      const leader: Profile = {
        ...admin,
        role: "leader",
      };
      expect(isLeaderOrAdmin(leader)).toBe(true);
    });

    it("menolak anggota biasa (role = member)", () => {
      const member: Profile = {
        id: "p-member",
        email: "member@test.com",
        full_name: "Staff Biasa",
        nickname: "Staff",
        job_title: "Junior Designer",
        role: "member",
        team_id: "t-1",
        avatar_url: null,
        active: true,
        fills_daily: true,
      };
      expect(isLeaderOrAdmin(member)).toBe(false);
    });
  });

  describe("Keamanan Read-Only & Pencegahan Efek Samping (Side-effects)", () => {
    it("memastikan spv-live-loader TIDAK memanggil carry_over_todos atau mutasi database", () => {
      const loaderFilePath = path.join(process.cwd(), "src/lib/spv-live-loader.ts");
      const content = fs.readFileSync(loaderFilePath, "utf8");

      expect(content).not.toMatch(/rpc\(\s*["']carry_over_todos["']/);
      expect(content).not.toMatch(/\.insert\(/);
      expect(content).not.toMatch(/\.update\(/);
      expect(content).not.toMatch(/\.delete\(/);
      expect(content).not.toMatch(/\.upsert\(/);
    });
  });
});
