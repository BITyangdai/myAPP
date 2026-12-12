const DEFAULT_WORKSPACE_NAME = "个人工作台";
const DEFAULT_WORKSPACE_TAGLINE = "本地个人空间";
const MAX_LENGTH = 24;

export const workspaceNameDefaults = {
  name: DEFAULT_WORKSPACE_NAME,
  tagline: DEFAULT_WORKSPACE_TAGLINE,
  maxLength: MAX_LENGTH,
} as const;

function normalize(value: unknown, fallback: string, maxLength: number): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim().slice(0, maxLength);
  return trimmed.length > 0 ? trimmed : fallback;
}

/** 侧边栏、浏览器标签、退出提示共用的工作台名称。用户可在「数据与设置」里自定义。 */
export function resolveWorkspaceName(settings: Record<string, any> | undefined): string {
  return normalize(settings?.workspaceName, DEFAULT_WORKSPACE_NAME, MAX_LENGTH);
}

/** 侧边栏名称下方的副标题。 */
export function resolveWorkspaceTagline(settings: Record<string, any> | undefined): string {
  return normalize(settings?.workspaceTagline, DEFAULT_WORKSPACE_TAGLINE, MAX_LENGTH);
}
