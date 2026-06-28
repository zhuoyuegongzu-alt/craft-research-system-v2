import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({ meta: [{ title: "忘记密码 — 科研工法管理系统" }] }),
  component: () => (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="max-w-lg text-center">
        <h1 className="text-3xl font-semibold text-foreground">忘记密码</h1>
        <p className="mt-3 text-muted-foreground">密码找回功能开发中</p>
        <Link to="/" className="inline-flex mt-6 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">返回登录</Link>
      </div>
    </div>
  ),
});
