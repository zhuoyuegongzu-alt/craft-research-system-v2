import { createFileRoute, Link } from "@tanstack/react-router";

function PlaceholderPage({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="max-w-lg text-center">
        <h1 className="text-3xl font-semibold text-foreground">{title}</h1>
        <p className="mt-3 text-muted-foreground">{desc}</p>
        <Link
          to="/"
          className="inline-flex mt-6 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          返回登录
        </Link>
      </div>
    </div>
  );
}

export const Route = createFileRoute("/author")({
  head: () => ({ meta: [{ title: "我的项目列表 — 工法编制人员" }] }),
  component: () => <PlaceholderPage title="我的项目列表" desc="工法编制人员工作台" />,
});
