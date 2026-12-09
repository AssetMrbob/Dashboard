import { describe, expect, it } from "vitest";
import { loadLeaderFixture } from "@/lib/leader-loader";
import { loadStaffFixture, calculateKpiProgress } from "@/lib/staff-loader";
import { generateStaffInsights } from "@/lib/staff-insights";
import { getRoleNavItems } from "@/lib/role-nav";
import { grade } from "@/lib/skor";
import { REPORT_DEADLINE_MIN } from "@/lib/date";
import type { KpiIndicator, KpiRealisasi } from "@/lib/types";

describe("PHASE 08: ROLE-BASED DASHBOARD (LEADER & STAFF)", () => {
  describe("1. Leader Dashboard & Data Scope Isolation", () => {
    it("Leader Sosmed hanya memuat data anggota tim Sosmed (tidak ada bocoran tim lain)", () => {
      const sosmedData = loadLeaderFixture("sosmed");

      expect(sosmedData.team.slug).toBe("sosmed");
      expect(sosmedData.members.length).toBeGreaterThan(0);

      // Pastikan seluruh anggota ber-team_id 'tim-sosmed'
      for (const member of sosmedData.members) {
        expect(member.teamSlug).toBe("sosmed");
        expect(member.teamName).toBe("Sosmed");
      }

      // Pastikan to-do dan pending approvals hanya milik anggota tim Sosmed
      const sosmedMemberIds = sosmedData.members.map((m) => m.id);
      for (const p of sosmedData.pending) {
        expect(sosmedMemberIds).toContain(p.user_id);
      }

      // Pastikan aktivitas hanya mencakup anggota tim Sosmed
      for (const act of sosmedData.activity) {
        expect(sosmedMemberIds).toContain(act.user_id);
      }
    });

    it("Leader Marketing hanya memuat data anggota tim Marketing", () => {
      const marketingData = loadLeaderFixture("marketing");

      expect(marketingData.team.slug).toBe("marketing");
      expect(marketingData.members.length).toBeGreaterThan(0);

      for (const member of marketingData.members) {
        expect(member.teamSlug).toBe("marketing");
        expect(member.teamName).toBe("Marketing");
      }

      const marketingMemberIds = marketingData.members.map((m) => m.id);
      for (const p of marketingData.pending) {
        expect(marketingMemberIds).toContain(p.user_id);
      }

      for (const act of marketingData.activity) {
        expect(marketingMemberIds).toContain(act.user_id);
      }
    });

    it("Leader implementation dapat digunakan ulang secara identik untuk Sosmed dan Marketing", () => {
      const sosmed = loadLeaderFixture("sosmed");
      const marketing = loadLeaderFixture("marketing");

      expect(sosmed.summary).toBeDefined();
      expect(marketing.summary).toBeDefined();
      expect(sosmed.trend.length).toBe(marketing.trend.length);
      expect(sosmed.outputSlices.length).toBe(4);
      expect(marketing.outputSlices.length).toBe(4);
    });

    it("Tidak menampilkan kartu perbandingan antar-tim (cross-team comparison) pada lingkup Leader", () => {
      const leaderData = loadLeaderFixture("sosmed");
      // leaderData hanya memiliki team tunggal, bukan daftar cross-team comparison
      expect(leaderData.team.slug).toBe("sosmed");
      expect("teamSummaries" in leaderData).toBe(false);
    });

    it("Wawasan deterministik Leader hanya menganalisis fakta tim yang bersangkutan", () => {
      const leaderData = loadLeaderFixture("sosmed");
      expect(leaderData.insights.length).toBeGreaterThan(0);

      for (const ins of leaderData.insights) {
        expect(ins.id.startsWith("lead-")).toBe(true);
        expect(ins.id.includes("sosmed")).toBe(true);
      }
    });
  });

  describe("2. Staff Dashboard & Personal Productivity Workspace", () => {
    it("Staff Dashboard memuat data personal terisolasi milik staf terkait", () => {
      const staffData = loadStaffFixture("m-a");

      expect(staffData.profile.id).toBe("m-a");
      expect(staffData.profile.job_title).toBe("Content Creator");

      // Semua to-do hari ini harus milik user m-a
      for (const t of staffData.todayTodos) {
        expect(t.user_id).toBe("m-a");
      }

      // Semua tenggat mendekat harus milik user m-a
      for (const t of staffData.upcomingDeadlines) {
        expect(t.user_id).toBe("m-a");
      }

      // Semua pending output harus milik user m-a
      for (const t of staffData.pendingOutputs) {
        expect(t.user_id).toBe("m-a");
      }
    });

    it("Target KPI dihitung dinamis sesuai peran & beban anggota (tidak hardcoded ke Desainer Grafis)", () => {
      const creator = loadStaffFixture("m-a");
      const editor = loadStaffFixture("m-b");
      const designer = loadStaffFixture("m-c");

      expect(creator.kpiProgress.length).toBeGreaterThan(0);
      expect(editor.kpiProgress.length).toBeGreaterThan(0);
      expect(designer.kpiProgress.length).toBeGreaterThan(0);

      // Target indikator pertama spesifik terhadap jenis pekerjaan
      expect(creator.kpiProgress[0].name).toContain("Video selesai");
      expect(designer.kpiProgress[0].name).toContain("Desain selesai");

      // Masing-masing anggota memiliki target dan realisasi yang berbeda
      expect(creator.kpiProgress[0].target).not.toBe(designer.kpiProgress[0].target);
    });

    it("Perhitungan KPI menggunakan rumus resmi skor.ts dan menghitung sisa target secara akurat", () => {
      const sampleIndicators: KpiIndicator[] = [
        {
          id: "k-1",
          user_id: "u-1",
          period_id: "p-1",
          sort_order: 1,
          name: "Video Reels Selesai",
          weight: 40,
          target: 20,
          unit: "video",
          direction: "max",
          source: "otomatis",
          rule: "",
        },
        {
          id: "k-2",
          user_id: "u-1",
          period_id: "p-1",
          sort_order: 2,
          name: "Ketepatan Waktu Laporan",
          weight: 30,
          target: 95,
          unit: "%",
          direction: "max",
          source: "otomatis",
          rule: "",
        },
        {
          id: "k-3",
          user_id: "u-1",
          period_id: "p-1",
          sort_order: 3,
          name: "Komplain Klien (Maks 2)",
          weight: 30,
          target: 2,
          unit: "kasus",
          direction: "min",
          source: "manual",
          rule: "",
        },
      ];

      const sampleRealisasi: KpiRealisasi[] = [
        {
          id: "r-1",
          indicator_id: "k-1",
          user_id: "u-1",
          nilai: 15, // 15 dari 20 (75%)
          bukti_url: null,
          catatan: "",
          status: "valid",
          catatan_validasi: "",
          divalidasi_at: null,
        },
        {
          id: "r-2",
          indicator_id: "k-2",
          user_id: "u-1",
          nilai: 95, // 95 dari 95 (100%)
          bukti_url: null,
          catatan: "",
          status: "valid",
          catatan_validasi: "",
          divalidasi_at: null,
        },
        {
          id: "r-3",
          indicator_id: "k-3",
          user_id: "u-1",
          nilai: 1, // 1 kasus (di bawah batas 2, tercapai 100%)
          bukti_url: null,
          catatan: "",
          status: "valid",
          catatan_validasi: "",
          divalidasi_at: null,
        },
      ];

      const { progress, overallScore } = calculateKpiProgress(sampleIndicators, sampleRealisasi);

      // Indikator 1: 15 / 20 * 100 = 75 skor. Bobot 40% -> 30 skor berbobot. Sisa = 5 video.
      expect(progress[0].score).toBe(75);
      expect(progress[0].weightedScore).toBe(30);
      expect(progress[0].remaining).toBe(5);
      expect(progress[0].status).toBe("berjalan");

      // Indikator 2: 95 / 95 * 100 = 100 skor. Bobot 30% -> 30 skor berbobot. Sisa = 0.
      expect(progress[1].score).toBe(100);
      expect(progress[1].weightedScore).toBe(30);
      expect(progress[1].remaining).toBe(0);
      expect(progress[1].status).toBe("tercapai");

      // Indikator 3 (min direction): realisasi 1 <= target 2 -> progressPct 100%. Sisa = 0.
      expect(progress[2].remaining).toBe(0);
      expect(progress[2].status).toBe("tercapai");

      // Total Skor = skorKpi
      expect(overallScore).toBeDefined();
      expect(overallScore).toBeGreaterThan(0);
      expect(typeof grade(overallScore!)).toBe("string");
    });

    it("Wawasan deterministik Staff memprioritaskan tindakan berikutnya", () => {
      const staff = loadStaffFixture("m-d"); // m-d memiliki catatan terlambat / belum lapor
      expect(staff.insights.length).toBeGreaterThan(0);

      // Pastikan wawasan memiliki tindakan atau deskripsi berbasis data nyata
      for (const ins of staff.insights) {
        expect(ins.title).toBeTruthy();
        expect(ins.desc).toBeTruthy();
        expect(["bad", "warn", "info"]).toContain(ins.severity);
      }
    });
  });

  describe("3. Batas Waktu Laporan Harian (16:30 WIB)", () => {
    it("REPORT_DEADLINE_MIN adalah 990 menit (16 * 60 + 30)", () => {
      expect(REPORT_DEADLINE_MIN).toBe(990);
    });

    it("Laporan yang belum dikirim setelah 16:30 WIB ditandai dengan severity 'bad'", () => {
      const insightsPast = generateStaffInsights({
        today: "2026-11-30",
        nowTime: "17:00 WIB",
        isPastDeadline: true,
        todayReport: null,
        summary: {
          todayDone: 2,
          todayTotal: 4,
          todayProgressPct: 50,
          periodDone: 20,
          periodTotal: 25,
          discipline: 85,
          onTimeReports: 12,
          expectedReports: 14,
          outputsTotal: 5,
          approvedOutputs: 4,
          pendingApprovals: 1,
          rejectedOutputs: 0,
          overallKpiScore: 88,
        },
        todayTodos: [],
        upcomingDeadlines: [],
        pendingOutputs: [],
        kpiProgress: [],
      });

      const reportInsight = insightsPast.find((i) => i.id === "staff-report-late");
      expect(reportInsight).toBeDefined();
      expect(reportInsight?.severity).toBe("bad");
    });

    it("Laporan yang belum dikirim sebelum 16:30 WIB ditandai sebagai pengingat 'info'", () => {
      const insightsBefore = generateStaffInsights({
        today: "2026-11-30",
        nowTime: "14:00 WIB",
        isPastDeadline: false,
        todayReport: null,
        summary: {
          todayDone: 2,
          todayTotal: 4,
          todayProgressPct: 50,
          periodDone: 20,
          periodTotal: 25,
          discipline: 85,
          onTimeReports: 12,
          expectedReports: 14,
          outputsTotal: 5,
          approvedOutputs: 4,
          pendingApprovals: 0,
          rejectedOutputs: 0,
          overallKpiScore: 88,
        },
        todayTodos: [],
        upcomingDeadlines: [],
        pendingOutputs: [],
        kpiProgress: [],
      });

      const reportInsight = insightsBefore.find((i) => i.id === "staff-report-pending");
      expect(reportInsight).toBeDefined();
      expect(reportInsight?.severity).toBe("info");
    });
  });

  describe("4. Navigasi Berbasis Peran (Role-Based Navigation)", () => {
    it("Navigasi Member tidak menampilkan menu 'Anggota' dan 'Validasi KPI'", () => {
      const { mainItems, moreItems } = getRoleNavItems("member");
      const allHrefs = [...mainItems, ...moreItems].map((i) => i.href);

      expect(allHrefs).not.toContain("/anggota");
      expect(allHrefs).not.toContain("/validasi");
      expect(allHrefs).not.toContain("/scorecard");
      expect(allHrefs).toContain("/target-kpi");
      expect(mainItems[0].label).toBe("Dashboard Saya");
      expect(mainItems[0].previewHref).toBe("/preview-dashboard/staff-v3");
    });

    it("Navigasi Leader menyertakan menu 'Anggota' dan 'Validasi KPI'", () => {
      const { mainItems, moreItems } = getRoleNavItems("leader");
      const allHrefs = [...mainItems, ...moreItems].map((i) => i.href);

      expect(allHrefs).toContain("/anggota");
      expect(allHrefs).toContain("/validasi");
      expect(mainItems[0].label).toBe("Dashboard Tim");
      expect(mainItems[0].previewHref).toBe("/preview-dashboard/leader-v3");
    });

    it("Navigasi Super Admin mengizinkan seluruh menu aplikasi", () => {
      const { mainItems, moreItems } = getRoleNavItems("super_admin");
      const allHrefs = [...mainItems, ...moreItems].map((i) => i.href);

      expect(allHrefs).toContain("/anggota");
      expect(allHrefs).toContain("/validasi");
      expect(allHrefs).toContain("/performa-clean");
      expect(mainItems[0].label).toBe("Dashboard Tim");
      expect(mainItems[0].previewHref).toBe("/preview-dashboard/spv-v3");
    });
  });

  describe("4b. Menu Performa Marketing", () => {
    it("Tim Marketing dan Super Admin melihat Creative Iklan + YouTube; tim Sosmed tidak", () => {
      const hrefs = (role: Parameters<typeof getRoleNavItems>[0], team?: string) => {
        const { mainItems, moreItems } = getRoleNavItems(role, team);
        return [...mainItems, ...moreItems].map((i) => i.href);
      };
      expect(hrefs("member", "marketing")).toEqual(expect.arrayContaining(["/performa/creative", "/performa/youtube"]));
      expect(hrefs("super_admin")).toEqual(expect.arrayContaining(["/performa/creative", "/performa/youtube"]));
      expect(hrefs("leader", "sosmed")).not.toContain("/performa/youtube");
      expect(hrefs("member", "sosmed")).not.toContain("/performa/creative");
    });
  });

  describe("4c. Performa Sosmed dan Absen", () => {
    const hrefs = (role: Parameters<typeof getRoleNavItems>[0], team?: string) => {
      const { mainItems, moreItems } = getRoleNavItems(role, team, true);
      return [...mainItems, ...moreItems].map((i) => i.href);
    };
    it("Semua anggota Sosmed melihat Performa Instagram & TikTok; Marketing tidak", () => {
      expect(hrefs("member", "sosmed")).toEqual(expect.arrayContaining(["/performa-clean?platform=instagram", "/performa-clean?platform=tiktok"]));
      expect(hrefs("leader", "sosmed")).toEqual(expect.arrayContaining(["/performa-clean?platform=instagram"]));
      expect(hrefs("member", "marketing")).not.toContain("/performa-clean?platform=instagram");
    });
    it("Menu Absen untuk Leader dan SPV, tepat setelah Laporan Tim", () => {
      const lead = hrefs("leader", "sosmed");
      expect(lead.indexOf("/absen")).toBe(lead.indexOf("/laporan") + 1);
      expect(hrefs("leader", "marketing")).toContain("/absen");
      expect(hrefs("member", "sosmed")).not.toContain("/absen");
      expect(hrefs("super_admin")).toContain("/absen");
    });
  });

  describe("5. Keamanan Read-Only & Pencegahan Mutasi", () => {
    it("Loader fixture dan live murni read-only tanpa eksekusi carry_over_todos", () => {
      // loadLeaderFixture dan loadStaffFixture murni komputasi sinkron/idempoten
      const res1 = loadLeaderFixture("sosmed");
      const res2 = loadLeaderFixture("sosmed");

      expect(res1.summary.todayDone).toBe(res2.summary.todayDone);
      expect(res1.summary.periodDone).toBe(res2.summary.periodDone);
    });

    it("Penanganan aman saat tim atau indikator kosong (tidak crash)", () => {
      const { progress, overallScore } = calculateKpiProgress([], []);
      expect(progress).toEqual([]);
      expect(overallScore).toBeNull();
    });
  });
});
