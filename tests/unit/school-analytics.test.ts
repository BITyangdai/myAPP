import { describe, expect, it } from "vitest";
import { activeLessons, schoolWeekSeries, summarizeSchool } from "../../src/features/schoolAnalytics";

const lessons = [
  { id: "1", stage: "backlog", lesson_hours: 2, planned_date: "2026-09-08" },
  { id: "2", stage: "preparing", lesson_hours: 1, planned_date: "2026-09-09" },
  { id: "3", stage: "ready", lesson_hours: null, planned_date: "2026-09-10" },
  { id: "4", stage: "taught", lesson_hours: 0, planned_date: "2026-09-16" },
  { id: "5", stage: "reviewed", lesson_hours: 3, planned_date: null },
  { id: "6", stage: "preparing", lesson_hours: 4, planned_date: "2026-09-11", archived_at: "2026-09-12T00:00:00.000Z" },
];

describe("school analytics", () => {
  it("ignores archived lessons everywhere", () => {
    expect(activeLessons(lessons)).toHaveLength(5);
  });

  it("counts completion, stage buckets and this week's hours", () => {
    // 2026-09-09 是星期三，本周为 09-07 ~ 09-13
    const summary = summarizeSchool(lessons, "2026-09-09");
    expect(summary.total).toBe(5);
    expect(summary.completed).toBe(3);
    expect(summary.completionRate).toBeCloseTo(60, 5);
    expect(summary.weekHours).toBe(2 + 1 + 1); // 空课时字段按 1 计
    expect(summary.preparing).toBe(1);
    expect(summary.ready).toBe(1);
    expect(summary.awaitingReview).toBe(1);
  });

  it("returns a zero completion rate when there is no lesson at all", () => {
    expect(summarizeSchool([], "2026-09-09")).toMatchObject({ total: 0, completed: 0, completionRate: 0, weekHours: 0 });
  });

  it("builds eight consecutive week buckets ending at the current week", () => {
    const series = schoolWeekSeries(lessons, "2026-09-09");
    expect(series).toHaveLength(8);
    expect(series[7]).toMatchObject({ key: "2026-09-07", label: "9/7", hours: 4, lessons: 3 });
    expect(series[6]).toMatchObject({ key: "2026-08-31", hours: 0, lessons: 0 });
    expect(series[0].key).toBe("2026-07-20");
  });

  it("treats zero and missing lesson hours as one hour", () => {
    const onlyZero = [{ id: "z", stage: "preparing", lesson_hours: 0, planned_date: "2026-09-09" }];
    expect(summarizeSchool(onlyZero, "2026-09-09").weekHours).toBe(1);
  });
});
