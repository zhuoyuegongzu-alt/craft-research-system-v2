import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { FileCode2, FolderKanban, ListChecks, ClipboardCheck } from "lucide-react";

export const Route = createFileRoute("/manager")({
  head: () => ({ meta: [{ title: "项目管理总览 — 工法管理人员" }] }),
  component: ManagerHomePage,
});

function ManagerHomePage() {
  return (
    <div className="min-h-screen bg-muted/30">
      <header className="bg-card border-b border-border">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          <div>
            <div className="text-base font-semibold leading-tight">项目管理总览</div>
            <div className="text-xs text-muted-foreground">工法管理人员工作台</div>
          </div>
          <Link to="/">
            <Button variant="outline" size="sm">
              返回登录
            </Button>
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Link
          to="/projects"
          search={{ role: "manager" }}
          className="group bg-card border border-border rounded-lg p-5 hover:border-brand transition-colors"
        >
          <FolderKanban className="h-6 w-6 text-brand mb-3" />
          <div className="font-semibold">项目列表</div>
          <div className="text-xs text-muted-foreground mt-1">查看与管理所有工法项目</div>
        </Link>

        <Link
          to="/review-tasks"
          search={{ role: "manager" }}
          className="group bg-card border border-border rounded-lg p-5 hover:border-brand transition-colors"
        >
          <ListChecks className="h-6 w-6 text-brand mb-3" />
          <div className="font-semibold">评审任务</div>
          <div className="text-xs text-muted-foreground mt-1">
            汇总所有项目「评审意见单」评论与处理状态
          </div>
        </Link>

        <Link
          to="/review-results"
          search={{ role: "manager" }}
          className="group bg-card border border-border rounded-lg p-5 hover:border-brand transition-colors"
        >
          <ClipboardCheck className="h-6 w-6 text-brand mb-3" />
          <div className="font-semibold">评审结果</div>
          <div className="text-xs text-muted-foreground mt-1">
            汇总并录入各项目阶段4 评审结论（公司/集团/不通过）
          </div>
        </Link>

        <Link
          to="/admin/templates"
          search={{ role: "manager" }}
          className="group bg-card border border-border rounded-lg p-5 hover:border-brand transition-colors"
        >
          <FileCode2 className="h-6 w-6 text-brand mb-3" />
          <div className="font-semibold">模板管理</div>
          <div className="text-xs text-muted-foreground mt-1">
            维护工法/照片/申报书/评审意见单四类系统级模板
          </div>
        </Link>
      </main>
    </div>
  );
}
