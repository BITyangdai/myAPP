# PRD：个人工作台改造

| 项目 | 内容 |
| --- | --- |
| 文档用途 | 记录「木子工作台 → 个人工作台」改造的需求、边界与验收标准，作为后续开发依据 |
| 适用项目 | my-own-app（React + Vite + Fastify + SQLite 本地应用） |
| 版本 | v1.2 |
| 状态 | P1、P2 均已实现，待验收 |
| 使用场景 | 单机、单人、英语教师日常教学与个人事务管理 |
| 最后更新 | 2026-12-12 |

---

## 1. 背景与目标

### 1.1 背景

当前应用是一套单人使用的本地工作台，代码中的产品名、启动器文件名、界面文案全部绑定在「木子」这个个人身份上（`木子工作台`）。使用者是一名英语教师，实际工作场景与内置模块有明显错位：

- 品牌名是他人名字，无法作为「我自己的」工作台使用。
- 「自媒体」模块是为内容创作者设计的（灵感 → 制作 → 发布 → 播放量），与教学工作的核心流程（备课 → 上课 → 复盘）不对应。

### 1.2 目标

1. 把产品从「某个人的工作台」变成「可以属于任何人的个人工作台」，且名称等信息由用户自己定义。
2. 把「自媒体」模块替换为贴合英语教师日常的「学校工作」模块，栏目围绕备课与上课组织。

### 1.3 成功标准

- 新用户首次打开，看到的是「个人工作台」，不带任何他人姓名。
- 用户不必改代码，就能把工作台改成自己的名字。
- 教学工作所需的信息（备课计划、教案要素、上课记录、作业与反思）能在同一个模块里完成闭环，不需要再借道「自媒体」。
- 改造全过程不丢失一条既有数据。

---

## 2. 范围

| 编号 | 需求 | 状态 |
| --- | --- | --- |
| P1 | 品牌改为「个人工作台」，并支持自定义工作台名称/副标题 | ✅ 已实现（v1.0） |
| P2 | 「自媒体」→「学校工作」，栏目改为备课、上课相关 | ✅ 已实现（v1.2） |
| — | 其余模块（今日计划、开发工作、咨询工作、健身、饮食、游戏娱乐） | 不改业务模型 |
| — | 模块级自定义（改模块名、隐藏模块） | 移出本期，见 D1 |

---

## 3. 决策记录

本节是后续所有实现的判定依据。**已定稿，变更需显式提出。**

| 编号 | 决策 | 结论 | 影响 |
| --- | --- | --- | --- |
| D1 | 「可以自定义」的边界 | 只做**工作台名称 / 副标题**级自定义（P1 已完成）。**模块级改名与隐藏不做**，另立独立需求 | P2 中「自媒体 → 学校工作」由开发直接改代码完成，不依赖运行时配置 |
| D2 | 旧启动器文件名 | **不保留**兼容副本，桌面快捷方式由用户重建 | 旧路径失效属预期，README/OPERATIONS 已同步 |
| D3 | 备课看板阶段 | **五列**：待备课 → 备课中 → 待上课 → 已上课 → 已复盘；另设 `archived_at` 归档字段（不进看板，不新增第六列） | 看板宽度可控；归档通过卡片菜单触发 |
| D4 | 教学记录的组织维度 | 按 **年级班级 + 教材单元 + 课时** 组织。**课表视图（周一第 3 节）本期不做** | 数据模型含 `grade`/`class_name`/`unit`/`lesson_hours`，为将来课表视图预留，但不实现周视图 UI |
| D5 | 旧「自媒体」数据 | **保留原表原数据不删**；导航与搜索中移除该模块，设置页增加「历史自媒体数据」只读入口 | 新增独立教学表 `school_lessons`，不做数据搬迁，`media_contents` 原样保留 |
| D6 | 「发布后数据」图表位置 | 换成**教学统计**：本周课时数、备课完成率、待复盘数 + 近 8 周课时柱状图 | 删除 recharts 的播放/点赞/评论复合图，改为单一柱状图与三个统计卡 |

