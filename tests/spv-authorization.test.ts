import { describe, expect, it } from "vitest";
import { isLeaderOrAdmin } from "@/lib/auth";
import type { Profile } from "@/lib/types";

describe("Audit Otorisasi & Hak Akses (Multi-layer Defense)", () => {
  const superAdmin: Profile = {
    id: "u-admin",
    full_name: "Super Administrator",
    nickname: "Admin",
    email: "admin@test.com",
    job_title: "Head of Creative Marketing",
    role: "super_admin",
    team_id: null,
    fills_daily: false,
    active: true,
    avatar_url: null,
  };

  const sosmedLeader: Profile = {
    id: "u-leader-sosmed",
    full_name: "Leader Tim Sosmed",
    nickname: "Dewi",
    email: "dewi@test.com",
    job_title: "Social Media Lead",
    role: "leader",
    team_id: "t-sosmed",
    fills_daily: true,
    active: true,
    avatar_url: null,
  };

  const marketingLeader: Profile = {
    id: "u-leader-mkt",
    full_name: "Leader Tim Marketing",
    nickname: "Mario",
    email: "mario@test.com",
    job_title: "Performance Lead",
    role: "leader",
    team_id: "t-marketing",
    fills_daily: true,
    active: true,
    avatar_url: null,
  };

  const staffSosmed: Profile = {
    id: "u-staff-1",
    full_name: "Staff Sosmed",
    nickname: "Siti",
    email: "siti@test.com",
    job_title: "Content Creator",
    role: "member",
    team_id: "t-sosmed",
    fills_daily: true,
    active: true,
    avatar_url: null,
  };

  const staffMarketing: Profile = {
    id: "u-staff-2",
    full_name: "Staff Marketing",
    nickname: "Agus",
    email: "agus@test.com",
    job_title: "Media Buyer",
    role: "member",
    team_id: "t-marketing",
    fills_daily: true,
    active: true,
    avatar_url: null,
  };

  describe("Lapisan 1: Server Application Guard (isLeaderOrAdmin)", () => {
    it("Super Admin memiliki izin akses penuh ke SPV Dashboard", () => {
      expect(isLeaderOrAdmin(superAdmin)).toBe(true);
    });

    it("Leader Sosmed memiliki izin akses dashboard operasional", () => {
      expect(isLeaderOrAdmin(sosmedLeader)).toBe(true);
    });

    it("Leader Marketing memiliki izin akses dashboard operasional", () => {
      expect(isLeaderOrAdmin(marketingLeader)).toBe(true);
    });

    it("Staff biasa (role: member) DITOLAK dari akses dashboard SPV", () => {
      expect(isLeaderOrAdmin(staffSosmed)).toBe(false);
      expect(isLeaderOrAdmin(staffMarketing)).toBe(false);
    });
  });

  describe("Lapisan 2: Logika RLS Database (public.can_access)", () => {
    // Simulasi fungsi SQL can_access(owner, team) dari 0001_fondasi.sql
    function canAccess(
      authUid: string | null,
      myRole: "super_admin" | "leader" | "member" | null,
      myTeamId: string | null,
      owner: string,
      team: string | null
    ): boolean {
      if (!authUid) return false;
      if (!myRole) return false;
      if (myRole === "super_admin") return true;
      if (owner === authUid) return true;
      if (myRole === "leader" && team === myTeamId) return true;
      return false;
    }

    it("Unauthenticated user ditolak dari semua data", () => {
      expect(canAccess(null, null, null, "u-staff-1", "t-sosmed")).toBe(false);
    });

    it("Super Admin dapat mengakses data semua tim dan semua anggota", () => {
      expect(canAccess(superAdmin.id, "super_admin", null, staffSosmed.id, "t-sosmed")).toBe(true);
      expect(canAccess(superAdmin.id, "super_admin", null, staffMarketing.id, "t-marketing")).toBe(true);
    });

    it("Leader Sosmed hanya dapat mengakses data tim Sosmed", () => {
      // Boleh lihat timnya sendiri
      expect(canAccess(sosmedLeader.id, "leader", "t-sosmed", staffSosmed.id, "t-sosmed")).toBe(true);
      // DILARANG lihat data tim marketing
      expect(canAccess(sosmedLeader.id, "leader", "t-sosmed", staffMarketing.id, "t-marketing")).toBe(false);
    });

    it("Leader Marketing hanya dapat mengakses data tim Marketing", () => {
      // Boleh lihat timnya sendiri
      expect(canAccess(marketingLeader.id, "leader", "t-marketing", staffMarketing.id, "t-marketing")).toBe(true);
      // DILARANG lihat data tim sosmed
      expect(canAccess(marketingLeader.id, "leader", "t-marketing", staffSosmed.id, "t-sosmed")).toBe(false);
    });

    it("Staff biasa hanya dapat mengakses datanya sendiri", () => {
      // Boleh lihat punya sendiri
      expect(canAccess(staffSosmed.id, "member", "t-sosmed", staffSosmed.id, "t-sosmed")).toBe(true);
      // DILARANG lihat punya teman se-tim
      expect(canAccess(staffSosmed.id, "member", "t-sosmed", "u-staff-other", "t-sosmed")).toBe(false);
      // DILARANG lihat punya tim lain
      expect(canAccess(staffSosmed.id, "member", "t-sosmed", staffMarketing.id, "t-marketing")).toBe(false);
    });
  });
});
