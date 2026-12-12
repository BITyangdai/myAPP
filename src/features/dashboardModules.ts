/**
 * 首页摘要开关的模块键。旧的 media 值映射为 school，保证老设置不失效（PRD 5.7）。
 */
export const dashboardModuleOptions = [
  { value: "school", label: "学校工作" },
  { value: "development", label: "开发工作" },
  { value: "consulting", label: "咨询工作" },
  { value: "fitness", label: "健身计划" },
  { value: "diet", label: "饮食计划" },
  { value: "entertainment", label: "游戏娱乐" },
];

export function resolveDashboardModules(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const normalized = value
    .filter((item): item is string => typeof item === "string")
    .map((item) => (item === "media" ? "school" : item));
  return Array.from(new Set(normalized));
}