---

## 4. P1：个人工作台品牌化与自定义（已完成）

### 4.1 现状问题

- 侧边栏品牌、浏览器标签、退出提示、图标说明、启动器日志、404 提示都硬编码「木子工作台」。
- 所有偏好都可在「数据与设置」里调整，唯独产品名不可调。

### 4.2 需求明细

#### R1.1 默认名称改为「个人工作台」

所有用户可见位置统一为「个人工作台」：

| 位置 | 说明 |
| --- | --- |
| 侧边栏品牌区 | 主名称 + 副标题「本地个人空间」 |
| 浏览器标签 `<title>` | 打开/刷新时显示工作台名称 |
| 安全退出页 | 「数据已保存，<名称>已安全退出」 |
| 图标可访问文本 | `public/assets/brand/muzi-mark.svg` 的 `<title>` |
| 启动器终端日志 | 启动、已在运行、端口被占、重复启动中 |
| 服务端 404 提示 | 静态资源缺失提示 |

#### R1.2 名称与副标题可自定义

- 位置：「数据与设置 → 使用偏好」顶部两项。
  - **工作台名称**：显示在侧边栏、浏览器标签、安全退出提示上。
  - **工作台副标题**：显示在侧边栏名称下方。
- 交互：文本框，失焦即保存（与备份名称输入一致），不打断当前操作。
- 规则：
  - 去掉首尾空白，最长 24 个字符。
  - 留空或清空后回落默认值（个人工作台 / 本地个人空间）。
  - 保存失败时保留原值并提示保存失败（沿用现有 `saveStatus` 机制）。
- 存储：SQLite `settings` 表的 `workspaceName` / `workspaceTagline`。走已有通用设置接口，无新增 API、无 schema 变更。
- 实现：`src/branding.ts` 统一解析，禁止在组件里再散落默认值字面量。

#### R1.3 启动器文件改名

- `启动木子工作台.bat` → `启动个人工作台.bat`
- `启动木子工作台.command` → `启动个人工作台.command`
- 已同步 README、`docs/OPERATIONS.md`、`tests/production-server.test.mjs`。

#### R1.4 保持不变（重要约束）

以下属于技术标识，改名会破坏数据兼容或 CI，**明确不改**：

| 项 | 值 | 理由 |
| --- | --- | --- |
| 数据目录 | Windows `%LOCALAPPDATA%\MuziWorkspace`、macOS `~/Library/Application Support/MuziWorkspace` | 改名导致既有用户数据「消失」 |
| 环境变量 | `MUZI_DATA_DIR`、`MUZI_PORT`、`MUZI_BUILD_ID`、`MUZI_INSTANCE_ID`、`MUZI_NO_OPEN` | 启动器与服务端、CI 之间的事实接口 |
| 健康检查标识 | `/api/health` 的 `application: "muzi-workspace"` | 启动器靠它判定端口上是自己还是别的程序 |
| 进程锁文件 | `muzi-workspace.pid`、`muzi-workspace.starting` | 同上 |
| 静态资源文件名 | `muzi-app-icon-*.png`、`muzi-mark.svg`、`muzi-export-*.zip` | 仅文件名，无用户可见文案；改名需同步大量测试与缓存策略 |

> **长期规则：用户看得到的都叫「个人工作台」，机器读的全部保持 muzi 前缀。**

### 4.3 验收标准

- [x] AC1 侧边栏显示「个人工作台」/「本地个人空间」，全站无「木子」字样。
- [x] AC2 浏览器标签显示工作台名称，改名后立即跟随。
- [x] AC3 在设置里把名称改为「X」，侧边栏、标签页、退出页同步为「X」；清空后回落默认值。
- [x] AC4 名称最多 24 字，首尾空格被裁剪。
- [x] AC5 三种外观 + 明暗主题下，新增输入框样式与既有控件一致。
- [x] AC6 `typecheck` / `lint` / `test` / `build` / `test:artifact` / `test:production` 全部通过。
- [x] AC7 既有数据目录与备份恢复流程不受影响（未改路径与 schema）。

