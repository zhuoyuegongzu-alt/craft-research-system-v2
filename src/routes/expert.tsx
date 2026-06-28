import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/expert")({
  head: () => ({ meta: [{ title: "专家评审任务 — 专家组成员" }] }),
  component: () => (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="max-w-lg text-center">
        <h1 className="text-3xl font-semibold text-foreground">专家评审任务列表</h1>
        <p className="mt-3 text-muted-foreground">专家组成员工作台</p>
        <Link to="/" className="inline-flex mt-6 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">返回登录</Link>
      </div>
    </div>
  ),
});
