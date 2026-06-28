import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  Search,
  LogOut,
  Calendar,
  User as UserIcon,
  Layers,
  ArrowLeft,
  ListChecks,
  Plus,
  Archive,
  ArchiveRestore,
  FolderKanban,
} from "lucide-react";
import {
  listBatches,
  listMethods,
  archiveMethod,
  unarchiveMethod,
  sortMethods,
  STATUS_LABEL,
  type Batch,
  type MethodWithBatch,
  type MethodStatus,
} from "@/features/methods/api";
import { MethodCreateDialog } from "@/features/methods/MethodCreateDialog";
import { toast } from "sonner";

type RoleKey = "author" | "manager" | "tech-lead" | "expert";

const ROLE_LABEL: Record<RoleKey, string> = {
  author: "工法编制人员",
  manager: "工法管理人员",
  "tech-lead": "审阅人",
  expert: "专家组成员",
};

const STAGES = [
  { value: 1, label: "阶段1（立项申请）" },
  { value: 2, label: "阶段2（申报材料）" },
  { value: 3, label: "阶段3（专家评审）" },
  { value: 4, label: "阶段4（评审反馈）" },
  { value: 5, label: "阶段5（成果修订）" },
];

const STATUS_STYLE: Record<MethodStatus, string> = {
  in_progress: "bg-blue-50 text-blue-700 border-blue-200",
  pending: "bg-orange-50 text-orange-700 border-orange-200",
  not_started: "bg-gray-100 text-gray-600 border-gray-200",
  completed: "bg-green-50 text-green-700 border-green-200",
  archived: "bg-muted text-muted-foreground border-border",
};

const VALID_ROLES: RoleKey[] = ["author", "manager", "tech-lead", "expert"];

export const Route = createFileRoute("/projects")({
  validateSearch: (s: Record<string, unknown>) => {
    const raw = s.role as RoleKey | undefined;
    const role: RoleKey = raw && VALID_ROLES.includes(raw) ? raw : "author";
    return { role };
  },
  head: () => ({
    meta: [{ title: "工法列表 — 科研工法管理系统" }],
  }),
  component: MethodsPage,
});

