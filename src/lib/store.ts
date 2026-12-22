import { qAll, qOne, qRun } from "./db";
import { ensureSeeded } from "./seed";
import { getPublication, publicUrl } from "./publication";
import type {
  Analysis,
  Blueprint,
  BuildEvent,
  ChatMessage,
  Feature,
  Job,
  JobKind,
  JobStatus,
  Project,
  ProjectEvent,
  ProjectState,
  ProjectSummary,
  QAReport,
  Question,
  Revision,
  RevisionMeta,
  RevisionSource,
  RevisionStatus,
  Stage,
  TargetRect,
  WorkItem,
  WorkItemSource,
  WorkItemStatus,
  WorkItemType,
} from "./types";
import { answerFilled, formatAnswer, newId, nowIso, parseJson } from "./utils";

/* ------------------------------------------------------------------ */
/* Row shapes & mappers                                                */
/* ------------------------------------------------------------------ */

interface ProjectRow {
  id: string;
  name: string;
  prompt: string;
  stage: Stage;
  accent: string;
  icon: string;
  is_sample: number;
  analysis: string | null;
  blueprint: string | null;
  plan_version: number;
  plan_approved_at: string | null;
  current_revision_id: string | null;
  created_at: string;
  updated_at: string;
}

function mapProject(r: ProjectRow): Project {
  return {
    id: r.id,
    name: r.name,
    prompt: r.prompt,
    stage: r.stage,
    accent: r.accent,
    icon: r.icon,
    isSample: !!r.is_sample,
    planVersion: r.plan_version,
    planApprovedAt: r.plan_approved_at,
    currentRevisionId: r.current_revision_id,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    analysis: parseJson<Analysis | null>(r.analysis, null),
    blueprint: parseJson<Blueprint | null>(r.blueprint, null),
  };
}

interface QuestionRow {
  id: string;
  project_id: string;
  key: string;
  category: string;
  question: string;
  why: string;
  type: Question["type"];
  options: string;
  placeholder: string | null;
  required: number;
  answer: string | null;
  status: Question["status"];
  sort: number;
}

function mapQuestion(r: QuestionRow): Question {
  return {
    id: r.id,
    projectId: r.project_id,
    key: r.key,
    category: r.category,
    question: r.question,
    why: r.why,
    type: r.type,
    options: parseJson<string[]>(r.options, []),
    placeholder: r.placeholder ?? undefined,
    required: !!r.required,
    answer: parseJson<string | string[] | null>(r.answer, null),
    status: r.status,
    sort: r.sort,
  };
}

interface FeatureRow {
  id: string;
  project_id: string;
  key: string | null;
  title: string;
  description: string;
  priority: Feature["priority"];
  acceptance: string;
  included: number;
  status: Feature["status"];
  sort: number;
}

function mapFeature(r: FeatureRow): Feature {
  return {
    id: r.id,
    key: r.key ?? undefined,
    title: r.title,
    description: r.description,
    priority: r.priority,
    acceptance: parseJson<string[]>(r.acceptance, []),
    included: !!r.included,
    status: r.status,
  };
}

interface RevisionRow {
  id: string;
  project_id: string;
  version: number;
  label: string;
  summary: string;
  html: string;
  status: RevisionStatus;
  source: RevisionSource;
  parent_revision_id: string | null;
  qa: string | null;
  created_at: string;
  updated_at: string;
}

const EMPTY_QA: QAReport = { status: "pending", score: 0, checks: [] };

