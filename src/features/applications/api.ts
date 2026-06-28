import { supabase } from "@/integrations/supabase/client";

export type ApplicationStatus = "empty" | "submitted" | "approved" | "rejected";

export const APPLICATION_STATUS_LABEL: Record<ApplicationStatus, string> = {
  empty: "未上传",
  submitted: "已提交",
  approved: "已通过",
  rejected: "已退回",
};

export const APPLICATION_STATUS_STYLE: Record<ApplicationStatus, string> = {
  empty: "bg-gray-100 text-gray-600 border-gray-200",
  submitted: "bg-blue-50 text-blue-700 border-blue-200",
  approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  rejected: "bg-amber-50 text-amber-700 border-amber-200",
};

export interface ApplicationSubmission {
  id: string;
  project_id: string;
  status: ApplicationStatus;
  file_name: string | null;
  file_path: string | null;
  file_size: number | null;
  mime_type: string | null;
  uploader: string | null;
  uploaded_at: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
  reviewed_by: string | null;
  reject_reason: string | null;
}

// 复用 templates bucket，按 application/{projectId}/ 目录隔离
const BUCKET = "templates";

export function getApplicationFileUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  return data?.publicUrl ?? null;
}

export async function loadApplicationSubmission(
  projectId: string,
): Promise<ApplicationSubmission> {
  const { data: existing, error: e1 } = await supabase
    .from("application_submissions")
    .select("*")
    .eq("project_id", projectId)
    .maybeSingle();
  if (e1) throw e1;

  if (existing) return existing as ApplicationSubmission;

  const { data: created, error: e2 } = await supabase
    .from("application_submissions")
    .insert({ project_id: projectId, status: "empty" })
    .select("*")
    .single();
  if (e2) throw e2;
  return created as ApplicationSubmission;
}

export async function uploadApplicationFile(
  projectId: string,
  submissionId: string,
  file: File,
  uploader: string,
  options?: { autoSubmit?: boolean; uploaderRole?: string },
): Promise<ApplicationSubmission> {
  const ext = file.name.split(".").pop() || "bin";
  const path = `application/${projectId}/${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}.${ext}`;
  const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, file, {
    cacheControl: "3600",
    upsert: false,
  });
  if (upErr) throw upErr;

  const now = new Date().toISOString();
  const uploaderName = options?.uploaderRole
    ? `${uploader}（${options.uploaderRole}）`
    : uploader;

  const patch = {
    file_name: file.name,
    file_path: path,
    file_size: file.size,
    mime_type: file.type || "application/octet-stream",
    uploader: uploaderName,
    uploaded_at: now,
    reject_reason: null,
    reviewed_at: null,
    reviewed_by: null,
    ...(options?.autoSubmit
      ? { status: "submitted" as const, submitted_at: now }
      : {}),
  };

  const { data, error } = await supabase
    .from("application_submissions")
    .update(patch)
    .eq("id", submissionId)
    .select("*")
    .single();
  if (error) throw error;
  return data as ApplicationSubmission;
}

export async function submitApplication(submissionId: string): Promise<void> {
  const { error } = await supabase
    .from("application_submissions")
    .update({
      status: "submitted",
      submitted_at: new Date().toISOString(),
    })
    .eq("id", submissionId);
  if (error) throw error;
}

export async function approveApplication(
  submissionId: string,
  reviewer: string,
): Promise<void> {
  const { error } = await supabase
    .from("application_submissions")
    .update({
      status: "approved",
      reviewed_at: new Date().toISOString(),
      reviewed_by: reviewer,
      reject_reason: null,
    })
    .eq("id", submissionId);
  if (error) throw error;
}

export async function rejectApplication(
  submissionId: string,
  reviewer: string,
  reason: string,
): Promise<void> {
  const { error } = await supabase
    .from("application_submissions")
    .update({
      status: "rejected",
      reviewed_at: new Date().toISOString(),
      reviewed_by: reviewer,
      reject_reason: reason,
    })
    .eq("id", submissionId);
  if (error) throw error;
}