---

## 5. P2：自媒体 → 学校工作（定稿）

### 5.1 现状

「自媒体」是一个看板式的内容生产流程：

- 五个阶段：灵感 → 待策划 → 制作中 → 待发布 → 已发布（可拖拽）。
- 字段：标题、平台、内容形式、计划发布日期、实际发布日期、文案与内容笔记、素材位置、发布链接、播放/阅读、点赞、评论。
- 专属视图：KPI（正在制作 / 等待发布 / 本月已发布）+「发布后数据」图表（播放柱状 + 点赞/评论折线）。
- 数据落库：表 `media_contents`，集合 `mediaContents`，路由 `/media`，侧边栏分组「工作」，模块 key `media`。
- 支持「加入今日计划」（生成 `source_module = "media"` 的今日事项）。

### 5.2 目标与主线

把该模块变成英语教师的**教学工作台**，主线是 **备课 → 上课 → 复盘**，一条记录就是一节课（或一次备课任务）的完整生命周期：

> 计划这节课 → 写教案要素 → 上完课记实际情况 → 复盘反思 → 归档

### 5.3 信息架构与路由

| 项 | 变更 |
| --- | --- |
| 路由 | 新增 `/school`；旧 `/media` 保留客户端重定向到 `/school`（不 404，避免书签失效） |
| 导航 | 分组「工作」第一项：`自媒体` → `学校工作`，指向 `/school` |
| 模块 key | `media` → `school`（用于 `source_module`、首页摘要 `summaries`、搜索分组标签） |
| 标题序号 | 保持 `02 / 08`，其余模块序号不变 |
| 图标 | 本期**复用** `public/assets/module-icons/media-v1.webp`（`ModuleArtwork` 的 `school` 映射到该资源），不阻塞功能；独立教学图标后补 |
| 页面标题 | eyebrow「教学工作」，title「学校工作」，description「从备课、上课到复盘，把每一节课放进教学流程里。」 |

### 5.4 阶段与流转（D3）

| stage 值 | 显示名 | 拖入时的副作用 |
| --- | --- | --- |
| `backlog` | 待备课 | 无 |
| `preparing` | 备课中 | 无 |
| `ready` | 待上课 | 无 |
| `taught` | 已上课 | `taught_date` 为空时自动写今天 |
| `reviewed` | 已复盘 | 同上，确保 `taught_date` 有值 |

- 允许任意方向拖拽（教学实际会发生返工），不做流转校验。
- 归档：卡片菜单「归档」写 `archived_at`，归档记录不显示在看板与 KPI，可在设置页「历史」区恢复。
- 删除：走现有回收站（`deleted_at`），可在「数据与设置 → 回收站」恢复。

### 5.5 字段清单

| 字段 | 中文 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- | --- |
| `title` | 课题 | 文本 | ✅ | 唯一必填项，允许先记标题再补教案 |
| `grade` | 年级 | 文本 | | 如「高一」 |
| `class_name` | 班级 | 文本 | | 如「3 班」 |
| `textbook` | 教材版本 | 文本 | | 如「人教版必修一」 |
| `unit` | 单元 | 文本 | | 如「Unit 2 Travelling Around」 |
| `lesson_type` | 课型 | 下拉 | | 新授 / 复习 / 习题 / 听说 / 阅读 / 写作 / 语法 / 词汇 |
| `lesson_hours` | 课时数 | 数字 | | 默认 1，用于统计周课时 |
| `stage` | 阶段 | 下拉 | ✅ | 见 5.4，默认 `backlog` |
| `planned_date` | 计划上课日期 | 日期 | | 统计按此字段聚合周课时 |
| `taught_date` | 实际上课日期 | 日期 | | 拖到「已上课」自动填 |
| `objectives` | 教学目标 | 多行 | | |
| `key_points` | 重难点 | 多行 | | |
| `procedure_text` | 教学过程 | 多行 | | 环节 / 活动 / 时间分配 |
| `board_design` | 板书设计 | 多行 | | |
| `homework` | 作业布置 | 多行 | | |
| `materials_path` | 课件与资料位置 | 文本 | | 本机路径或链接 |
| `class_notes` | 课堂记录 | 多行 | | 实际发生了什么 |
| `attendance` | 出勤 | 文本 | | 如「2 人请假」 |
| `reflection` | 课后反思 | 多行 | | |
| `archived_at` | 归档时间 | 时间 | | 非用户可见输入，由操作写入 |