function MethodsPage() {
  const { role } = Route.useSearch();
  const navigate = useNavigate();

  const [methods, setMethods] = useState<MethodWithBatch[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);

  const [keyword, setKeyword] = useState("");
  const [stage, setStage] = useState<string>("all");
  const [status, setStatus] = useState<string>("all");
  const [author, setAuthor] = useState<string>("all");
  const [batchFilter, setBatchFilter] = useState<string>("current"); // current | all | <batch_id>

  const isManager = role === "manager";
  const isExpert = role === "expert";
  const isTechLead = role === "tech-lead";

  async function refresh() {
    setLoading(true);
    try {
      const [m, b] = await Promise.all([listMethods(), listBatches()]);
      setMethods(m);
      setBatches(b);
    } catch (e) {
      toast.error("加载失败：" + (e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  const currentBatchId = useMemo(() => batches.find((b) => b.is_current)?.id, [batches]);
  const authors = useMemo(() => Array.from(new Set(methods.map((m) => m.lead_author))), [methods]);

  // 搜索关键字时：包含历史 + 归档
  const isSearching = keyword.trim().length > 0;

  // 演示态：author 仅可见自己作为主笔人的工法（无 Auth，写死为 王五）
  const AUTHOR_DEMO_IDENTITY = "王五";
  const isAuthor = role === "author";

  const visible = useMemo(() => {
    const filtered = methods.filter((m) => {
      // author 角色仅显示自己主笔的工法（包含搜索场景）
      if (isAuthor && m.lead_author !== AUTHOR_DEMO_IDENTITY) return false;

      // 搜索：跨所有批次和归档
      if (isSearching) {
        const k = keyword.toLowerCase();
        return (
          m.name.toLowerCase().includes(k) ||
          m.project_name.toLowerCase().includes(k) ||
          m.lead_author.toLowerCase().includes(k)
        );
      }

      // 默认：归档不显示
      if (m.status === "archived") return false;

      // 批次筛选
      if (batchFilter === "current") {
        if (currentBatchId && m.batch_id !== currentBatchId) return false;
      } else if (batchFilter !== "all") {
        if (m.batch_id !== batchFilter) return false;
      }

      if (stage !== "all" && String(m.current_stage) !== stage) return false;
      if (status !== "all" && m.status !== status) return false;
      if (author !== "all" && m.lead_author !== author) return false;
      return true;
    });

    return sortMethods(filtered);
  }, [methods, keyword, isSearching, batchFilter, currentBatchId, stage, status, author, isAuthor]);

  // 按项目分组
  const grouped = useMemo(() => {
    const map = new Map<string, MethodWithBatch[]>();
    for (const m of visible) {
      const key = m.project_name;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(m);
    }
    return Array.from(map.entries());
  }, [visible]);

  const actionLabel = isExpert ? "进入评审" : isTechLead ? "查看工法" : "进入工法";

  async function handleArchive(m: MethodWithBatch) {
    if (!confirm(`确认归档「${m.name}」？归档后默认不显示，但可通过搜索找到。`)) return;
    try {
      await archiveMethod(m.id);
      toast.success("已归档");
      refresh();
    } catch (e) {
      toast.error("归档失败：" + (e as Error).message);
    }
  }

  async function handleUnarchive(m: MethodWithBatch) {
    try {
      await unarchiveMethod(m.id);
      toast.success("已恢复");
      refresh();
    } catch (e) {
      toast.error("恢复失败：" + (e as Error).message);
    }
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="bg-card border-b border-border sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className="h-9 w-9 rounded-md flex items-center justify-center text-brand-foreground"
              style={{ background: "var(--gradient-brand)" }}
            >
              <HardHat className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <div className="text-base font-semibold text-foreground">科研工法管理系统</div>
              <div className="text-xs text-muted-foreground">
                {isExpert ? "专家评审任务列表" : "工法列表"}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {isManager && (
              <Button asChild variant="outline" size="sm">
                <Link to="/manager">
                  <ArrowLeft className="h-4 w-4 mr-1.5" />
                  返回管理首页
                </Link>
              </Button>
            )}
            <Select
              value={role}
              onValueChange={(v) => {
                if (v === "manager") {
                  navigate({ to: "/manager" });
                } else {
                  navigate({ to: "/projects", search: { role: v as RoleKey } });
                }
              }}
            >
              <SelectTrigger className="w-[180px] h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(ROLE_LABEL) as RoleKey[]).map((r) => (
                  <SelectItem key={r} value={r}>
                    当前角色：{ROLE_LABEL[r]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button asChild variant="outline" size="sm">
              <Link to="/">
                <LogOut className="h-4 w-4 mr-1.5" />
                退出
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-6">
        {/* 筛选区 */}
        <div className="bg-card border border-border rounded-lg p-4 mb-5">
          <div className="relative mb-3">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="搜索工法名称 / 项目名称 / 主笔人（包含历史与归档）..."
              className="pl-9 h-10"
            />
          </div>

          <div className="flex flex-wrap gap-2.5">
            {/* 批次筛选 */}
            <Select value={batchFilter} onValueChange={setBatchFilter} disabled={isSearching}>
              <SelectTrigger className="w-[200px] h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="current">当前批次（默认）</SelectItem>
                <SelectItem value="all">全部批次</SelectItem>
                {batches
                  .filter((b) => !b.is_current)
                  .map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>

            <Select value={stage} onValueChange={setStage}>
              <SelectTrigger className="w-[180px] h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部阶段</SelectItem>
                {STAGES.map((s) => (
                  <SelectItem key={s.value} value={String(s.value)}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="w-[160px] h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部状态</SelectItem>
                {(Object.keys(STATUS_LABEL) as MethodStatus[]).map((s) => (
                  <SelectItem key={s} value={s}>
                    {STATUS_LABEL[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {isManager && authors.length > 0 && (
              <Select value={author} onValueChange={setAuthor}>
                <SelectTrigger className="w-[160px] h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部主笔人</SelectItem>
                  {authors.map((a) => (
                    <SelectItem key={a} value={a}>
                      {a}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        </div>

        {/* 顶部操作栏 */}
        <div className="flex items-center justify-between mb-4">
          <div className="text-sm text-muted-foreground">
            共 <span className="font-semibold text-foreground">{visible.length}</span> 个工法
            {isSearching && <span className="ml-2 text-xs">（搜索结果含历史与归档）</span>}
          </div>
          {isManager && (
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4 mr-1.5" />
              新建工法
            </Button>
          )}
        </div>

        {/* 列表 */}
        {loading ? (
          <div className="bg-card border border-dashed border-border rounded-lg p-16 text-center text-muted-foreground">
            加载中...
          </div>
        ) : visible.length === 0 ? (
          <div className="bg-card border border-dashed border-border rounded-lg p-16 text-center text-muted-foreground">
            暂无符合条件的工法
          </div>
        ) : (
          <div className="space-y-4">
            {grouped.map(([projectName, items]) => (
              <div key={projectName} className="bg-card border border-border rounded-lg overflow-hidden">
                <div className="px-5 py-2.5 bg-muted/50 border-b border-border flex items-center gap-2">
                  <FolderKanban className="h-4 w-4 text-brand" />
                  <span className="text-sm font-semibold">{projectName}</span>
                  <span className="text-xs text-muted-foreground">· {items.length} 个工法</span>
                </div>
                <div className="divide-y divide-border">
                  {items.map((m) => (
                    <MethodRow
                      key={m.id}
                      method={m}
                      role={role}
                      actionLabel={actionLabel}
                      isManager={isManager}
                      onArchive={() => handleArchive(m)}
                      onUnarchive={() => handleUnarchive(m)}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {isManager && (
        <MethodCreateDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          batches={batches}
          onCreated={refresh}
        />
      )}
    </div>
  );
}

function MethodRow({
  method,
  role,
  actionLabel,
  isManager,
  onArchive,
  onUnarchive,
}: {
  method: MethodWithBatch;
  role: RoleKey;
  actionLabel: string;
  isManager: boolean;
  onArchive: () => void;
  onUnarchive: () => void;
}) {
  const stageInfo = STAGES.find((s) => s.value === method.current_stage);
  const isArchived = method.status === "archived";

  return (
    <div className="px-5 py-4 flex items-center gap-4 hover:bg-muted/40 transition-colors">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1.5 flex-wrap">
          <h3 className="text-sm font-semibold text-foreground truncate">{method.name}</h3>
          <span
            className={`shrink-0 text-xs px-2 py-0.5 rounded border ${STATUS_STYLE[method.status]}`}
          >
            {STATUS_LABEL[method.status]}
          </span>
          <Badge variant="secondary" className="font-normal text-xs">
            {method.batch.name}
          </Badge>
        </div>
        <div className="flex items-center gap-4 text-xs text-muted-foreground flex-wrap">
          <span className="flex items-center gap-1">
            <Layers className="h-3.5 w-3.5" />
            {stageInfo?.label}
          </span>
          <span className="flex items-center gap-1">
            <UserIcon className="h-3.5 w-3.5" />
            主笔：{method.lead_author}
          </span>
          <span className="flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" />
            {method.updated_at.slice(0, 10)}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {isManager && !isArchived && method.status === "completed" && (
          <Button size="sm" variant="outline" onClick={onArchive}>
            <Archive className="h-4 w-4 mr-1.5" />
            归档
          </Button>
        )}
        {isManager && isArchived && (
          <Button size="sm" variant="outline" onClick={onUnarchive}>
            <ArchiveRestore className="h-4 w-4 mr-1.5" />
            恢复
          </Button>
        )}
        <Button size="sm" asChild>
          <Link to="/project/$projectId" params={{ projectId: method.project_id }} search={{ role }}>
            {actionLabel}
          </Link>
        </Button>
      </div>
    </div>
  );
}
