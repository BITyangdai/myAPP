import { addDays, localDate } from "../utils";

/** 视为「备课已完成」的阶段：待上课、已上课、已复盘（PRD 5.6）。 */
export const SCHOOL_COMPLETED_STAGES = ["ready", "taught", "reviewed"] as const;

export type SchoolSummary = {
  total: number;
  completed: number;
  completionRate: number;
  weekHours: number;
  preparing: number;
  ready: number;
  awaitingReview: number;
};

export type SchoolWeekPoint = {
  key: string;
  label: string;
  hours: number;
  lessons: number;
};

/** 课时数：空或 0 按 1 计，避免统计出现 0 课时（PRD 5.10）。 */
function lessonHours(value: unknown): number {
  const number = Number(value ?? 0);
  return Number.isFinite(number) && number > 0 ? number : 1;
}

function startOfWeek(date: string): string {
  const value = new Date(`${date}T12:00:00`);
  const offset = (value.getDay() + 6) % 7; // 周一为一周起点
  return addDays(date, -offset);
}

function inRange(date: unknown, start: string, end: string): boolean {
  if (typeof date !== "string" || date.length < 10) return false;
  const day = date.slice(0, 10);
  return day >= start && day <= end;
}

/** 归档记录不参与任何统计。 */
export function activeLessons(items: Array<Record<string, any>>): Array<Record<string, any>> {
  return items.filter((item) => !item.archived_at);
}

export function summarizeSchool(items: Array<Record<string, any>>, today: string = localDate()): SchoolSummary {
  const lessons = activeLessons(items);
  const start = startOfWeek(today);
  const end = addDays(start, 6);
  const completed = lessons.filter((item) => (SCHOOL_COMPLETED_STAGES as readonly string[]).includes(String(item.stage))).length;
  return {
    total: lessons.length,
    completed,
    completionRate: lessons.length ? (completed / lessons.length) * 100 : 0,
    weekHours: lessons
      .filter((item) => inRange(item.planned_date, start, end))
      .reduce((sum, item) => sum + lessonHours(item.lesson_hours), 0),
    preparing: lessons.filter((item) => item.stage === "preparing").length,
    ready: lessons.filter((item) => item.stage === "ready").length,
    awaitingReview: lessons.filter((item) => item.stage === "taught").length,
  };
}

/** 近 N 周课时柱状图：按计划上课日期聚合，空周补 0。 */
export function schoolWeekSeries(items: Array<Record<string, any>>, today: string = localDate(), weeks = 8): SchoolWeekPoint[] {
  const lessons = activeLessons(items);
  const currentStart = startOfWeek(today);
  return Array.from({ length: weeks }, (_, index) => {
    const start = addDays(currentStart, -7 * (weeks - 1 - index));
    const end = addDays(start, 6);
    const weekly = lessons.filter((item) => inRange(item.planned_date, start, end));
    const date = new Date(`${start}T12:00:00`);
    return {
      key: start,
      label: `${date.getMonth() + 1}/${date.getDate()}`,
      hours: weekly.reduce((sum, item) => sum + lessonHours(item.lesson_hours), 0),
      lessons: weekly.length,
    };
  });
}
