import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  ArrowLeft,
  FileCheck2,
  Upload,
  Send,
  Check,
  X,
  Lock,
  AlertCircle,
  Download,
  FileText,
  ImageIcon,
} from "lucide-react";
import { toast } from "sonner";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchTemplateByModule, getPublicUrl } from "@/features/templates/api";
import type { TemplateRow } from "@/features/templates/types";
import {
  APPLICATION_STATUS_LABEL,
  APPLICATION_STATUS_STYLE,
  approveApplication,
  getApplicationFileUrl,
  loadApplicationSubmission,
  rejectApplication,
  submitApplication,
  uploadApplicationFile,
  type ApplicationSubmission,
} from "@/features/applications/api";

type RoleKey = "author" | "manager" | "tech-lead" | "expert";
const VALID_ROLES: RoleKey[] = ["author", "manager", "tech-lead", "expert"];

const ROLE_LABEL: Record<RoleKey, string> = {
  author: "工法编制人员",
  manager: "工法管理人员",
  "tech-lead": "审阅人",
  expert: "专家组成员",
};

const ROLE_USER: Record<RoleKey, string> = {
  author: "张三",
  manager: "王五",
  "tech-lead": "赵六",
  expert: "李四",
};

export const Route = createFileRoute("/project/$projectId/application")({
  validateSearch: (s: Record<string, unknown>): { role: RoleKey } => {
    const raw = s.role as RoleKey | undefined;
    return { role: raw && VALID_ROLES.includes(raw) ? raw : "author" };
  },
  head: () => ({ meta: [{ title: "申报书模块 — 科研工法管理系统" }] }),
  component: ApplicationPage,
});

function fmt(s?: string | null) {
  if (!s) return "—";
  try {
    return new Date(s).toLocaleString("zh-CN", { hour12: false });
  } catch {
    return s;
  }
}

function SectionError({ title }: { title: string }) {
  return (
    <div className="bg-card border border-border rounded-lg p-5 text-sm text-muted-foreground">
      <AlertCircle className="h-4 w-4 inline mr-1.5 text-amber-600" />
      {title}
    </div>
  );
}

