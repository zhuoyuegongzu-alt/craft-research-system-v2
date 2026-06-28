import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  HardHat,
  ArrowLeft,
  Check,
  Play,
  Clock,
  FileText,
  Image as ImageIcon,
  FileCheck2,
  ClipboardList,
  AlertTriangle,
  ChevronRight,
  ChevronLeft,
  ListTodo,
  ArrowRight,
  Calendar,
  User as UserIcon,
  Layers,
  GitBranch,
  Lock,
  CheckCircle2,
  Users,
  type LucideIcon,
} from "lucide-react";
import { getResultByProject } from "@/features/review-results/api";
import { getRosterByProject, rosterDisplayStatus } from "@/features/author-roster/api";
import {
  loadStage5,
  isStage5Completed,
  RM_STATUS_LABEL,
  RP_STATUS_LABEL,
  RA_RESUBMIT_LABEL,
  type Stage5Snapshot,
} from "@/features/revision/api";

type RoleKey = "author" | "manager" | "tech-lead" | "expert";

const ROLE_LABEL: Record<RoleKey, string> = {
  author: "工法编制人员",
  manager: "工法管理人员",
  "tech-lead": "审阅人",
  expert: "专家组成员",
};

type StageStatus = "done" | "active" | "todo";


type ModuleStatus =
  | "已通过"
  | "审核中"
  | "已确认"
  | "待确认"
  | "进行中"
  | "未开始"
  | "未上传"
  | "已上传"
  | "修改中"
  | "已定稿";

const MODULE_STATUS_STYLE: Record<ModuleStatus, string> = {
  已通过: "bg-green-50 text-green-700 border-green-200",
  已确认: "bg-green-50 text-green-700 border-green-200",
  已定稿: "bg-green-50 text-green-700 border-green-200",
  已上传: "bg-green-50 text-green-700 border-green-200",
  审核中: "bg-blue-50 text-blue-700 border-blue-200",
  进行中: "bg-blue-50 text-blue-700 border-blue-200",
  修改中: "bg-blue-50 text-blue-700 border-blue-200",
  待确认: "bg-orange-50 text-orange-700 border-orange-200",
  未上传: "bg-orange-50 text-orange-700 border-orange-200",
  未开始: "bg-gray-100 text-gray-600 border-gray-200",
};

interface ModuleItem {
  key: string;
  title: string;
  subtitle?: string;
  icon: LucideIcon;
  version?: string;
  status: ModuleStatus;
  meta?: string;
  hasUpdate?: boolean;
  ctaLabel: string;
}

type StageState = "completed" | "current" | "locked";

interface StageGroup {
  id: number;
  title: string;
  description?: string;
  state: StageState;
  modules: ModuleItem[];
}

const STAGE_GROUPS: StageGroup[] = [
  {
    id: 1,
    title: "阶段1:工法编制",
    state: "completed",
    modules: [
      {
        key: "doc",
        title: "工法正文",
        icon: FileText,
        version: "V4",
        status: "已通过",
        hasUpdate: true,
        ctaLabel: "进入模块",
      },
      {
        key: "photo",
        title: "照片",
        icon: ImageIcon,
        version: "V3",
        status: "已通过",
        ctaLabel: "进入模块",
      },
    ],
  },
  {
    id: 2,
    title: "阶段2:申报材料",
    state: "completed",
    modules: [
      {
        key: "apply",
        title: "申报书",
        icon: FileCheck2,
        version: "V2",
        status: "已通过",
        ctaLabel: "进入模块",
      },
      {
        key: "review-form-draft",
        title: "评审意见单",
        subtitle: "初稿 · 由编制人员上传",
        icon: ClipboardList,
        version: "V1",
        status: "已上传",
        ctaLabel: "进入模块",
      },
    ],
  },
  {
    id: 3,
    title: "阶段3:专家评审",
    description: "专家讨论并形成评审意见,管理人员整理并上传定稿",
    state: "current",
    modules: [
      {
        key: "review-form-final",
        title: "评审意见单",
        subtitle: "定稿 · 下载初稿后由管理人员上传定稿",
        icon: ClipboardList,
        status: "修改中",
        ctaLabel: "进入模块",
      },
    ],
  },
];

