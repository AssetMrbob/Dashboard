import { describe, expect, it } from "vitest";
import { summarizeAiBudget } from "@/lib/ai/budget-summary";

describe("AI internal budget display", () => {
  it("does not invent a global cap from a feature limit", () => {
    expect(summarizeAiBudget(null,true,1)).toEqual({state:"unset",remaining:null,percent:null});
  });
  it("does not show a zero balance when usage is unavailable", () => {
    expect(summarizeAiBudget(5,true,null).state).toBe("unavailable");
    expect(summarizeAiBudget(5,true,null).remaining).toBeNull();
  });
  it("matches guard headroom and warning thresholds", () => {
    expect(summarizeAiBudget(5,true,1)).toEqual({state:"ok",remaining:4,percent:20});
    expect(summarizeAiBudget(5,true,3.75).state).toBe("warning");
    expect(summarizeAiBudget(5,true,4.5).state).toBe("critical");
    expect(summarizeAiBudget(5,true,6)).toEqual({state:"exhausted",remaining:0,percent:120});
    expect(summarizeAiBudget(0,true,0).state).toBe("exhausted");
    expect(summarizeAiBudget(5,false,0).state).toBe("disabled");
  });
});
