import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SettingsPage } from "../../src/pages/SettingsPage";
import { WorkspaceProvider } from "../../src/WorkspaceContext";

const collections = ["planItems", "quickMemos", "schoolLessons", "devProjects", "devMilestones", "devWorkItems", "devLogs", "clients", "consultingProjects", "consultingInteractions", "consultingDeliverables", "consultingFollowups", "consultingTimeEntries", "workoutTemplates", "workoutTemplateExercises", "workouts", "workoutExercises", "workoutSets", "bodyMetrics", "nutritionTargets", "foods", "meals", "mealItems", "entertainmentItems", "playSessions"];

const legacy = [
  { id: "m1", title: "旧自媒体选题一", stage: "idea", updated_at: "2026-09-01T00:00:00.000Z" },
  { id: "m2", title: "旧自媒体选题二", stage: "published", published_at: "2026-09-02", updated_at: "2026-09-02T00:00:00.000Z" },
];

function mockApi(settings: Record<string, any> = {}) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    let data: any = null;
    if (url.startsWith("/api/state")) {
      data = { ...Object.fromEntries(collections.map((name) => [name, []])), mediaContents: legacy, settings: { theme: "light", ...settings }, trash: [] };
    } else if (url.startsWith("/api/system/status")) {
      data = { dataFile: { path: "/tmp/app.sqlite", size: 2048, modifiedAt: "2026-09-01T00:00:00.000Z", writable: true }, backupStatus: null, latestBackup: null };
    } else if (url.startsWith("/api/backups")) {
      data = [];
    } else if (url.startsWith("/api/settings") && method === "PUT") {
      data = { ...settings, ...JSON.parse(String(init?.body ?? "{}")) };
    } else if (url.startsWith("/api/collections/mediaContents") && method === "DELETE") {
      data = {};
    }
    return { ok: true, status: 200, json: async () => ({ data }) } as Response;
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <WorkspaceProvider>
        <MemoryRouter initialEntries={["/settings"]}>
          <SettingsPage />
        </MemoryRouter>
      </WorkspaceProvider>
    </QueryClientProvider>,
  );
}

afterEach(() => { vi.unstubAllGlobals(); });

describe("settings page", () => {
  it("keeps legacy media data viewable and removable without touching the new module", async () => {
    const fetchMock = mockApi();
    const user = userEvent.setup();
    renderPage();
    await screen.findByText("历史自媒体数据");
    const toggle = await screen.findByRole("button", { name: "查看 2 条" });
    expect(screen.queryByText("旧自媒体选题一")).not.toBeInTheDocument();

    await user.click(toggle);
    expect(await screen.findByText("旧自媒体选题一")).toBeInTheDocument();
    expect(screen.getByText("旧自媒体选题二")).toBeInTheDocument();

    await user.click(screen.getAllByRole("button", { name: "删除" })[0]);
    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url) === "/api/collections/mediaContents/m1" && init?.method === "DELETE")).toBe(true));
  });

  it("asks for confirmation before clearing all legacy records", async () => {
    mockApi();
    const user = userEvent.setup();
    renderPage();
    await screen.findByText("历史自媒体数据");
    await user.click(screen.getByRole("button", { name: "清空全部历史数据" }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("2 条记录会先移动到回收站");
    await user.click(screen.getByRole("button", { name: "清空" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("offers 学校工作 in the dashboard summary toggle and maps the legacy media value", async () => {
    const fetchMock = mockApi({ dashboardModules: ["media", "fitness"] });
    renderPage();
    await screen.findByText("历史自媒体数据");
    const schoolToggle = screen.getByLabelText("学校工作") as HTMLInputElement;
    const developmentToggle = screen.getByLabelText("开发工作") as HTMLInputElement;
    expect(screen.queryByLabelText("自媒体")).not.toBeInTheDocument();
    // 旧设置里的 media 被映射为 school，因此学校工作保持勾选
    await waitFor(() => expect(schoolToggle.checked).toBe(true));
    expect(developmentToggle.checked).toBe(false);
    expect(fetchMock).toBeTruthy();
  });
});
