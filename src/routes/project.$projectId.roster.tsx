import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  HardHat,
  ArrowLeft,
  Users,
  CheckCircle2,
  Loader2,
  Save,
  Lock,
  Unlock,
  Pencil,
  AlertCircle,
  Eye,
  BellRing,
} from "lucide-react";
import { toast } from "sonner";
import {
  getRosterByProject,
  upsertRoster,
  ROSTER_SIZE,
  ROSTER_STATUS_LABEL,
  ROSTER_STATUS_STYLE,
  rosterDisplayStatus,
  type AuthorRoster,
  type RosterMember,
} from "@/features/author-roster/api";

type RoleKey = "author" | "manager" | "tech-lead" | "expert";
const VALID_ROLES: RoleKey[] = ["author", "manager", "tech-lead", "expert"];

export const Route = createFileRoute("/project/$projectId/roster")({
  validateSearch: (s: Record<string, unknown>) => {
    const raw = s.role as RoleKey | undefined;
    return { role: raw && VALID_ROLES.includes(raw) ? raw : ("manager" as RoleKey) };
  },
  head: () => ({ meta: [{ title: "编制人员名单 — 科研工法管理系统" }] }),
  component: RosterPage,
});

const PROJECT_NAMES: Record<string, string> = {
  p1: "桥梁施工工法A",
  p2: "隧道施工工法B",
  p3: "市政管网工法C",
  p4: "高层建筑模板工法D",
  p5: "地铁盾构施工工法E",
  p6: "装配式建筑工法F",
};

const ROLE_LABEL: Record<RoleKey, string> = {
  author: "工法编制人员",
  manager: "工法管理人员",
  "tech-lead": "审阅人",
  expert: "专家组成员",
};

function emptyMembers(): RosterMember[] {
  return Array.from({ length: ROSTER_SIZE }, () => ({ name: "", role: "" }));
}

