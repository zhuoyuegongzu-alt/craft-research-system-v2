import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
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
  ImageIcon,
  Upload,
  Trash2,
  Send,
  Check,
  X,
  Lock,
  AlertCircle,
  FileText,
  Download,
  Eye,
} from "lucide-react";
import { toast } from "sonner";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchTemplateByModule, getPublicUrl } from "@/features/templates/api";
import type { TemplateRow } from "@/features/templates/types";
import {
  PHOTO_STATUS_LABEL,
  PHOTO_STATUS_STYLE,
  approveSubmission,
  deletePhoto,
  getPhotoUrl,
  loadSubmission,
  rejectSubmission,
  submitForReview,
  uploadPhoto,
  type PhotoFile,
  type PhotoSubmission,
} from "@/features/photos/api";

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

export const Route = createFileRoute("/project/$projectId/photos")({
  validateSearch: (s: Record<string, unknown>): { role: RoleKey } => {
    const raw = s.role as RoleKey | undefined;
    return { role: raw && VALID_ROLES.includes(raw) ? raw : "author" };
  },
  head: () => ({ meta: [{ title: "照片模块 — 科研工法管理系统" }] }),
  component: PhotosPage,
});

function PhotosPage() {
  const params = Route.useParams();
  const projectId = params?.projectId ?? "";
  const search = Route.useSearch();
  const role: RoleKey = (search?.role && VALID_ROLES.includes(search.role)) ? search.role : "author";
  const navigate = useNavigate();
  const invalidProject = !projectId || !projectId.trim();

  // projectId 非空校验：无效则跳回
  useEffect(() => {
    if (invalidProject) navigate({ to: "/projects", search: { role } });
  }, [invalidProject, navigate, role]);

  const [submission, setSubmission] = useState<PhotoSubmission | null>(null);
  const [tpl, setTpl] = useState<TemplateRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const reload = async () => {
    if (invalidProject) return;
    setLoadError(null);
    try {
      const subPromise = loadSubmission(projectId).catch((e) => {
        console.error("[photos] loadSubmission failed", e);
        return null;
      });
      const tplPromise = fetchTemplateByModule("photo").catch((e) => {
        console.error("[photos] fetchTemplateByModule failed", e);
        return null;
      });
      const [sub, t] = await Promise.all([subPromise, tplPromise]);
      setSubmission(sub);
      setTpl(t);
      if (!sub) setLoadError("无法加载照片提交记录，请稍后重试");
    } catch (e: any) {
      console.error("[photos] reload failed", e);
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
  const editable = isAuthor && (status === "empty" || status === "uploaded" || status === "rejected");
  const canSubmit = isAuthor && (status === "uploaded" || status === "rejected") && (submission?.files.length ?? 0) > 0;
  const canReview = isManager && status === "pending";

  const onPick = () => fileRef.current?.click();

  const onFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!files.length || !submission) return;
    setUploading(true);
    try {
      for (const f of files) {
        if (!f.type.startsWith("image/")) {
          toast.error(`${f.name} 不是图片，已跳过`);
          continue;
        }
        const row = await uploadPhoto(projectId, submission.id, f, ROLE_USER[role]);
        setSubmission((prev) =>
          prev ? { ...prev, files: [...prev.files, row], status: "uploaded" } : prev,
        );
      }
      toast.success("照片已上传");
    } catch (err: any) {
      toast.error(err?.message ?? "上传失败");
    } finally {
      setUploading(false);
    }
  };

  const onDelete = async (f: PhotoFile) => {
    try {
      await deletePhoto(f);
      setSubmission((prev) => {
        if (!prev) return prev;
        const remaining = prev.files.filter((x) => x.id !== f.id);
        return {
          ...prev,
          files: remaining,
          status: remaining.length === 0 ? "empty" : prev.status,
        };
      });
      toast.success("已删除");
    } catch (e: any) {
      toast.error(e?.message ?? "删除失败");
    }
  };

  const onSubmit = async () => {
    if (!submission) return;
    try {
      await submitForReview(submission.id);
      setSubmission({ ...submission, status: "pending", submitted_at: new Date().toISOString() });
      toast.success("已提交审核");
    } catch (e: any) {
      toast.error(e?.message ?? "提交失败");
    }
  };

  const onApprove = async () => {
    if (!submission) return;
    try {
      await approveSubmission(submission.id, ROLE_USER[role]);
      await reload();
      toast.success("已通过审核");
    } catch (e: any) {
      toast.error(e?.message ?? "操作失败");
    }
  };

  const onReject = async () => {
    if (!submission || !rejectReason.trim()) {
      toast.error("请填写退回原因");
      return;
    }
    try {
      await rejectSubmission(submission.id, ROLE_USER[role], rejectReason.trim());
      setRejectOpen(false);
      setRejectReason("");
      await reload();
      toast.success("已退回");
    } catch (e: any) {
      toast.error(e?.message ?? "操作失败");
    }
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-muted/30">
        <header className="bg-card border-b border-border sticky top-0 z-10">
          <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
            <div className="flex items-center gap-2 min-w-0">
              <ImageIcon className="h-5 w-5 text-brand shrink-0" />
              <div className="leading-tight min-w-0">
                <div className="text-base font-semibold truncate">照片模块</div>
                <div className="text-xs text-muted-foreground truncate">
                  项目 {projectId} · 当前角色：{ROLE_LABEL[role]}
                </div>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate({ to: "/project/$projectId", params: { projectId }, search: { role } })}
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
              <Skeleton className="h-64 w-full" />
            </div>
          ) : loadError && !submission ? (
            <div className="bg-card border border-border rounded-lg p-6 text-center space-y-3">
              <AlertCircle className="h-6 w-6 text-amber-600 mx-auto" />
              <div className="text-sm text-foreground">页面加载失败，请刷新或联系管理员</div>
              <div className="text-xs text-muted-foreground break-all">{loadError}</div>
              <Button size="sm" variant="outline" onClick={() => { setLoading(true); reload(); }}>
                重试
              </Button>
            </div>
          ) : (
            <>
              {/* 状态条 */}
              <section className="bg-card border border-border rounded-lg p-4 flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">当前状态：</span>
                  <span className={`text-xs px-2 py-1 rounded border ${PHOTO_STATUS_STYLE[status] ?? ""}`}>
                    {PHOTO_STATUS_LABEL[status] ?? "未知"}
                  </span>
                  {status === "approved" && (
                    <span className="text-xs text-muted-foreground">
                      · {submission?.reviewed_by} 于 {fmt(submission?.reviewed_at)} 通过
                    </span>
                  )}
                </div>
                {status === "rejected" && submission?.reject_reason && (
                  <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1">
                    退回原因：{submission.reject_reason}
                  </div>
                )}
              </section>

              {/* ① 模板区 */}
              <ErrorBoundary fallback={<SectionError title="模板区加载失败" />}>
                <TemplateSection tpl={tpl} role={role} />
              </ErrorBoundary>

              {/* ② 上传区 */}
              <ErrorBoundary fallback={<SectionError title="上传区加载失败" />}>
                <section className="bg-card border border-border rounded-lg p-5">
                  <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                    <h2 className="text-base font-semibold">现场照片</h2>
                    {editable && (
                      <Button size="sm" onClick={onPick} disabled={uploading}>
                        <Upload className="h-4 w-4 mr-1.5" />
                        {uploading ? "上传中…" : "上传照片"}
                      </Button>
                    )}
                  </div>
                  <input
                    ref={fileRef}
                    type="file"
                    className="hidden"
                    accept="image/*"
                    multiple
                    onChange={onFiles}
                  />

                  {(submission?.files?.length ?? 0) === 0 ? (
                    <div className="rounded-md border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                      {editable ? "暂无上传内容，点击右上角「上传照片」开始" : "暂无上传内容"}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                      {(submission?.files ?? []).map((f) => (
                        <PhotoCard
                          key={f.id}
                          file={f}
                          canDelete={editable}
                          onDelete={() => onDelete(f)}
                        />
                      ))}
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
                    照片模块已通过审核，可进入下一阶段。
                  </div>
                )}

                {status === "pending" && (
                  <div className="flex items-center gap-2 text-sm text-orange-700 bg-orange-50 border border-orange-200 rounded-md px-3 py-2 mb-3">
                    <AlertCircle className="h-4 w-4" />
                    照片已提交，等待管理人员审核中。
                  </div>
                )}

                {isAuthor && status !== "approved" && (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      onClick={() => setSubmitOpen(true)}
                      disabled={!canSubmit}
                      title={!canSubmit ? "请先上传照片" : undefined}
                    >
                      {!canSubmit ? <Lock className="h-4 w-4 mr-1.5" /> : <Send className="h-4 w-4 mr-1.5" />}
                      提交审核
                    </Button>
                    {status === "pending" && (
                      <p className="text-xs text-muted-foreground self-center">
                        审核期间禁止修改照片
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

                {isManager && status !== "pending" && status !== "approved" && (
                  <p className="text-sm text-muted-foreground">
                    编制人员尚未提交审核，暂无可执行操作。
                  </p>
                )}

                {isViewer && (
                  <p className="text-sm text-muted-foreground">当前角色仅可查看，无操作权限。</p>
                )}
              </section>
            </>
          )}
        </main>

        {/* 提交审核确认 */}
        <AlertDialog open={submitOpen} onOpenChange={setSubmitOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>确认提交审核？</AlertDialogTitle>
              <AlertDialogDescription>
                提交后照片将进入待审核状态，期间不可修改或删除。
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

        {/* 退回原因 */}
        <AlertDialog open={rejectOpen} onOpenChange={setRejectOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>退回修改</AlertDialogTitle>
              <AlertDialogDescription>
                请填写退回原因，编制人员将根据原因重新上传照片。
              </AlertDialogDescription>
            </AlertDialogHeader>
            <Textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="例如：照片分辨率不足，请补拍关键工序"
              rows={3}
            />
            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => setRejectReason("")}>取消</AlertDialogCancel>
              <AlertDialogAction onClick={onReject}>确认退回</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </ErrorBoundary>
  );
}

function PhotoCard({
  file,
  canDelete,
  onDelete,
}: {
  file: PhotoFile;
  canDelete: boolean;
  onDelete: () => void;
}) {
  const url = getPhotoUrl(file.file_path);
  return (
    <div className="rounded-md border border-border overflow-hidden bg-muted/30 group">
      <div className="aspect-square bg-muted relative">
        {url ? (
          <a href={url} target="_blank" rel="noreferrer">
            <img src={url} alt={file.file_name} className="w-full h-full object-cover" />
          </a>
        ) : (
          <div className="flex items-center justify-center h-full text-muted-foreground text-xs">
            无预览
          </div>
        )}
      </div>
      <div className="p-2 space-y-1.5">
        <div className="text-xs font-medium truncate" title={file.file_name}>
          {file.file_name}
        </div>
        <div className="text-[11px] text-muted-foreground">{fmt(file.uploaded_at)}</div>
        {canDelete && (
          <Button
            size="sm"
            variant="ghost"
            className="w-full h-7 text-destructive hover:text-destructive"
            onClick={onDelete}
          >
            <Trash2 className="h-3.5 w-3.5 mr-1" />
            删除
          </Button>
        )}
      </div>
    </div>
  );
}

function TemplateSection({ tpl, role }: { tpl: TemplateRow | null; role: RoleKey }) {
  const isManager = role === "manager";
  return (
    <section className="bg-card border border-border rounded-lg p-5">
      <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
        <div>
          <h2 className="text-base font-semibold inline-flex items-center gap-2">
            <FileText className="h-4 w-4 text-brand" />
            照片模板
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            系统级资源 · 由管理人员统一维护，告诉您需要拍什么、怎么拍
          </p>
        </div>
        {isManager && (
          <Link to="/admin/templates" search={{ role: "manager" }}>
            <Button size="sm" variant="outline">
              去模板管理
            </Button>
          </Link>
        )}
      </div>

      {!tpl ? (
        <div className="rounded-md border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
          尚未配置照片模板
        </div>
      ) : (
        <div className="space-y-3">
          {tpl.showcase_notes && (
            <div className="rounded-md bg-muted/40 border border-border p-3 text-sm whitespace-pre-wrap">
              {tpl.showcase_notes}
            </div>
          )}
          {tpl.showcase_images.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {tpl.showcase_images.map((img, i) => (
                <a
                  key={i}
                  href={img.url}
                  target="_blank"
                  rel="noreferrer"
                  className="block rounded-md border border-border overflow-hidden bg-muted/30 group"
                >
                  <div className="aspect-square">
                    <img
                      src={img.url}
                      alt={img.caption || `示例 ${i + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  {img.caption && (
                    <div className="px-2 py-1 text-[11px] text-muted-foreground truncate">
                      {img.caption}
                    </div>
                  )}
                </a>
              ))}
            </div>
          ) : tpl.file_path ? (
            <FileTemplateRow tpl={tpl} />
          ) : (
            <div className="rounded-md border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
              管理人员尚未上传示例图或说明文件
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function FileTemplateRow({ tpl }: { tpl: TemplateRow }) {
  const url = getPublicUrl(tpl.file_path);
  return (
    <div className="rounded-md border border-border bg-muted/40 p-3 flex items-center justify-between gap-3 flex-wrap">
      <div className="flex items-center gap-2 min-w-0">
        <FileText className="h-4 w-4 text-brand shrink-0" />
        <span className="text-sm truncate">{tpl.file_name}</span>
      </div>
      {url && (
        <div className="flex gap-1.5">
          <a href={url} target="_blank" rel="noreferrer">
            <Button size="sm" variant="ghost" className="h-7">
              <Eye className="h-3.5 w-3.5 mr-1" />
              预览
            </Button>
          </a>
          <a href={url} download>
            <Button size="sm" variant="outline" className="h-7">
              <Download className="h-3.5 w-3.5 mr-1" />
              下载
            </Button>
          </a>
        </div>
      )}
    </div>
  );
}

function SectionError({ title }: { title: string }) {
  return (
    <section className="bg-card border border-border rounded-lg p-5 text-sm text-muted-foreground">
      <div className="flex items-center gap-2 text-amber-700">
        <AlertCircle className="h-4 w-4" />
        {title}，请刷新或联系管理员
      </div>
    </section>
  );
}

function fmt(s?: string | null): string {
  if (!s) return "";
  const d = new Date(s);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