function ApplicationPage() {
  const params = Route.useParams();
  const projectId = params?.projectId ?? "";
  const search = Route.useSearch();
  const role: RoleKey =
    search?.role && VALID_ROLES.includes(search.role) ? search.role : "author";
  const navigate = useNavigate();
  const invalidProject = !projectId || !projectId.trim();

  useEffect(() => {
    if (invalidProject) navigate({ to: "/projects", search: { role } });
  }, [invalidProject, navigate, role]);

  const [submission, setSubmission] = useState<ApplicationSubmission | null>(null);
  const [tpl, setTpl] = useState<TemplateRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [selfApproveOpen, setSelfApproveOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const reload = async () => {
    if (invalidProject) return;
    setLoadError(null);
    try {
      const subPromise = loadApplicationSubmission(projectId).catch((e) => {
        console.error("[application] loadSubmission failed", e);
        return null;
      });
      const tplPromise = fetchTemplateByModule("application").catch((e) => {
        console.error("[application] fetchTemplate failed", e);
        return null;
      });
      const [sub, t] = await Promise.all([subPromise, tplPromise]);
      setSubmission(sub);
      setTpl(t);
      if (!sub) setLoadError("无法加载申报书数据，请稍后重试");
    } catch (e: any) {
      console.error("[application] reload failed", e);
      setLoadError(e?.message ?? "加载失败");
      toast.error(e?.message ?? "加载失败");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  const isAuthor = role === "author";
  const isManager = role === "manager";
  const isViewer = role === "tech-lead" || role === "expert";
  const status = submission?.status ?? "empty";
  const canAuthorUpload = isAuthor && (status === "empty" || status === "rejected");
  // 管理人员可在任意阶段上传新版本（覆盖当前版本，自动进入待审核）
  const canManagerUpload = isManager;
  const canUpload = canAuthorUpload || canManagerUpload;
  const canSubmit = isAuthor && !!submission?.file_path && status !== "submitted" && status !== "approved";
  const canReview = isManager && status === "submitted";
  const uploadedByManager = !!submission?.uploader?.includes("管理人员");

  const onPick = () => fileRef.current?.click();

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !submission) return;
    setUploading(true);
    try {
      const updated = await uploadApplicationFile(
        projectId,
        submission.id,
        file,
        ROLE_USER[role],
        isManager
          ? { autoSubmit: true, uploaderRole: ROLE_LABEL[role] }
          : { uploaderRole: ROLE_LABEL[role] },
      );
      setSubmission(updated);
      toast.success(
        isManager ? "新版本已上传，已进入待审核" : "申报书已上传，请提交审核",
      );
    } catch (err: any) {
      toast.error(err?.message ?? "上传失败");
    } finally {
      setUploading(false);
    }
  };

  const onSubmit = async () => {
    if (!submission) return;
    try {
      await submitApplication(submission.id);
      setSubmission({
        ...submission,
        status: "submitted",
        submitted_at: new Date().toISOString(),
      });
      toast.success("已提交审核");
    } catch (e: any) {
      toast.error(e?.message ?? "提交失败");
    }
  };

  const doApprove = async () => {
    if (!submission) return;
    try {
      await approveApplication(submission.id, ROLE_USER[role]);
      await reload();
      toast.success("已通过审核");
    } catch (e: any) {
      toast.error(e?.message ?? "操作失败");
    }
  };

  const onApprove = () => {
    if (uploadedByManager && isManager) setSelfApproveOpen(true);
    else doApprove();
  };

  const onReject = async () => {
    if (!submission || !rejectReason.trim()) {
      toast.error("请填写退回意见");
      return;
    }
    try {
      await rejectApplication(submission.id, ROLE_USER[role], rejectReason.trim());
      setRejectOpen(false);
      setRejectReason("");
      await reload();
      toast.success("已退回");
    } catch (e: any) {
      toast.error(e?.message ?? "操作失败");
    }
  };

  const fileUrl = getApplicationFileUrl(submission?.file_path);

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-muted/30">
        <header className="bg-card border-b border-border sticky top-0 z-10">
          <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
            <div className="flex items-center gap-2 min-w-0">
              <FileCheck2 className="h-5 w-5 text-brand shrink-0" />
              <div className="leading-tight min-w-0">
                <div className="text-base font-semibold truncate">申报书模块</div>
                <div className="text-xs text-muted-foreground truncate">
                  项目 {projectId} · 当前角色：{ROLE_LABEL[role]}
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
          {loading ? (
            <div className="space-y-4">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-40 w-full" />
              <Skeleton className="h-40 w-full" />
            </div>
          ) : loadError && !submission ? (
            <div className="bg-card border border-border rounded-lg p-6 text-center space-y-3">
              <AlertCircle className="h-6 w-6 text-amber-600 mx-auto" />
              <div className="text-sm text-foreground">页面加载失败，请刷新或联系管理员</div>
              <div className="text-xs text-muted-foreground break-all">{loadError}</div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setLoading(true);
                  reload();
                }}
              >
                重试
              </Button>
            </div>
          ) : (
            <>
              {/* 状态条 */}
              <section className="bg-card border border-border rounded-lg p-4 flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">当前状态：</span>
                  <span
                    className={`text-xs px-2 py-1 rounded border ${APPLICATION_STATUS_STYLE[status] ?? ""}`}
                  >
                    {APPLICATION_STATUS_LABEL[status] ?? "未知"}
                  </span>
                  {status === "approved" && (
                    <span className="text-xs text-muted-foreground">
                      · {submission?.reviewed_by} 于 {fmt(submission?.reviewed_at)} 通过
                    </span>
                  )}
                </div>
                {status === "rejected" && submission?.reject_reason && (
                  <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1">
                    退回意见：{submission.reject_reason}
                  </div>
                )}
              </section>

              {/* ① 模板区（只读） */}
              <ErrorBoundary fallback={<SectionError title="模板区加载失败" />}>
                <TemplateSection tpl={tpl} />
              </ErrorBoundary>

              {/* ② 当前申报书 */}
              <ErrorBoundary fallback={<SectionError title="申报书区加载失败" />}>
                <section className="bg-card border border-border rounded-lg p-5">
                  <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                    <h2 className="text-base font-semibold">当前申报书</h2>
                    {canUpload && (
                      <Button size="sm" onClick={onPick} disabled={uploading}>
                        <Upload className="h-4 w-4 mr-1.5" />
                        {uploading
                          ? "上传中…"
                          : !submission?.file_path
                            ? "上传申报书"
                            : isManager
                              ? "上传新版本"
                              : "重新上传"}
                      </Button>
                    )}
                  </div>
                  <input
                    ref={fileRef}
                    type="file"
                    className="hidden"
                    accept=".doc,.docx,.pdf,.wps"
                    onChange={onFile}
                  />

                  {!submission?.file_path ? (
                    <div className="rounded-md border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                      {canUpload
                        ? "暂无申报书，点击右上角「上传申报书」"
                        : "暂无申报书"}
                    </div>
                  ) : (
                    <div className="rounded-md border border-border p-4 flex items-center gap-3 flex-wrap">
                      <div className="h-10 w-10 rounded bg-brand-soft text-brand flex items-center justify-center shrink-0">
                        <FileText className="h-5 w-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium truncate" title={submission.file_name ?? ""}>
                          {submission.file_name ?? "未命名文件"}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          上传人 {submission.uploader ?? "—"} · {fmt(submission.uploaded_at)}
                          {submission.file_size
                            ? ` · ${(submission.file_size / 1024).toFixed(1)} KB`
                            : ""}
                        </div>
                      </div>
                      {fileUrl && (
                        <a href={fileUrl} target="_blank" rel="noreferrer" download>
                          <Button size="sm" variant="outline">
                            <Download className="h-4 w-4 mr-1.5" />
                            下载
                          </Button>
                        </a>
                      )}
                    </div>
                  )}
                </section>
              </ErrorBoundary>

              {/* ③ 操作区 */}
              <section className="bg-card border border-border rounded-lg p-5">
                <h2 className="text-base font-semibold mb-3">操作区</h2>

                {status === "approved" && (
                  <div className="flex items-center gap-2 text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md px-3 py-2">
                    <Check className="h-4 w-4" />
                    申报书已通过审核。
                  </div>
                )}

                {status === "submitted" && (
                  <div className="flex items-center gap-2 text-sm text-blue-700 bg-blue-50 border border-blue-200 rounded-md px-3 py-2 mb-3">
                    <AlertCircle className="h-4 w-4" />
                    申报书已提交，等待管理人员审核中。
                  </div>
                )}

                {isAuthor && status !== "approved" && (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      onClick={() => setSubmitOpen(true)}
                      disabled={!canSubmit}
                      title={!canSubmit ? "请先上传申报书" : undefined}
                    >
                      {!canSubmit ? (
                        <Lock className="h-4 w-4 mr-1.5" />
                      ) : (
                        <Send className="h-4 w-4 mr-1.5" />
                      )}
                      提交审核
                    </Button>
                    {status === "submitted" && (
                      <p className="text-xs text-muted-foreground self-center">
                        审核期间禁止修改申报书
                      </p>
                    )}
                  </div>
                )}

                {canReview && (
                  <div className="flex flex-wrap gap-2">
                    <Button onClick={onApprove}>
                      <Check className="h-4 w-4 mr-1.5" />
                      通过
                    </Button>
                    <Button variant="outline" onClick={() => setRejectOpen(true)}>
                      <X className="h-4 w-4 mr-1.5" />
                      退回修改
                    </Button>
                  </div>
                )}

                {isManager && status !== "submitted" && status !== "approved" && (
                  <p className="text-sm text-muted-foreground">
                    {status === "empty"
                      ? "暂无申报书。可点击「上传申报书」直接上传新版本。"
                      : "可在上方「上传新版本」覆盖当前版本。"}
                  </p>
                )}

                {isViewer && (
                  <p className="text-sm text-muted-foreground">
                    当前角色仅可查看，无操作权限。
                  </p>
                )}
              </section>
            </>
          )}
        </main>

        <AlertDialog open={submitOpen} onOpenChange={setSubmitOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>确认提交审核？</AlertDialogTitle>
              <AlertDialogDescription>
                提交后申报书将进入待审核状态，期间不可修改。
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>取消</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  setSubmitOpen(false);
                  onSubmit();
                }}
              >
                确认提交
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AlertDialog open={rejectOpen} onOpenChange={setRejectOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>退回修改</AlertDialogTitle>
              <AlertDialogDescription>
                请填写退回意见，编制人员将根据意见重新上传申报书。
              </AlertDialogDescription>
            </AlertDialogHeader>
            <Textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="例如：第三章数据缺失，请补充现场实测值"
              rows={3}
            />
            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => setRejectReason("")}>
                取消
              </AlertDialogCancel>
              <AlertDialogAction onClick={onReject}>确认退回</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AlertDialog open={selfApproveOpen} onOpenChange={setSelfApproveOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>确认通过自己上传的版本？</AlertDialogTitle>
              <AlertDialogDescription>
                你正在审核自己上传的版本，确认通过？
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>取消</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  setSelfApproveOpen(false);
                  doApprove();
                }}
              >
                确认通过
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </ErrorBoundary>
  );
}

