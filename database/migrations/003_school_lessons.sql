-- 学校工作：一节课（或一次备课任务）的完整生命周期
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
