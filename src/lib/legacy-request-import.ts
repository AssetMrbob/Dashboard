/** Parser CSV sederhana yang mempertahankan koma, kutip, dan baris baru di brief. */
export function parseCsv(csv: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], value = "", quoted = false;
  for (let i = 0; i < csv.length; i++) {
    const c = csv[i];
    if (c === '"') {
      if (quoted && csv[i + 1] === '"') { value += '"'; i++; }
      else quoted = !quoted;
    } else if (c === "," && !quoted) { row.push(value); value = ""; }
    else if ((c === "\n" || c === "\r") && !quoted) {
      if (c === "\r" && csv[i + 1] === "\n") i++;
      row.push(value); rows.push(row); row = []; value = "";
    } else value += c;
  }
  if (value || row.length) { row.push(value); rows.push(row); }
  return rows;
}

const months: Record<string, number> = {
  januari: 1, jan: 1, februari: 2, feb: 2, maret: 3, mar: 3,
  april: 4, apr: 4, mei: 5, juni: 6, jun: 6, juli: 7, jul: 7,
  agustus: 8, agu: 8, agt: 8, september: 9, sep: 9,
  oktober: 10, okt: 10, november: 11, nov: 11, desember: 12, des: 12,
};
export function legacyDate(value: string): string | null {
  const text = value.trim();
  const numeric = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
  const written = /^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/.exec(text);
  const day = Number(numeric?.[1] ?? written?.[1]);
  const month = numeric ? Number(numeric[2]) : months[written?.[2]?.toLowerCase() ?? ""];
  const year = Number(numeric?.[3] ?? written?.[3]);
  if (!day || !month || !year) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date.toISOString().slice(0, 10);
}

export function legacyRequests(csv: string) {
  const rows = parseCsv(csv);
  const header = rows.findIndex((r) => r[0]?.trim() === "No" && r[7]?.trim() === "Subject");
  if (header < 0) throw new Error("Header sheet tidak ditemukan");
  return rows.slice(header + 1)
    .filter((r) => /^\d+$/.test(r[0]?.trim() ?? "") && r[7]?.trim())
    .map((r) => {
      const oldStatus = r[14]?.trim().toUpperCase() ?? "";
      const status = oldStatus === "DONE" ? "selesai" :
        oldStatus === "RUNNING" || oldStatus === "PROSES ACC" ? "dikerjakan" : "antrian";
      const sourceDate = legacyDate(r[1] ?? "");
      return {
        external_source: "sheet_2026", external_id: r[0].trim(),
        requester_id: null,
        requester_name: r[2]?.trim() || "Pemohon sheet lama",
        requester_email: r[4]?.trim() || "",
        requester_phone: r[3]?.trim() || "",
        division: r[5]?.trim() || "Belum diketahui",
        title: r[7].trim().slice(0, 200),
        brief: (r[10]?.trim() || r[7].trim()).slice(0, 10000),
        request_type: r[6]?.trim() || "",
        priority: /very urgent/i.test(r[8] ?? "") ? "mendesak" : /urgent/i.test(r[8] ?? "") ? "tinggi" : "normal",
        quantity: r[11]?.trim() || "",
        deliverable: r[6]?.trim() || "",
        purpose: "",
        reference_url: /^https?:\/\//i.test(r[12] ?? "") ? r[12].trim() : "",
        result_url: /^https?:\/\//i.test(r[15] ?? "") ? r[15].trim() : "",
        legacy_pic_name: r[13]?.trim() || "",
        requested_deadline: legacyDate(r[9] ?? ""),
        received_on: sourceDate,
        created_at: sourceDate ? `${sourceDate}T00:00:00+07:00` : new Date().toISOString(),
        review_status: "menunggu",
        review_note: `Impor dari tracking lama. Status sheet: ${r[14]?.trim() || "kosong"}. ${r[16]?.trim() || ""}`.trim(),
        status,
      };
    });
}
