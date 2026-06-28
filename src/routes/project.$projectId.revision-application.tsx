import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ArrowLeft, FileCheck2, Upload, Download, RefreshCw, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import {
  getApplicationByProject,
  setApplicationResubmit,
  uploadRevisionApplication,
  getRevisionFileUrl,
  RA_RESUBMIT_LABEL,
  RA_RESUBMIT_STYLE,
  type RevisionApplication,
} from "@/features/revision/api";

type RoleKey = "author" | "manager" | "tech-lead" | "expert";
const VALID_ROLES: RoleKey[] = ["author", "manager", "tech-lead", "expert"];
const ROLE_LABEL: Record<RoleKey, string> = {
  author: "工法编制人员",
  manager: "工法管理人员",
  "tech-lead": "审阅人",
  expert: "专家组成员",
};
const ROLE_USER_NAME: Record<RoleKey, string> = {
  author: "李编制",
  manager: "张管理",
  "tech-lead": "王审阅",
  expert: "赵专家",
};

export const Route = createFileRoute("/project/$projectId/revision-application")({
  validateSearch: (s: Record<string, unknown>) => ({
    role: VALID_ROLES.includes(s?.role as RoleKey) ? (s.role as RoleKey) : "manager",
  }),
  head: () => ({ meta: [{ title: "申报书修订 — 阶段5" }] }),
  component: RevisionApplicationPage,
});

