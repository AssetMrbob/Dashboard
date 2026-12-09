import { describe, expect, it } from "vitest";
import { allowsRequestOutput } from "@/lib/request-output-types";

describe("personal request output choices", () => {
  it.each([["Ilham","Leader Marketing"],["Reni","Content Creator Marketing"],["Cindy","Content Creator"],["Dewi","Leader Sosmed"]])("assigns script requests to %s only", (nickname, job_title) => {
    expect(allowsRequestOutput("Naskah Request", {nickname,job_title})).toBe(true);
    expect(allowsRequestOutput("Konten Request", {nickname,job_title})).toBe(false);
  });
  it.each([["Ajib","Video Editor"],["Amar","Video Editor"],["Alin","Desain Grafis"],["Sulton","Video Editor"],["Zakki","Desain Grafis"]])("assigns content requests to %s only", (nickname, job_title) => {
    expect(allowsRequestOutput("Konten Request", {nickname,job_title})).toBe(true);
    expect(allowsRequestOutput("Naskah Request", {nickname,job_title})).toBe(false);
  });
  it.each([["Mario","Social Media Officer"],["Bayu","SPV Creative Marketing"]])("excludes %s without affecting existing output types", (nickname,job_title) => {
    expect(allowsRequestOutput("Naskah Request",{nickname,job_title})).toBe(false);
    expect(allowsRequestOutput("Konten Request",{nickname,job_title})).toBe(false);
    expect(allowsRequestOutput("Video Iklan",{nickname,job_title})).toBe(true);
  });
  it("prioritizes named script creators and preserves all legacy options", () => {
    expect(allowsRequestOutput("Konten Request",{nickname:" Reni ",job_title:"Video Editor"})).toBe(false);
    expect(allowsRequestOutput("Desain",{nickname:"Reni",job_title:"Content Creator Marketing"})).toBe(true);
  });
});
