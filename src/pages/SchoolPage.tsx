import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { useSearchParams } from "react-router-dom";
import { DndContext, useDraggable, useDroppable, type DragEndEvent } from "@dnd-kit/core";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CalendarBlank, CalendarPlus, DotsThree, Archive, PencilSimple, Plus, Trash } from "@phosphor-icons/react";
import { api } from "../api";
import { useWorkspace } from "../WorkspaceContext";
import { activeLessons, schoolWeekSeries, summarizeSchool } from "../features/schoolAnalytics";
import { formatDate, localDate, classNames } from "../utils";
import { Badge, Button, EmptyState, EntityForm, Modal, PageHeader, Section, type FieldDefinition } from "../components/ui";
import { ModuleArtwork } from "../components/ModuleArtwork";

export const lessonStages = [
  { value: "backlog", label: "待备课" },
  { value: "preparing", label: "备课中" },
  { value: "ready", label: "待上课" },
  { value: "taught", label: "已上课" },
  { value: "reviewed", label: "已复盘" },
];

const lessonTypes = [
  { value: "new", label: "新授" },
  { value: "review", label: "复习" },
  { value: "exercise", label: "习题" },
  { value: "listening", label: "听说" },
  { value: "reading", label: "阅读" },
  { value: "writing", label: "写作" },
  { value: "grammar", label: "语法" },
  { value: "vocabulary", label: "词汇" },
];

export const lessonFields: FieldDefinition[] = [
  { name: "title", label: "课题", required: true, group: "基本信息", placeholder: "例如：Unit 2 Reading" },
  { name: "grade", label: "年级", group: "基本信息", placeholder: "例如：高一" },
  { name: "class_name", label: "班级", group: "基本信息", placeholder: "例如：3 班" },
  { name: "textbook", label: "教材版本", group: "基本信息", placeholder: "例如：人教版必修一" },
  { name: "unit", label: "单元", group: "基本信息", placeholder: "例如：Unit 2 Travelling Around" },
  { name: "lesson_type", label: "课型", type: "select", options: lessonTypes, group: "基本信息" },
  { name: "lesson_hours", label: "课时数", type: "number", step: "1", group: "基本信息", helper: "留空按 1 课时统计" },
  { name: "stage", label: "阶段", type: "select", required: true, options: lessonStages, group: "基本信息" },
  { name: "planned_date", label: "计划上课日期", type: "date", group: "基本信息" },
  { name: "taught_date", label: "实际上课日期", type: "date", group: "基本信息", helper: "拖到「已上课」会自动填入今天" },
  { name: "objectives", label: "教学目标", type: "textarea", group: "教学设计" },
  { name: "key_points", label: "重难点", type: "textarea", group: "教学设计" },
  { name: "procedure_text", label: "教学过程", type: "textarea", group: "教学设计", helper: "教学环节、活动与时间分配" },
  { name: "board_design", label: "板书设计", type: "textarea", group: "教学设计" },
  { name: "homework", label: "作业布置", type: "textarea", group: "教学设计" },
  { name: "materials_path", label: "课件与资料位置", group: "教学设计", placeholder: "本机路径或链接" },
  { name: "class_notes", label: "课堂记录", type: "textarea", group: "上课与复盘" },
  { name: "attendance", label: "出勤", group: "上课与复盘", placeholder: "例如：2 人请假" },
  { name: "reflection", label: "课后反思", type: "textarea", group: "上课与复盘" },
];

