import { supabase } from "@/integrations/supabase/client";
import type { Comment, DocStatus, DocVersion, RoleKey } from "./types";

type DbRole = "author" | "manager" | "tech_lead" | "expert";

function dbRoleToRoleKey(role: DbRole): RoleKey {
  return role === "tech_lead" ? "tech-lead" : (role as RoleKey);
}

function formatStamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export interface MethodDocumentRecord {
  id: string;
  projectId: string;
  projectName: string;
  status: DocStatus;
  currentVersion: number;
  updatedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

function mapRow(row: {
  id: string;
  project_id: string;
  project_name: string;
  status: DocStatus;
  current_version: number;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}): MethodDocumentRecord {
  return {
    id: row.id,
    projectId: row.project_id,
    projectName: row.project_name,
    status: row.status,
    currentVersion: row.current_version,
    updatedBy: row.updated_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

interface ProjectIdentity {
  canonicalProjectId: string;
  projectName: string;
  candidateProjectIds: string[];
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

async function resolveProjectIdentity(
  projectId: string,
  fallbackProjectName: string,
): Promise<ProjectIdentity> {
  const trimmedProjectId = projectId.trim();
  const fallbackName = fallbackProjectName || trimmedProjectId;

  const { data: byProjectId, error: byProjectIdError } = await supabase
    .from("methods")
    .select("id, project_id, project_name")
    .eq("project_id", trimmedProjectId)
    .order("updated_at", { ascending: false })
    .limit(1);
  if (byProjectIdError) {
    throw new Error(`查询工法项目失败：${byProjectIdError.message}`);
  }

  let method: { id: string; project_id: string; project_name: string } | null =
    byProjectId?.[0] ?? null;
  if (!method && isUuid(trimmedProjectId)) {
    const { data: byMethodId, error: byMethodIdError } = await supabase
      .from("methods")
      .select("id, project_id, project_name")
      .eq("id", trimmedProjectId)
      .maybeSingle();
    if (byMethodIdError) {
      throw new Error(`查询工法项目失败：${byMethodIdError.message}`);
    }
    method = byMethodId;
  }

  const canonicalProjectId = method?.project_id ?? trimmedProjectId;
  const candidateProjectIds = Array.from(
    new Set([canonicalProjectId, method?.id, trimmedProjectId].filter(Boolean) as string[]),
  );

  return {
    canonicalProjectId,
    projectName: method?.project_name ?? fallbackName,
    candidateProjectIds,
  };
}

async function pickExistingMethodDocument(
  candidateProjectIds: string[],
): Promise<MethodDocumentRecord | null> {
  const { data: rows, error } = await supabase
    .from("method_documents")
    .select("*")
    .in("project_id", candidateProjectIds);
  if (error) {
    throw new Error(`查询工法正文主记录失败：${error.message}`);
  }
  if (!rows?.length) return null;

  const ids = rows.map((row) => row.id);
  const { data: versionRows, error: versionError } = await supabase
    .from("method_document_versions")
    .select("document_id, version_no")
    .in("document_id", ids);
  if (versionError) {
    throw new Error(`查询工法正文版本统计失败：${versionError.message}`);
  }

  const stats = new Map<string, { count: number; maxVersionNo: number }>();
  for (const version of versionRows ?? []) {
    const current = stats.get(version.document_id) ?? { count: 0, maxVersionNo: 0 };
    stats.set(version.document_id, {
      count: current.count + 1,
      maxVersionNo: Math.max(current.maxVersionNo, version.version_no ?? 0),
    });
  }

  const [best] = [...rows].sort((a, b) => {
    const aStats = stats.get(a.id) ?? { count: 0, maxVersionNo: 0 };
    const bStats = stats.get(b.id) ?? { count: 0, maxVersionNo: 0 };
    return (
      bStats.count - aStats.count ||
      bStats.maxVersionNo - aStats.maxVersionNo ||
      b.current_version - a.current_version ||
      b.updated_at.localeCompare(a.updated_at)
    );
  });

  return mapRow(best);
}

/**
 * 获取或创建工法正文主记录。
 * 每个 project_id 唯一对应一条 method_documents 记录。
 */
export async function getOrCreateMethodDocument(
  projectId: string,
  projectName: string,
): Promise<MethodDocumentRecord> {
  if (!projectId?.trim()) {
    throw new Error("projectId 不能为空");
  }

  const identity = await resolveProjectIdentity(projectId, projectName);

  // 1. 查询是否已存在：候选 project_id 包含项目编号和历史可能误用的工法 id；优先返回已有版本最多的主记录。
  const existing = await pickExistingMethodDocument(identity.candidateProjectIds);
  if (existing) {
    return existing;
  }

  // 2. 不存在则创建
  const { data: created, error: insertError } = await supabase
    .from("method_documents")
    .insert({
      project_id: identity.canonicalProjectId,
      project_name: identity.projectName,
      status: "pending",
      current_version: 0,
    })
    .select("*")
    .single();

  if (insertError || !created) {
    throw new Error(
      `创建工法正文主记录失败：${insertError?.message ?? "未知错误"}`,
    );
  }

  return mapRow(created);
}

/**
 * 读取某个工法正文文档的所有版本，按 version_no 倒序。
 * 字段适配为页面 VersionInfo / HistoryDialog 使用的 DocVersion。
 */
export async function listMethodDocumentVersions(
  documentId: string,
): Promise<DocVersion[]> {
  if (!documentId?.trim()) {
    throw new Error("documentId 不能为空");
  }

  const { data, error } = await supabase
    .from("method_document_versions")
    .select("*")
    .eq("document_id", documentId)
    .order("version_no", { ascending: true });

  if (error) {
    throw new Error(`查询工法正文版本失败：${error.message}`);
  }

  return (data ?? []).map((row) => ({
    id: row.id,
    label: row.label,
    fileName: row.file_name,
    filePath: row.file_path ?? undefined,
    uploader: row.uploader,
    uploaderRole: dbRoleToRoleKey(row.uploader_role as DbRole),
    uploadedAt: formatStamp(row.uploaded_at),
    annotatedFileName: row.annotated_file_name ?? undefined,
    annotatedFilePath: row.annotated_file_path ?? undefined,
    annotatedAt: row.annotated_at ? formatStamp(row.annotated_at) : undefined,
  }));
}

/**
 * 获取工法正文版本文件的可访问 URL。
 * revisions bucket 当前为 public，使用 getPublicUrl；
 * 若后续切换为非 public，会自动 fallback 到 createSignedUrl。
 */
export async function getMethodDocumentVersionDownloadUrl(
  filePath: string,
): Promise<string> {
  if (!filePath?.trim()) {
    throw new Error("文件路径为空");
  }
  // 优先 public URL
  const { data: pub } = supabase.storage.from("revisions").getPublicUrl(filePath);
  if (pub?.publicUrl) {
    return pub.publicUrl;
  }
  // fallback: signed URL（1 小时）
  const { data: signed, error } = await supabase.storage
    .from("revisions")
    .createSignedUrl(filePath, 60 * 60);
  if (error || !signed?.signedUrl) {
    throw new Error(`生成下载链接失败：${error?.message ?? "未知错误"}`);
  }
  return signed.signedUrl;
}

function roleKeyToDbRole(role: RoleKey): DbRole {
  return role === "tech-lead" ? "tech_lead" : (role as DbRole);
}

/** 安全化文件名：保留扩展名，主体只允许 ascii 字母数字 . _ -，其他字符替换为 _ */
function safeFileName(name: string): string {
  const idx = name.lastIndexOf(".");
  const base = idx > 0 ? name.slice(0, idx) : name;
  const ext = idx > 0 ? name.slice(idx) : "";
  const safeBase = base.replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/^_+|_+$/g, "") || "file";
  const safeExt = ext.replace(/[^a-zA-Z0-9.]+/g, "");
  return `${safeBase}${safeExt}`;
}

export interface UploadMethodDocumentVersionInput {
  documentId: string;
  projectId: string;
  file: File;
  uploader: string;
  uploaderRole: RoleKey;
}

/**
 * 上传一个新的工法正文版本：
 * 1. 上传文件到 revisions bucket
 * 2. 计算下一个 version_no
 * 3. 写入 method_document_versions
 * 4. 更新 method_documents.current_version / status / updated_by
 */
export async function uploadMethodDocumentVersion(
  input: UploadMethodDocumentVersionInput,
): Promise<DocVersion> {
  const { documentId, projectId, file, uploader, uploaderRole } = input;

  if (!documentId?.trim()) throw new Error("documentId 不能为空");
  if (!projectId?.trim()) throw new Error("projectId 不能为空");
  if (!file) throw new Error("请先选择文件");
  if (uploaderRole !== "author" && uploaderRole !== "manager") {
    throw new Error("当前角色无上传权限");
  }

  // 1. 上传到 storage
  const ts = Date.now();
  const objectPath = `method-documents/${projectId}/${documentId}/${ts}-${safeFileName(file.name)}`;
  const { error: upErr } = await supabase.storage
    .from("revisions")
    .upload(objectPath, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: file.type || undefined,
    });
  if (upErr) {
    throw new Error(`文件上传失败：${upErr.message}`);
  }

  // 2. 计算下一个 version_no
  const { data: maxRow, error: maxErr } = await supabase
    .from("method_document_versions")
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
    .from("method_document_versions")
    .insert({
      document_id: documentId,
      version_no: nextNo,
      label,
      file_name: file.name,
      file_path: objectPath,
      file_size: file.size,
      mime_type: file.type || null,
      uploader,
      uploader_role: roleKeyToDbRole(uploaderRole),
    })
    .select("*")
    .single();
  if (insErr || !created) {
    throw new Error(`写入版本记录失败：${insErr?.message ?? "未知错误"}`);
  }

  // 4. 更新主记录
  const { error: updErr } = await supabase
    .from("method_documents")
    .update({
      current_version: nextNo,
      status: "pending",
      updated_by: uploader,
    })
    .eq("id", documentId);
  if (updErr) {
    // 不阻断：版本已落库；仅在控制台告警
    console.error("更新工法正文主记录失败：", updErr.message);
  }

  return {
    id: created.id,
    label: created.label,
    fileName: created.file_name,
    filePath: created.file_path ?? undefined,
    uploader: created.uploader,
    uploaderRole: dbRoleToRoleKey(created.uploader_role as DbRole),
    uploadedAt: formatStamp(created.uploaded_at),
    annotatedFileName: created.annotated_file_name ?? undefined,
    annotatedFilePath: created.annotated_file_path ?? undefined,
    annotatedAt: created.annotated_at ? formatStamp(created.annotated_at) : undefined,
  };
}

export interface UploadAnnotatedMethodDocumentVersionInput {
  versionId: string;
  projectId: string;
  documentId: string;
  file: File;
  annotatedBy: string;
}

/**
 * 管理人员上传某个版本的批注版：
 * 1. 上传文件到 revisions bucket（annotations/ 子目录）
 * 2. 更新对应 method_document_versions 行的 annotated_* 字段
 */
export async function uploadAnnotatedMethodDocumentVersion(
  input: UploadAnnotatedMethodDocumentVersionInput,
): Promise<DocVersion> {
  const { versionId, projectId, documentId, file, annotatedBy } = input;

  if (!versionId?.trim()) throw new Error("versionId 不能为空");
  if (!projectId?.trim()) throw new Error("projectId 不能为空");
  if (!documentId?.trim()) throw new Error("documentId 不能为空");
  if (!file) throw new Error("请先选择文件");

  // 校验：仅允许给当前 document 的最新版本上传批注
  const { data: maxRow, error: maxErr } = await supabase
    .from("method_document_versions")
    .select("id, version_no")
    .eq("document_id", documentId)
    .order("version_no", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (maxErr) {
    throw new Error(`查询最新版本失败：${maxErr.message}`);
  }
  if (!maxRow) {
    throw new Error("当前没有任何正文版本，无法上传批注版");
  }
  if (maxRow.id !== versionId) {
    throw new Error("只能给当前最新版本上传批注版");
  }

  const ts = Date.now();
  const objectPath = `method-documents/${projectId}/${documentId}/annotations/${ts}-${safeFileName(file.name)}`;
  const { error: upErr } = await supabase.storage
    .from("revisions")
    .upload(objectPath, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: file.type || undefined,
    });
  if (upErr) {
    throw new Error(`批注版上传失败：${upErr.message}`);
  }

  const { data: updated, error: updErr } = await supabase
    .from("method_document_versions")
    .update({
      annotated_file_name: file.name,
      annotated_file_path: objectPath,
      annotated_file_size: file.size,
      annotated_mime_type: file.type || null,
      annotated_by: annotatedBy,
      annotated_at: new Date().toISOString(),
    })
    .eq("id", versionId)
    .select("*")
    .single();
  if (updErr || !updated) {
    throw new Error(`更新批注版记录失败：${updErr?.message ?? "未知错误"}`);
  }

  return {
    id: updated.id,
    label: updated.label,
    fileName: updated.file_name,
    filePath: updated.file_path ?? undefined,
    uploader: updated.uploader,
    uploaderRole: dbRoleToRoleKey(updated.uploader_role as DbRole),
    uploadedAt: formatStamp(updated.uploaded_at),
    annotatedFileName: updated.annotated_file_name ?? undefined,
    annotatedFilePath: updated.annotated_file_path ?? undefined,
    annotatedAt: updated.annotated_at ? formatStamp(updated.annotated_at) : undefined,
  };
}

async function setMethodDocumentStatus(
  documentId: string,
  status: "approved" | "rejected",
  updatedBy: string,
): Promise<MethodDocumentRecord> {
  if (!documentId?.trim()) throw new Error("documentId 不能为空");
  const { data, error } = await supabase
    .from("method_documents")
    .update({ status, updated_by: updatedBy })
    .eq("id", documentId)
    .select("*")
    .single();
  if (error || !data) {
    throw new Error(`更新工法正文状态失败：${error?.message ?? "未知错误"}`);
  }
  return mapRow(data);
}

export function approveMethodDocument(documentId: string, approvedBy: string) {
  return setMethodDocumentStatus(documentId, "approved", approvedBy);
}

export function rejectMethodDocument(documentId: string, rejectedBy: string) {
  return setMethodDocumentStatus(documentId, "rejected", rejectedBy);
}

// ============= 工法正文评论 =============

export interface CreateMethodDocumentCommentInput {
  documentId: string;
  versionId?: string | null;
  author: string;
  role: RoleKey;
  content: string;
}

function mapCommentRow(row: {
  id: string;
  author: string;
  role: DbRole;
  content: string;
  created_at: string;
  resolved: boolean;
  resolved_by: string | null;
  resolved_at: string | null;
}): Comment {
  return {
    id: row.id,
    author: row.author,
    role: dbRoleToRoleKey(row.role),
    content: row.content,
    createdAt: formatStamp(row.created_at),
    resolved: !!row.resolved,
    resolvedBy: row.resolved_by ?? undefined,
    resolvedAt: row.resolved_at ? formatStamp(row.resolved_at) : undefined,
  };
}

/** 读取某个工法正文文档的所有评论，按 created_at asc */
export async function listMethodDocumentComments(
  documentId: string,
): Promise<Comment[]> {
  if (!documentId?.trim()) throw new Error("documentId 不能为空");
  const { data, error } = await supabase
    .from("method_document_comments")
    .select("*")
    .eq("document_id", documentId)
    .order("created_at", { ascending: true });
  if (error) {
    throw new Error(`查询工法正文评论失败：${error.message}`);
  }
  return (data ?? []).map((row) =>
    mapCommentRow(row as Parameters<typeof mapCommentRow>[0]),
  );
}

/** 发表评论；version_id 默认绑定当前最新版本 */
export async function createMethodDocumentComment(
  input: CreateMethodDocumentCommentInput,
): Promise<Comment> {
  const { documentId, author, role, content } = input;
  if (!documentId?.trim()) throw new Error("documentId 不能为空");
  if (!content?.trim()) throw new Error("评论内容不能为空");
  if (!author?.trim()) throw new Error("评论作者不能为空");

  let versionId = input.versionId ?? null;
  if (!versionId) {
    const { data: latest } = await supabase
      .from("method_document_versions")
      .select("id")
      .eq("document_id", documentId)
      .order("version_no", { ascending: false })
      .limit(1)
      .maybeSingle();
    versionId = latest?.id ?? null;
  }

  const { data, error } = await supabase
    .from("method_document_comments")
    .insert({
      document_id: documentId,
      version_id: versionId,
      author,
      role: roleKeyToDbRole(role),
      content: content.trim(),
      resolved: false,
    })
    .select("*")
    .single();
  if (error || !data) {
    throw new Error(`发表评论失败：${error?.message ?? "未知错误"}`);
  }
  return mapCommentRow(data as Parameters<typeof mapCommentRow>[0]);
}

/** 标记评论为 resolved（已处理 / 已敦促） */
export async function resolveMethodDocumentComment(
  commentId: string,
  resolvedBy: string,
): Promise<Comment> {
  if (!commentId?.trim()) throw new Error("commentId 不能为空");
  const { data, error } = await supabase
    .from("method_document_comments")
    .update({
      resolved: true,
      resolved_by: resolvedBy,
      resolved_at: new Date().toISOString(),
    })
    .eq("id", commentId)
    .select("*")
    .single();
  if (error || !data) {
    throw new Error(`标记评论失败：${error?.message ?? "未知错误"}`);
  }
  return mapCommentRow(data as Parameters<typeof mapCommentRow>[0]);
}

