import { describe, expect, it } from "vitest";
import { workdaysBetween, REPORT_DEADLINE_MIN } from "@/lib/date";

/**
 * Simulasi implementasi kanonikal dari src/lib/dashboard.ts:
 * const closed = elapsed.filter((d) => d < today);
 * const onTime = reps.filter((r) => r.on_time && elapsed.includes(r.date)).length;
 * const expected = closed.length + (myReps.some((r) => r.date === today) ? 1 : 0);
 * const discipline = expected ? Math.round((onTime / expected) * 100) : 100;
 */
function calculateCanonicalDiscipline({
  workdays,
  today,
  reports,
}: {
  workdays: string[];
  today: string;
  reports: { date: string; on_time: boolean }[];
}) {
  const elapsed = workdays.filter((d) => d <= today);
  const closed = elapsed.filter((d) => d < today);
  const onTime = reports.filter((r) => r.on_time && elapsed.includes(r.date)).length;
  const hasReportToday = reports.some((r) => r.date === today);
  const expected = closed.length + (hasReportToday ? 1 : 0);
  const discipline = expected ? Math.round((onTime / expected) * 100) : 100;

  return { elapsed, closed, onTime, hasReportToday, expected, discipline };
}

describe("Audit Disiplin Laporan Kanonikal (src/lib/dashboard.ts)", () => {
  const workdays = [
    "2026-11-23", // Senin
    "2026-11-24", // Selasa
    "2026-11-25", // Rabu
    "2026-11-26", // Kamis
    "2026-11-27", // Jumat
    "2026-11-30", // Senin (Hari ini)
  ];
  const today = "2026-11-30";

  it("1. Laporan tepat waktu hari ini menambah expected dan onTime", () => {
    // 5 hari lalu tepat waktu, hari ini tepat waktu
    const reports = [
      { date: "2026-11-23", on_time: true },
      { date: "2026-11-24", on_time: true },
      { date: "2026-11-25", on_time: true },
      { date: "2026-11-26", on_time: true },
      { date: "2026-11-27", on_time: true },
      { date: "2026-11-30", on_time: true },
    ];

    const res = calculateCanonicalDiscipline({ workdays, today, reports });
    expect(res.closed.length).toBe(5);
    expect(res.expected).toBe(6);
    expect(res.onTime).toBe(6);
    expect(res.discipline).toBe(100);
  });

  it("2. Laporan terlambat hari ini menambah expected tetapi TIDAK menambah onTime (skor turun)", () => {
    // 5 hari lalu tepat waktu, hari ini terlambat
    const reports = [
      { date: "2026-11-23", on_time: true },
      { date: "2026-11-24", on_time: true },
      { date: "2026-11-25", on_time: true },
      { date: "2026-11-26", on_time: true },
      { date: "2026-11-27", on_time: true },
      { date: "2026-11-30", on_time: false }, // Terlambat
    ];

    const res = calculateCanonicalDiscipline({ workdays, today, reports });
    expect(res.closed.length).toBe(5);
    expect(res.expected).toBe(6);
    expect(res.onTime).toBe(5);
    expect(res.discipline).toBe(Math.round((5 / 6) * 100)); // 83%
  });

  it("3. Belum lapor hari ini: expected HANYA menghitung closed_days (hari lalu)", () => {
    // 5 hari lalu tepat waktu, hari ini belum lapor
    const reports = [
      { date: "2026-11-23", on_time: true },
      { date: "2026-11-24", on_time: true },
      { date: "2026-11-25", on_time: true },
      { date: "2026-11-26", on_time: true },
      { date: "2026-11-27", on_time: true },
    ];

    const res = calculateCanonicalDiscipline({ workdays, today, reports });
    expect(res.closed.length).toBe(5);
    expect(res.hasReportToday).toBe(false);
    expect(res.expected).toBe(5); // Tidak ditambah 1
    expect(res.onTime).toBe(5);
    expect(res.discipline).toBe(100);
  });

  it("4. Hari historis kosong (tidak lapor pada hari kerja yang sudah lewat) menurunkan disiplin", () => {
    // 1 hari kosong di masa lalu (2026-11-25 kosong)
    const reports = [
      { date: "2026-11-23", on_time: true },
      { date: "2026-11-24", on_time: true },
      // 2026-11-25 KOSONG
      { date: "2026-11-26", on_time: true },
      { date: "2026-11-27", on_time: true },
      { date: "2026-11-30", on_time: true },
    ];

    const res = calculateCanonicalDiscipline({ workdays, today, reports });
    expect(res.closed.length).toBe(5);
    expect(res.expected).toBe(6);
    expect(res.onTime).toBe(5);
    expect(res.discipline).toBe(Math.round((5 / 6) * 100)); // 83%
  });

  it("5. Hari libur akhir pekan (non-working days) diabaikan oleh workdaysBetween", () => {
    // Rentang Sabtu 28 Nov - Minggu 29 Nov
    const weekendDays = workdaysBetween("2026-11-28", "2026-11-29");
    expect(weekendDays).toEqual([]);
  });

  it("6. Tanggal masa depan (future dates) tidak masuk dalam elapsed", () => {
    const futurePeriodDays = [
      "2026-11-30", // Hari ini
      "2026-12-01", // Besok
      "2026-12-02", // Lusa
    ];

    const res = calculateCanonicalDiscipline({ workdays: futurePeriodDays, today: "2026-11-30", reports: [] });
    expect(res.elapsed).toEqual(["2026-11-30"]);
    expect(res.closed).toEqual([]);
    expect(res.expected).toBe(0);
    expect(res.discipline).toBe(100); // Aman dari NaN / pembagian 0
  });

  it("7. Hari pertama periode tanpa laporan menghasilkan disiplin 100% (aman 0/0)", () => {
    const res = calculateCanonicalDiscipline({ workdays: ["2026-11-30"], today: "2026-11-30", reports: [] });
    expect(res.expected).toBe(0);
    expect(res.discipline).toBe(100);
  });

  it("8. Konstanta batas waktu pelaporan resmi adalah 16:30 WIB (990 menit)", () => {
    expect(REPORT_DEADLINE_MIN).toBe(990);
  });
});