function TemplateSection({ tpl }: { tpl: TemplateRow | null }) {
  if (!tpl) {
    return (
      <section className="bg-card border border-border rounded-lg p-5">
        <h2 className="text-base font-semibold mb-2">申报书模板</h2>
        <p className="text-sm text-muted-foreground">
          暂无模板，请联系管理员在「系统模板」中配置申报书模板。
        </p>
      </section>
    );
  }

  const fileUrl = tpl.kind === "file" ? getPublicUrl(tpl.file_path) : null;
  const images = Array.isArray(tpl.showcase_images) ? tpl.showcase_images : [];

  return (
    <section className="bg-card border border-border rounded-lg p-5">
      <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
        <div>
          <h2 className="text-base font-semibold">申报书模板</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            模板由管理员统一维护，项目侧仅可查看与下载
          </p>
        </div>
        {tpl.kind === "file" && fileUrl && (
          <a href={fileUrl} target="_blank" rel="noreferrer" download>
            <Button size="sm" variant="outline">
              <Download className="h-4 w-4 mr-1.5" />
              下载模板
            </Button>
          </a>
        )}
      </div>

      {tpl.description && (
        <p className="text-sm text-foreground/80 whitespace-pre-wrap mb-3">
          {tpl.description}
        </p>
      )}

      {tpl.kind === "file" && tpl.file_name && (
        <div className="rounded-md border border-border p-3 flex items-center gap-2 text-sm">
          <FileText className="h-4 w-4 text-brand" />
          <span className="truncate">{tpl.file_name}</span>
        </div>
      )}

      {tpl.kind === "showcase" && (
        <>
          {images.length === 0 ? (
            <p className="text-sm text-muted-foreground">暂无示例图</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {images.map((img, i) => (
                <div key={i} className="rounded-md border border-border overflow-hidden">
                  <div className="aspect-video bg-muted">
                    {img?.url ? (
                      <img
                        src={img.url}
                        alt={img.caption ?? `示例 ${i + 1}`}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="flex items-center justify-center h-full text-xs text-muted-foreground">
                        <ImageIcon className="h-4 w-4 mr-1" />
                        无预览
                      </div>
                    )}
                  </div>
                  {img?.caption && (
                    <div className="text-xs text-muted-foreground p-2 truncate">
                      {img.caption}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
          {tpl.showcase_notes && (
            <p className="text-xs text-muted-foreground mt-3 whitespace-pre-wrap">
              {tpl.showcase_notes}
            </p>
          )}
        </>
      )}
    </section>
  );
}
