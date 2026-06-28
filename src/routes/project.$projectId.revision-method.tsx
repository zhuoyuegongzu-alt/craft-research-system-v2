import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ArrowLeft, FileText, Upload, History, CheckCircle2, Download } from "lucide-react";
import { toast } from "sonner";
import {
  getMethodByProject,
  uploadMethodVersion,
  markMethodCompleted,
  getRevisionFileUrl,
  RM_STATUS_LABEL,
  RM_STATUS_STYLE,
  type RevisionMethod,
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

export const Route = createFileRoute("/project/$projectId/revision-method")({
  validateSearch: (s: Record<string, unknown>) => ({
    role: VALID_ROLES.includes(s?.role as RoleKey) ? (s.role as RoleKey) : "manager",
  }),
  head: () => ({ meta: [{ title: "工法正文修订 — 阶段5" }] }),
  component: RevisionMethodPage,
});

function RevisionMethodPage() {
  const { projectId } = Route.useParams();
  const { role } = Route.useSearch();
  const roleKey = role as RoleKey;
  const currentUser = ROLE_USER_NAME[roleKey];
  const projectName = "桥梁施工工法A";

  const [data, setData] = useState<RevisionMethod | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const canUpload = roleKey === "author";
  const canComplete = roleKey === "author";

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const d = await getMethodByProject(projectId);
        if (!cancelled) setData(d);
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

  const handleFile = async (file: File) => {
    setUploading(true);
    try {
      const updated = await uploadMethodVersion({
        project_id: projectId,
        project_name: projectName,
        file,
        uploader: currentUser,
        uploader_role: roleKey,
      });
      setData(updated);
      toast.success(`已上传新版本 V${updated.current_version}`);
    } catch (e: any) {
      toast.error(e?.message ?? "上传失败");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleComplete = async () => {
    try {
      const updated = await markMethodCompleted(projectId, currentUser);
      setData(updated);
      toast.success("已标记为已完成");
    } catch (e: any) {
      toast.error(e?.message ?? "操作失败");
    }
  };

  const versions = data?.versions ?? [];
  const current = versions[versions.length - 1];
  const status = data?.status ?? "empty";

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="bg-card border-b border-border sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="h-5 w-5 text-brand shrink-0" />
            <div className="min-w-0">
              <div className="text-base font-semibold leading-tight truncate">
                工法正文修订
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
        <div className="bg-amber-50/60 border border-amber-200 text-amber-800 text-sm rounded-lg px-4 py-3">
          本阶段用于根据评审意见完善成果材料，仅需修改必要内容，无需全部重新提交。
        </div>

        <section className="bg-card border border-border rounded-lg p-5">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold">当前版本</h2>
              <Badge
                variant="outline"
                className={`font-normal ${RM_STATUS_STYLE[status]}`}
              >
                {RM_STATUS_LABEL[status]}
              </Badge>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setHistoryOpen(true)}
                disabled={versions.length === 0}
              >
                <History className="h-4 w-4 mr-1.5" />
                查看历史版本（{versions.length}）
              </Button>
            </div>
          </div>

          {loading ? (
            <div className="text-sm text-muted-foreground">加载中…</div>
          ) : current ? (
            <div className="space-y-2 text-sm">
              <div>
                当前版本：
                <span className="font-semibold text-brand">{current.label}</span>
              </div>
              <div className="text-muted-foreground">
                文件：{current.file_name} · 上传人：{current.uploader}（
                {ROLE_LABEL[current.uploader_role as RoleKey] ?? current.uploader_role}）·{" "}
                {new Date(current.uploaded_at).toLocaleString()}
              </div>
              {current.file_path && (
                <a
                  href={getRevisionFileUrl(current.file_path) ?? "#"}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-brand hover:underline"
                >
                  <Download className="h-3.5 w-3.5" />
                  下载当前版本
                </a>
              )}
            </div>
          ) : (
            <div className="text-sm text-muted-foreground">暂无版本，请上传 V1。</div>
          )}

          <div className="mt-5 flex flex-wrap gap-2">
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
            {canUpload && (
              <Button
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
              >
                <Upload className="h-4 w-4 mr-1.5" />
                {uploading ? "上传中…" : "上传新版本"}
              </Button>
            )}
            {canComplete && status !== "completed" && versions.length > 0 && (
              <Button variant="outline" onClick={handleComplete}>
                <CheckCircle2 className="h-4 w-4 mr-1.5" />
                标记为已完成
              </Button>
            )}
            {!canUpload && (
              <span className="text-xs text-muted-foreground">
                当前角色无上传权限，仅可查看。
              </span>
            )}
          </div>
        </section>
      </main>

      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>历史版本</DialogTitle>
          </DialogHeader>
          <div className="max-h-[60vh] overflow-y-auto divide-y divide-border">
            {versions.length === 0 ? (
              <div className="text-sm text-muted-foreground py-6 text-center">
                暂无历史版本
              </div>
            ) : (
              [...versions].reverse().map((v) => (
                <div key={v.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium">
                      {v.label} · {v.file_name}
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      {v.uploader}（
                      {ROLE_LABEL[v.uploader_role as RoleKey] ?? v.uploader_role}）·{" "}
                      {new Date(v.uploaded_at).toLocaleString()}
                    </div>
                  </div>
                  {v.file_path && (
                    <a
                      href={getRevisionFileUrl(v.file_path) ?? "#"}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-brand hover:underline shrink-0 inline-flex items-center gap-1"
                    >
                      <Download className="h-3.5 w-3.5" />
                      下载
                    </a>
                  )}
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