export const Route = createFileRoute("/project/$projectId/")({
  validateSearch: (s: Record<string, unknown>) => ({
    role: ((s.role as RoleKey) || "manager") as RoleKey,
  }),
  head: () => ({
    meta: [{ title: "项目详情 — 科研工法管理系统" }],
  }),
  component: ProjectDetailPage,
});

function StageNode({
  index,
  total,
  stage,
}: {
  index: number;
  total: number;
  stage: { id: number; label: string; status: StageStatus };
}) {
  const isDone = stage.status === "done";
  const isActive = stage.status === "active";

  const circleClass = isActive
    ? "bg-brand text-brand-foreground border-brand shadow-md"
    : isDone
      ? "bg-green-600 text-white border-green-600"
      : "bg-muted text-muted-foreground border-border";

  const Icon = isDone ? Check : isActive ? Play : Clock;

  return (
    <div className="flex items-center flex-1 min-w-0">
      <div className="flex flex-col items-center text-center min-w-0 px-1">
        <div
          className={`h-10 w-10 rounded-full border-2 flex items-center justify-center transition-all ${circleClass}`}
        >
          <Icon className="h-4 w-4" />
        </div>
        <div className="mt-2 text-xs text-muted-foreground">阶段{stage.id}</div>
        <div
          className={`text-sm font-medium truncate max-w-[100px] ${isActive ? "text-brand" : "text-foreground"}`}
        >
          {stage.label}
        </div>
      </div>
      {index < total - 1 && (
        <div
          className={`flex-1 h-0.5 mx-1 ${isDone ? "bg-green-600" : "bg-border"}`}
        />
      )}
    </div>
  );
}

function ModuleRow({
  module: m,
  projectId,
  role,
  stageState,
}: {
  module: ModuleItem;
  projectId: string;
  role: RoleKey;
  stageState: StageState;
}) {
  const Icon = m.icon;
  const isLocked = stageState === "locked";

  return (
    <div
      className={`px-5 py-4 flex items-center gap-4 transition-colors ${isLocked ? "opacity-60" : "hover:bg-muted/40"}`}
    >
      <div
        className={`h-9 w-9 rounded-md flex items-center justify-center shrink-0 ${
          isLocked ? "bg-muted text-muted-foreground" : "bg-brand-soft text-brand"
        }`}
      >
        <Icon className="h-4 w-4" />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1 flex-wrap">
          <h3 className="text-sm font-semibold text-foreground">{m.title}</h3>
          {m.subtitle && (
            <span className="text-xs text-muted-foreground">· {m.subtitle}</span>
          )}
          <span
            className={`shrink-0 text-xs px-2 py-0.5 rounded border ${MODULE_STATUS_STYLE[m.status]}`}
          >
            {m.status}
          </span>
          {m.hasUpdate && !isLocked && (
            <span className="inline-flex items-center gap-1 text-[11px] text-brand bg-brand-soft border border-brand/30 px-1.5 py-0.5 rounded">
              <GitBranch className="h-3 w-3" />
              新版本
            </span>
          )}
        </div>
        <div className="flex items-center gap-4 text-xs text-muted-foreground flex-wrap">
          {m.version && (
            <span>
              当前版本：<span className="text-foreground font-medium">{m.version}</span>
            </span>
          )}
          {m.meta && <span>{m.meta}</span>}
          {isLocked && (
            <span className="inline-flex items-center gap-1 italic text-muted-foreground">
              <Lock className="h-3 w-3" />
              请先完成上一阶段
            </span>
          )}
        </div>
      </div>

      {(() => {
        const routeMap: Record<
          string,
          { to: string; search: Record<string, string> } | undefined
        > = {
          doc: { to: "/project/$projectId/document", search: { role } },
          photo: { to: "/project/$projectId/photos", search: { role } },
          apply: { to: "/project/$projectId/application", search: { role } },
          "review-form-draft": {
            to: "/project/$projectId/review",
            search: { role, stage: "2" },
          },
          "review-form-final": {
            to: "/project/$projectId/review",
            search: { role, stage: "3" },
          },
          result: { to: "/project/$projectId/result", search: { role } },
          roster: { to: "/project/$projectId/roster", search: { role } },
          "revision-method": {
            to: "/project/$projectId/revision-method",
            search: { role },
          },
          "revision-photo": {
            to: "/project/$projectId/revision-photo",
            search: { role },
          },
          "revision-application": {
            to: "/project/$projectId/revision-application",
            search: { role },
          },
        };
        const target = routeMap[m.key];
        if (target && !isLocked) {
          return (
            <Link
              to={target.to}
              params={{ projectId }}
              search={target.search}
              className="shrink-0 inline-flex items-center justify-center h-9 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium shadow hover:bg-primary/90 transition-colors"
            >
              {m.ctaLabel}
            </Link>
          );
        }
        return (
          <Button
            size="sm"
            variant={isLocked ? "outline" : "default"}
            disabled={isLocked}
            className="shrink-0"
            title={isLocked ? "请先完成上一阶段" : undefined}
          >
            {isLocked && <Lock className="h-3.5 w-3.5 mr-1" />}
            {m.ctaLabel}
          </Button>
        );
      })()}
    </div>
  );
}

