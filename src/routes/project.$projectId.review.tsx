import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  ArrowLeft,
  ClipboardList,
  Download,
  CheckCircle2,
  FileText,
  User as UserIcon,
  Calendar,
  Lock,
  AlertTriangle,
  HardHat,
  MessageSquare,
  ListChecks,
  Loader2,
  Send,
} from "lucide-react";
import { toast } from "sonner";
import {
  listReviewCommentsByProject,
  createReviewComment,
  resolveReviewComment,
  type CommentStatus,
} from "@/features/review-tasks/api";
import {
  getOrCreateReviewOpinionDocument,
  listReviewOpinionVersions,
  uploadReviewOpinionVersion,
  getReviewOpinionVersionDownloadUrl,
  approveReviewOpinionDocument,
  type ReviewOpinionDocumentRecord,
  type ReviewOpinionStage,
  type ReviewOpinionVersion,
} from "@/features/review-opinions/api";

type RoleKey = "author" | "manager" | "tech-lead" | "expert";

const ROLE_LABEL: Record<RoleKey, string> = {
  author: "工法编制人员",
  manager: "工法管理人员",
  "tech-lead": "审阅人",
  expert: "专家组成员",
};

const ROLE_USER_NAME: Record<RoleKey, string> = {
  author: "张三",
  manager: "王五",
  "tech-lead": "赵六",
  expert: "李四",
};

type Stage = "2" | "3";
type ReviewStatus = "初稿" | "修改中" | "已确认";

interface ReviewVersion {
  id: string;
  version: string;
  fileName: string;
  filePath: string;
  uploader: string;
  uploaderRole: "编制人" | "管理员";
  uploadedAt: string;
  status: ReviewStatus;
}

function urlStageToApiStage(stage: Stage): ReviewOpinionStage {
  return stage === "2" ? "draft" : "final";
}

function sortVersionsAsc(versions: ReviewOpinionVersion[]): ReviewOpinionVersion[] {
  return [...versions].sort((a, b) => a.versionNo - b.versionNo);
}

function mapUploaderRole(role: ReviewOpinionVersion["uploaderRole"]): "编制人" | "管理员" {
  return role === "manager" ? "管理员" : "编制人";
}

function deriveVersionStatus(
  index: number,
  total: number,
  docStatus: ReviewOpinionDocumentRecord["status"],
  reviseStarted: boolean,
  urlStage: Stage,
): ReviewStatus {
  const isLatest = index === total - 1;
  if (docStatus === "approved") {
    return isLatest ? "已确认" : "修改中";
  }
  if (!isLatest) {
    return index === 0 ? "初稿" : "修改中";
  }
  if (urlStage === "3" && reviseStarted) {
    return "修改中";
  }
  return "初稿";
}

function mapApiVersionsToUi(
  apiVersions: ReviewOpinionVersion[],
  docStatus: ReviewOpinionDocumentRecord["status"],
  reviseStarted: boolean,
  urlStage: Stage,
): ReviewVersion[] {
  const sorted = sortVersionsAsc(apiVersions);
  return sorted.map((v, index) => ({
    id: v.id,
    version: v.label,
    fileName: v.fileName,
    filePath: v.filePath,
    uploader: v.uploader,
    uploaderRole: mapUploaderRole(v.uploaderRole),
    uploadedAt: v.uploadedAt,
    status: deriveVersionStatus(index, sorted.length, docStatus, reviseStarted, urlStage),
  }));
}

export const Route = createFileRoute("/project/$projectId/review")({
  validateSearch: (s: Record<string, unknown>) => ({
    role: ((s.role as RoleKey) || "manager") as RoleKey,
    stage: ((s.stage as Stage) || "3") as Stage,
  }),
  head: () => ({ meta: [{ title: "评审意见单 — 科研工法管理系统" }] }),
  component: ReviewPage,
});

