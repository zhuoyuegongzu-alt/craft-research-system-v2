import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ArrowLeft, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  ROLE_LABEL,
  VALID_ROLES,
  type DocState,
  type RoleKey,
} from "@/features/document/types";
const ROLE_USER_NAME: Record<RoleKey, string> = {
  author: "张三",
  manager: "王五",
  "tech-lead": "赵六",
  expert: "李四",
};
import {
  getOrCreateMethodDocument,
  listMethodDocumentVersions,
  uploadMethodDocumentVersion,
  uploadAnnotatedMethodDocumentVersion,
  approveMethodDocument,
  rejectMethodDocument,
  listMethodDocumentComments,
  createMethodDocumentComment,
  resolveMethodDocumentComment,
  type MethodDocumentRecord,
} from "@/features/document/api";
import { VersionInfo } from "@/features/document/VersionInfo";
import { TemplateSection } from "@/features/document/TemplateSection";
import { ActionPanel } from "@/features/document/ActionPanel";
import { CommentSection } from "@/features/document/CommentSection";
import { HistoryDialog } from "@/features/document/HistoryDialog";

import { ErrorBoundary } from "@/components/ErrorBoundary";

function validateDocumentSearch(s: Record<string, unknown> | undefined): { role: RoleKey } {
  const raw = (s?.role as RoleKey | undefined) ?? undefined;
  return { role: raw && VALID_ROLES.includes(raw) ? raw : "manager" };
}

function DocumentErrorComponent({ error }: { error: Error }) {
  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="text-center">
        <h1 className="text-xl font-semibold mb-2">页面加载出错</h1>
        <p className="text-sm text-muted-foreground mb-4">{error?.message ?? "未知错误"}</p>
        <Link to="/projects" search={{ role: "manager" }} className="text-sm text-brand hover:underline">
          返回项目列表
        </Link>
      </div>
    </div>
  );
}

function DocumentNotFoundComponent() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <p>项目不存在</p>
        <Link to="/projects" search={{ role: "manager" }} className="text-sm text-brand hover:underline">
          返回
        </Link>
      </div>
    </div>
  );
}

export const Route = createFileRoute("/project/$projectId/document")({
  validateSearch: validateDocumentSearch,
  head: () => ({ meta: [{ title: "工法正文 — 科研工法管理系统" }] }),
  errorComponent: DocumentErrorComponent,
  notFoundComponent: DocumentNotFoundComponent,
  component: DocumentModulePage,
});

