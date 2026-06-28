import { supabase } from "@/integrations/supabase/client";

export type MethodStatus =
  | "in_progress"
  | "pending"
  | "not_started"
  | "completed"
  | "archived";

export interface Batch {
  id: string;
  name: string;
  is_current: boolean;
}

export interface Method {
  id: string;
  name: string;
  project_id: string;
  project_name: string;
  lead_author: string;
  batch_id: string;
  current_stage: number;
  status: MethodStatus;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface MethodWithBatch extends Method {
  batch: Batch;
}

export async function listBatches(): Promise<Batch[]> {
  const { data, error } = await supabase
    .from("batches")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data as Batch[];
}

export async function listMethods(): Promise<MethodWithBatch[]> {
  const { data, error } = await supabase
    .from("methods")
    .select("*, batch:batches(*)")
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return data as unknown as MethodWithBatch[];
}

export interface CreateMethodInput {
  name: string;
  project_id: string;
  project_name: string;
  lead_author: string;
  batch_id: string;
}

export async function createMethod(input: CreateMethodInput) {
  const { data, error } = await supabase
    .from("methods")
    .insert({ ...input, current_stage: 1, status: "not_started" })
    .select()
    .single();
  if (error) throw error;
  return data as Method;
}

export async function archiveMethod(id: string) {
  const { error } = await supabase
    .from("methods")
    .update({ status: "archived", archived_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export async function unarchiveMethod(id: string, restoreStatus: MethodStatus = "in_progress") {
  const { error } = await supabase
    .from("methods")
    .update({ status: restoreStatus, archived_at: null })
    .eq("id", id);
  if (error) throw error;
}

// 状态优先级排序：进行中 > 待处理 > 未开始 > 已完成 > 已归档
const STATUS_PRIORITY: Record<MethodStatus, number> = {
  in_progress: 0,
  pending: 1,
  not_started: 2,
  completed: 3,
  archived: 4,
};

export function sortMethods(methods: MethodWithBatch[]): MethodWithBatch[] {
  return [...methods].sort((a, b) => {
    const p = STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
    if (p !== 0) return p;
    return b.updated_at.localeCompare(a.updated_at);
  });
}

export const STATUS_LABEL: Record<MethodStatus, string> = {
  in_progress: "进行中",
  pending: "待处理",
  not_started: "未开始",
  completed: "已完成",
  archived: "已归档",
};