function StageGroupCard({
  group,
  projectId,
  role,
}: {
  group: StageGroup;
  projectId: string;
  role: RoleKey;
}) {
  const stateConfig = {
    completed: {
      badge: (
        <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded border bg-green-50 text-green-700 border-green-200">
          <CheckCircle2 className="h-3 w-3" />
          已完成
        </span>
      ),
      headerClass: "bg-green-50/50 border-green-200",
      titleClass: "text-foreground",
      hint: "可查看但不可修改",
    },
    current: {
      badge: (
        <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded border bg-blue-50 text-blue-700 border-blue-200">
          <Play className="h-3 w-3" />
          进行中
        </span>
      ),
      headerClass: "bg-brand-soft/40 border-brand/30",
      titleClass: "text-brand",
      hint: "当前阶段，可进入操作",
    },
    locked: {
      badge: (
        <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded border bg-gray-100 text-gray-600 border-gray-200">
          <Lock className="h-3 w-3" />
          未解锁
        </span>
      ),
      headerClass: "bg-muted/40 border-border",
      titleClass: "text-muted-foreground",
      hint: "请先完成上一阶段",
    },
  }[group.state];

  return (
    <div
      className={`bg-card border rounded-lg overflow-hidden ${
        group.state === "current" ? "border-brand/40 shadow-sm" : "border-border"
      }`}
    >
      <div
        className={`px-5 py-3 border-b ${stateConfig.headerClass}`}
      >
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h3 className={`text-sm font-semibold ${stateConfig.titleClass}`}>
              {group.title}
            </h3>
            {stateConfig.badge}
          </div>
          <span className="text-xs text-muted-foreground">{stateConfig.hint}</span>
        </div>
        {group.description && (
          <p className="text-xs text-muted-foreground mt-1.5">{group.description}</p>
        )}
      </div>
      <div className="divide-y divide-border">
        {group.modules.map((m) => (
          <ModuleRow
            key={m.key}
            module={m}
            projectId={projectId}
            role={role}
            stageState={group.state}
          />
        ))}
      </div>
    </div>
  );
}