表单分三段呈现，避免一屏塞满：**基本信息**（课题/年级/班级/教材/单元/课型/课时/阶段/日期）→ **教学设计**（目标/重难点/过程/板书/作业/资料位置）→ **上课与复盘**（课堂记录/出勤/反思）。

### 5.6 视图构成（D6）

从上到下：

1. **页面头部**：标题 + 「新增备课」按钮。
2. **KPI 四格**：本周课时（按 `planned_date` 落在本周的 `lesson_hours` 求和）、备课中（`preparing` 数）、待上课（`ready` 数）、待复盘（`taught` 数）。
3. **教学统计**（替代原「发布后数据」）：
   - 备课完成率：`stage ∈ {ready, taught, reviewed}` ÷ 未归档总数，以百分比 + 进度条呈现。
   - 近 8 周课时柱状图：按 `planned_date` 的 ISO 周聚合 `lesson_hours`，单色柱 + 数值标签；沿用现有 recharts 依赖。
   - 空状态文案：「先建一节备课，统计会随阶段推进自动生成。」
4. **五列看板**：卡片显示课题、年级班级、课型标签、计划日期；卡片菜单保留「编辑详情 / 安排到今日计划 / 更改阶段 / 归档 / 移到回收站」。
5. **空状态**：无记录时提示「先记下第一节课的课题，教案可以以后再补」。

### 5.7 与其他模块的联动

| 联动 | 变更 |
| --- | --- |
| 今日计划 | 卡片菜单「安排到今日计划」生成 `planItems`，`source_module: "school"`、`source_entity_type: "school_lesson"`、标题「备 ${课题}」 |
| 首页摘要 | `summaries.media` → `summaries.school`（`server/dashboard.ts`），首页卡片标题「学校工作」 |
| 首页摘要开关 | 设置项 `dashboardModules` 的选项值 `media` → `school`；**用户已存的 `media` 值读取时映射为 `school`**（兼容旧设置） |
| 全局搜索 | 模块标签映射加入 `school: "学校工作"`，移除 `media` |
| 快速新增 | 「内容灵感 / 记录一个自媒体选题」→「备课 / 记录一节课的备课任务」，跳 `/school?new=1` |
| 设置页数据清单 | `collectionLabels` 增加 `schoolLessons: "学校工作"`，`mediaContents` 标为「历史自媒体数据」 |

### 5.8 旧数据处理（D5）

- `media_contents` 表与数据**原样保留**，不迁移、不清空、不改名。
- 导航、首页摘要、搜索、快速新增中不再出现「自媒体」。
- 设置页新增「历史自媒体数据」区块（默认收起）：显示条数，可只读查看，可单条删除；不提供批量清空以外的操作，且清空需二次确认。
- `mediaContents` 集合仍保留在 `server/collections.ts` 中，保证备份/导出/恢复链路对旧数据仍然完整。

### 5.9 数据模型

新增迁移 `database/migrations/003_school_lessons.sql`（**禁止修改 `001_initial.sql`**）：

```sql
CREATE TABLE IF NOT EXISTS school_lessons (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  grade TEXT NOT NULL DEFAULT '',
  class_name TEXT NOT NULL DEFAULT '',
  textbook TEXT NOT NULL DEFAULT '',
  unit TEXT NOT NULL DEFAULT '',
  lesson_type TEXT NOT NULL DEFAULT '',
  lesson_hours INTEGER NOT NULL DEFAULT 1,
  stage TEXT NOT NULL DEFAULT 'backlog',
  planned_date TEXT,
  taught_date TEXT,
  objectives TEXT NOT NULL DEFAULT '',
  key_points TEXT NOT NULL DEFAULT '',
  procedure_text TEXT NOT NULL DEFAULT '',
  board_design TEXT NOT NULL DEFAULT '',
  homework TEXT NOT NULL DEFAULT '',
  materials_path TEXT NOT NULL DEFAULT '',
  class_notes TEXT NOT NULL DEFAULT '',
  attendance TEXT NOT NULL DEFAULT '',
  reflection TEXT NOT NULL DEFAULT '',
  archived_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_school_lessons_stage_planned
  ON school_lessons(stage, planned_date) WHERE deleted_at IS NULL;
```

