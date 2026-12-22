/** Shared domain types. Kept dependency-free so both server and client can import them. */

export type Stage = "discover" | "blueprint" | "building" | "showcase";
export type ProviderId = "demo" | "harness" | "openai" | "anthropic";

export interface Project {
  id: string;
  name: string;
  prompt: string;
  stage: Stage;
  accent: string;
  icon: string;
  isSample: boolean;
  planVersion: number;
  planApprovedAt: string | null;
  currentRevisionId: string | null;
  createdAt: string;
  updatedAt: string;
  analysis?: Analysis | null;
  blueprint?: Blueprint | null;
}

export interface AnalysisTask {
  title: string;
  description: string;
  output?: string;
}

export interface NecessaryCondition {
  key: string;
  label: string;
  why: string;
  status: "known" | "missing" | "assumption";
  value?: string;
  questionKey?: string;
}

export type RequirementVerdict = "reasonable" | "needs_adjustment" | "risky";

export interface RequirementReviewItem {
  requirement: string;
  verdict: RequirementVerdict;
  reason: string;
  suggestion?: string;
}

export interface RequirementReview {
  summary: string;
  verdict: RequirementVerdict;
  principles: string[];
  items: RequirementReviewItem[];
  alternatives: string[];
  reviewedAt: string;
}

export interface Analysis {
  appName: string;
  tagline: string;
  summary: string;
  goal: string;
  targetUsers: string;
  tasks: AnalysisTask[];
  conditions: NecessaryCondition[];
  assumptions: string[];
  /** Professional critique of the functional requirement list, produced after planning. */
  expertReview?: RequirementReview | null;
}

export type QuestionType = "single" | "multi" | "text";

export interface Question {
  id: string;
  projectId: string;
  key: string;
  category: string;
  question: string;
  why: string;
  type: QuestionType;
  options: string[];
  placeholder?: string;
  required: boolean;
  answer: string | string[] | null;
  status: "pending" | "answered";
  sort: number;
}

export interface PaletteColor {
  name: string;
  hex: string;
  role: string;
}

export interface DesignDirection {
  mood: string;
  palette: PaletteColor[];
  typography: string;
  layout: string;
  signature: string;
  /** Internal hint used by the offline demo engine to reproduce the chosen palette. */
  styleKey?: string;
}

export type ProtoBlockType =
  | "sidebar"
  | "topbar"
  | "stats"
  | "board"
  | "list"
  | "calendar"
  | "chart"
  | "form"
  | "cards"
  | "hero"
  | "checkout"
  | "table"
  | "matrix"
  | "budget"
  | "ticket"
  | "timeline";

export interface ProtoBlock {
  type: ProtoBlockType | string;
  label: string;
  hint?: string;
  span?: "full" | "half" | "third";
}

export interface BlueprintScreen {
  id: string;
  name: string;
  purpose: string;
  layout: string;
  blocks: ProtoBlock[];
}

export interface UserFlow {
  title: string;
  steps: string[];
}

export interface Blueprint {
  appName: string;
  tagline: string;
  concept: string;
  design: DesignDirection;
  screens: BlueprintScreen[];
  flows: UserFlow[];
}

export type Priority = "P0" | "P1" | "P2";

export interface Feature {
  id: string;
  key?: string;
  title: string;
  description: string;
  priority: Priority;
  acceptance: string[];
  included: boolean;
  status: "planned" | "done" | "deferred";
}

export interface QACheck {
  id: string;
  label: string;
  status: "pass" | "warn" | "fail";
  detail: string;
  source: "static" | "runtime";
}

export interface QAReport {
  status: "pending" | "passed" | "warning" | "failed";
  score: number;
  checks: QACheck[];
  stats?: {
    sizeKb: number;
    lines: number;
    controls: number;
    features: number;
  };
  runtime?: {
    at: string;
    errors: string[];
    metrics: {
      interactive: number;
      textLength: number;
      title: string;
    };
  };
}

export type RevisionStatus = "building" | "ready" | "failed";
export type RevisionSource = "initial" | "iteration" | "inline";

export interface RevisionMeta {
  id: string;
  projectId: string;
  version: number;
  label: string;
  summary: string;
  status: RevisionStatus;
  source: RevisionSource;
  parentRevisionId: string | null;
  qa: QAReport;
  createdAt: string;
  updatedAt: string;
}

export interface Revision extends RevisionMeta {
  html: string;
}

export type WorkItemType = "change" | "bug" | "feature";
export type WorkItemStatus = "open" | "in_progress" | "resolved" | "closed";
export type WorkItemSource = "annotation" | "inline_edit" | "manual" | "qa";

export interface TargetRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface WorkItem {
  id: string;
  projectId: string;
  source: WorkItemSource;
  type: WorkItemType;
  title: string;
  description: string;
  targetSelector: string | null;
  targetLabel: string | null;
  targetText: string | null;
  targetRect: TargetRect | null;
  severity: "low" | "medium" | "high";
  status: WorkItemStatus;
  revisionId: string | null;
  createdAt: string;
  updatedAt: string;
}

export type JobKind = "initial" | "iteration" | "inline";
export type JobStatus = "queued" | "running" | "done" | "failed";

export interface BuildEvent {
  at: string;
  level: "info" | "success" | "warn" | "error" | "step";
  text: string;
}

export interface Job {
  id: string;
  projectId: string;
  revisionId: string;
  kind: JobKind;
  status: JobStatus;
  progress: number;
  step: string;
  events: BuildEvent[];
  error: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

export interface ProjectEvent {
  id: string;
  type: string;
  title: string;
  detail: string | null;
  createdAt: string;
}

export interface SettingsInfo {
  provider: ProviderId;
  baseUrl: string;
  model: string;
  hasKey: boolean;
  maskedKey: string;
  source: "database" | "env" | "default";
  engineName: string;
  /** Harness bridge reachability, when the Harness provider is selected. */
  bridgeOnline?: boolean;
  bridgeDetail?: string;
}

export interface ProjectSummary extends Project {
  version: number | null;
  revisionCount: number;
  openItems: number;
  qaScore: number | null;
}

export type PublicationStatus = "pending" | "active" | "error";

export interface Publication {
  projectId: string;
  slug: string;
  host: string;
  status: PublicationStatus;
  provider: "aliyun";
  recordId: string | null;
  target: string | null;
  lastError: string | null;
  publishedAt: string | null;
  updatedAt: string;
  /** Computed public URL (https://<host>); present in API responses. */
  url?: string;
  /** RR label used in Aliyun DNS (e.g. ab12cd34ef-demo); present in API responses. */
  rr?: string;
}

export interface ProjectState {
  project: Project;
  analysis: Analysis | null;
  questions: Question[];
  blueprint: Blueprint | null;
  features: Feature[];
  messages: ChatMessage[];
  revisions: RevisionMeta[];
  items: WorkItem[];
  events: ProjectEvent[];
  activeJob: Job | null;
  appDataUpdatedAt: string | null;
  publication: Publication | null;
}

export interface InlineEditOp {
  selector: string;
  label: string;
  before: string;
  after: string;
}

export interface RuntimeTarget {
  selector: string;
  label: string;
  tag: string;
  text: string;
  rect: TargetRect;
}