function mapRevision(r: RevisionRow, withHtml = false): Revision | RevisionMeta {
  const meta: RevisionMeta = {
    id: r.id,
    projectId: r.project_id,
    version: r.version,
    label: r.label,
    summary: r.summary,
    status: r.status,
    source: r.source,
    parentRevisionId: r.parent_revision_id,
    qa: parseJson<QAReport>(r.qa, EMPTY_QA),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
  return withHtml ? { ...meta, html: r.html } : meta;
}

interface WorkItemRow {
  id: string;
  project_id: string;
  source: WorkItemSource;
  type: WorkItemType;
  title: string;
  description: string;
  target_selector: string | null;
  target_label: string | null;
  target_text: string | null;
  target_rect: string | null;
  severity: WorkItem["severity"];
  status: WorkItemStatus;
  revision_id: string | null;
  created_at: string;
  updated_at: string;
}

function mapWorkItem(r: WorkItemRow): WorkItem {
  return {
    id: r.id,
    projectId: r.project_id,
    source: r.source,
    type: r.type,
    title: r.title,
    description: r.description,
    targetSelector: r.target_selector,
    targetLabel: r.target_label,
    targetText: r.target_text,
    targetRect: parseJson<TargetRect | null>(r.target_rect, null),
    severity: r.severity,
    status: r.status,
    revisionId: r.revision_id,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

interface JobRow {
  id: string;
  project_id: string;
  revision_id: string;
  kind: JobKind;
  status: JobStatus;
  progress: number;
  step: string;
  events: string;
  error: string | null;
  created_at: string;
  updated_at: string;
}

function mapJob(r: JobRow): Job {
  return {
    id: r.id,
    projectId: r.project_id,
    revisionId: r.revision_id,
    kind: r.kind,
    status: r.status,
    progress: r.progress,
    step: r.step,
    events: parseJson<BuildEvent[]>(r.events, []),
    error: r.error,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

/* ------------------------------------------------------------------ */
/* Projects                                                            */
/* ------------------------------------------------------------------ */

export function listProjectSummaries(): ProjectSummary[] {
  ensureSeeded();
  const rows = qAll<ProjectRow>("SELECT * FROM projects ORDER BY updated_at DESC");
  return rows.map((row) => {
    const p = mapProject(row);
    const rev = p.currentRevisionId
      ? qOne<RevisionRow>("SELECT * FROM revisions WHERE id = ?", [p.currentRevisionId])
      : null;
    const revCount = qOne<{ c: number }>("SELECT COUNT(*) AS c FROM revisions WHERE project_id = ? AND status = 'ready'", [p.id]);
    const open = qOne<{ c: number }>("SELECT COUNT(*) AS c FROM work_items WHERE project_id = ? AND status IN ('open','in_progress')", [p.id]);
    const qa = rev ? parseJson<QAReport>(rev.qa, EMPTY_QA) : null;
    return {
      ...p,
      version: rev?.version ?? null,
      revisionCount: revCount?.c ?? 0,
      openItems: open?.c ?? 0,
      qaScore: qa?.score ?? null,
    };
  });
}

export function getProjectRow(id: string): ProjectRow | null {
  ensureSeeded();
  return qOne<ProjectRow>("SELECT * FROM projects WHERE id = ?", [id]);
}

export function getProject(id: string): Project | null {
  const row = getProjectRow(id);
  return row ? mapProject(row) : null;
}

export function createProject(params: { id?: string; name?: string; prompt: string; isSample?: boolean; accent?: string; icon?: string; stage?: Stage }): Project {
  ensureSeeded();
  const id = params.id ?? newId("prj");
  const now = nowIso();
  qRun(
    `INSERT INTO projects (id, name, prompt, stage, accent, icon, is_sample, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, params.name ?? "未命名应用", params.prompt, params.stage ?? "discover", params.accent ?? "#FF5B2B", params.icon ?? "sparkles", params.isSample ? 1 : 0, now, now],
  );
  return getProject(id)!;
}

export function updateProject(
  id: string,
  fields: Partial<{
    name: string;
    stage: Stage;
    accent: string;
    icon: string;
    analysis: Analysis | null;
    blueprint: Blueprint | null;
    planVersion: number;
    planApprovedAt: string | null;
    currentRevisionId: string | null;
  }>,
  touch = true,
): void {
  const mapping: Record<string, string> = {
    name: "name",
    stage: "stage",
    accent: "accent",
    icon: "icon",
    analysis: "analysis",
    blueprint: "blueprint",
    planVersion: "plan_version",
    planApprovedAt: "plan_approved_at",
    currentRevisionId: "current_revision_id",
  };
  const sets: string[] = [];
  const values: Array<string | number | null> = [];
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined) continue;
    sets.push(`${mapping[key]} = ?`);
    values.push(typeof value === "object" && value !== null ? JSON.stringify(value) : (value as string | number | null));
  }
  if (touch) {
    sets.push("updated_at = ?");
    values.push(nowIso());
  }
  if (!sets.length) return;
  values.push(id);
  qRun(`UPDATE projects SET ${sets.join(", ")} WHERE id = ?`, values);
}

export function deleteProject(id: string): void {
  qRun("DELETE FROM projects WHERE id = ?", [id]);
}

export function touchProject(id: string): void {
  qRun("UPDATE projects SET updated_at = ? WHERE id = ?", [nowIso(), id]);
}

/* ------------------------------------------------------------------ */
/* Questions & answers                                                 */
/* ------------------------------------------------------------------ */

export function getQuestions(projectId: string): Question[] {
  return qAll<QuestionRow>("SELECT * FROM questions WHERE project_id = ? ORDER BY sort ASC", [projectId]).map(mapQuestion);
}

export function replaceQuestions(
  projectId: string,
  items: Array<Pick<Question, "key" | "category" | "question" | "why" | "type" | "options" | "placeholder" | "required">>,
): Question[] {
  qRun("DELETE FROM questions WHERE project_id = ?", [projectId]);
  const now = nowIso();
  items.forEach((q, index) => {
    qRun(
      `INSERT INTO questions (id, project_id, key, category, question, why, type, options, placeholder, required, answer, status, sort, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 'pending', ?, ?, ?)`,
      [newId("q"), projectId, q.key, q.category, q.question, q.why, q.type, JSON.stringify(q.options), q.placeholder ?? null, q.required ? 1 : 0, index, now, now],
    );
  });
  return getQuestions(projectId);
}

function cleanAnswer(type: Question["type"], raw: unknown): string | string[] | null {
  if (type === "multi") {
    if (Array.isArray(raw)) {
      const arr = raw.map((v) => String(v).trim()).filter(Boolean);
      return arr.length ? arr : null;
    }
    if (typeof raw === "string") {
      const arr = raw.split(/[、,，\n]/).map((s) => s.trim()).filter(Boolean);
      return arr.length ? arr : null;
    }
    return null;
  }
  if (typeof raw === "string") {
    const v = raw.trim();
    return v ? v : null;
  }
  if (Array.isArray(raw)) return raw.length ? String(raw[0]) : null;
  return null;
}

/** Save (or clear) answers and keep the necessary-condition checklist in sync. */
export function saveAnswers(projectId: string, answers: Record<string, unknown>): Question[] {
  const questions = getQuestions(projectId);
  const now = nowIso();
  for (const q of questions) {
    if (!(q.key in answers)) continue;
    const cleaned = cleanAnswer(q.type, answers[q.key]);
    qRun("UPDATE questions SET answer = ?, status = ?, updated_at = ? WHERE id = ?", [
      cleaned === null ? null : JSON.stringify(cleaned),
      answerFilled(cleaned) ? "answered" : "pending",
      now,
      q.id,
    ]);
  }
  const updated = getQuestions(projectId);
  const project = getProjectRow(projectId);
  if (project?.analysis) {
    const analysis = parseJson<Analysis | null>(project.analysis, null);
    if (analysis) {
      const answerByKey = new Map(updated.map((q) => [q.key, q.answer]));
      analysis.conditions = analysis.conditions.map((c) => {
        if (!c.questionKey || !answerByKey.has(c.questionKey)) return c;
        const ans = answerByKey.get(c.questionKey);
        if (answerFilled(ans)) return { ...c, status: "known", value: formatAnswer(ans) };
        // An unanswered optional question keeps the working assumption visible.
        if (c.status === "assumption") return c;
        return { ...c, status: "missing", value: undefined };
      });
      updateProject(projectId, { analysis });
    }
  }
  return updated;
}

/* ------------------------------------------------------------------ */
/* Features                                                           */
/* ------------------------------------------------------------------ */

export function getFeatures(projectId: string): Feature[] {
  return qAll<FeatureRow>("SELECT * FROM features WHERE project_id = ? ORDER BY sort ASC", [projectId]).map(mapFeature);
}

export function replaceFeatures(projectId: string, features: Feature[]): Feature[] {
  qRun("DELETE FROM features WHERE project_id = ?", [projectId]);
  const now = nowIso();
  // Feature ids are a global primary key. Generated plans can legitimately contain
  // the same logical feature set as another project (for example two "reading"
  // projects), so never trust a supplied id to be free: keep it when available on
  // this project, otherwise allocate a fresh one.
  const taken = new Set(qAll<{ id: string }>("SELECT id FROM features").map((r) => r.id));
  features.forEach((f, index) => {
    let id = f.id && !taken.has(f.id) ? f.id : newId("feat");
    while (taken.has(id)) id = newId("feat");
    taken.add(id);
    qRun(
      `INSERT INTO features (id, project_id, key, title, description, priority, acceptance, included, status, sort, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, projectId, f.key ?? null, f.title, f.description, f.priority, JSON.stringify(f.acceptance ?? []), f.included ? 1 : 0, f.status ?? "planned", index, now, now],
    );
  });
  return getFeatures(projectId);
}

export function updateFeaturesMeta(projectId: string, features: Feature[]): Feature[] {
  const now = nowIso();
  for (const f of features) {
    qRun("UPDATE features SET title = ?, description = ?, priority = ?, acceptance = ?, included = ?, status = ?, updated_at = ? WHERE id = ? AND project_id = ?", [
      f.title,
      f.description,
      f.priority,
      JSON.stringify(f.acceptance ?? []),
      f.included ? 1 : 0,
      f.status,
      now,
      f.id,
      projectId,
    ]);
  }
  return getFeatures(projectId);
}

export function addFeature(projectId: string, input: Partial<Feature> & { title: string }): Feature[] {
  const existing = getFeatures(projectId);
  const f: Feature = {
    id: newId("feat"),
    title: input.title,
    description: input.description ?? "",
    priority: input.priority ?? "P1",
    acceptance: input.acceptance ?? [],
    included: input.included ?? true,
    status: input.status ?? "planned",
  };
  return replaceFeatures(projectId, [...existing, f]);
}

export function removeFeature(projectId: string, featureId: string): Feature[] {
  return replaceFeatures(
    projectId,
    getFeatures(projectId).filter((f) => f.id !== featureId),
  );
}

export function markFeaturesBuilt(projectId: string): void {
  const features = getFeatures(projectId);
  const now = nowIso();
  for (const f of features) {
    if (f.included) qRun("UPDATE features SET status = 'done', updated_at = ? WHERE id = ?", [now, f.id]);
  }
}

/* ------------------------------------------------------------------ */
/* Revisions                                                           */
/* ------------------------------------------------------------------ */

export function listRevisionMetas(projectId: string): RevisionMeta[] {
  return qAll<RevisionRow>("SELECT * FROM revisions WHERE project_id = ? ORDER BY version DESC", [projectId]).map((r) => mapRevision(r) as RevisionMeta);
}

export function getRevision(id: string): Revision | null {
  const row = qOne<RevisionRow>("SELECT * FROM revisions WHERE id = ?", [id]);
  return row ? (mapRevision(row, true) as Revision) : null;
}

export function nextRevisionVersion(projectId: string): number {
  const row = qOne<{ v: number | null }>("SELECT MAX(version) AS v FROM revisions WHERE project_id = ?", [projectId]);
  return (row?.v ?? 0) + 1;
}

export function createRevision(params: {
  id?: string;
  projectId: string;
  version?: number;
  label: string;
  summary: string;
  html?: string;
  status?: RevisionStatus;
  source: RevisionSource;
  parentRevisionId?: string | null;
  qa?: QAReport;
}): Revision {
  const id = params.id ?? newId("rev");
  const now = nowIso();
  qRun(
    `INSERT INTO revisions (id, project_id, version, label, summary, html, status, source, parent_revision_id, qa, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      params.projectId,
      params.version ?? nextRevisionVersion(params.projectId),
      params.label,
      params.summary,
      params.html ?? "",
      params.status ?? "building",
      params.source,
      params.parentRevisionId ?? null,
      JSON.stringify(params.qa ?? EMPTY_QA),
      now,
      now,
    ],
  );
  return getRevision(id)!;
}

export function updateRevision(
  id: string,
  fields: Partial<{ label: string; summary: string; html: string; status: RevisionStatus; qa: QAReport }>,
): void {
  const mapping: Record<string, string> = { label: "label", summary: "summary", html: "html", status: "status", qa: "qa" };
  const sets: string[] = [];
  const values: Array<string | number | null> = [];
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined) continue;
    sets.push(`${mapping[key]} = ?`);
    values.push(key === "qa" ? JSON.stringify(value) : (value as string | number | null));
  }
  if (!sets.length) return;
  sets.push("updated_at = ?");
  values.push(nowIso(), id);
  qRun(`UPDATE revisions SET ${sets.join(", ")} WHERE id = ?`, values);
}

export function deleteRevision(id: string): void {
  qRun("DELETE FROM revisions WHERE id = ?", [id]);
}

export function activateRevision(projectId: string, revisionId: string): Revision | null {
  const rev = getRevision(revisionId);
  if (!rev || rev.projectId !== projectId || rev.status !== "ready") return null;
  updateProject(projectId, { currentRevisionId: revisionId });
  return rev;
}

/* ------------------------------------------------------------------ */
/* Work items (annotations, bugs, feature requests)                    */
/* ------------------------------------------------------------------ */

export function listWorkItems(projectId: string): WorkItem[] {
  return qAll<WorkItemRow>("SELECT * FROM work_items WHERE project_id = ? ORDER BY created_at DESC", [projectId]).map(mapWorkItem);
}

export function getWorkItem(id: string): WorkItem | null {
  const row = qOne<WorkItemRow>("SELECT * FROM work_items WHERE id = ?", [id]);
  return row ? mapWorkItem(row) : null;
}

export function createWorkItem(params: {
  id?: string;
  projectId: string;
  source: WorkItemSource;
  type: WorkItemType;
  title: string;
  description?: string;
  targetSelector?: string | null;
  targetLabel?: string | null;
  targetText?: string | null;
  targetRect?: TargetRect | null;
  severity?: WorkItem["severity"];
  status?: WorkItemStatus;
  revisionId?: string | null;
}): WorkItem {
  const id = params.id ?? newId("wi");
  const now = nowIso();
  qRun(
    `INSERT INTO work_items (id, project_id, source, type, title, description, target_selector, target_label, target_text, target_rect, severity, status, revision_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      params.projectId,
      params.source,
      params.type,
      params.title,
      params.description ?? "",
      params.targetSelector ?? null,
      params.targetLabel ?? null,
      params.targetText ?? null,
      params.targetRect ? JSON.stringify(params.targetRect) : null,
      params.severity ?? "medium",
      params.status ?? "open",
      params.revisionId ?? null,
      now,
      now,
    ],
  );
  return getWorkItem(id)!;
}

export function updateWorkItem(
  id: string,
  fields: Partial<{ title: string; description: string; type: WorkItemType; severity: WorkItem["severity"]; status: WorkItemStatus; revisionId: string | null }>,
): WorkItem | null {
  const mapping: Record<string, string> = {
    title: "title",
    description: "description",
    type: "type",
    severity: "severity",
    status: "status",
    revisionId: "revision_id",
  };
  const sets: string[] = [];
  const values: Array<string | number | null> = [];
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined) continue;
    sets.push(`${mapping[key]} = ?`);
    values.push(value as string | null);
  }
  if (!sets.length) return getWorkItem(id);
  sets.push("updated_at = ?");
  values.push(nowIso(), id);
  qRun(`UPDATE work_items SET ${sets.join(", ")} WHERE id = ?`, values);
  return getWorkItem(id);
}

export function deleteWorkItem(id: string): void {
  qRun("DELETE FROM work_items WHERE id = ?", [id]);
}

/* ------------------------------------------------------------------ */
/* Build jobs                                                          */
/* ------------------------------------------------------------------ */

export function createJob(params: { projectId: string; revisionId: string; kind: JobKind }): Job {
  const id = newId("job");
  const now = nowIso();
  qRun(
    `INSERT INTO jobs (id, project_id, revision_id, kind, status, progress, step, events, error, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'queued', 0, '等待调度', '[]', NULL, ?, ?)`,
    [id, params.projectId, params.revisionId, params.kind, now, now],
  );
  return getJob(id)!;
}

export function getJob(id: string): Job | null {
  const row = qOne<JobRow>("SELECT * FROM jobs WHERE id = ?", [id]);
  return row ? mapJob(row) : null;
}

export function updateJob(
  id: string,
  fields: Partial<{ status: JobStatus; progress: number; step: string; events: BuildEvent[]; error: string | null }>,
): void {
  const sets: string[] = [];
  const values: Array<string | number | null> = [];
  if (fields.status !== undefined) {
    sets.push("status = ?");
    values.push(fields.status);
  }
  if (fields.progress !== undefined) {
    sets.push("progress = ?");
    values.push(fields.progress);
  }
  if (fields.step !== undefined) {
    sets.push("step = ?");
    values.push(fields.step);
  }
  if (fields.events !== undefined) {
    sets.push("events = ?");
    values.push(JSON.stringify(fields.events));
  }
  if (fields.error !== undefined) {
    sets.push("error = ?");
    values.push(fields.error);
  }
  sets.push("updated_at = ?");
  values.push(nowIso(), id);
  qRun(`UPDATE jobs SET ${sets.join(", ")} WHERE id = ?`, values);
}

export function getActiveJob(projectId: string): Job | null {
  const row = qOne<JobRow>("SELECT * FROM jobs WHERE project_id = ? AND status IN ('queued','running') ORDER BY created_at DESC LIMIT 1", [projectId]);
  return row ? mapJob(row) : null;
}

export function getLatestJob(projectId: string): Job | null {
  const row = qOne<JobRow>("SELECT * FROM jobs WHERE project_id = ? ORDER BY created_at DESC LIMIT 1", [projectId]);
  return row ? mapJob(row) : null;
}

/* ------------------------------------------------------------------ */
/* Chat, events, app state, settings                                   */
/* ------------------------------------------------------------------ */

export function addMessage(projectId: string, role: "user" | "assistant", content: string): ChatMessage {
  const msg: ChatMessage = { id: newId("msg"), role, content, createdAt: nowIso() };
  qRun("INSERT INTO messages (id, project_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)", [msg.id, projectId, role, content, msg.createdAt]);
  return msg;
}

export function listMessages(projectId: string): ChatMessage[] {
  return qAll<{ id: string; role: "user" | "assistant"; content: string; created_at: string }>(
    "SELECT * FROM messages WHERE project_id = ? ORDER BY created_at ASC",
    [projectId],
  ).map((r) => ({ id: r.id, role: r.role, content: r.content, createdAt: r.created_at }));
}

export function addEvent(projectId: string, type: string, title: string, detail?: string): void {
  qRun("INSERT INTO events (id, project_id, type, title, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)", [newId("ev"), projectId, type, title, detail ?? null, nowIso()]);
}

export function listEvents(projectId: string, limit = 80): ProjectEvent[] {
  return qAll<{ id: string; type: string; title: string; detail: string | null; created_at: string }>(
    "SELECT * FROM events WHERE project_id = ? ORDER BY created_at DESC LIMIT ?",
    [projectId, limit],
  ).map((r) => ({ id: r.id, type: r.type, title: r.title, detail: r.detail, createdAt: r.created_at }));
}

export function getAppState(projectId: string): { state: Record<string, string>; updatedAt: string | null } {
  const row = qOne<{ state: string; updated_at: string }>("SELECT state, updated_at FROM app_states WHERE project_id = ?", [projectId]);
  return { state: parseJson<Record<string, string>>(row?.state, {}), updatedAt: row?.updated_at ?? null };
}

export function setAppState(projectId: string, state: Record<string, string>): string {
  const now = nowIso();
  qRun(
    `INSERT INTO app_states (project_id, state, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(project_id) DO UPDATE SET state = excluded.state, updated_at = excluded.updated_at`,
    [projectId, JSON.stringify(state), now],
  );
  return now;
}

export function getSetting(key: string): string | null {
  const row = qOne<{ value: string }>("SELECT value FROM settings WHERE key = ?", [key]);
  return row?.value ?? null;
}

export function setSetting(key: string, value: string): void {
  qRun("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", [key, value]);
}

export function getProjectState(id: string): ProjectState | null {
  const row = getProjectRow(id);
  if (!row) return null;
  const project = mapProject(row);
  const app = getAppState(id);
  const publication = getPublication(id);
  return {
    project,
    analysis: parseJson<Analysis | null>(row.analysis, null),
    questions: getQuestions(id),
    blueprint: parseJson<Blueprint | null>(row.blueprint, null),
    features: getFeatures(id),
    messages: listMessages(id),
    revisions: listRevisionMetas(id),
    items: listWorkItems(id),
    events: listEvents(id),
    activeJob: getActiveJob(id),
    appDataUpdatedAt: app.updatedAt,
    publication: publication ? { ...publication, url: publicUrl(publication.host) } : null,
  };
}
