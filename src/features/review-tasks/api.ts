import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type DbCommentStatus = Database["public"]["Enums"]["review_comment_status"]; // pending | urged | resolved
export type DbCommenterRole = Database["public"]["Enums"]["review_comment_role"]; // expert | tech_lead

// UI 层使用的中文状态/类型，保持与既有页面文案一致
export type CommentStatus = "未处理" | "已处理" | "已敦促";
export type CommenterType = "专家" | "审阅人";

export interface ReviewComment {
  id: string;
  projectId: string;
  projectName: string;
  stage: number;
  content: string;
  commenter: string;
  commenterType: CommenterType;
  status: CommentStatus;
  createdAt: string; // 已格式化为 'YYYY-MM-DD HH:mm'
  urgedBy?: string | null;
  urgedAt?: string | null;
  resolvedBy?: string | null;
  resolvedAt?: string | null;
  resolutionNote?: string | null;
}

const STATUS_DB_TO_UI: Record<DbCommentStatus, CommentStatus> = {
  pending: "未处理",
  urged: "已敦促",
  resolved: "已处理",
};

const STATUS_UI_TO_DB: Record<CommentStatus, DbCommentStatus> = {
  未处理: "pending",
  已敦促: "urged",
  已处理: "resolved",
};

const ROLE_DB_TO_UI: Record<DbCommenterRole, CommenterType> = {
  expert: "专家",
  tech_lead: "审阅人",
};

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

type Row = Database["public"]["Tables"]["review_comments"]["Row"];

function rowToComment(r: Row): ReviewComment {
  return {
    id: r.id,
    projectId: r.project_id,
    projectName: r.project_name,
    stage: r.stage,
    content: r.content,
    commenter: r.commenter,
    commenterType: ROLE_DB_TO_UI[r.commenter_role],
    status: STATUS_DB_TO_UI[r.status],
    createdAt: formatDateTime(r.created_at),
    urgedBy: r.urged_by,
    urgedAt: r.urged_at,
    resolvedBy: r.resolved_by,
    resolvedAt: r.resolved_at,
    resolutionNote: r.resolution_note,
  };
}

export async function listReviewComments(): Promise<ReviewComment[]> {
  const { data, error } = await supabase
    .from("review_comments")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(rowToComment);
}

export async function listReviewCommentsByProject(projectId: string): Promise<ReviewComment[]> {
  const { data, error } = await supabase
    .from("review_comments")
    .select("*")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(rowToComment);
}

/** Manager 标记敦促 */
export async function urgeReviewComment(id: string, urgedBy: string): Promise<void> {
  const { error } = await supabase
    .from("review_comments")
    .update({
      status: "urged",
      urged_by: urgedBy,
      urged_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) throw error;
}

/** Author 标记已处理 */
export async function resolveReviewComment(
  id: string,
  resolvedBy: string,
  resolutionNote?: string
): Promise<void> {
  const { error } = await supabase
    .from("review_comments")
    .update({
      status: "resolved",
      resolved_by: resolvedBy,
      resolved_at: new Date().toISOString(),
      resolution_note: resolutionNote ?? null,
    })
    .eq("id", id);
  if (error) throw error;
}

export interface CreateReviewCommentInput {
  projectId: string;
  projectName: string;
  stage: number;
  content: string;
  commenter: string;
  commenterRole: "expert" | "tech-lead";
}

export async function createReviewComment(input: CreateReviewCommentInput): Promise<ReviewComment> {
  const dbRole: DbCommenterRole = input.commenterRole === "expert" ? "expert" : "tech_lead";
  const { data, error } = await supabase
    .from("review_comments")
    .insert({
      project_id: input.projectId,
      project_name: input.projectName,
      stage: input.stage,
      content: input.content,
      commenter: input.commenter,
      commenter_role: dbRole,
      status: "pending",
    })
    .select("*")
    .single();
  if (error) throw error;
  return rowToComment(data as Row);
}

export { STATUS_UI_TO_DB, STATUS_DB_TO_UI };