export function SchoolPage() {
  const { data, run } = useWorkspace();
  const [params, setParams] = useSearchParams();
  const [editing, setEditing] = useState<Record<string, any> | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const lessons = data.schoolLessons;
  const visible = useMemo(() => activeLessons(lessons), [lessons]);
  const summary = useMemo(() => summarizeSchool(lessons), [lessons]);
  const series = useMemo(() => schoolWeekSeries(lessons), [lessons]);
  useEffect(() => { if (params.get("new") === "1") setEditing({ stage: "backlog" }); }, [params]);
  const close = () => { setEditing(null); setParams({}); };

  const move = async (id: string, stage: string) => {
    const input: Record<string, any> = { stage };
    if (stage === "taught" || stage === "reviewed") {
      const lesson = lessons.find((item) => item.id === id);
      if (!lesson?.taught_date) input.taught_date = localDate();
    }
    await run(() => api.update("schoolLessons", id, input));
  };
  const archive = (item: Record<string, any>) => run(() => api.update("schoolLessons", item.id, { archived_at: new Date().toISOString() }));
  const plan = (item: Record<string, any>) => run(() => api.create("planItems", {
    title: `备 ${item.title}`,
    plan_date: localDate(),
    source_module: "school",
    source_entity_type: "school_lesson",
    source_entity_id: item.id,
    priority: "medium",
  }));
  const handleDragEnd = (event: DragEndEvent) => {
    if (!event.over?.id) return;
    const target = String(event.over.id);
    const source = lessons.find((item) => item.id === String(event.active.id));
    if (!source || source.stage === target) return;
    void move(String(event.active.id), target);
  };

  return (
    <div>
      <PageHeader
        icon={<ModuleArtwork module="school" />}
        eyebrow="教学工作"
        title="学校工作"
        description="从备课、上课到复盘，把每一节课放进教学流程里。"
        actions={<Button onClick={() => setEditing({ stage: "backlog" })}><Plus size={18} />新增备课</Button>}
      />
      <div className="media-kpis">
        <div><span>本周课时</span><strong>{summary.weekHours}</strong></div>
        <div><span>备课中</span><strong>{summary.preparing}</strong></div>
        <div><span>待上课</span><strong>{summary.ready}</strong></div>
        <div><span>待复盘</span><strong>{summary.awaitingReview}</strong></div>
      </div>
      <Section title="教学统计" description="备课完成率与近 8 周课时节奏" action={<Badge tone="accent">{summary.total} 节课</Badge>}>
        {summary.total ? (
          <div className="media-analytics-grid">
            <div className="media-analytics-summary">
              <div>
                <span>备课完成率</span>
                <strong>{Math.round(summary.completionRate)}%</strong>
                <small>待上课 / 已上课 / 已复盘 ÷ 未归档总数</small>
                <div className="progress-track"><span style={{ width: `${Math.min(100, Math.round(summary.completionRate))}%` }} /></div>
              </div>
              <div><span>本周课时</span><strong>{summary.weekHours}</strong><small>按计划上课日期统计</small></div>
              <div><span>待复盘</span><strong>{summary.awaitingReview}</strong><small>上完课还没复盘的课</small></div>
            </div>
            <div className="media-analytics-chart" role="img" aria-label="近 8 周课时柱状图">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={series} margin={{ top: 8, right: 10, bottom: 4, left: 0 }}>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="3 5" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: "var(--text-soft)", fontSize: 10 }} tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} width={34} tick={{ fill: "var(--text-soft)", fontSize: 10 }} tickLine={false} axisLine={false} />
                  <Tooltip formatter={(value: any) => [`${value} 课时`, "课时"]} labelFormatter={(label) => `周起 ${label}`} />
                  <Bar dataKey="hours" name="课时" fill="var(--accent)" radius={[5, 5, 1, 1]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        ) : <EmptyState title="还没有可视化数据" description="先建一节备课，统计会随阶段推进自动生成。" />}
      </Section>
      <DndContext onDragEnd={handleDragEnd}>
        <div className="kanban-board">
          {lessonStages.map((stage) => (
            <StageColumn
              key={stage.value}
              stage={stage}
              items={visible.filter((item) => item.stage === stage.value)}
              onEdit={setEditing}
              onMove={(id: string, next: string) => void move(id, next)}
              onArchive={archive}
              onPlan={plan}
              onDelete={(id: string) => run(() => api.remove("schoolLessons", id))}
              menu={menu}
              setMenu={setMenu}
            />
          ))}
        </div>
      </DndContext>
      {lessons.length === 0 ? (
        <EmptyState
          title="还没有备课记录"
          description="先记下第一节课的课题，教案可以以后再补。"
          action={<Button variant="secondary" onClick={() => setEditing({ stage: "backlog" })}>记录第一节课</Button>}
        />
      ) : null}
      <Section title="归档" description="已归档的备课不参与看板与统计，可在需要时恢复" action={<Badge>{lessons.length - visible.length} 条</Badge>}>
        {lessons.length - visible.length ? (
          <div className="trash-list">
            {lessons.filter((item) => item.archived_at).map((item) => (
              <article key={item.id}>
                <Archive size={18} />
                <div><strong>{item.title}</strong><small>{[item.grade, item.class_name].filter(Boolean).join(" · ") || "未填写班级"} · 归档于 {formatDate(String(item.archived_at).slice(0, 10))}</small></div>
                <Button variant="ghost" size="sm" onClick={() => void run(() => api.update("schoolLessons", item.id, { archived_at: null }))}>恢复</Button>
              </article>
            ))}
          </div>
        ) : <p className="quiet-line">还没有归档的备课。</p>}
      </Section>
      <Modal open={editing !== null} title={editing?.id ? "编辑备课" : "新增备课"} description="先填课题即可保存，教案要素可以随备课推进补齐。" onClose={close} wide>
        <EntityForm
          fields={lessonFields}
          initial={editing ?? { stage: "backlog", lesson_hours: 1 }}
          onCancel={close}
          onSubmit={async (values) => {
            if (editing?.id) await run(() => api.update("schoolLessons", editing.id, values));
            else await run(() => api.create("schoolLessons", values));
            close();
          }}
        />
      </Modal>
    </div>
  );
}

