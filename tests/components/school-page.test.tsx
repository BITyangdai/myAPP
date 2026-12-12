import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SchoolPage } from "../../src/pages/SchoolPage";
import { WorkspaceProvider } from "../../src/WorkspaceContext";
import { localDate } from "../../src/utils";

const collections = ["planItems", "quickMemos", "mediaContents", "schoolLessons", "devProjects", "devMilestones", "devWorkItems", "devLogs", "clients", "consultingProjects", "consultingInteractions", "consultingDeliverables", "consultingFollowups", "consultingTimeEntries", "workoutTemplates", "workoutTemplateExercises", "workouts", "workoutExercises", "workoutSets", "bodyMetrics", "nutritionTargets", "foods", "meals", "mealItems", "entertainmentItems", "playSessions"];

const today = localDate();
const lessons = [
  { id: "l1", title: "Unit 2 Reading", stage: "preparing", lesson_hours: 2, planned_date: today, grade: "高一", class_name: "3 班", objectives: "读懂旅行计划文本", created_at: "2026-09-01T00:00:00.000Z" },
  { id: "l2", title: "Unit 2 Listening", stage: "ready", lesson_hours: 1, planned_date: null, created_at: "2026-09-02T00:00:00.000Z" },
  { id: "l3", title: "Unit 1 Review", stage: "taught", lesson_hours: 1, planned_date: null, taught_date: "2026-09-03", created_at: "2026-09-03T00:00:00.000Z" },
  { id: "l4", title: "Unit 1 Grammar", stage: "backlog", lesson_hours: 1, planned_date: null, archived_at: "2026-09-04T00:00:00.000Z", created_at: "2026-09-04T00:00:00.000Z" },
];

function mockApi() {
  const created: Array<Record<string, any>> = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    let data: any = null;
    if (url.startsWith("/api/state")) {
      data = { ...Object.fromEntries(collections.map((name) => [name, []])), schoolLessons: [...lessons, ...created], settings: { theme: "light" }, trash: [] };
    } else if (url.startsWith("/api/collections/schoolLessons") && method === "POST") {
      const payload = JSON.parse(String(init?.body ?? "{}"));
      created.push({ id: `new-${created.length + 1}`, created_at: "2026-09-10T00:00:00.000Z", ...payload });
      data = created.at(-1);
    } else if (url.startsWith("/api/planItems") && method === "POST") {
      data = { id: "p1" };
    }
    return { ok: true, status: 200, json: async () => ({ data }) } as Response;
  });
  vi.stubGlobal("fetch", fetchMock);
  return { fetchMock, created };
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <WorkspaceProvider>
        <MemoryRouter initialEntries={["/school"]}>
          <SchoolPage />
        </MemoryRouter>
      </WorkspaceProvider>
    </QueryClientProvider>,
  );
}

afterEach(() => { vi.unstubAllGlobals(); });

describe("school work page", () => {
  it("renders the five preparation stages as kanban columns", async () => {
    mockApi();
    const { container } = renderPage();
    await screen.findByRole("heading", { level: 1, name: "学校工作" });
    const columns = container.querySelectorAll(".kanban-column");
    expect(columns).toHaveLength(5);
    const headings = [...container.querySelectorAll(".kanban-column h2")].map((node) => node.textContent);
    expect(headings).toEqual(["待备课", "备课中", "待上课", "已上课", "已复盘"]);
  });

  it("summarizes this week's hours and stage counts in the KPI strip", async () => {
    mockApi();
    const { container } = renderPage();
    await screen.findByRole("heading", { level: 1, name: "学校工作" });
    await waitFor(() => {
      const kpis = [...container.querySelectorAll(".media-kpis > div")].map((node) => node.textContent);
      expect(kpis).toEqual(["本周课时2", "备课中1", "待上课1", "待复盘1"]);
    });
  });

  it("derives the teaching statistics from the same lesson data", async () => {
    mockApi();
    const { container } = renderPage();
    await screen.findByRole("heading", { level: 1, name: "学校工作" });
    await waitFor(() => {
      const stats = [...container.querySelectorAll(".media-analytics-summary > div")].map((node) => node.textContent);
      // 未归档 3 节（l1 备课中 / l2 待上课 / l3 已上课），其中 2 节已备课完成 -> 67%
      expect(stats[0]).toContain("备课完成率67%");
      expect(stats[1]).toBe("本周课时2按计划上课日期统计");
      expect(stats[2]).toBe("待复盘1上完课还没复盘的课");
    });
    const progress = container.querySelector(".media-analytics-summary .progress-track span") as HTMLElement;
    expect(progress.style.width).toBe("67%");
    expect(container.querySelector('[aria-label="近 8 周课时柱状图"]')).toBeInTheDocument();
  });

  it("shows an empty state instead of an empty chart when there is no lesson", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      const data = url.startsWith("/api/state")
        ? { ...Object.fromEntries(collections.map((name) => [name, []])), settings: { theme: "light" }, trash: [] }
        : null;
      return { ok: true, status: 200, json: async () => ({ data }) } as Response;
    });
    vi.stubGlobal("fetch", fetchMock);
    renderPage();
    await screen.findByRole("heading", { level: 1, name: "学校工作" });
    expect(await screen.findByText("先建一节备课，统计会随阶段推进自动生成。")).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "近 8 周课时柱状图" })).not.toBeInTheDocument();
  });

  it("keeps archived lessons out of the board and lists them in the archive section", async () => {
    mockApi();
    renderPage();
    await screen.findByRole("heading", { level: 1, name: "学校工作" });
    expect(screen.queryByText("Unit 1 Grammar")).not.toBeInTheDocument();
    expect(screen.getByText("还没有归档的备课。")).toBeInTheDocument();
  });

  it("groups the lesson form into three sections and requires only the title", async () => {
    const { fetchMock } = mockApi();
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "新增备课" }));
    const dialog = await screen.findByRole("dialog");
    const legends = [...dialog.querySelectorAll("fieldset > legend")].map((node) => node.textContent);
    expect(legends).toEqual(["基本信息", "教学设计", "上课与复盘"]);

    await user.click(screen.getByRole("button", { name: "保存" }));
    expect(await screen.findByText("请填写此项")).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([url]) => String(url).startsWith("/api/collections/schoolLessons"))).toBe(false);

    await user.type(screen.getByLabelText(/课题/), "Unit 3 Writing");
    await user.click(screen.getByRole("button", { name: "保存" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url) === "/api/collections/schoolLessons" && init?.method === "POST")).toBe(true));
    const call = fetchMock.mock.calls.find(([url, init]) => String(url) === "/api/collections/schoolLessons" && init?.method === "POST");
    const payload = JSON.parse(String(call?.[1]?.body ?? "{}"));
    expect(payload).toMatchObject({ title: "Unit 3 Writing", stage: "backlog" });
  });
});
