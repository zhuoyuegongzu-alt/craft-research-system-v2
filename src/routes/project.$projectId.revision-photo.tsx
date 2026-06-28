import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Image as ImageIcon, Upload, Link2 } from "lucide-react";
import { toast } from "sonner";
import {
  getPhotoByProject,
  uploadRevisionPhoto,
  markPhotoReuseStage2,
  getRevisionFileUrl,
  RP_STATUS_LABEL,
  RP_STATUS_STYLE,
  type RevisionPhoto,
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

export const Route = createFileRoute("/project/$projectId/revision-photo")({
  validateSearch: (s: Record<string, unknown>) => ({
    role: VALID_ROLES.includes(s?.role as RoleKey) ? (s.role as RoleKey) : "manager",
  }),
  head: () => ({ meta: [{ title: "照片修订 — 阶段5" }] }),
  component: RevisionPhotoPage,
});

function RevisionPhotoPage() {
  const { projectId } = Route.useParams();
  const { role } = Route.useSearch();
  const roleKey = role as RoleKey;
  const currentUser = ROLE_USER_NAME[roleKey];
  const projectName = "桥梁施工工法A";

  const [data, setData] = useState<RevisionPhoto | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const canEdit = roleKey === "author";

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const d = await getPhotoByProject(projectId);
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
    setBusy(true);
    try {
      const updated = await uploadRevisionPhoto({
        project_id: projectId,
        project_name: projectName,
        file,
        uploader: currentUser,
      });
      setData(updated);
      toast.success("照片已更新（覆盖原版本）");
    } catch (e: any) {
      toast.error(e?.message ?? "上传失败");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleReuse = async () => {
    setBusy(true);
    try {
      const updated = await markPhotoReuseStage2({
        project_id: projectId,
        project_name: projectName,
        updated_by: currentUser,
      });
      setData(updated);
      toast.success("已标记为沿用阶段2 版本");
    } catch (e: any) {
      toast.error(e?.message ?? "操作失败");
    } finally {
      setBusy(false);
    }
  };

  const status = data?.status ?? "empty";
  const previewUrl = data?.file_path ? getRevisionFileUrl(data.file_path) : null;

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="bg-card border-b border-border sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <ImageIcon className="h-5 w-5 text-brand shrink-0" />
            <div className="min-w-0">
              <div className="text-base font-semibold leading-tight truncate">
                照片修订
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
          照片为单版本覆盖：上传新照片会替换旧文件，不保留历史链。如无需更新，可直接「沿用阶段2 版本」。
        </div>

        <section className="bg-card border border-border rounded-lg p-5">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold">当前状态</h2>
              <Badge
                variant="outline"
                className={`font-normal ${RP_STATUS_STYLE[status]}`}
              >
                {RP_STATUS_LABEL[status]}
              </Badge>
            </div>
          </div>

          {loading ? (
            <div className="text-sm text-muted-foreground">加载中…</div>
          ) : status === "updated" && data?.file_path ? (
            <div className="space-y-3">
              <div className="text-sm text-muted-foreground">
                文件：{data.file_name} · 上传人：{data.uploader} ·{" "}
                {data.uploaded_at && new Date(data.uploaded_at).toLocaleString()}
              </div>
              {previewUrl && (
                <img
                  src={previewUrl}
                  alt={data.file_name ?? "preview"}
                  className="max-h-72 rounded border border-border"
                />
              )}
              <div className="text-sm font-medium text-green-700">
                ✓ 当前版本已更新
              </div>
            </div>
          ) : status === "reuse_stage2" ? (
            <div className="text-sm text-muted-foreground">
              已确认沿用阶段2 照片，无需重新上传。
            </div>
          ) : (
            <div className="text-sm text-muted-foreground">
              暂未操作。请上传新照片，或选择沿用阶段2 版本。
            </div>
          )}

          {canEdit && (
            <div className="mt-5 flex flex-wrap gap-2">
              <input
                ref={fileRef}
                type="file"
                className="hidden"
                accept="image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFile(f);
                }}
              />
              <Button onClick={() => fileRef.current?.click()} disabled={busy}>
                <Upload className="h-4 w-4 mr-1.5" />
                {status === "updated" ? "重新上传（覆盖）" : "上传新照片"}
              </Button>
              {status !== "reuse_stage2" && (
                <Button variant="outline" onClick={handleReuse} disabled={busy}>
                  <Link2 className="h-4 w-4 mr-1.5" />
                  沿用阶段2 版本
                </Button>
              )}
            </div>
          )}
          {!canEdit && (
            <div className="mt-4 text-xs text-muted-foreground">
              当前角色无操作权限，仅可查看。
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
