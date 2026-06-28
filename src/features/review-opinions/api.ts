import { supabase } from "@/integrations/supabase/client";

export type ReviewOpinionStage = "draft" | "final";
export type ReviewOpinionStatus = "pending" | "approved";
export type ReviewOpinionUploaderRole = "author" | "manager" | "tech-lead" | "expert";

type DbUploaderRole = "author" | "manager" | "tech-lead" | "expert";

const BUCKET = "revisions";

function formatStamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function safeFileName(name: string): string {
  const idx = name.lastIndexOf(".");
  const base = idx > 0 ? name.slice(0, idx) : name;
  const ext = idx > 0 ? name.slice(idx) : "";
  const safeBase = base.replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/^_+|_+$/g, "") || "file";
  const safeExt = ext.replace(/[^a-zA-Z0-9.]+/g, "");
  return `${safeBase}${safeExt}`;
}

export interface ReviewOpinionDocumentRecord {
  id: string;
  projectId: string;
  projectName: string;
  stage: ReviewOpinionStage;
  status: ReviewOpinionStatus;
  currentVersion: number;
  updatedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewOpinionVersion {
  id: string;
  documentId: string;
  versionNo: number;
  label: string;
  fileName: string;
  filePath: string;
  fileSize: number | null;
  mimeType: string | null;
  uploader: string;
  uploaderRole: ReviewOpinionUploaderRole;
  uploadedAt: string;
}

function mapDocRow(row: {
  id: string;
  project_id: string;
  project_name: string;
  stage: ReviewOpinionStage;
  status: ReviewOpinionStatus;
  current_version: number;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}): ReviewOpinionDocumentRecord {
  return {
    id: row.id,
    projectId: row.project_id,
    projectName: row.project_name,
    stage: row.stage,
    status: row.status,
    currentVersion: row.current_version,
    updatedBy: row.updated_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapVersionRow(row: {
  id: string;
  document_id: string;
  version_no: number;
  label: string;
  file_name: string;
  file_path: string;
  file_size: number | null;
  mime_type: string | null;
  uploader: string;
  uploader_role: DbUploaderRole;
  uploaded_at: string;
}): ReviewOpinionVersion {
  return {
    id: row.id,
    documentId: row.document_id,
    versionNo: row.version_no,
    label: row.label,
    fileName: row.file_name,
    filePath: row.file_path,
    fileSize: row.file_size,
    mimeType: row.mime_type,
    uploader: row.uploader,
    uploaderRole: row.uploader_role as ReviewOpinionUploaderRole,
    uploadedAt: formatStamp(row.uploaded_at),
  };
}

/**
 * 获取或创建评审意见单主记录。
 * 每个 (project_id, stage) 唯一对应一条 review_opinion_documents 记录。
 */
export async function getOrCreateReviewOpinionDocument(
  projectId: string,
  projectName: string,
  stage: ReviewOpinionStage,
): Promise<ReviewOpinionDocumentRecord> {
  if (!projectId?.trim()) throw new Error("projectId 不能为空");
  if (stage !== "draft" && stage !== "final") {
    throw new Error("stage 必须为 draft 或 final");
  }

  const { data: existing, error: selErr } = await supabase
    .from("review_opinion_documents")
    .select("*")
    .eq("project_id", projectId)
    .eq("stage", stage)
    .maybeSingle();
  if (selErr) {
    throw new Error(`查询评审意见单主记录失败：${selErr.message}`);
  }
  if (existing) return mapDocRow(existing);

  const { data: created, error: insErr } = await supabase
    .from("review_opinion_documents")
    .insert({
      project_id: projectId,
      project_name: projectName || projectId,
      stage,
      status: "pending",
      current_version: 0,
    })
    .select("*")
    .single();
  if (insErr || !created) {
    throw new Error(`创建评审意见单主记录失败：${insErr?.message ?? "未知错误"}`);
  }
  return mapDocRow(created);
}

/**
 * 列出某份评审意见单的所有版本，按 version_no 倒序。
 */
export async function listReviewOpinionVersions(
  documentId: string,
): Promise<ReviewOpinionVersion[]> {
  if (!documentId?.trim()) throw new Error("documentId 不能为空");
  const { data, error } = await supabase
    .from("review_opinion_document_versions")
    .select("*")
    .eq("document_id", documentId)
    .order("version_no", { ascending: false });
  if (error) {
    throw new Error(`查询评审意见单版本失败：${error.message}`);
  }
  return (data ?? []).map(mapVersionRow);
}

export interface UploadReviewOpinionVersionInput {
  documentId: string;
  projectId: string;
  stage: ReviewOpinionStage;
  file: File;
  uploader: string;
  uploaderRole: ReviewOpinionUploaderRole;
}

/**
 * 上传一个新的评审意见单版本：
 * 1. 上传文件到 revisions bucket（review-opinions/ 子目录）
 * 2. 计算下一个 version_no（当前最大 + 1）
 * 3. 写入 review_opinion_document_versions
 * 4. 更新 review_opinion_documents.current_version；status 保持 pending
 */
export async function uploadReviewOpinionVersion(
  input: UploadReviewOpinionVersionInput,
): Promise<ReviewOpinionVersion> {
  const { documentId, projectId, stage, file, uploader, uploaderRole } = input;

  if (!documentId?.trim()) throw new Error("documentId 不能为空");
  if (!projectId?.trim()) throw new Error("projectId 不能为空");
  if (stage !== "draft" && stage !== "final") {
    throw new Error("stage 必须为 draft 或 final");
  }
  if (!file) throw new Error("请先选择文件");

  // 1. 上传到 storage
  const ts = Date.now();
  const objectPath = `review-opinions/${projectId}/${stage}/${documentId}/${ts}-${safeFileName(file.name)}`;
  const { error: upErr } = await supabase.storage.from(BUCKET).upload(objectPath, file, {
    cacheControl: "3600",
    upsert: false,
    contentType: file.type || undefined,
  });
  if (upErr) {
    throw new Error(`文件上传失败：${upErr.message}`);
  }

  // 2. 计算下一个 version_no
  const { data: maxRow, error: maxErr } = await supabase
    .from("review_opinion_document_versions")
    .select("version_no")
    .eq("document_id", documentId)
    .order("version_no", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (maxErr) {
    throw new Error(`查询当前版本号失败：${maxErr.message}`);
  }
  const nextNo = (maxRow?.version_no ?? 0) + 1;
  const label = `V${nextNo}`;

  // 3. 写入版本记录
  const { data: created, error: insErr } = await supabase
    .from("review_opinion_document_versions")
    .insert({
      document_id: documentId,
      version_no: nextNo,
      label,
      file_name: file.name,
      file_path: objectPath,
      file_size: file.size,
      mime_type: file.type || null,
      uploader,
      uploader_role: uploaderRole,
    })
    .select("*")
    .single();
  if (insErr || !created) {
    throw new Error(`写入版本记录失败：${insErr?.message ?? "未知错误"}`);
  }

  // 4. 更新主记录（current_version；status 保持 pending）
  const { error: updErr } = await supabase
    .from("review_opinion_documents")
    .update({
      current_version: nextNo,
      status: "pending",
      updated_by: uploader,
    })
    .eq("id", documentId);
  if (updErr) {
    console.error("更新评审意见单主记录失败：", updErr.message);
  }

  return mapVersionRow(created);
}

/**
 * 获取评审意见单版本文件可访问 URL。
 * revisions bucket 当前为 public，使用 getPublicUrl；
 * 若后续切换为非 public，会自动 fallback 到 createSignedUrl。
 */
export async function getReviewOpinionVersionDownloadUrl(
  filePath: string,
): Promise<string> {
  if (!filePath?.trim()) throw new Error("文件路径为空");
  const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(filePath);
  if (pub?.publicUrl) return pub.publicUrl;
  const { data: signed, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(filePath, 60 * 60);
  if (error || !signed?.signedUrl) {
    throw new Error(`生成下载链接失败：${error?.message ?? "未知错误"}`);
  }
  return signed.signedUrl;
}

/**
 * 通过评审意见单：status = approved
 */
export async function approveReviewOpinionDocument(
  documentId: string,
  approvedBy: string,
): Promise<ReviewOpinionDocumentRecord> {
  if (!documentId?.trim()) throw new Error("documentId 不能为空");
  const { data, error } = await supabase
    .from("review_opinion_documents")
    .update({ status: "approved", updated_by: approvedBy })
    .eq("id", documentId)
    .select("*")
    .single();
  if (error || !data) {
    throw new Error(`更新评审意见单状态失败：${error?.message ?? "未知错误"}`);
  }
  return mapDocRow(data);
}
