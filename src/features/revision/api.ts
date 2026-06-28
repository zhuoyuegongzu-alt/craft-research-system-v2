import { supabase } from "@/integrations/supabase/client";

export const REVISION_BUCKET = "revisions";

// ─── 工法正文（多版本）──────────────────────────────────────────
export type RMStatus = "empty" | "uploaded" | "editing" | "completed";

export const RM_STATUS_LABEL: Record<RMStatus, string> = {
  empty: "未上传",
  uploaded: "已上传",
  editing: "修改中",
  completed: "已完成",
};

export const RM_STATUS_STYLE: Record<RMStatus, string> = {
  empty: "bg-gray-100 text-gray-600 border-gray-200",
  uploaded: "bg-blue-50 text-blue-700 border-blue-200",
  editing: "bg-orange-50 text-orange-700 border-orange-200",
  completed: "bg-green-50 text-green-700 border-green-200",
};

export interface RevisionMethodVersion {
  id: string;
  label: string; // V1, V2, ...
  file_name: string;
  file_path: string;
  file_size?: number | null;
  mime_type?: string | null;
  uploader: string;
  uploader_role: string;
  uploaded_at: string;
}

export interface RevisionMethod {
  id: string;
  project_id: string;
  project_name: string;
  status: RMStatus;
  versions: RevisionMethodVersion[];
  current_version: number;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

function normalizeMethod(row: any): RevisionMethod {
  const versions = Array.isArray(row.versions) ? row.versions : [];
  return { ...row, versions } as RevisionMethod;
}

export async function getMethodByProject(
  projectId: string,
): Promise<RevisionMethod | null> {
  const { data, error } = await supabase
    .from("revision_methods")
    .select("*")
    .eq("project_id", projectId)
    .maybeSingle();
  if (error) throw error;
  return data ? normalizeMethod(data) : null;
}

export async function uploadMethodVersion(input: {
  project_id: string;
  project_name: string;
  file: File;
  uploader: string;
  uploader_role: string;
}): Promise<RevisionMethod> {
  const existing = await getMethodByProject(input.project_id);
  const nextNum = (existing?.versions.length ?? 0) + 1;
  const ext = input.file.name.split(".").pop() || "bin";
  const path = `${input.project_id}/method/V${nextNum}-${Date.now()}.${ext}`;

  const { error: upErr } = await supabase.storage
    .from(REVISION_BUCKET)
    .upload(path, input.file, { cacheControl: "3600", upsert: false });
  if (upErr) throw upErr;

  const newVersion: RevisionMethodVersion = {
    id: `v${nextNum}-${Date.now()}`,
    label: `V${nextNum}`,
    file_name: input.file.name,
    file_path: path,
    file_size: input.file.size,
    mime_type: input.file.type || null,
    uploader: input.uploader,
    uploader_role: input.uploader_role,
    uploaded_at: new Date().toISOString(),
  };

  const versions = [...(existing?.versions ?? []), newVersion];
  // 上传新版本视为「修改中」，除非显式标记完成
  const status: RMStatus = "editing";

  const { data, error } = await supabase
    .from("revision_methods")
    .upsert(
      {
        project_id: input.project_id,
        project_name: input.project_name,
        status,
        versions: versions as unknown as any,
        current_version: nextNum,
        updated_by: input.uploader,
      },
      { onConflict: "project_id" },
    )
    .select()
    .single();
  if (error) throw error;
  return normalizeMethod(data);
}

export async function markMethodCompleted(
  projectId: string,
  updatedBy: string,
): Promise<RevisionMethod> {
  const { data, error } = await supabase
    .from("revision_methods")
    .update({ status: "completed", updated_by: updatedBy })
    .eq("project_id", projectId)
    .select()
    .single();
  if (error) throw error;
  return normalizeMethod(data);
}

export function getRevisionFileUrl(path: string): string | null {
  const { data } = supabase.storage.from(REVISION_BUCKET).getPublicUrl(path);
  return data?.publicUrl ?? null;
}

// ─── 照片（单版本覆盖）──────────────────────────────────────────
export type RPStatus = "empty" | "reuse_stage2" | "updated";

export const RP_STATUS_LABEL: Record<RPStatus, string> = {
  empty: "未上传",
  reuse_stage2: "沿用阶段2",
  updated: "已更新",
};

export const RP_STATUS_STYLE: Record<RPStatus, string> = {
  empty: "bg-gray-100 text-gray-600 border-gray-200",
  reuse_stage2: "bg-blue-50 text-blue-700 border-blue-200",
  updated: "bg-green-50 text-green-700 border-green-200",
};

export interface RevisionPhoto {
  id: string;
  project_id: string;
  project_name: string;
  status: RPStatus;
  file_name: string | null;
  file_path: string | null;
  file_size: number | null;
  mime_type: string | null;
  uploader: string | null;
  uploaded_at: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export async function getPhotoByProject(
  projectId: string,
): Promise<RevisionPhoto | null> {
  const { data, error } = await supabase
    .from("revision_photos")
    .select("*")
    .eq("project_id", projectId)
    .maybeSingle();
  if (error) throw error;
  return (data as RevisionPhoto | null) ?? null;
}

export async function uploadRevisionPhoto(input: {
  project_id: string;
  project_name: string;
  file: File;
  uploader: string;
}): Promise<RevisionPhoto> {
  const existing = await getPhotoByProject(input.project_id);
  // remove old file (overwrite semantics)
  if (existing?.file_path) {
    await supabase.storage.from(REVISION_BUCKET).remove([existing.file_path]);
  }
  const ext = input.file.name.split(".").pop() || "jpg";
  const path = `${input.project_id}/photo/${Date.now()}.${ext}`;
  const { error: upErr } = await supabase.storage
    .from(REVISION_BUCKET)
    .upload(path, input.file, { cacheControl: "3600", upsert: true });
  if (upErr) throw upErr;

  const { data, error } = await supabase
    .from("revision_photos")
    .upsert(
      {
        project_id: input.project_id,
        project_name: input.project_name,
        status: "updated" as RPStatus,
        file_name: input.file.name,
        file_path: path,
        file_size: input.file.size,
        mime_type: input.file.type || null,
        uploader: input.uploader,
        uploaded_at: new Date().toISOString(),
        updated_by: input.uploader,
      },
      { onConflict: "project_id" },
    )
    .select()
    .single();
  if (error) throw error;
  return data as RevisionPhoto;
}

export async function markPhotoReuseStage2(input: {
  project_id: string;
  project_name: string;
  updated_by: string;
}): Promise<RevisionPhoto> {
  const { data, error } = await supabase
    .from("revision_photos")
    .upsert(
      {
        project_id: input.project_id,
        project_name: input.project_name,
        status: "reuse_stage2" as RPStatus,
        updated_by: input.updated_by,
      },
      { onConflict: "project_id" },
    )
    .select()
    .single();
  if (error) throw error;
  return data as RevisionPhoto;
}

// ─── 申报书（条件提交）──────────────────────────────────────────
export type RAResubmit = "unconfirmed" | "need_resubmit" | "reuse_original";

export const RA_RESUBMIT_LABEL: Record<RAResubmit, string> = {
  unconfirmed: "未确认",
  need_resubmit: "需更新",
  reuse_original: "已确认（沿用原版本）",
};

export const RA_RESUBMIT_STYLE: Record<RAResubmit, string> = {
  unconfirmed: "bg-gray-100 text-gray-600 border-gray-200",
  need_resubmit: "bg-orange-50 text-orange-700 border-orange-200",
  reuse_original: "bg-green-50 text-green-700 border-green-200",
};

export interface RevisionApplication {
  id: string;
  project_id: string;
  project_name: string;
  need_resubmit: RAResubmit;
  confirmed_by: string | null;
  confirmed_at: string | null;
  file_name: string | null;
  file_path: string | null;
  file_size: number | null;
  mime_type: string | null;
  uploader: string | null;
  uploaded_at: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export async function getApplicationByProject(
  projectId: string,
): Promise<RevisionApplication | null> {
  const { data, error } = await supabase
    .from("revision_applications")
    .select("*")
    .eq("project_id", projectId)
    .maybeSingle();
  if (error) throw error;
  return (data as RevisionApplication | null) ?? null;
}

export async function setApplicationResubmit(input: {
  project_id: string;
  project_name: string;
  need_resubmit: RAResubmit;
  confirmed_by: string;
}): Promise<RevisionApplication> {
  const isConfirmed = input.need_resubmit !== "unconfirmed";
  const { data, error } = await supabase
    .from("revision_applications")
    .upsert(
      {
        project_id: input.project_id,
        project_name: input.project_name,
        need_resubmit: input.need_resubmit,
        confirmed_by: isConfirmed ? input.confirmed_by : null,
        confirmed_at: isConfirmed ? new Date().toISOString() : null,
        updated_by: input.confirmed_by,
      },
      { onConflict: "project_id" },
    )
    .select()
    .single();
  if (error) throw error;
  return data as RevisionApplication;
}

export async function uploadRevisionApplication(input: {
  project_id: string;
  project_name: string;
  file: File;
  uploader: string;
}): Promise<RevisionApplication> {
  const existing = await getApplicationByProject(input.project_id);
  if (existing?.file_path) {
    await supabase.storage.from(REVISION_BUCKET).remove([existing.file_path]);
  }
  const ext = input.file.name.split(".").pop() || "pdf";
  const path = `${input.project_id}/application/${Date.now()}.${ext}`;
  const { error: upErr } = await supabase.storage
    .from(REVISION_BUCKET)
    .upload(path, input.file, { cacheControl: "3600", upsert: true });
  if (upErr) throw upErr;

  const { data, error } = await supabase
    .from("revision_applications")
    .upsert(
      {
        project_id: input.project_id,
        project_name: input.project_name,
        need_resubmit: "need_resubmit" as RAResubmit,
        file_name: input.file.name,
        file_path: path,
        file_size: input.file.size,
        mime_type: input.file.type || null,
        uploader: input.uploader,
        uploaded_at: new Date().toISOString(),
        updated_by: input.uploader,
      },
      { onConflict: "project_id" },
    )
    .select()
    .single();
  if (error) throw error;
  return data as RevisionApplication;
}

// ─── 阶段5 完成判断 ─────────────────────────────────────────────
export interface Stage5Snapshot {
  method: RevisionMethod | null;
  photo: RevisionPhoto | null;
  application: RevisionApplication | null;
}

export async function loadStage5(projectId: string): Promise<Stage5Snapshot> {
  const [method, photo, application] = await Promise.all([
    getMethodByProject(projectId),
    getPhotoByProject(projectId),
    getApplicationByProject(projectId),
  ]);
  return { method, photo, application };
}

export function isStage5Completed(s: Stage5Snapshot): boolean {
  const methodOk = s.method?.status === "completed";
  const photoOk =
    s.photo?.status === "updated" || s.photo?.status === "reuse_stage2";
  const applicationOk =
    s.application?.need_resubmit === "reuse_original" ||
    (s.application?.need_resubmit === "need_resubmit" && !!s.application?.file_path);
  return methodOk && photoOk && applicationOk;
}
