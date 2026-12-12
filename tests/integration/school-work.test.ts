// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../../server/app.js";
import { makeTestDirectory, removeTestDirectory } from "../helpers.js";

let directory = "";
let app: FastifyInstance;
beforeEach(async () => { directory = makeTestDirectory("school-work"); app = await buildApp({ dataDir: directory, autoBackup: false }); });
afterEach(async () => { await app.close(); removeTestDirectory(directory); });

async function create(collection: string, payload: Record<string, any>) {
  const response = await app.inject({ method: "POST", url: `/api/collections/${collection}`, payload });
  expect(response.statusCode).toBe(201);
  return response.json().data;
}

describe("school work integration", () => {
  it("feeds the dashboard summary from lessons that still need work, not from legacy media content", async () => {
    await create("schoolLessons", { title: "待上课的备课", stage: "ready", planned_date: "2026-09-09" });
    await create("schoolLessons", { title: "备课中的课", stage: "preparing", planned_date: "2026-09-10" });
    await create("schoolLessons", { title: "待备课的课", stage: "backlog" });
    await create("schoolLessons", { title: "已归档的课", stage: "ready", archived_at: "2026-09-01T00:00:00.000Z" });
    await create("mediaContents", { title: "旧自媒体记录", stage: "producing" });

    const dashboard = (await app.inject({ method: "GET", url: "/api/dashboard?date=2026-09-09" })).json().data;
    expect(Object.keys(dashboard.summaries)).toContain("school");
    expect(dashboard.summaries).not.toHaveProperty("media");
    const titles = dashboard.summaries.school.map((item: any) => item.title);
    expect(titles).toHaveLength(2);
    expect(titles).toContain("待上课的备课");
    expect(titles).toContain("备课中的课");
    expect(titles).not.toContain("已归档的课");
  });

  it("links a lesson into today's plan through the school source type", async () => {
    const lesson = await create("schoolLessons", { title: "Unit 4 Writing", stage: "ready" });
    const item = await create("planItems", {
      title: "备 Unit 4 Writing",
      plan_date: "2026-09-09",
      source_module: "school",
      source_entity_type: "school_lesson",
      source_entity_id: lesson.id,
    });
    expect(item.source_entity_type).toBe("school_lesson");

    const dashboard = (await app.inject({ method: "GET", url: "/api/dashboard?date=2026-09-09" })).json().data;
    expect(dashboard.unscheduled[0]).toMatchObject({ display_title: "Unit 4 Writing", source_module: "school" });

    // 来源被删除后，今日计划不得崩溃，只是不再显示来源标题
    await app.inject({ method: "DELETE", url: `/api/collections/schoolLessons/${lesson.id}` });
    const afterDelete = (await app.inject({ method: "GET", url: "/api/dashboard?date=2026-09-09" })).json().data;
    expect(afterDelete.unscheduled[0].display_title).toBe("备 Unit 4 Writing");
  });

  it("indexes teaching fields such as objectives and reflection for global search", async () => {
    await create("schoolLessons", { title: "Unit 5 Reading", stage: "preparing", objectives: "理解气候变化文本", key_points: "被动语态", reflection: "需要更多支架" });
    for (const query of ["气候变化", "被动语态", "支架"]) {
      const results = (await app.inject({ method: "GET", url: `/api/search?q=${encodeURIComponent(query)}` })).json().data;
      expect(results.some((item: any) => item.collection === "schoolLessons" && item.module === "school")).toBe(true);
    }
  });

  it("keeps legacy media content readable and exportable while leaving it out of search", async () => {
    await create("mediaContents", { title: "旧内容保留", stage: "idea", copy_text: "旧文案" });
    const search = (await app.inject({ method: "GET", url: "/api/search?q=%E6%97%A7%E5%86%85%E5%AE%B9" })).json().data;
    expect(search).toHaveLength(0);
    const state = (await app.inject({ method: "GET", url: "/api/state" })).json().data;
    expect(state.mediaContents).toHaveLength(1);
    expect(state.mediaContents[0]).toMatchObject({ title: "旧内容保留", copy_text: "旧文案" });
  });
});