function StageColumn({ stage, items, onEdit, onMove, onArchive, onPlan, onDelete, menu, setMenu }: any) {
  const { setNodeRef, isOver } = useDroppable({ id: stage.value });
  return (
    <section ref={setNodeRef} className={classNames("kanban-column", isOver && "is-over")}>
      <header><div><span className={`stage-dot stage-${stage.value}`} /><h2>{stage.label}</h2></div><Badge>{items.length}</Badge></header>
      <div className="kanban-stack">
        {items.map((item: any) => (
          <LessonCard key={item.id} item={item} onEdit={onEdit} onMove={onMove} onArchive={onArchive} onPlan={onPlan} onDelete={onDelete} menu={menu} setMenu={setMenu} />
        ))}
        {items.length === 0 ? <p className="drop-hint">拖到这里</p> : null}
      </div>
    </section>
  );
}

function LessonCard({ item, onEdit, onMove, onArchive, onPlan, onDelete, menu, setMenu }: any) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: item.id });
  const style: CSSProperties = transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : {};
  const typeLabel = lessonTypes.find((option) => option.value === item.lesson_type)?.label;
  const attribution = [item.grade, item.class_name].filter(Boolean).join(" · ");
  return (
    <article ref={setNodeRef} style={style} className={classNames("media-card", isDragging && "is-dragging")} {...listeners} {...attributes}>
      <div className="media-card-top">
        <Badge tone="accent">{typeLabel || "未定课型"}</Badge>
        <div className="row-menu-wrap">
          <button className="icon-button" onPointerDown={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); setMenu(menu === item.id ? null : item.id); }}><DotsThree size={18} /></button>
          {menu === item.id ? (
            <div className="row-menu" onPointerDown={(event) => event.stopPropagation()}>
              <button onClick={() => onEdit(item)}><PencilSimple size={15} />编辑详情</button>
              <button onClick={() => onPlan(item)}><CalendarPlus size={15} />安排到今日计划</button>
              <button onClick={() => onArchive(item)}><Archive size={15} />归档</button>
              <select aria-label="改变阶段" value={item.stage} onChange={(event) => onMove(item.id, event.target.value)}>
                {lessonStages.map((stage) => <option key={stage.value} value={stage.value}>{stage.label}</option>)}
              </select>
              <button className="danger" onClick={() => onDelete(item.id)}><Trash size={15} />移到回收站</button>
            </div>
          ) : null}
        </div>
      </div>
      <h3>{item.title}</h3>
      <p>{item.objectives || item.reflection || "尚未填写教学目标"}</p>
      <div className="media-meta">
        {attribution ? <span>{attribution}</span> : null}
        {item.planned_date ? <span><CalendarBlank size={14} />{formatDate(item.planned_date)}</span> : null}
        {item.unit ? <span>{item.unit}</span> : null}
      </div>
    </article>
  );
}
