import { useState, useMemo } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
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
  MessageSquare,
  ExternalLink,
  BellRing,
  CheckCircle2,
  User as UserIcon,
  Calendar,
  Layers,
} from "lucide-react";
import { toast } from "sonner";
import {
  listReviewComments,
  urgeReviewComment,
  type CommentStatus,
  type CommenterType,
  type ReviewComment,
} from "@/features/review-tasks/api";

type RoleKey = "author" | "manager" | "tech-lead" | "expert";

const VALID_ROLES: RoleKey[] = ["author", "manager", "tech-lead", "expert"];

export const Route = createFileRoute("/review-tasks")({
  validateSearch: (s: Record<string, unknown>) => {
    const raw = s.role as RoleKey | undefined;
    const role: RoleKey = raw && VALID_ROLES.includes(raw) ? raw : "manager";
    return { role };
  },
  head: () => ({ meta: [{ title: "评审任务 — 科研工法管理系统" }] }),
  component: ReviewTasksPage,
});

const STATUS_STYLE: Record<CommentStatus, string> = {
  未处理: "bg-orange-50 text-orange-700 border-orange-200",
  已敦促: "bg-blue-50 text-blue-700 border-blue-200",
  已处理: "bg-green-50 text-green-700 border-green-200",
};

function ReviewTasksPage() {
  const { role } = Route.useSearch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isManager = role === "manager";

  const { data: comments = [] } = useQuery({
    queryKey: ["review-comments"],
    queryFn: listReviewComments,
  });

  const urgeMutation = useMutation({
    mutationFn: (c: ReviewComment) => urgeReviewComment(c.id, "管理员"),
    onSuccess: (_d, c) => {
      queryClient.invalidateQueries({ queryKey: ["review-comments"] });
      toast.success(`已敦促 ${c.projectName} 的编制人处理该评论`);
    },
    onError: (e: Error) => toast.error(`敦促失败：${e.message}`),
  });

  const [statusFilter, setStatusFilter] = useState<"all" | CommentStatus>("all");
  const [typeFilter, setTypeFilter] = useState<"all" | CommenterType>("all");

  const filtered = useMemo(() => {
    return comments.filter((c) => {
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      if (typeFilter !== "all" && c.commenterType !== typeFilter) return false;
      return true;
    });
  }, [comments, statusFilter, typeFilter]);

  const grouped = useMemo(() => {
    const map = new Map<string, { projectId: string; projectName: string; items: ReviewComment[] }>();
    for (const c of filtered) {
      if (!map.has(c.projectId)) {
        map.set(c.projectId, { projectId: c.projectId, projectName: c.projectName, items: [] });
      }
      map.get(c.projectId)!.items.push(c);
    }
    const groups = Array.from(map.values()).map((g) => ({
      ...g,
      items: [...g.items].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    }));
    // 组之间按该组最新评论时间倒序
    groups.sort((a, b) => b.items[0].createdAt.localeCompare(a.items[0].createdAt));
    return groups;
  }, [filtered]);

  const stats = useMemo(() => {
    return {
      total: comments.length,
      pending: comments.filter((c) => c.status === "未处理").length,
      urged: comments.filter((c) => c.status === "已敦促").length,
      done: comments.filter((c) => c.status === "已处理").length,
    };
  }, [comments]);

  const handleUrge = (c: ReviewComment) => {
    urgeMutation.mutate(c);
  };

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
                评审任务工作台
              </div>
              <div className="text-xs text-muted-foreground">
                汇总所有项目「评审意见单」的评论与处理状态
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link to="/review-results" search={{ role }}>
                <CheckCircle2 className="h-4 w-4 mr-1.5" />
                评审结果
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
        {/* Stats */}
        <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: "全部评论", value: stats.total, color: "text-foreground" },
            { label: "未处理", value: stats.pending, color: "text-orange-600" },
            { label: "已敦促", value: stats.urged, color: "text-blue-600" },
            { label: "已处理", value: stats.done, color: "text-green-600" },
          ].map((s) => (
            <div key={s.label} className="bg-card border border-border rounded-lg p-4">
              <div className="text-xs text-muted-foreground">{s.label}</div>
              <div className={`text-2xl font-semibold mt-1 ${s.color}`}>{s.value}</div>
            </div>
          ))}
        </section>

        {/* Filters */}
        <section className="bg-card border border-border rounded-lg p-4 flex flex-wrap gap-2.5">
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}>
            <SelectTrigger className="w-[180px] h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部状态</SelectItem>
              <SelectItem value="未处理">未处理</SelectItem>
              <SelectItem value="已敦促">已敦促</SelectItem>
              <SelectItem value="已处理">已处理</SelectItem>
            </SelectContent>
          </Select>
          <Select value={typeFilter} onValueChange={(v) => setTypeFilter(v as typeof typeFilter)}>
            <SelectTrigger className="w-[180px] h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部评论人</SelectItem>
              <SelectItem value="专家">专家</SelectItem>
              <SelectItem value="审阅人">审阅人</SelectItem>
            </SelectContent>
          </Select>
        </section>

        {/* List grouped by project */}
        {grouped.length === 0 ? (
          <div className="bg-card border border-dashed border-border rounded-lg p-16 text-center text-muted-foreground">
            暂无符合条件的评论
          </div>
        ) : (
          <div className="space-y-5">
            {grouped.map((g) => (
              <section key={g.projectId} className="bg-card border border-border rounded-lg overflow-hidden">
                <div className="px-4 md:px-5 py-3 border-b border-border bg-muted/30 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <Layers className="h-4 w-4 text-muted-foreground shrink-0" />
                    <div className="font-medium text-foreground truncate">{g.projectName}</div>
                    <Badge variant="outline" className="text-xs shrink-0">
                      {g.items.length} 条
                    </Badge>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      navigate({
                        to: "/project/$projectId/review",
                        params: { projectId: g.projectId },
                        search: { role, stage: "3" },
                      })
                    }
                  >
                    <ExternalLink className="h-4 w-4 mr-1.5" />
                    跳转项目
                  </Button>
                </div>
                <div className="divide-y divide-border">
                  {g.items.map((c) => (
                    <div key={c.id} className="p-4 md:p-5 flex flex-col md:flex-row md:items-start gap-4 hover:bg-muted/40 transition-colors">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-2 flex-wrap">
                          <Badge variant="outline" className="text-xs">阶段{c.stage}</Badge>
                          <span className={`text-xs px-2 py-0.5 rounded border ${STATUS_STYLE[c.status]}`}>
                            {c.status}
                          </span>
                        </div>
                        <div className="flex items-start gap-2 text-sm text-foreground mb-2">
                          <MessageSquare className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
                          <p className="leading-relaxed">{c.content}</p>
                        </div>
                        <div className="flex items-center gap-4 text-xs text-muted-foreground flex-wrap">
                          <span className="inline-flex items-center gap-1">
                            <UserIcon className="h-3 w-3" />
                            {c.commenter}
                            <span className="text-muted-foreground/70">（{c.commenterType}）</span>
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {c.createdAt}
                          </span>
                        </div>
                      </div>

                      {isManager && c.status !== "已处理" && (
                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleUrge(c)}
                            disabled={c.status === "已敦促"}
                          >
                            <BellRing className="h-4 w-4 mr-1.5" />
                            {c.status === "已敦促" ? "已敦促" : "标记已敦促"}
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}

        {/* Footer hint */}
        <div className="flex items-start gap-2 text-xs text-muted-foreground">
          <CheckCircle2 className="h-3.5 w-3.5 mt-0.5" />
          <span>
            说明：编制人员可在项目内将评论标记为「已处理」，状态会实时同步到本工作台。
          </span>
        </div>
      </main>
    </div>
  );
}