function RevisionApplicationPage() {
  const { projectId } = Route.useParams();
  const { role } = Route.useSearch();
  const roleKey = role as RoleKey;
  const currentUser = ROLE_USER_NAME[roleKey];
  const projectName = "桥梁施工工法A";

  const [data, setData] = useState<RevisionApplication | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const canEdit = roleKey === "author";

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const d = await getApplicationByProject(projectId);
        if (!cancelled) {
          setData(d);
          // 仅编制人员首次进入未确认时弹窗
          if (canEdit && (!d || d.need_resubmit === "unconfirmed")) {
            setConfirmOpen(true);
          }
        }
      } catch (e: any) {
        toast.error(e?.message ?? "加载失败");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  const handleConfirm = async (modified: boolean) => {
    setBusy(true);
    try {
      const updated = await setApplicationResubmit({
        project_id: projectId,
        project_name: projectName,
        need_resubmit: modified ? "need_resubmit" : "reuse_original",
        confirmed_by: currentUser,
      });
      setData(updated);
      setConfirmOpen(false);
      toast.success(modified ? "已标记需更新申报书" : "已确认沿用原版本");
    } catch (e: any) {
      toast.error(e?.message ?? "操作失败");
    } finally {
      setBusy(false);
    }
  };

  const handleFile = async (file: File) => {
    setBusy(true);
    try {
      const updated = await uploadRevisionApplication({
        project_id: projectId,
        project_name: projectName,
        file,
        uploader: currentUser,
      });
      setData(updated);
      toast.success("已上传新版本申报书");
    } catch (e: any) {
      toast.error(e?.message ?? "上传失败");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const status = data?.need_resubmit ?? "unconfirmed";

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="bg-card border-b border-border sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <FileCheck2 className="h-5 w-5 text-brand shrink-0" />
            <div className="min-w-0">
              <div className="text-base font-semibold leading-tight truncate">
                申报书修订
              </div>
              <div className="text-xs text-muted-foreground truncate">
                阶段5 · 当前角色：{ROLE_LABEL[roleKey]} · {currentUser}
              </div>
            </div>
          </div>
          <Link to="/project/$projectId" params={{ projectId }} search={{ role }}>
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4 mr-1.5" />
              返回项目
            </Button>
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-6 space-y-5">
        {canEdit && (
          <div className="bg-amber-50/60 border border-amber-200 text-amber-800 text-sm rounded-lg px-4 py-3">
            关键判断：是否对编制人员名单进行了修改？如已修改，必须重新上传申报书；否则可沿用原版本。
          </div>
        )}

        {!canEdit ? (
          <section className="bg-card border border-border rounded-lg p-5">
            <h2 className="text-base font-semibold mb-4">申报书</h2>
            {loading ? (
              <div className="text-sm text-muted-foreground">加载中…</div>
            ) : data?.file_path ? (
              <div className="space-y-2 text-sm">
                <div className="text-green-700">✓ 已上传新版本申报书</div>
                <div className="text-muted-foreground">
                  文件：{data.file_name} · 上传人：{data.uploader} ·{" "}
                  {data.uploaded_at && new Date(data.uploaded_at).toLocaleString()}
                </div>
                <a
                  href={getRevisionFileUrl(data.file_path) ?? "#"}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-brand hover:underline"
                >
                  <Download className="h-3.5 w-3.5" />
                  下载当前版本
                </a>
              </div>
            ) : status === "reuse_original" ? (
              <div className="space-y-2 text-sm">
                <div className="text-green-700">✓ 沿用原版本申报书（编制人员未修改）</div>
                <div className="text-xs text-muted-foreground">
                  确认人：{data?.confirmed_by} ·{" "}
                  {data?.confirmed_at && new Date(data.confirmed_at).toLocaleString()}
                </div>
              </div>
            ) : (
              <div className="text-sm text-muted-foreground">尚未上传 / 编制人员尚未确认</div>
            )}
          </section>
        ) : (
          <section className="bg-card border border-border rounded-lg p-5">
            <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold">当前状态</h2>
                <Badge
                  variant="outline"
                  className={`font-normal ${RA_RESUBMIT_STYLE[status]}`}
                >
                  {RA_RESUBMIT_LABEL[status]}
                </Badge>
              </div>
              {status !== "unconfirmed" && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setConfirmOpen(true)}
                >
                  <RefreshCw className="h-4 w-4 mr-1.5" />
                  重新判断
                </Button>
              )}
            </div>

            {loading ? (
              <div className="text-sm text-muted-foreground">加载中…</div>
            ) : status === "unconfirmed" ? (
              <div className="space-y-3">
                <div className="flex items-start gap-2 text-sm">
                  <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5" />
                  <span>请先确认是否对编制人员名单进行了修改。</span>
                </div>
                <Button onClick={() => setConfirmOpen(true)}>确认是否修改</Button>
              </div>
            ) : status === "need_resubmit" ? (
              <div className="space-y-3">
                <div className="flex items-start gap-2 text-sm text-amber-700">
                  <AlertTriangle className="h-4 w-4 mt-0.5" />
                  <span>需更新 — 编制人员已修改，请重新上传申报书。</span>
                </div>
                {data?.file_path ? (
                  <div className="text-sm text-muted-foreground space-y-1">
                    <div>
                      已上传：{data.file_name} · {data.uploader} ·{" "}
                      {data.uploaded_at && new Date(data.uploaded_at).toLocaleString()}
                    </div>
                    <a
                      href={getRevisionFileUrl(data.file_path) ?? "#"}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-brand hover:underline"
                    >
                      <Download className="h-3.5 w-3.5" />
                      下载当前版本
                    </a>
                  </div>
                ) : (
                  <div className="text-xs text-muted-foreground">尚未上传新版本</div>
                )}
                <div>
                  <input
                    ref={fileRef}
                    type="file"
                    className="hidden"
                    accept=".doc,.docx,.pdf"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFile(f);
                    }}
                  />
                  <Button onClick={() => fileRef.current?.click()} disabled={busy}>
                    <Upload className="h-4 w-4 mr-1.5" />
                    {data?.file_path ? "重新上传新版本" : "上传新版本"}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-sm">
                <div className="text-green-700">
                  ✓ 已确认沿用原版本（编制人员未修改），无需上传新申报书。
                </div>
                <div className="text-xs text-muted-foreground">
                  确认人：{data?.confirmed_by} ·{" "}
                  {data?.confirmed_at && new Date(data.confirmed_at).toLocaleString()}
                </div>
              </div>
            )}
          </section>
        )}
      </main>

      <Dialog open={confirmOpen} onOpenChange={(o) => canEdit && setConfirmOpen(o)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>是否已对编制人员名单进行修改？</DialogTitle>
            <DialogDescription>
              如已修改，需重新提交申报书；否则可沿用原版本。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              variant="outline"
              disabled={busy || !canEdit}
              onClick={() => handleConfirm(false)}
            >
              否（未修改，沿用原版本）
            </Button>
            <Button
              disabled={busy || !canEdit}
              onClick={() => handleConfirm(true)}
            >
              是（已修改，需重新上传）
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