function ProjectDetailPage() {
  const { projectId } = Route.useParams();
  const { role } = Route.useSearch();
  const navigate = useNavigate();
  const roleKey = role as RoleKey;

  const projectName = "桥梁施工工法A";
  const isManager = role === "manager";
  const isAuthor = role === "author";
  const isExpert = role === "expert";

  const [stage4Result, setStage4Result] = useState<{ label: string; status: ModuleStatus } | null>(null);
  const [stage4Roster, setStage4Roster] = useState<{ label: string; status: ModuleStatus } | null>(null);
  const [stage4Done, setStage4Done] = useState(false);
  const [stage5, setStage5] = useState<Stage5Snapshot | null>(null);
  const [stage5Done, setStage5Done] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [result, roster, s5] = await Promise.all([
          getResultByProject(projectId),
          getRosterByProject(projectId),
          loadStage5(projectId),
        ]);
        if (cancelled) return;

        setStage4Result(
          result
            ? { label: `已录入：${result.result_type}`, status: "已确认" }
            : { label: "可提前录入评审结果", status: "未上传" },
        );
        const rs = rosterDisplayStatus(roster);
        setStage4Roster({
          label: rs === "confirmed" ? "已确认" : rs === "draft" ? "未确认" : "未录入",
          status: rs === "confirmed" ? "已确认" : rs === "draft" ? "审核中" : "未上传",
        });
        const stage4Complete = !!result && rs === "confirmed";
        setStage4Done(stage4Complete);

        setStage5(s5);
        setStage5Done(stage4Complete && isStage5Completed(s5));
      } catch (e) {
        console.error(e);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  const dynamicStages: { id: number; label: string; status: StageStatus }[] = [
    { id: 1, label: "工法编制", status: "done" },
    { id: 2, label: "申报材料", status: "done" },
    { id: 3, label: "专家评审", status: "active" },
    { id: 4, label: "结果录入", status: stage4Done ? "done" : "active" },
    {
      id: 5,
      label: "成果修订",
      status: stage5Done ? "done" : stage4Done ? "active" : "todo",
    },
  ];

  const stage4Group: StageGroup = {
    id: 4,
    title: "阶段4:结果录入",
    description:
      "可独立录入评审结果与编制人员名单，两者均完成方视为阶段完成；与阶段3 解耦",
    state: stage4Done ? "completed" : "current",
    modules: [
      {
        key: "result",
        title: "评审结果",
        subtitle: stage4Result?.label ?? "可提前录入评审结果",
        icon: ListTodo,
        status: stage4Result?.status ?? "未上传",
        ctaLabel: "进入模块",
      },
      {
        key: "roster",
        title: "编制人员名单",
        subtitle:
          stage4Roster?.label === "已确认"
            ? "5 人名单已确认"
            : stage4Roster?.label === "未确认"
              ? "已填写未确认"
              : "录入并确认 5 人名单",
        icon: Users,
        status: stage4Roster?.status ?? "未上传",
        ctaLabel: "进入模块",
      },
    ],
  };

  const methodStatus = stage5?.method?.status ?? "empty";
  const photoStatus = stage5?.photo?.status ?? "empty";
  const appStatus = stage5?.application?.need_resubmit ?? "unconfirmed";

  const stage5Group: StageGroup = {
    id: 5,
    title: "阶段5:成果修订",
    description:
      "本阶段用于根据评审意见完善成果材料，仅需修改必要内容，无需全部重新提交",
    state: !stage4Done ? "locked" : stage5Done ? "completed" : "current",
    modules: [
      {
        key: "revision-method",
        title: "工法正文",
        subtitle: `多版本流转 · ${RM_STATUS_LABEL[methodStatus]}${
          stage5?.method?.current_version
            ? ` · 当前 V${stage5.method.current_version}`
            : ""
        }`,
        icon: FileText,
        status:
          methodStatus === "completed"
            ? "已通过"
            : methodStatus === "editing"
              ? "修改中"
              : methodStatus === "uploaded"
                ? "已上传"
                : "未上传",
        ctaLabel: "进入模块",
      },
      {
        key: "revision-photo",
        title: "照片",
        subtitle: `单版本覆盖 · ${RP_STATUS_LABEL[photoStatus]}`,
        icon: ImageIcon,
        status:
          photoStatus === "updated"
            ? "已上传"
            : photoStatus === "reuse_stage2"
              ? "已确认"
              : "未上传",
        ctaLabel: "进入模块",
      },
      {
        key: "revision-application",
        title: "申报书",
        subtitle: `条件提交 · ${RA_RESUBMIT_LABEL[appStatus]}`,
        icon: FileCheck2,
        status:
          appStatus === "reuse_original"
            ? "已确认"
            : appStatus === "need_resubmit"
              ? stage5?.application?.file_path
                ? "已上传"
                : "待确认"
              : "待确认",
        ctaLabel: "进入模块",
      },
    ],
  };

  const allGroups: StageGroup[] = [...STAGE_GROUPS, stage4Group, stage5Group];

  return (
    <div className="min-h-screen bg-muted/30">
      {/* Top bar */}
      <header className="bg-card border-b border-border sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="h-9 w-9 rounded-md flex items-center justify-center text-brand-foreground shrink-0"
              style={{ background: "var(--gradient-brand)" }}
            >
              <HardHat className="h-5 w-5" />
            </div>
            <div className="leading-tight min-w-0">
              <div className="text-base font-semibold text-foreground truncate">
                {projectName}
              </div>
              <div className="text-xs text-muted-foreground">
                项目编号：{projectId} · 当前角色：{ROLE_LABEL[roleKey]}
              </div>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate({ to: "/projects", search: { role } })}
          >
            <ArrowLeft className="h-4 w-4 mr-1.5" />
            返回列表
          </Button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-6 space-y-5">
        {/* Project info */}
        <section className="bg-card border border-border rounded-lg p-5">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-foreground">项目信息</h2>
              <Badge variant="secondary" className="font-normal">
                2026第一批
              </Badge>
            </div>
            <span className="text-xs px-2 py-0.5 rounded border bg-blue-50 text-blue-700 border-blue-200">
              进行中
            </span>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <InfoCell icon={Layers} label="当前阶段" value="阶段3（专家评审）" />
            <InfoCell icon={UserIcon} label="负责人" value="张三" />
            <InfoCell icon={Calendar} label="更新时间" value="2026-05-02" />
            <InfoCell icon={ClipboardList} label="批次" value="2026第一批" />
          </div>
        </section>

        {/* Stage flow */}
        <section className="bg-card border border-border rounded-lg p-5">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-base font-semibold text-foreground">流程总览</h2>
            <span className="text-xs text-muted-foreground">点击阶段查看详情</span>
          </div>
          <div className="flex items-start">
            {dynamicStages.map((s, i) => (
              <StageNode key={s.id} index={i} total={dynamicStages.length} stage={s} />
            ))}
          </div>
        </section>

        {/* Modules grouped by stage */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-semibold text-foreground">模块入口</h2>
            <span className="text-xs text-muted-foreground">
              按阶段分组展示，需依次解锁（当前角色：{ROLE_LABEL[roleKey]}）
            </span>
          </div>
          <div className="space-y-4">
            {allGroups.map((group) => (
              <StageGroupCard
                key={group.id}
                group={group}
                projectId={projectId}
                role={roleKey}
              />
            ))}
          </div>
        </section>

        {/* Action area */}
        <section className="bg-card border border-border rounded-lg p-5">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            <h2 className="text-base font-semibold text-foreground">操作区</h2>
            <span className="text-xs text-muted-foreground">
              当前角色：{ROLE_LABEL[roleKey]}
            </span>
          </div>

          {isManager && (
            <div className="flex flex-wrap gap-2">
              <Button>
                推进到下一阶段
                <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
              <Button variant="outline">
                <ChevronLeft className="h-4 w-4 mr-1" />
                退回上一阶段
              </Button>
            </div>
          )}

          {isAuthor && (
            <div className="flex flex-wrap gap-2">
              <Button>
                <ListTodo className="h-4 w-4 mr-1.5" />
                查看待办任务
              </Button>
            </div>
          )}

          {role === "tech-lead" && (
            <div className="flex items-start gap-2 text-sm text-muted-foreground">
              <AlertTriangle className="h-4 w-4 text-muted-foreground mt-0.5" />
              当前角色为审阅人，仅可查看项目内容，无操作权限。
            </div>
          )}

          {isExpert && (
            <div className="flex flex-wrap gap-2 items-center">
              <Button>
                进入评审区
                <ArrowRight className="h-4 w-4 ml-1" />
              </Button>
              <span className="text-xs text-muted-foreground">
                作为专家组成员，主要工作入口为"专家评审"模块。
              </span>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

function InfoCell({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
}) {
  return (
    <div>
      <div className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </div>
      <div className="text-sm font-medium text-foreground">{value}</div>
    </div>
  );
}