`server/collections.ts` 新增：

```ts
schoolLessons: {
  table: "school_lessons",
  title: "title",
  module: "school",
  required: ["title"],
  fields: ["title", "grade", "class_name", "textbook", "unit", "lesson_type", "lesson_hours",
           "stage", "planned_date", "taught_date", "objectives", "key_points", "procedure_text",
           "board_design", "homework", "materials_path", "class_notes", "attendance", "reflection",
           "archived_at"],
  search: ["title", "unit", "textbook", "objectives", "key_points", "reflection"],
}
```

迁移必须幂等（`IF NOT EXISTS`），并通过现有的数据库版本检查与完整性检查。

### 5.10 边界情况

- 阶段可任意回退（如从「已复盘」拖回「备课中」），不报错，但不清空 `taught_date`。
- `lesson_hours` 为空或 0 时，统计按 1 计，UI 提示但不阻断保存。
- 计划日期为空的教学记录不出现在周课时统计中，但在「待备课」列可见。
- 教学记录标题可重复（同一课题多个班），不做唯一约束。
- 归档记录不参与 KPI 与备课完成率计算。
- 全部为本地单机数据，无并发写冲突场景；服务端已有事务与检查点机制，不额外引入。

### 5.11 验收标准

- [x] AC1 侧边栏「工作」分组第一项为「学校工作」，点击进入 `/school`；旧书签 `/media` 自动跳转。
- [ ] AC2 五个阶段的看板可拖拽，拖到「已上课」自动写入今天的 `taught_date`。（代码已实现，等待 Playwright 真机拖拽验收）
- [x] AC3 新增备课只需填「课题」即可保存，其余字段留空不报错。
- [x] AC4 表单三段分组完整覆盖 5.5 的 19 个业务字段，长文本字段为多行输入。
- [x] AC5 KPI 四格与「备课完成率」「近 8 周课时柱状图」数值与库内数据一致，空数据显示空状态文案。
- [x] AC6 卡片菜单「安排到今日计划」生成的今日事项 `source_module` 为 `school`，点击可回溯到该备课记录。
- [x] AC7 首页摘要出现「学校工作」卡片；旧的 `dashboardModules` 含 `media` 时仍能正确渲染（映射为 `school`）。
- [x] AC8 全局搜索能搜到教学记录的课题、单元、教学目标、反思，分组标签为「学校工作」。
- [x] AC9 设置页「历史自媒体数据」可查看旧 `mediaContents` 记录条数，旧数据一条不少。
- [x] AC10 备份 → 恢复 → 导出全链路仍通过（含新旧两类记录），回收站可恢复被删的教学记录。
- [ ] AC11 三种外观 × 明暗主题下，看板、表单、统计区块无样式错乱。（样式已加，需真机视觉验收）
- [x] AC12 `typecheck` / `lint` / `test` / `build` / `test:artifact` / `test:production` 全部通过。

### 5.12 P2 明确不做

- 课表 / 周视图（D4）、按节次排课。
- 成绩管理、学生名单与逐人出勤。
- 作业逐题批改与分数录入。
- 附件上传（仅记录本机路径）。
- 模块级自定义（D1）。

---

## 6. 技术约束

