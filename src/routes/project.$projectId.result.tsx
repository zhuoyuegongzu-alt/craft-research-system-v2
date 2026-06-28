import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  HardHat,
  ArrowLeft,
  ListTodo,
  CheckCircle2,
  Save,
  Loader2,
  Pencil,
} from "lucide-react";
import { toast } from "sonner";
import {
  getResultByProject,
  upsertResult,
  RESULT_LABEL,
  RESULT_STYLE,
  type ResultType,
  type ReviewResult,
} from "@/features/review-results/api";

type RoleKey = "author" | "manager" | "tech-lead" | "expert";
const VALID_ROLES: RoleKey[] = ["author", "manager", "tech-lead", "expert"];

export const Route = createFileRoute("/project/$projectId/result")({
  validateSearch: (s: Record<string, unknown>) => {
    const raw = s.role as RoleKey | undefined;
    return { role: raw && VALID_ROLES.includes(raw) ? raw : ("manager" as RoleKey) };
  },
  head: () => ({ meta: [{ title: "评审结果录入 — 科研工法管理系统" }] }),
  component: ResultPage,
});

const PROJECT_NAMES: Record<string, string> = {
  p1: "桥梁施工工法A",
  p2: "隧道施工工法B",
  p3: "市政管网工法C",
  p4: "高层建筑模板工法D",
  p5: "地铁盾构施工工法E",
  p6: "装配式建筑工法F",
};

const RESULT_OPTIONS: { value: ResultType; title: string; desc: string }[] = [
  { value: "company", title: "公司工法", desc: "通过评审，认定为公司级工法成果" },
  { value: "group", title: "公司及集团级工法", desc: "通过评审，推荐为公司及集团级工法成果" },
  { value: "rejected", title: "不通过", desc: "未通过评审，需修订或终止" },
];

function ResultPage() {
  const { projectId } = Route.useParams();
  const { role } = Route.useSearch();
  const navigate = useNavigate();

  const projectName = PROJECT_NAMES[projectId] ?? "未命名项目";

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [existing, setExisting] = useState<ReviewResult | null>(null);
  const [editing, setEditing] = useState(false);

  const [resultType, setResultType] = useState<ResultType | null>(null);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const r = await getResultByProject(projectId);
        if (!alive) return;
        setExisting(r);
        if (r) {
          setResultType(r.result_type);
          setNotes(r.notes ?? "");
          setEditing(false);
        } else {
          setEditing(true);
        }
      } catch (e) {
        if (!alive) return;
        setLoadError(e instanceof Error ? e.message : "加载失败");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [projectId]);

  const canEdit = role === "manager";

  const handleSave = async () => {
    if (!resultType) {
      toast.error("请选择评审结果");
      return;
    }
    setSaving(true);
    try {
      const saved = await upsertResult({
        project_id: projectId,
        project_name: projectName,
        result_type: resultType,
        notes: notes.trim() || null,
        recorded_by: role,
      });
      setExisting(saved);
      setEditing(false);
      toast.success(existing ? "结果已更新" : "结果已录入");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "保存失败");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="bg-card border-b border-border sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="h-9 w-9 rounded-md flex items-center justify-center text-brand-foreground shrink-0"
              style={{ background: "var(--gradient-brand)" }}
            >
              <HardHat className="h-5 w-5" />
            </div>
            <div className="leading-tight min-w-0">
              <div className="text-base font-semibold text-foreground truncate">
                结果录入 · {projectName}
              </div>
              <div className="text-xs text-muted-foreground">
                阶段4 · 录入或修改本项目的评审结论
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

      <main className="max-w-4xl mx-auto px-6 py-6 space-y-5">
        {loading ? (
          <div className="bg-card border border-border rounded-lg p-12 flex items-center justify-center text-muted-foreground gap-2">
            <Loader2 className="h-4 w-4 animate-spin" /> 加载中…
          </div>
        ) : loadError ? (
          <div className="bg-card border border-destructive/30 rounded-lg p-8 text-center">
            <div className="text-sm text-destructive mb-3">加载失败：{loadError}</div>
            <Button onClick={() => location.reload()} size="sm" variant="outline">
              重试
            </Button>
          </div>
        ) : (
          <>
            {existing && !editing && (
              <div className="bg-card border border-border rounded-lg p-6 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-md bg-brand-soft text-brand flex items-center justify-center">
                      <CheckCircle2 className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">当前评审结果</div>
                      <div className="flex items-center gap-2 mt-1">
                        <span
                          className={`text-sm font-medium px-2.5 py-1 rounded border ${RESULT_STYLE[existing.result_type]}`}
                        >
                          {RESULT_LABEL[existing.result_type]}
                        </span>
                      </div>
                    </div>
                  </div>
                  {canEdit && (
                    <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
                      <Pencil className="h-4 w-4 mr-1.5" />
                      修改
                    </Button>
                  )}
                </div>
                {existing.notes && (
                  <div className="text-sm text-foreground bg-muted/40 rounded-md p-3 whitespace-pre-wrap">
                    {existing.notes}
                  </div>
                )}
                <div className="text-xs text-muted-foreground">
                  录入人：{existing.recorded_by ?? "—"} · 更新时间：
                  {new Date(existing.updated_at).toLocaleString()}
                </div>
              </div>
            )}

            {(editing || !existing) && (
              <div className="bg-card border border-border rounded-lg p-6 space-y-5">
                <div>
                  <Label className="text-sm font-medium mb-2 block">评审结果</Label>
                  {!canEdit ? (
                    <p className="text-xs text-muted-foreground">
                      仅管理人员可录入或修改评审结果。
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {RESULT_OPTIONS.map((opt) => {
                        const active = resultType === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setResultType(opt.value)}
                            className={`text-left p-3 border rounded-lg transition-colors ${
                              active
                                ? "border-brand bg-brand-soft/40"
                                : "border-border hover:border-brand/40"
                            }`}
                          >
                            <div className="font-medium text-sm text-foreground">
                              {opt.title}
                            </div>
                            <div className="text-xs text-muted-foreground mt-1 leading-relaxed">
                              {opt.desc}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div>
                  <Label htmlFor="notes" className="text-sm font-medium mb-2 block">
                    备注（可选）
                  </Label>
                  <Textarea
                    id="notes"
                    placeholder="评审意见摘要、关键结论等"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    disabled={!canEdit}
                    rows={5}
                  />
                </div>

                {canEdit && (
                  <div className="flex items-center gap-2 justify-end pt-2 border-t border-border">
                    {existing && (
                      <Button
                        variant="outline"
                        onClick={() => {
                          setEditing(false);
                          setResultType(existing.result_type);
                          setNotes(existing.notes ?? "");
                        }}
                        disabled={saving}
                      >
                        取消
                      </Button>
                    )}
                    <Button onClick={handleSave} disabled={saving || !resultType}>
                      {saving ? (
                        <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                      ) : (
                        <Save className="h-4 w-4 mr-1.5" />
                      )}
                      {existing ? "保存修改" : "录入结果"}
                    </Button>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-start gap-2 text-xs text-muted-foreground">
              <ListTodo className="h-3.5 w-3.5 mt-0.5" />
              <span>
                提示：阶段4 与阶段3 解耦——只要项目进入阶段3 即可独立录入评审结果，无需等待评审意见单定稿。
              </span>
            </div>

            <div>
              <Link
                to="/review-results"
                search={{ role }}
                className="text-xs text-brand hover:underline"
              >
                查看评审结果工作台 →
              </Link>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