function DocumentModulePage() {
  const params = Route.useParams();
  const projectId = params?.projectId ?? "";
  const search = Route.useSearch();
  const role = (search?.role ?? "manager") as RoleKey;
  const roleKey: RoleKey = VALID_ROLES.includes(role) ? role : "manager";
  const currentUser = ROLE_USER_NAME[roleKey] ?? "当前用户";

  // 初始 versions 留空，等数据库结果回填；comments 暂时仍用 mock
  const [state, setState] = useState<DocState>({ status: "pending", versions: [], comments: [] });
  const [historyOpen, setHistoryOpen] = useState(false);
  const [record, setRecord] = useState<MethodDocumentRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [annotating, setAnnotating] = useState(false);
  const [reviewing, setReviewing] = useState(false);

  // 拉取/创建工法正文主记录 + 版本列表（数据库）
  useEffect(() => {
    if (!projectId?.trim()) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    (async () => {
      try {
        const rec = await getOrCreateMethodDocument(projectId, `项目 ${projectId}`);
        if (cancelled) return;
        setRecord(rec);
        const [dbVersions, dbComments] = await Promise.all([
          listMethodDocumentVersions(rec.id),
          listMethodDocumentComments(rec.id),
        ]);
        if (cancelled) return;
        setState((prev) => ({
          ...prev,
          status: rec.status,
          versions: dbVersions,
          comments: dbComments,
        }));
      } catch (err: unknown) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : "加载工法正文失败";
        setLoadError(msg);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  const versions = state?.versions ?? [];
  const comments = state?.comments ?? [];
  const unresolvedCount = comments.filter((c) => !c?.resolved).length;
  const canResolve = roleKey === "author" || roleKey === "manager";

  // projectId 非空兜底，避免父 layout 失效时白屏
  if (!projectId || !projectId.trim()) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-sm text-muted-foreground mb-2">项目不存在</p>
          <Link to="/projects" search={{ role: roleKey }} className="text-sm text-brand hover:underline">
            返回项目列表
          </Link>
        </div>
      </div>
    );
  }

  const handleAuthorUpload = async (file: File) => {
    if (!record) {
      toast.error("主记录未就绪，无法上传");
      return;
    }
    if (!file) {
      toast.error("请先选择文件");
      return;
    }
    if (roleKey !== "author" && roleKey !== "manager") {
      toast.error("当前角色无上传权限");
      return;
    }
    setUploading(true);
    try {
      const created = await uploadMethodDocumentVersion({
        documentId: record.id,
        projectId: record.projectId,
        file,
        uploader: currentUser,
        uploaderRole: roleKey,
      });
      // 重新读取 versions + 主记录状态（status 已被服务端置回 pending）
      const dbVersions = await listMethodDocumentVersions(record.id);
      setState((prev) => ({ ...prev, status: "pending", versions: dbVersions }));
      setRecord((prev) =>
        prev ? { ...prev, status: "pending", currentVersion: dbVersions.length } : prev,
      );
      toast.success(`已上传新版本 ${created.label}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "上传失败";
      toast.error(msg);
    } finally {
      setUploading(false);
    }
  };

  const handleManagerUploadAnnotated = async (versionId: string, file: File) => {
    if (!record) {
      toast.error("主记录未就绪，无法上传");
      return;
    }
    if (roleKey !== "manager") {
      toast.error("仅管理人员可上传批注版");
      return;
    }
    setAnnotating(true);
    try {
      await uploadAnnotatedMethodDocumentVersion({
        versionId,
        projectId: record.projectId,
        documentId: record.id,
        file,
        annotatedBy: currentUser,
      });
      const dbVersions = await listMethodDocumentVersions(record.id);
      setState((prev) => ({ ...prev, versions: dbVersions }));
      toast.success("已上传批注版");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "批注版上传失败";
      toast.error(msg);
    } finally {
      setAnnotating(false);
    }
  };


  const handleApprove = async () => {
    if (!record) {
      toast.error("主记录未就绪");
      return;
    }
    if (roleKey !== "manager") {
      toast.error("仅管理人员可执行该操作");
      return;
    }
    if (unresolvedCount > 0) {
      toast.error("仍有未处理评论，无法通过");
      return;
    }
    setReviewing(true);
    try {
      const updated = await approveMethodDocument(record.id, currentUser);
      setRecord(updated);
      setState((prev) => ({ ...prev, status: updated.status }));
      toast.success("已通过该版本，工法正文模块完成");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "审核失败";
      toast.error(msg);
    } finally {
      setReviewing(false);
    }
  };

  const handleReject = async () => {
    if (!record) {
      toast.error("主记录未就绪");
      return;
    }
    if (roleKey !== "manager") {
      toast.error("仅管理人员可执行该操作");
      return;
    }
    setReviewing(true);
    try {
      const updated = await rejectMethodDocument(record.id, currentUser);
      setRecord(updated);
      setState((prev) => ({ ...prev, status: updated.status }));
      toast.success("已退回修改，编制人员可上传新版本");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "退回失败";
      toast.error(msg);
    } finally {
      setReviewing(false);
    }
  };

  const handleAddComment = async (content: string) => {
    if (!record) {
      toast.error("主记录未就绪");
      return;
    }
    try {
      await createMethodDocumentComment({
        documentId: record.id,
        author: currentUser,
        role: roleKey,
        content,
      });
      const dbComments = await listMethodDocumentComments(record.id);
      setState((prev) => ({ ...prev, comments: dbComments }));
      toast.success("评论已发表");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "评论发表失败";
      toast.error(msg);
    }
  };

  const handleResolveComment = async (id: string) => {
    if (!record) {
      toast.error("主记录未就绪");
      return;
    }
    if (roleKey !== "author" && roleKey !== "manager") {
      toast.error("当前角色无操作权限");
      return;
    }
    try {
      await resolveMethodDocumentComment(id, currentUser);
      const dbComments = await listMethodDocumentComments(record.id);
      setState((prev) => ({ ...prev, comments: dbComments }));
      toast.success(roleKey === "author" ? "评论已标记为已处理" : "评论已标记为已敦促");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "操作失败";
      toast.error(msg);
    }
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-muted/30">
        <header className="bg-card border-b border-border sticky top-0 z-10">
          <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-brand" />
              <div>
                <div className="text-base font-semibold leading-tight">工法正文</div>
                <div className="text-xs text-muted-foreground">
                  当前角色：{ROLE_LABEL[roleKey]} · {currentUser}
                </div>
              </div>
            </div>
            <Link to="/projects" search={{ role: roleKey }}>
              <Button variant="outline" size="sm">
                <ArrowLeft className="h-4 w-4 mr-1.5" />
                返回项目列表
              </Button>
            </Link>
          </div>
        </header>

        <main className="max-w-5xl mx-auto px-6 py-6 space-y-5">
          {loading ? (
            <div className="bg-card border border-border rounded-lg p-10 flex items-center justify-center text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              正在加载工法正文主记录...
            </div>
          ) : loadError ? (
            <div className="bg-card border border-border rounded-lg p-6 text-sm text-destructive">
              加载失败：{loadError}
            </div>
          ) : !record ? (
            <div className="bg-card border border-border rounded-lg p-6 text-sm text-muted-foreground">
              暂无工法正文主记录
            </div>
          ) : versions.length === 0 ? (
            <EmptyVersionsPanel
              role={roleKey}
              uploading={uploading}
              onUpload={handleAuthorUpload}
            />
          ) : (
            <>
              <VersionInfo state={state} viewerRole={roleKey} onShowHistory={() => setHistoryOpen(true)} />

              <TemplateSection role={roleKey} />

              <ActionPanel
                role={roleKey}
                state={state}
                unresolvedCount={unresolvedCount}
                uploading={uploading}
                annotating={annotating}
                reviewing={reviewing}
                onAuthorUpload={handleAuthorUpload}
                onManagerUploadAnnotated={handleManagerUploadAnnotated}
                onApprove={handleApprove}
                onReject={handleReject}
              />

              <CommentSection
                comments={comments}
                currentRole={roleKey}
                currentUser={currentUser}
                canResolve={canResolve}
                onAdd={handleAddComment}
                onResolve={handleResolveComment}
              />

              <HistoryDialog
                open={historyOpen}
                onOpenChange={setHistoryOpen}
                versions={versions}
                viewerRole={roleKey}
              />
            </>
          )}
        </main>
      </div>
    </ErrorBoundary>
  );
}

function EmptyVersionsPanel({
  role,
  uploading,
  onUpload,
}: {
  role: RoleKey;
  uploading: boolean;
  onUpload: (file: File) => void;
}) {
  const canUpload = role === "author" || role === "manager";

  const handlePick = () => {
    const el = document.createElement("input");
    el.type = "file";
    el.accept = ".doc,.docx,.pdf";
    el.onchange = () => {
      const f = el.files?.[0];
      if (f) onUpload(f);
    };
    el.click();
  };


  return (
    <section className="bg-card border border-border rounded-lg p-6">
      <h2 className="text-base font-semibold mb-1">工法正文</h2>
      <p className="text-sm text-muted-foreground mb-4">暂无版本数据</p>
      {canUpload ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={handlePick} disabled={uploading}>
            {uploading ? (
              <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
            ) : (
              <FileText className="h-4 w-4 mr-1.5" />
            )}
            {uploading ? "上传中..." : "上传第一版正文"}
          </Button>
          <span className="text-xs text-muted-foreground">
            支持 .doc / .docx / .pdf；上传后将创建 V1 并进入待审核状态
          </span>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          当前角色仅可查看，等待编制人员或管理人员上传第一版工法正文后再进行评审。
        </p>
      )}
    </section>
  );
}
