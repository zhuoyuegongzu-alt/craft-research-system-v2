import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  HardHat,
  ArrowLeft,
  Layers,
  ExternalLink,
  Loader2,
  Pencil,
  ListChecks,
  CheckCircle2,
  Calendar,
} from "lucide-react";
import {
  listResults,
  RESULT_LABEL,
  RESULT_STYLE,
  type ResultType,
  type ReviewResult,
} from "@/features/review-results/api";
import {
  listRosters,
  ROSTER_STATUS_LABEL,
  ROSTER_STATUS_STYLE,
  rosterDisplayStatus,
  type AuthorRoster,
} from "@/features/author-roster/api";

type RoleKey = "author" | "manager" | "tech-lead" | "expert";
const VALID_ROLES: RoleKey[] = ["author", "manager", "tech-lead", "expert"];

export const Route = createFileRoute("/review-results")({
  validateSearch: (s: Record<string, unknown>) => {
    const raw = s.role as RoleKey | undefined;
    return { role: raw && VALID_ROLES.includes(raw) ? raw : ("manager" as RoleKey) };
  },
  head: () => ({ meta: [{ title: "评审结果工作台 — 科研工法管理系统" }] }),
  component: ReviewResultsPage,
});

// 已知项目（用于「未录入」也能展示）：项目ID → {name, stage}
const KNOWN_PROJECTS: { id: string; name: string; stage: number }[] = [
  { id: "p1", name: "桥梁施工工法A", stage: 2 },
  { id: "p2", name: "隧道施工工法B", stage: 3 },
  { id: "p3", name: "市政管网工法C", stage: 5 },
  { id: "p4", name: "高层建筑模板工法D", stage: 1 },
  { id: "p5", name: "地铁盾构施工工法E", stage: 4 },
  { id: "p6", name: "装配式建筑工法F", stage: 3 },
];

interface Row {
  projectId: string;
  projectName: string;
  stage: number;
  result: ReviewResult | null;
  roster: AuthorRoster | null;
}

