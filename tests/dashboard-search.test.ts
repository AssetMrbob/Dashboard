import { describe, expect, it } from "vitest";
import { matchSearchRow, searchableText } from "../src/lib/dashboard-search";

describe("dashboard search", () => {
  it("finds remembered words inside nested BlockNote content", () => {
    const row = { id: "script-1", title: "Naskah kampanye", content: [{ content: [{ type: "text", text: "Promo akhir tahun untuk pelanggan setia" }] }] };
    expect(matchSearchRow(row, ["content"], "pelanggan")).toContain("pelanggan setia");
  });

  it("finds project and request text without indexing internal IDs", () => {
    expect(matchSearchRow({ id: "p1", title: "Project", content: [{ id: "secret-id", content: [{ text: "Rencana peluncuran" }] }] }, ["content"], "peluncuran")).toContain("peluncuran");
    expect(searchableText({ id: "secret-id", text: "Brief pemasaran" })).not.toContain("secret-id");
    expect(matchSearchRow({ id: "r1", title: "Request", brief: "Butuh konten seminar" }, ["brief"], "seminar")).toContain("seminar");
  });
});
