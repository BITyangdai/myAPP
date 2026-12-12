// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../../server/app.js";
import { makeTestDirectory, removeTestDirectory } from "../helpers.js";

let directory = "";
let app: FastifyInstance;
beforeEach(async () => { directory = makeTestDirectory("work-modules"); app = await buildApp({ dataDir: directory, autoBackup: false }); });
afterEach(async () => { await app.close(); removeTestDirectory(directory); });

async function create(collection: string, payload: Record<string, any>) {
  const response = await app.inject({ method: "POST", url: `/api/collections/${collection}`, payload });
  expect(response.statusCode).toBe(201);
  return response.json().data;
}

describe("specialized work modules", () => {
  it("moves media content through production and stores publishing metrics", async () => {
    const content = await create("mediaContents", { title: "本地工作台介绍", platform: "B站", content_format: "视频", stage: "idea", copy_text: "首版脚本" });
    const producing = await app.inject({ method: "PATCH", url: `/api/collections/mediaContents/${content.id}`, payload: { stage: "producing", planned_publish_at: "2026-08-08" } });
    expect(producing.json().data).toMatchObject({ stage: "producing", planned_publish_at: "2026-08-08" });
    const published = await app.inject({ method: "PATCH", url: `/api/collections/mediaContents/${content.id}`, payload: { stage: "published", published_at: "2026-08-09", publish_url: "https://example.test/video", views: 1387, likes: 94, comments: 17 } });
    expect(published.json().data).toMatchObject({ stage: "published", views: 1387, likes: 94, comments: 17 });
  });

  it("keeps development projects, milestones, typed work items and logs as distinct records", async () => {
    const project = await create("devProjects", { name: "个人工作台", description: "个人本地管理 App", status: "active", local_path: "/tmp/muzi" });
    const milestone = await create("devMilestones", { project_id: project.id, name: "第一版", target_date: "2026-09-01", status: "open" });
    const bug = await create("devWorkItems", { project_id: project.id, milestone_id: milestone.id, title: "修复备份恢复边界", item_type: "bug", priority: "high", status: "todo", description: "损坏文件不得覆盖当前数据" });
    await create("devLogs", { project_id: project.id, log_date: "2026-08-02", content: "完成数据库迁移和备份切片。" });
    const done = await app.inject({ method: "PATCH", url: `/api/collections/devWorkItems/${bug.id}`, payload: { status: "done" } });
    expect(done.json().data).toMatchObject({ item_type: "bug", priority: "high", status: "done", milestone_id: milestone.id });
    const state = (await app.inject({ method: "GET", url: "/api/state" })).json().data;
    expect(state.devProjects).toHaveLength(1);
    expect(state.devMilestones).toHaveLength(1);
    expect(state.devWorkItems).toHaveLength(1);
    expect(state.devLogs[0].content).toContain("数据库迁移");
  });

  it("records the complete consulting chain from client to delivery, follow-up and billing", async () => {
    const client = await create("clients", { name: "远山工作室", notes: "品牌咨询" });
    const project = await create("consultingProjects", { client_id: client.id, name: "内容策略", current_need: "制定三个月内容计划", status: "active" });
    await create("consultingInteractions", { project_id: project.id, occurred_at: "2026-08-02T09:00:00.000Z", interaction_type: "meeting", notes: "确认目标受众" });
    const deliverable = await create("consultingDeliverables", { project_id: project.id, name: "策略方案", due_date: "2026-08-05", status: "todo" });
    const followup = await create("consultingFollowups", { project_id: project.id, followup_at: "2026-08-04T10:00:00.000Z", content: "确认方案反馈", status: "todo" });
    await create("consultingTimeEntries", { project_id: project.id, entry_date: "2026-08-02", minutes: 95, fee_cents: 180000, settled: 0, notes: "首次会议" });
    expect(deliverable.due_date).toBe("2026-08-05");
    expect(followup.content).toBe("确认方案反馈");
    const dashboard = (await app.inject({ method: "GET", url: "/api/dashboard?date=2026-08-04" })).json().data;
    expect(dashboard.attention.map((item: any) => item.name || item.content)).toEqual(expect.arrayContaining(["策略方案", "确认方案反馈"]));
    const state = (await app.inject({ method: "GET", url: "/api/state" })).json().data;
    expect(state.consultingTimeEntries[0]).toMatchObject({ minutes: 95, fee_cents: 180000, settled: 0 });
  });

  it("keeps school lessons as their own records and leaves legacy media content untouched", async () => {
    const lesson = await create("schoolLessons", {
      title: "Unit 2 Reading: Travelling Around",
      grade: "高一",
      class_name: "3 班",
      textbook: "人教版必修一",
      unit: "Unit 2 Travelling Around",
      lesson_type: "阅读",
      lesson_hours: 2,
      stage: "backlog",
      planned_date: "2026-09-08",
    });
    expect(lesson).toMatchObject({ stage: "backlog", lesson_hours: 2, planned_date: "2026-09-08", grade: "高一" });

    const prepared = await app.inject({
      method: "PATCH",
      url: `/api/collections/schoolLessons/${lesson.id}`,
      payload: { stage: "ready", objectives: "读懂旅行计划文本", key_points: "现在进行时表将来", reflection: "" },
    });
    expect(prepared.json().data).toMatchObject({ stage: "ready", objectives: "读懂旅行计划文本", key_points: "现在进行时表将来" });

    const taught = await app.inject({
      method: "PATCH",
      url: `/api/collections/schoolLessons/${lesson.id}`,
      payload: { stage: "taught", taught_date: "2026-09-09", class_notes: "2 人请假", attendance: "45/47" },
    });
    expect(taught.json().data).toMatchObject({ stage: "taught", taught_date: "2026-09-09", attendance: "45/47" });

    // 旧「自媒体」集合必须继续可写可读：P2 不迁移、不清空旧数据。
    const legacy = await create("mediaContents", { title: "旧自媒体记录", stage: "idea" });

    const state = (await app.inject({ method: "GET", url: "/api/state" })).json().data;
    expect(state.schoolLessons).toHaveLength(1);
    expect(state.schoolLessons[0].title).toBe("Unit 2 Reading: Travelling Around");
    expect(state.mediaContents).toHaveLength(1);
    expect(state.mediaContents[0].id).toBe(legacy.id);

    // 回收站链路：删除 -> 出现在回收站 -> 恢复 -> 回到列表
    await app.inject({ method: "DELETE", url: `/api/collections/schoolLessons/${lesson.id}` });
    const trash = (await app.inject({ method: "GET", url: "/api/trash" })).json().data;
    expect(trash.some((entry: any) => entry.collection === "schoolLessons" && entry.entity_id === lesson.id)).toBe(true);
    expect((await app.inject({ method: "GET", url: "/api/state" })).json().data.schoolLessons).toHaveLength(0);

    await app.inject({ method: "POST", url: `/api/collections/schoolLessons/${lesson.id}/restore` });
    const restored = (await app.inject({ method: "GET", url: "/api/state" })).json().data.schoolLessons;
    expect(restored).toHaveLength(1);
    expect(restored[0].id).toBe(lesson.id);

    // 搜索必须能命中教学字段，且分组模块为 school
    const search = (await app.inject({ method: "GET", url: "/api/search?q=Travelling" })).json().data;
    expect(search.some((item: any) => item.collection === "schoolLessons" && item.module === "school")).toBe(true);

    // 迁移已应用
    const health = (await app.inject({ method: "GET", url: "/api/health" })).json().data;
    expect(health.schemaVersion).toBe("003_school_lessons.sql");
  });
});