function ReviewResultsPage() {
  const { role } = Route.useSearch();
  const navigate = useNavigate();
  const isManager = role === "manager";

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<ReviewResult[]>([]);
  const [rosters, setRosters] = useState<AuthorRoster[]>([]);

  const [statusFilter, setStatusFilter] = useState<"all" | "recorded" | "empty">("all");
  const [typeFilter, setTypeFilter] = useState<"all" | ResultType>("all");

  const reload = async () => {
    setLoading(true);
    setError(null);
    try {
      const [data, rs] = await Promise.all([listResults(), listRosters()]);
      setResults(data);
      setRosters(rs);
    } catch (e) {
      setError(e instanceof Error ? e.message : "加载失败");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    reload();
  }, []);

  const rows: Row[] = useMemo(() => {
    const map = new Map(results.map((r) => [r.project_id, r]));
    const rosterMap = new Map(rosters.map((r) => [r.project_id, r]));
    const base: Row[] = KNOWN_PROJECTS.filter((p) => p.stage >= 3).map((p) => ({
      projectId: p.id,
      projectName: p.name,
      stage: p.stage,
      result: map.get(p.id) ?? null,
      roster: rosterMap.get(p.id) ?? null,
    }));
    for (const r of results) {
      if (!base.find((b) => b.projectId === r.project_id)) {
        base.push({
          projectId: r.project_id,
          projectName: r.project_name,
          stage: 4,
          result: r,
          roster: rosterMap.get(r.project_id) ?? null,
        });
      }
    }
    return base;
  }, [results, rosters]);

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (statusFilter === "recorded" && !r.result) return false;
      if (statusFilter === "empty" && r.result) return false;
      if (typeFilter !== "all" && r.result?.result_type !== typeFilter) return false;
      return true;
    });
  }, [rows, statusFilter, typeFilter]);

  const stats = useMemo(() => {
    const total = rows.length;
    const recorded = rows.filter((r) => r.result).length;
    return { total, recorded, empty: total - recorded };
  }, [rows]);

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="bg-card border-b border-border sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="h-9 w-9 rounded-md flex items-center justify-center text-brand-foreground shrink-0"
              style={{ background: "var(--gradient-brand)" }}
            >
              <HardHat className="h-5 w-5" />
            </div>
            <div className="leading-tight min-w-0">
              <div className="text-base font-semibold text-foreground truncate">
                评审结果工作台
              </div>
              <div className="text-xs text-muted-foreground">
                汇总所有项目阶段4 评审结论，支持快速录入与修改
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link to="/review-tasks" search={{ role }}>
                <ListChecks className="h-4 w-4 mr-1.5" />
                评审任务
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to="/projects" search={{ role }}>
                <Layers className="h-4 w-4 mr-1.5" />
                项目列表
              </Link>
            </Button>
            {isManager && (
              <Button asChild variant="outline" size="sm">
                <Link to="/manager">
                  <ArrowLeft className="h-4 w-4 mr-1.5" />
                  管理首页
                </Link>
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-6 space-y-5">
        <section className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {[
            { label: "可录入项目", value: stats.total, color: "text-foreground" },
            { label: "已录入", value: stats.recorded, color: "text-green-600" },
            { label: "未录入", value: stats.empty, color: "text-orange-600" },
          ].map((s) => (
            <div key={s.label} className="bg-card border border-border rounded-lg p-4">
              <div className="text-xs text-muted-foreground">{s.label}</div>
              <div className={`text-2xl font-semibold mt-1 ${s.color}`}>{s.value}</div>
            </div>
          ))}
        </section>

        <section className="bg-card border border-border rounded-lg p-4 flex flex-wrap gap-2.5">
          <Select
            value={statusFilter}
            onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}
          >
            <SelectTrigger className="w-[180px] h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部录入状态</SelectItem>
              <SelectItem value="recorded">已录入</SelectItem>
              <SelectItem value="empty">未录入</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={typeFilter}
            onValueChange={(v) => setTypeFilter(v as typeof typeFilter)}
          >
            <SelectTrigger className="w-[180px] h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部结果类型</SelectItem>
              <SelectItem value="company">公司工法</SelectItem>
              <SelectItem value="group">公司及集团级工法</SelectItem>
              <SelectItem value="rejected">不通过</SelectItem>
            </SelectContent>
          </Select>
        </section>

        {loading ? (
          <div className="bg-card border border-border rounded-lg p-12 flex items-center justify-center text-muted-foreground gap-2">
            <Loader2 className="h-4 w-4 animate-spin" /> 加载中…
          </div>
        ) : error ? (
          <div className="bg-card border border-destructive/30 rounded-lg p-8 text-center">
            <div className="text-sm text-destructive mb-3">加载失败：{error}</div>
            <Button onClick={reload} size="sm" variant="outline">
              重试
            </Button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-card border border-dashed border-border rounded-lg p-16 text-center text-muted-foreground">
            暂无符合条件的项目
          </div>
        ) : (
          <div className="bg-card border border-border rounded-lg divide-y divide-border overflow-hidden">
            {filtered.map((r) => (
              <div
                key={r.projectId}
                className="p-4 md:p-5 flex flex-col md:flex-row md:items-center gap-4 hover:bg-muted/40 transition-colors"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                    <div className="font-medium text-foreground truncate">
                      {r.projectName}
                    </div>
                    <Badge variant="outline" className="text-xs">
                      阶段{r.stage}
                    </Badge>
                    {r.result ? (
                      <span
                        className={`text-xs px-2 py-0.5 rounded border ${RESULT_STYLE[r.result.result_type]}`}
                      >
                        结果：{RESULT_LABEL[r.result.result_type]}
                      </span>
                    ) : (
                      <span className="text-xs px-2 py-0.5 rounded border bg-orange-50 text-orange-700 border-orange-200">
                        结果：未录入
                      </span>
                    )}
                    {(() => {
                      const rs = rosterDisplayStatus(r.roster);
                      return (
                        <span
                          className={`text-xs px-2 py-0.5 rounded border ${ROSTER_STATUS_STYLE[rs]}`}
                        >
                          名单：{ROSTER_STATUS_LABEL[rs]}
                        </span>
                      );
                    })()}
                  </div>
                  {r.result?.notes && (
                    <div className="text-xs text-muted-foreground line-clamp-2 mb-1">
                      {r.result.notes}
                    </div>
                  )}
                  <div className="flex items-center gap-4 text-xs text-muted-foreground flex-wrap">
                    {r.result ? (
                      <>
                        <span className="inline-flex items-center gap-1">
                          <CheckCircle2 className="h-3 w-3" />
                          {r.result.recorded_by ?? "—"}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {new Date(r.result.updated_at).toLocaleString()}
                        </span>
                      </>
                    ) : (
                      <span>可提前录入评审结果</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant={r.result ? "outline" : "default"}
                    onClick={() =>
                      navigate({
                        to: "/project/$projectId/result",
                        params: { projectId: r.projectId },
                        search: { role },
                      })
                    }
                  >
                    <Pencil className="h-4 w-4 mr-1.5" />
                    {r.result ? "修改" : "录入"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      navigate({
                        to: "/project/$projectId",
                        params: { projectId: r.projectId },
                        search: { role },
                      })
                    }
                  >
                    <ExternalLink className="h-4 w-4 mr-1.5" />
                    项目
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