const STATUS_STYLE: Record<ReviewStatus, string> = {
  初稿: "bg-orange-50 text-orange-700 border-orange-200",
  修改中: "bg-blue-50 text-blue-700 border-blue-200",
  已确认: "bg-green-50 text-green-700 border-green-200",
};

function ReviewPage() {
  const params = Route.useParams();
  const projectId = params?.projectId ?? "";
  const { role, stage } = Route.useSearch();
  const navigate = useNavigate();
  const roleKey = role as RoleKey;
  const apiStage = urlStageToApiStage(stage);

  const queryClient = useQueryClient();
  const [reviseStarted, setReviseStarted] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [finalizing, setFinalizing] = useState(false);

  useEffect(() => {
    setReviseStarted(false);
  }, [projectId, stage]);

  const {
    data: comments = [],
    isLoading: commentsLoading,
    isError: commentsError,
    error: commentsErrorObj,
  } = useQuery({
    queryKey: ["review_comments", "by_project", projectId],
    queryFn: () => listReviewCommentsByProject(projectId),
    enabled: !!projectId,
  });

  const projectName = comments[0]?.projectName ?? "桥梁施工工法A";

  const {
    data: opinionBundle,
    isLoading: docLoading,
    isError: docError,
    error: docErrorObj,
  } = useQuery({
    queryKey: ["review_opinion", projectId, apiStage],
    queryFn: async () => {
      const doc = await getOrCreateReviewOpinionDocument(projectId, projectName, apiStage);
      const versions = await listReviewOpinionVersions(doc.id);
      return { doc, versions: sortVersionsAsc(versions) };
    },
    enabled: !!projectId,
  });

  const { data: draftFallback } = useQuery({
    queryKey: ["review_opinion", projectId, "draft", "fallback"],
    queryFn: async () => {
      const doc = await getOrCreateReviewOpinionDocument(projectId, projectName, "draft");
      const versions = await listReviewOpinionVersions(doc.id);
      return { doc, versions: sortVersionsAsc(versions) };
    },
    enabled: !!projectId && stage === "3" && (opinionBundle?.versions.length ?? 0) === 0,
  });

  const record = opinionBundle?.doc ?? null;
  const useDraftDisplay =
    stage === "3" &&
    (opinionBundle?.versions.length ?? 0) === 0 &&
    (draftFallback?.versions.length ?? 0) > 0;
  const displayDoc = useDraftDisplay ? draftFallback!.doc : record;
  const displayApiVersions = useDraftDisplay
    ? draftFallback!.versions
    : (opinionBundle?.versions ?? []);

  const versions = useMemo(
    () =>
      displayDoc
        ? mapApiVersionsToUi(displayApiVersions, displayDoc.status, reviseStarted, stage)
        : [],
    [displayApiVersions, displayDoc, reviseStarted, stage],
  );
  const current = versions[versions.length - 1];

  const [newComment, setNewComment] = useState("");

  const COMMENTER_NAME: Record<"expert" | "tech-lead", string> = {
    expert: "专家组成员",
    "tech-lead": "审阅人",
  };

  const createMutation = useMutation({
    mutationFn: () =>
      createReviewComment({
        projectId,
        projectName,
        stage: Number(stage),
        content: newComment.trim(),
        commenter: COMMENTER_NAME[roleKey as "expert" | "tech-lead"] ?? "评审人",
        commenterRole: roleKey === "expert" ? "expert" : "tech-lead",
      }),
    onSuccess: () => {
      setNewComment("");
      toast.success("评论已发表");
      queryClient.invalidateQueries({ queryKey: ["review_comments"] });
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : "发表失败，请重试";
      toast.error(msg);
    },
  });

  const canComment = roleKey === "expert" || roleKey === "tech-lead";
  const canResolve = roleKey === "author";

  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [resolutionNote, setResolutionNote] = useState("");

  const resolveMutation = useMutation({
    mutationFn: (vars: { id: string; note: string }) =>
      resolveReviewComment(vars.id, "工法编制人员", vars.note.trim() || undefined),
    onSuccess: () => {
      toast.success("已标记为已处理");
      setResolvingId(null);
      setResolutionNote("");
      queryClient.invalidateQueries({ queryKey: ["review_comments"] });
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : "标记失败，请重试";
      toast.error(msg);
    },
  });

  const isManager = roleKey === "manager";
  const isAuthor = roleKey === "author";
  /** 编制人与管理人员均可上传修订版本；定稿仍仅管理人员可操作 */
  const canReviseAndUpload = isManager || isAuthor;
  const isStage2 = stage === "2";
  const isStage3 = stage === "3";
  const isFinalized = record?.status === "approved";

  const nextVersionLabel = useMemo(() => {
    const n = (record?.currentVersion ?? 0) + 1;
    return `V${n}`;
  }, [record?.currentVersion]);

  const COMMENT_STATUS_STYLE: Record<CommentStatus, string> = {
    未处理: "bg-orange-50 text-orange-700 border-orange-200",
    已敦促: "bg-blue-50 text-blue-700 border-blue-200",
    已处理: "bg-green-50 text-green-700 border-green-200",
  };

  const refreshOpinionQueries = () => {
    queryClient.invalidateQueries({ queryKey: ["review_opinion", projectId] });
  };

  if (!projectId || !projectId.trim()) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-sm text-muted-foreground mb-2">项目不存在</p>
          <Link to="/projects" search={{ role: "manager" }} className="text-sm text-brand hover:underline">
            返回项目列表
          </Link>
        </div>
      </div>
    );
  }

  const handleDownload = async () => {
    if (!current?.filePath) {
      toast.error("文件路径为空，无法下载");
      return;
    }
    try {
      const url = await getReviewOpinionVersionDownloadUrl(current.filePath);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "下载失败";
      toast.error(msg);
    }
  };

  const handleStartRevise = () => {
    if (!current) return;
    setReviseStarted(true);
    toast.success("已进入修改流程，可上传定稿版本");
  };

  const handleUploadNew = async (file: File) => {
    if (!record) {
      toast.error("主记录未就绪，无法上传");
      return;
    }
    setUploading(true);
    try {
      const created = await uploadReviewOpinionVersion({
        documentId: record.id,
        projectId,
        stage: apiStage,
        file,
        uploader: ROLE_USER_NAME[roleKey],
        uploaderRole: roleKey,
      });
      setReviseStarted(true);
      refreshOpinionQueries();
      toast.success(`已上传新版本 ${created.label}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "上传失败";
      toast.error(msg);
    } finally {
      setUploading(false);
    }
  };

  const handleFinalize = async () => {
    if (!record) {
      toast.error("主记录未就绪");
      return;
    }
    setFinalizing(true);
    try {
      await approveReviewOpinionDocument(record.id, ROLE_USER_NAME[roleKey]);
      setReviseStarted(false);
      refreshOpinionQueries();
      toast.success("已标记为定稿，阶段4「结果录入」已解锁");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "定稿失败";
      toast.error(msg);
    } finally {
      setFinalizing(false);
    }
  };

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="bg-card border-b border-border sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="h-9 w-9 rounded-md flex items-center justify-center text-brand-foreground shrink-0"
              style={{ background: "var(--gradient-brand)" }}
            >
              <HardHat className="h-5 w-5" />
            </div>
            <div className="leading-tight min-w-0">
              <div className="text-base font-semibold text-foreground truncate">
                评审意见单
              </div>
              <div className="text-xs text-muted-foreground">
                项目编号：{projectId} · 当前角色：{ROLE_LABEL[roleKey]} · 当前阶段：阶段{stage}
              </div>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              navigate({
                to: "/project/$projectId",
                params: { projectId },
                search: { role },
              })
            }
          >
            <ArrowLeft className="h-4 w-4 mr-1.5" />
            返回项目
          </Button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-6 space-y-5">
        {/* Stage banner */}
        <section
          className={`border rounded-lg p-4 ${
            isStage2
              ? "bg-orange-50/40 border-orange-200"
              : "bg-brand-soft/40 border-brand/30"
          }`}
        >
          <div className="flex items-start gap-3">
            <ClipboardList
              className={`h-5 w-5 mt-0.5 ${isStage2 ? "text-orange-600" : "text-brand"}`}
            />
            <div className="flex-1">
              <h2 className="text-sm font-semibold text-foreground">
                {isStage2 ? "阶段2:申报材料 · 初稿展示" : "阶段3:专家评审 · 定稿流程"}
              </h2>
              <p className="text-xs text-muted-foreground mt-1">
                {isStage2
                  ? "由编制人员上传初稿，供专家评审参考。本阶段仅可下载查看，不可修改。"
                  : "管理人员根据专家评审意见整理修订，可多次上传新版本，最终标记为定稿。"}
              </p>
            </div>
          </div>
        </section>

        {/* Current version */}
        <section className="bg-card border border-border rounded-lg p-5">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            <h2 className="text-base font-semibold text-foreground">当前版本</h2>
            {current && (
              <span
                className={`text-xs px-2 py-0.5 rounded border ${STATUS_STYLE[current.status]}`}
              >
                {current.status}
              </span>
            )}
          </div>

          {docLoading ? (
            <div className="text-sm text-muted-foreground py-6 text-center inline-flex items-center justify-center gap-2 w-full">
              <Loader2 className="h-4 w-4 animate-spin" />
              正在加载评审意见单...
            </div>
          ) : docError ? (
            <div className="text-sm text-destructive py-6 text-center">
              加载失败：{docErrorObj instanceof Error ? docErrorObj.message : "未知错误"}
            </div>
          ) : current ? (
            <div className="flex items-start gap-4">
              <div className="h-12 w-12 rounded-md bg-brand-soft text-brand flex items-center justify-center shrink-0">
                <FileText className="h-6 w-6" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <Badge variant="secondary" className="font-mono">
                    {current.version}
                  </Badge>
                  <span className="text-sm font-semibold text-foreground truncate">
                    {current.fileName}
                  </span>
                </div>
                <div className="flex items-center gap-4 text-xs text-muted-foreground flex-wrap">
                  <span className="inline-flex items-center gap-1">
                    <UserIcon className="h-3 w-3" />
                    {current.uploader}
                    <span className="text-muted-foreground/70">
                      （{current.uploaderRole}）
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    {current.uploadedAt}
                  </span>
                </div>
              </div>
              <Button variant="outline" size="sm" onClick={handleDownload}>
                <Download className="h-4 w-4 mr-1.5" />
                下载
              </Button>
            </div>
          ) : (
            <div className="text-sm text-muted-foreground py-6 text-center">
              暂无评审意见单
            </div>
          )}
        </section>

        {/* Version history */}
        {versions.length > 1 && (
          <section className="bg-card border border-border rounded-lg p-5">
            <h2 className="text-base font-semibold text-foreground mb-3">版本记录</h2>
            <div className="divide-y divide-border">
              {[...versions].reverse().map((v, i) => (
                <div
                  key={v.id}
                  className="py-3 flex items-center gap-3 text-sm"
                >
                  <Badge variant="outline" className="font-mono shrink-0">
                    {v.version}
                  </Badge>
                  <div className="flex-1 min-w-0">
                    <div className="truncate text-foreground">{v.fileName}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      {v.uploader}（{v.uploaderRole}） · {v.uploadedAt}
                    </div>
                  </div>
                  <span
                    className={`text-xs px-2 py-0.5 rounded border ${STATUS_STYLE[v.status]}`}
                  >
                    {v.status}
                  </span>
                  {i === 0 && (
                    <Badge variant="secondary" className="text-xs">
                      最新
                    </Badge>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Action area */}
        <section className="bg-card border border-border rounded-lg p-5">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            <h2 className="text-base font-semibold text-foreground">操作区</h2>
            <span className="text-xs text-muted-foreground">
              当前角色：{ROLE_LABEL[roleKey]}
            </span>
          </div>

          {/* Stage 2 — read only */}
          {isStage2 && (
            <div className="flex items-start gap-2 text-sm text-muted-foreground">
              <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
              <div>
                当前为阶段2，仅可下载查看初稿。定稿操作请在阶段3「专家评审」中由管理人员完成。
              </div>
            </div>
          )}

          {/* Stage 3 — 编制人 / 管理人员：整理与上传 */}
          {isStage3 && canReviseAndUpload && !isFinalized && current?.status === "初稿" && (
            <div className="flex flex-wrap gap-2">
              <Button onClick={handleStartRevise}>
                <ClipboardList className="h-4 w-4 mr-1.5" />
                开始整理
              </Button>
              <span className="text-xs text-muted-foreground self-center">
                {isManager
                  ? "进入修改流程后可上传新版本并标记定稿"
                  : "进入修改流程后可上传修订版本"}
              </span>
            </div>
          )}

          {isStage3 && canReviseAndUpload && current?.status === "修改中" && (
            <div className="space-y-4">
              <div className="grid gap-2">
                <Label htmlFor="new-version" className="text-sm">
                  上传新版本（{nextVersionLabel}）
                </Label>
                <Input
                  id="new-version"
                  type="file"
                  accept=".doc,.docx,.pdf"
                  disabled={uploading}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUploadNew(f);
                    e.currentTarget.value = "";
                  }}
                />
              </div>
              {isManager && (
                <div className="flex flex-wrap gap-2 pt-2 border-t border-border">
                  <Button onClick={() => void handleFinalize()} variant="default" disabled={finalizing}>
                    {finalizing ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                        提交中...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-4 w-4 mr-1.5" />
                        确认定稿
                      </>
                    )}
                  </Button>
                  <span className="text-xs text-muted-foreground self-center">
                    确认后将解锁阶段4「结果录入」
                  </span>
                </div>
              )}
              {isAuthor && (
                <p className="text-xs text-muted-foreground pt-2 border-t border-border">
                  上传修订版本后，请等待工法管理人员确认定稿。
                </p>
              )}
            </div>
          )}

          {isStage3 && isFinalized && (
            <div className="flex items-start gap-2 text-sm text-green-700">
              <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
              <div>
                已定稿，本模块进入只读状态。阶段4「结果录入」已解锁，可前往进行下一步。
                <div className="mt-3">
                  <Link
                    to="/project/$projectId"
                    params={{ projectId }}
                    search={{ role }}
                    className="inline-flex items-center justify-center h-9 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium shadow hover:bg-primary/90"
                  >
                    返回项目首页
                  </Link>
                </div>
              </div>
            </div>
          )}

          {isStage3 && !canReviseAndUpload && !isFinalized && (
            <div className="flex items-start gap-2 text-sm text-muted-foreground">
              <Lock className="h-4 w-4 mt-0.5 shrink-0" />
              当前为阶段3，您仅可下载查看当前版本。上传与定稿请由编制人或工法管理人员操作。
            </div>
          )}
        </section>

        {/* 评审评论（与「评审任务工作台」实时同步） */}
        {isStage3 && (
          <section className="bg-card border border-border rounded-lg p-5">
            <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
              <div>
                <h2 className="text-base font-semibold text-foreground inline-flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-brand" />
                  专家/审阅评论
                </h2>
                <p className="text-xs text-muted-foreground mt-1">
                  共 {comments.length} 条 · 状态与评审任务工作台同步
                </p>
              </div>
              {role === "manager" && (
                <Button asChild variant="outline" size="sm">
                  <Link to="/review-tasks" search={{ role }}>
                    <ListChecks className="h-4 w-4 mr-1.5" />
                    打开工作台
                  </Link>
                </Button>
              )}
            </div>

            {/* 发表评论入口（仅 expert / tech-lead） */}
            {canComment && (
              <div className="mb-4 border border-dashed border-border rounded-md p-3 bg-muted/30">
                <Label htmlFor="new-comment" className="text-sm mb-2 block">
                  以「{COMMENTER_NAME[roleKey as "expert" | "tech-lead"]}」身份发表评论
                </Label>
                <Textarea
                  id="new-comment"
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="请输入评审意见..."
                  rows={3}
                  disabled={createMutation.isPending}
                />
                <div className="flex justify-end mt-2">
                  <Button
                    size="sm"
                    onClick={() => {
                      if (!newComment.trim()) {
                        toast.error("评论内容不能为空");
                        return;
                      }
                      createMutation.mutate();
                    }}
                    disabled={createMutation.isPending || !newComment.trim()}
                  >
                    {createMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                        提交中...
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4 mr-1.5" />
                        发表评论
                      </>
                    )}
                  </Button>
                </div>
              </div>
            )}

            {commentsLoading ? (
              <div className="text-sm text-muted-foreground py-6 text-center inline-flex items-center justify-center gap-2 w-full">
                <Loader2 className="h-4 w-4 animate-spin" />
                正在加载评论...
              </div>
            ) : commentsError ? (
              <div className="text-sm text-destructive py-6 text-center">
                加载评论失败：{commentsErrorObj instanceof Error ? commentsErrorObj.message : "未知错误"}
              </div>
            ) : comments.length === 0 ? (
              <div className="text-sm text-muted-foreground py-6 text-center">
                暂无评论
              </div>
            ) : (
              <div className="divide-y divide-border">
                {comments.map((c) => (
                  <div key={c.id} className="py-3 flex items-start gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className="text-sm font-medium text-foreground">
                          {c.commenter}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          （{c.commenterType}）
                        </span>
                        <span
                          className={`text-xs px-2 py-0.5 rounded border ${COMMENT_STATUS_STYLE[c.status]}`}
                        >
                          {c.status}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {c.createdAt}
                        </span>
                      </div>
                      <p className="text-sm text-foreground/90 leading-relaxed">
                        {c.content}
                      </p>
                      {c.status === "已处理" && c.resolutionNote && (
                        <p className="mt-1.5 text-xs text-muted-foreground">
                          处理说明：{c.resolutionNote}
                        </p>
                      )}

                      {canResolve && c.status !== "已处理" && (
                        <div className="mt-2">
                          {resolvingId === c.id ? (
                            <div className="border border-dashed border-border rounded-md p-3 bg-muted/30 space-y-2">
                              <Label htmlFor={`resolution-${c.id}`} className="text-xs">
                                处理说明（可选）
                              </Label>
                              <Textarea
                                id={`resolution-${c.id}`}
                                value={resolutionNote}
                                onChange={(e) => setResolutionNote(e.target.value)}
                                placeholder="请填写处理说明..."
                                rows={2}
                                disabled={resolveMutation.isPending}
                              />
                              <div className="flex justify-end gap-2">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => {
                                    setResolvingId(null);
                                    setResolutionNote("");
                                  }}
                                  disabled={resolveMutation.isPending}
                                >
                                  取消
                                </Button>
                                <Button
                                  size="sm"
                                  onClick={() =>
                                    resolveMutation.mutate({ id: c.id, note: resolutionNote })
                                  }
                                  disabled={resolveMutation.isPending}
                                >
                                  {resolveMutation.isPending ? (
                                    <>
                                      <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                                      提交中...
                                    </>
                                  ) : (
                                    <>
                                      <CheckCircle2 className="h-4 w-4 mr-1.5" />
                                      确认已处理
                                    </>
                                  )}
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setResolvingId(c.id);
                                setResolutionNote("");
                              }}
                            >
                              <CheckCircle2 className="h-4 w-4 mr-1.5" />
                              标记已处理
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