function RosterPage() {
  const { projectId } = Route.useParams();
  const { role } = Route.useSearch() as { role: RoleKey };
  const navigate = useNavigate();
  const projectName = PROJECT_NAMES[projectId] ?? "未命名项目";

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [existing, setExisting] = useState<AuthorRoster | null>(null);
  const [members, setMembers] = useState<RosterMember[]>(emptyMembers());
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  // 权限规则：
  // - 仅 manager 可录入/编辑/解锁
  // - 仅 author 可在 draft 状态下点击「确认名单」
  // - tech-lead / expert 仅可查看
  const isManager = role === "manager";
  const isAuthor = role === "author";
  const status = rosterDisplayStatus(existing);
  const isConfirmed = status === "confirmed";
  const isDraft = status === "draft";
  const isEmpty = status === "empty";

  const canManagerEdit = isManager && !isConfirmed;
  const canAuthorConfirm = isAuthor && isDraft;
  const canManagerUnlock = isManager && isConfirmed;

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const r = await getRosterByProject(projectId);
        if (!alive) return;
        setExisting(r);
        if (r && r.members.length > 0) {
          const padded = [...r.members];
          while (padded.length < ROSTER_SIZE) padded.push({ name: "", role: "" });
          setMembers(padded.slice(0, ROSTER_SIZE));
        } else {
          setMembers(emptyMembers());
        }
        // 仅 manager 在未确认状态自动进入编辑；其他角色全部只读
        setEditing(isManager && !r);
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
  }, [projectId, isManager]);

  const validMembers = members.filter((m) => m.name.trim() && m.role.trim());
  const allFilled = validMembers.length === ROSTER_SIZE;

  const updateMember = (idx: number, field: keyof RosterMember, value: string) => {
    setMembers((prev) => prev.map((m, i) => (i === idx ? { ...m, [field]: value } : m)));
  };

  // Manager: 保存草稿（待编制人确认）/ 直接确认锁定（管理员特权）
  const handleManagerSave = async (nextStatus: "draft" | "confirmed") => {
    if (!isManager) return;
    if (!allFilled) {
      toast.error(`必须填写完整 5 人姓名和角色才能${nextStatus === "confirmed" ? "确认" : "提交"}`);
      return;
    }
    const cleaned = members.map((m) => ({ name: m.name.trim(), role: m.role.trim() }));
    setSaving(true);
    try {
      const saved = await upsertRoster({
        project_id: projectId,
        project_name: projectName,
        members: cleaned,
        status: nextStatus,
        updated_by: role,
        confirmed_by: role,
      });
      setExisting(saved);
      setEditing(false);
      toast.success(
        nextStatus === "confirmed"
          ? "名单已确认并锁定"
          : "名单已提交，请通知编制人员在该模块详情页确认",
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "保存失败");
    } finally {
      setSaving(false);
    }
  };

  // Author: 在 draft 状态下确认名单
  const handleAuthorConfirm = async () => {
    if (!isAuthor || !existing) return;
    setSaving(true);
    try {
      const saved = await upsertRoster({
        project_id: projectId,
        project_name: projectName,
        members: existing.members,
        status: "confirmed",
        updated_by: role,
        confirmed_by: role,
      });
      setExisting(saved);
      toast.success("已确认名单，名单锁定");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "确认失败");
    } finally {
      setSaving(false);
    }
  };

  // Manager: 解锁已确认名单
  const handleUnlock = async () => {
    if (!existing || !canManagerUnlock) return;
    setSaving(true);
    try {
      const saved = await upsertRoster({
        project_id: projectId,
        project_name: projectName,
        members: existing.members,
        status: "draft",
        updated_by: role,
      });
      setExisting(saved);
      setEditing(true);
      toast.success("名单已解锁，可继续修改");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "解锁失败");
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
                编制人员名单 · {projectName}
              </div>
              <div className="text-xs text-muted-foreground">
                阶段4 · 当前角色：{ROLE_LABEL[role]}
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
          <div className="bg-card border border-border rounded-lg p-6 space-y-5">
            {/* Header: status + role-specific actions */}
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-md bg-brand-soft text-brand flex items-center justify-center">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">当前状态</div>
                  <span
                    className={`inline-block mt-1 text-sm font-medium px-2.5 py-1 rounded border ${ROSTER_STATUS_STYLE[status]}`}
                  >
                    {ROSTER_STATUS_LABEL[status]}
                    {isConfirmed && <Lock className="inline h-3 w-3 ml-1.5" />}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {canManagerUnlock && !editing && (
                  <Button variant="outline" size="sm" onClick={handleUnlock} disabled={saving}>
                    <Unlock className="h-4 w-4 mr-1.5" />
                    解锁修改
                  </Button>
                )}
                {isManager && isDraft && !editing && (
                  <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
                    <Pencil className="h-4 w-4 mr-1.5" />
                    继续编辑
                  </Button>
                )}
              </div>
            </div>

            {/* Role-aware tip banners */}
            {isManager && isDraft && !editing && (
              <div className="text-xs text-blue-700 bg-blue-50 border border-blue-200 rounded p-2.5 flex items-start gap-1.5">
                <BellRing className="h-3.5 w-3.5 mt-0.5" />
                名单已提交，请通知工法编制人员进入本模块详情页完成确认。
              </div>
            )}
            {isAuthor && isEmpty && (
              <div className="text-xs text-muted-foreground bg-muted/40 rounded p-2.5 flex items-start gap-1.5">
                <Eye className="h-3.5 w-3.5 mt-0.5" />
                管理人员尚未录入名单，请耐心等待。
              </div>
            )}
            {canAuthorConfirm && (
              <div className="text-xs text-orange-700 bg-orange-50 border border-orange-200 rounded p-2.5 flex items-start gap-1.5">
                <BellRing className="h-3.5 w-3.5 mt-0.5" />
                管理人员已提交名单，请核对以下 5 人信息后点击「确认名单」。
              </div>
            )}
            {(role === "tech-lead" || role === "expert") && (
              <div className="text-xs text-muted-foreground bg-muted/40 rounded p-2.5 flex items-start gap-1.5">
                <Eye className="h-3.5 w-3.5 mt-0.5" />
                {ROLE_LABEL[role]}仅可查看，无录入或确认权限。
              </div>
            )}
            {isConfirmed && !canManagerUnlock && (
              <div className="text-xs text-muted-foreground bg-muted/40 rounded p-2.5 flex items-start gap-1.5">
                <Lock className="h-3.5 w-3.5 mt-0.5" />
                名单已确认并锁定，仅管理人员可解锁修改。
              </div>
            )}
            {!isManager && isEmpty && (
              <div className="text-xs text-muted-foreground bg-muted/40 rounded p-2.5 flex items-start gap-1.5">
                <Lock className="h-3.5 w-3.5 mt-0.5" />
                录入权限仅限管理人员。
              </div>
            )}

            <div className="space-y-3">
              {members.map((m, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-[auto_1fr_1fr] gap-3 items-center"
                >
                  <div className="h-8 w-8 rounded-full bg-muted text-muted-foreground text-xs font-semibold flex items-center justify-center">
                    {idx + 1}
                  </div>
                  <div>
                    {idx === 0 && (
                      <Label className="text-xs text-muted-foreground mb-1 block">姓名</Label>
                    )}
                    <Input
                      placeholder="姓名"
                      value={m.name}
                      disabled={!editing || !canManagerEdit}
                      onChange={(e) => updateMember(idx, "name", e.target.value)}
                      maxLength={50}
                    />
                  </div>
                  <div>
                    {idx === 0 && (
                      <Label className="text-xs text-muted-foreground mb-1 block">角色</Label>
                    )}
                    <Input
                      placeholder="如：主编 / 副主编 / 编委"
                      value={m.role}
                      disabled={!editing || !canManagerEdit}
                      onChange={(e) => updateMember(idx, "role", e.target.value)}
                      maxLength={50}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between text-xs text-muted-foreground border-t border-border pt-3 flex-wrap gap-2">
              <div className="inline-flex items-center gap-1.5">
                {allFilled ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
                ) : (
                  <AlertCircle className="h-3.5 w-3.5 text-orange-500" />
                )}
                已填写 {validMembers.length} / {ROSTER_SIZE} 人
              </div>
              {existing && (
                <div>
                  最近更新：{new Date(existing.updated_at).toLocaleString()}
                  {existing.confirmed_at &&
                    ` · 确认人：${existing.confirmed_by ?? "—"}`}
                </div>
              )}
            </div>

            {/* Manager edit actions */}
            {editing && canManagerEdit && (
              <div className="flex items-center gap-2 justify-end pt-2 border-t border-border flex-wrap">
                {existing && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setEditing(false);
                      const padded = [...existing.members];
                      while (padded.length < ROSTER_SIZE)
                        padded.push({ name: "", role: "" });
                      setMembers(padded.slice(0, ROSTER_SIZE));
                    }}
                    disabled={saving}
                  >
                    取消
                  </Button>
                )}
                <Button
                  variant="outline"
                  onClick={() => handleManagerSave("draft")}
                  disabled={saving || !allFilled}
                  title={!allFilled ? "需填满 5 人才能提交" : undefined}
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4 mr-1.5" />
                  )}
                  提交给编制人确认
                </Button>
                <Button
                  onClick={() => handleManagerSave("confirmed")}
                  disabled={saving || !allFilled}
                  title="管理员特权：跳过编制人确认直接锁定"
                >
                  <CheckCircle2 className="h-4 w-4 mr-1.5" />
                  直接确认并锁定
                </Button>
              </div>
            )}

            {/* Author confirm action */}
            {canAuthorConfirm && (
              <div className="flex items-center gap-2 justify-end pt-2 border-t border-border">
                <Button onClick={handleAuthorConfirm} disabled={saving}>
                  {saving ? (
                    <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 mr-1.5" />
                  )}
                  确认名单
                </Button>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
