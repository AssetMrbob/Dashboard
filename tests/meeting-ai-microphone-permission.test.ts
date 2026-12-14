import { describe, expect, it } from "vitest";
import { microphoneHelpSteps, microphonePlatform } from "../src/lib/meeting-ai/microphone-permission";

describe("Meeting AI microphone permission help", () => {
  it("selects native settings only inside the desktop app", () => {
    const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)";
    const windows = "Mozilla/5.0 (Windows NT 10.0; Win64; x64)";
    expect(microphonePlatform(mac, true)).toBe("mac-app");
    expect(microphonePlatform(mac, false)).toBe("mac-browser");
    expect(microphonePlatform(windows, true)).toBe("windows-app");
    expect(microphonePlatform(windows, false)).toBe("windows-browser");
  });

  it("recognizes both mobile platforms and gives actionable steps", () => {
    expect(microphonePlatform("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", false)).toBe("ios");
    expect(microphonePlatform("Mozilla/5.0 (Linux; Android 15)", false)).toBe("android");
    expect(microphonePlatform("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)", false, 5)).toBe("ios");
    for (const platform of ["mac-app", "windows-app", "mac-browser", "windows-browser", "ios", "android", "browser"] as const) {
      expect(microphoneHelpSteps(platform).length).toBeGreaterThanOrEqual(2);
    }
  });
});