1. **数据兼容**：新增能力一律走 `database/migrations` 新迁移，禁止改 `001_initial.sql`；迁移只增不删，禁止静默丢数据。
2. **恢复与备份**：备份、恢复、导出、回收站路径必须继续通过 `tests/integration/backup-*.test.ts`。
3. **接口契约**：`server/collections.ts` 是集合字段的唯一真相来源；新增字段同步 `fields`/`search`，并保证 `/api/state`、`/api/search`、首页摘要 `summaries` 一致。
4. **旧数据不动**：`media_contents` 表结构、数据、导出格式均不修改（D5）。
5. **测试同步**：`tests/integration/work-modules.test.ts`、`tests/unit/media-analytics.test.ts`、`tests/e2e/acceptance.spec.ts`、`tests/components/app-shell.test.tsx`（九个导航目的地断言）必须一并更新，不允许留下红测试。
6. **单机与隐私边界不变**：只监听 `127.0.0.1`，不引入账号、云同步、在线字体/图标、外部 API。
7. **前端不得硬编码默认品牌名**：统一走 `src/branding.ts`。

---

## 7. 非目标

- 不改多人协作、账号体系、云同步（本项目刻意不做）。
- 不改动「今日计划、开发工作、咨询工作、健身、饮食、游戏娱乐」的业务模型。
- 不为产品名改名而迁移数据目录或环境变量（见 4.2 R1.4）。
- 不做安装包、代码签名与自动更新。
- 不做模块级自定义（D1）。

---

## 8. 交付切片（建议按序）

每个切片独立可验证、可回滚，做完即跑全量校验。**S1–S4 已于 2026-12-12 全部完成。**

| 切片 | 内容 | 完成标志 |
| --- | --- | --- |
| S1 数据层 | 迁移 `003`、`collections.ts` 新集合、`/api/state` 输出、服务端集成测试 | 能通过 API 创建/更新/删除教学记录，迁移幂等，备份全链路绿 |
| S2 页面骨架 | `/school` 路由、导航与标题、五列看板 + 拖拽、`/media` 重定向、模块 key 切换 | 看板可拖拽并正确写 `taught_date` |
| S3 表单与统计 | 三段式表单 19 字段、KPI 四格、备课完成率、近 8 周课时柱状图、空状态 | AC3–AC5 达成 |
| S4 联动与旧数据 | 今日计划联动、首页摘要、搜索、快速新增、设置页「历史自媒体数据」、测试与文档同步 | AC6–AC12 达成 |

---

## 9. 测试矩阵

| 层级 | 文件 | 需覆盖 |
| --- | --- | --- |
| 单元 | 新增 `tests/unit/school-analytics.test.ts` | 周课时聚合、备课完成率、空数据边界 |
| 集成 | `tests/integration/work-modules.test.ts` | 教学记录 CRUD、阶段流转、回收站、旧集合仍可读 |
| 集成 | `tests/integration/backup-export.test.ts` | 新旧表同时备份/恢复/导出 |
| 组件 | `tests/components/app-shell.test.tsx` | 导航标签「学校工作」、模块 key 映射 |
| 端到端 | `tests/e2e/acceptance.spec.ts` | 建备课 → 拖到已上课 → 复盘 → 加入今日计划 |
| 产物 | `tests/rendered-html.test.mjs`、`tests/production-server.test.mjs` | 构建产物与生产服务不受影响 |

---

## 10. 变更记录

| 日期 | 版本 | 内容 |
| --- | --- | --- |
| 2026-12-12 | v1.0 | 建立文档；P1（改名为个人工作台 + 名称/副标题自定义）实现完成 |
| 2026-12-12 | v1.1 | 将 Q1–Q6 的建议采纳为 D1–D6 决策；P2 由草案升级为定稿规格：信息架构、五阶段、19 字段、统计视图、旧数据处理、SQL 迁移草案、12 条验收标准、4 个交付切片、测试矩阵 |
| 2026-12-12 | v1.2 | P2 按 S1–S4 实施完成：`003_school_lessons.sql` 与 `schoolLessons` 集合、`/school` 页面与五列看板、三段式 19 字段表单、教学统计、首页摘要/搜索/快速新增/今日计划联动、设置页「历史自媒体数据」；新增 4 个测试文件与 2 个单测，全量校验通过 |
