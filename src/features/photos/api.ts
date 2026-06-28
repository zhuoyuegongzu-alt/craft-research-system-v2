import { supabase } from "@/integrations/supabase/client";

export type PhotoStatus = "empty" | "uploaded" | "pending" | "approved" | "rejected";

export const PHOTO_STATUS_LABEL: Record<PhotoStatus, string> = {
  empty: "未上传",
  uploaded: "已上传",
  pending: "待审核",
  approved: "已通过",
  rejected: "退回修改",
};

export const PHOTO_STATUS_STYLE: Record<PhotoStatus, string> = {
  empty: "bg-gray-100 text-gray-600 border-gray-200",
  uploaded: "bg-blue-50 text-blue-700 border-blue-200",
  pending: "bg-orange-50 text-orange-700 border-orange-200",
  approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  rejected: "bg-amber-50 text-amber-700 border-amber-200",
};

export interface PhotoFile {
  id: string;
  submission_id: string;
  file_name: string;
  file_path: string;
  file_size: number | null;
  mime_type: string | null;
  uploaded_at: string;
}

export interface PhotoSubmission {
  id: string;
  project_id: string;
  status: PhotoStatus;
  uploader: string | null;
  uploaded_at: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
  reviewed_by: string | null;
  reject_reason: string | null;
  files: PhotoFile[];
}

const BUCKET = "photos";

export function getPhotoUrl(path: string): string | null {
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  return data?.publicUrl ?? null;
}

export async function loadSubmission(projectId: string): Promise<PhotoSubmission> {
  // 1) 查/建 submission
  const { data: existing, error: e1 } = await supabase
    .from("photo_submissions")
    .select("*")
    .eq("project_id", projectId)
    .maybeSingle();
  if (e1) throw e1;

  let row = existing;
  if (!row) {
    const { data: created, error: e2 } = await supabase
      .from("photo_submissions")
      .insert({ project_id: projectId, status: "empty" })
      .select("*")
      .single();
    if (e2) throw e2;
    row = created;
  }

  // 2) 查 files
  const { data: files, error: e3 } = await supabase
    .from("photo_files")
    .select("*")
    .eq("submission_id", row.id)
    .order("uploaded_at", { ascending: true });
  if (e3) throw e3;

  return { ...(row as any), files: (files ?? []) as PhotoFile[] };
}

export async function uploadPhoto(
  projectId: string,
  submissionId: string,
  file: File,
  uploader: string,
): Promise<PhotoFile> {
  const ext = file.name.split(".").pop() || "jpg";
  const path = `${projectId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, file, {
    cacheControl: "3600",
    upsert: false,
  });
  if (upErr) throw upErr;

  const { data: row, error: insErr } = await supabase
    .from("photo_files")
    .insert({
      submission_id: submissionId,
      file_name: file.name,
      file_path: path,
      file_size: file.size,
      mime_type: file.type || "image/jpeg",
    })
    .select("*")
    .single();
  if (insErr) throw insErr;

  // 同步 submission 状态
  await supabase
    .from("photo_submissions")
    .update({
      status: "uploaded",
      uploader,
      uploaded_at: new Date().toISOString(),
      // 重新上传时清掉退回原因
      reject_reason: null,
    })
    .eq("id", submissionId);

  return row as PhotoFile;
}

export async function deletePhoto(file: PhotoFile): Promise<void> {
  await supabase.storage.from(BUCKET).remove([file.file_path]);
  const { error } = await supabase.from("photo_files").delete().eq("id", file.id);
  if (error) throw error;
}

export async function submitForReview(submissionId: string): Promise<void> {
  const { error } = await supabase
    .from("photo_submissions")
    .update({
      status: "pending",
      submitted_at: new Date().toISOString(),
    })
    .eq("id", submissionId);
  if (error) throw error;
}

export async function approveSubmission(
  submissionId: string,
  reviewer: string,
): Promise<void> {
  const { error } = await supabase
    .from("photo_submissions")
    .update({
      status: "approved",
      reviewed_at: new Date().toISOString(),
      reviewed_by: reviewer,
      reject_reason: null,
    })
    .eq("id", submissionId);
  if (error) throw error;
}

export async function rejectSubmission(
  submissionId: string,
  reviewer: string,
  reason: string,
): Promise<void> {
  const { error } = await supabase
    .from("photo_submissions")
    .update({
      status: "rejected",
      reviewed_at: new Date().toISOString(),
      reviewed_by: reviewer,
      reject_reason: reason,
    })
    .eq("id", submissionId);
  if (error) throw error;
}
