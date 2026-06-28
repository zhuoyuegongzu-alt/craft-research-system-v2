import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import { HardHat, FileText, ShieldCheck, Users, UserCog } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "登录 — 科研工法管理系统" },
      { name: "description", content: "科研工法管理系统登录页面，支持多角色登录。" },
    ],
  }),
  component: LoginPage,
});

const ROLES = [
  { value: "author", label: "工法编制人员", icon: FileText },
  { value: "manager", label: "工法管理人员", icon: UserCog },
  { value: "tech-lead", label: "审阅人", icon: ShieldCheck },
  { value: "expert", label: "专家组成员", icon: Users },
] as const;

function LoginPage() {
  const navigate = useNavigate();
  const [account, setAccount] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<string>("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!account.trim()) return toast.error("请输入账号（邮箱或手机号）");
    if (!password) return toast.error("请输入密码");
    if (!role) return toast.error("请选择登录身份");

    const target = ROLES.find((r) => r.value === role);
    if (!target) return;
    toast.success(`登录成功，正在进入「${target.label}」工作台...`);
    setTimeout(() => {
      if (target.value === "manager") {
        navigate({ to: "/manager" });
      } else {
        navigate({ to: "/projects", search: { role: target.value } });
      }
    }, 600);
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4 relative overflow-hidden">
      <div
        aria-hidden
        className="absolute inset-0 opacity-60 pointer-events-none"
        style={{
          backgroundImage:
            "radial-gradient(circle at 20% 10%, var(--brand-soft) 0%, transparent 45%), radial-gradient(circle at 85% 90%, var(--brand-soft) 0%, transparent 50%)",
        }}
      />

      <div className="relative w-full max-w-[460px]">
        <div className="flex flex-col items-center mb-8">
          <div
            className="h-14 w-14 rounded-2xl flex items-center justify-center mb-4 text-brand-foreground"
            style={{ background: "var(--gradient-brand)", boxShadow: "var(--shadow-card)" }}
          >
            <HardHat className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            科研工法管理系统
          </h1>
          <p className="text-sm text-muted-foreground mt-1.5">支持多角色登录</p>
        </div>

        <div
          className="bg-card border border-border rounded-xl p-7"
          style={{ boxShadow: "var(--shadow-card)" }}
        >
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="account">账号</Label>
              <Input
                id="account"
                placeholder="请输入邮箱或手机号"
                value={account}
                onChange={(e) => setAccount(e.target.value)}
                autoComplete="username"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">密码</Label>
              <Input
                id="password"
                type="password"
                placeholder="请输入密码"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
            </div>

            <div className="space-y-2.5">
              <Label>
                登录身份 <span className="text-destructive">*</span>
              </Label>
              <RadioGroup
                value={role}
                onValueChange={setRole}
                className="grid grid-cols-2 gap-2.5"
              >
                {ROLES.map((r) => {
                  const Icon = r.icon;
                  const active = role === r.value;
                  return (
                    <label
                      key={r.value}
                      htmlFor={`role-${r.value}`}
                      className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 cursor-pointer transition-all ${
                        active
                          ? "border-brand bg-brand-soft"
                          : "border-border hover:border-brand/40 hover:bg-muted/50"
                      }`}
                    >
                      <RadioGroupItem
                        id={`role-${r.value}`}
                        value={r.value}
                        className="shrink-0"
                      />
                      <Icon
                        className={`h-4 w-4 shrink-0 ${active ? "text-brand" : "text-muted-foreground"}`}
                      />
                      <span className="text-sm font-medium text-foreground">{r.label}</span>
                    </label>
                  );
                })}
              </RadioGroup>
            </div>

            <Button type="submit" className="w-full h-11 text-sm font-medium">
              登录
            </Button>

            <div className="flex items-center justify-between text-sm pt-1">
              <Link to="/register" className="text-brand hover:underline">
                注册账号
              </Link>
              <Link to="/forgot-password" className="text-muted-foreground hover:text-brand">
                忘记密码？
              </Link>
            </div>
          </form>
        </div>

        <p className="text-center text-xs text-muted-foreground mt-6">
          © {new Date().getFullYear()} 科研工法管理系统
        </p>
      </div>

      <Toaster position="top-center" richColors />
    </div>
  );
}
