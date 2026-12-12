import { describe, expect, it } from "vitest";
import { dashboardModuleOptions, resolveDashboardModules } from "../../src/features/dashboardModules";

describe("dashboard module preferences", () => {
  it("maps the legacy media key onto the school module", () => {
    expect(resolveDashboardModules(["media", "fitness"])).toEqual(["school", "fitness"]);
  });

  it("keeps modern keys and removes duplicates", () => {
    expect(resolveDashboardModules(["school", "school", "diet"])).toEqual(["school", "diet"]);
  });

  it("returns null when the preference is not a list so every module stays visible", () => {
    expect(resolveDashboardModules(undefined)).toBeNull();
    expect(resolveDashboardModules("media")).toBeNull();
  });

  it("offers 学校工作 instead of 自媒体 in the settings toggle", () => {
    expect(dashboardModuleOptions.map((option) => option.value)).toEqual(["school", "development", "consulting", "fitness", "diet", "entertainment"]);
    expect(dashboardModuleOptions.map((option) => option.label)).toContain("学校工作");
    expect(dashboardModuleOptions.map((option) => option.label)).not.toContain("自媒体");
  });
});
