import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Skeleton } from "@/components/ui/skeleton";

type RoleKey = "author" | "manager" | "tech-lead" | "expert";

export const Route = createFileRoute("/project/$projectId")({
  validateSearch: (s: Record<string, unknown>) => ({
    role: ((s.role as RoleKey) || "manager") as RoleKey,
  }),
  component: ProjectLayout,
});

/**
 * Workspace-safe layout for /project/$projectId/*
 * - Validates projectId from params
 * - Reacts to workspace changes (localStorage `currentWorkspaceId`)
 * - Shows loading / empty / error states instead of white-screen
 * - Wraps children in ErrorBoundary
 */
function ProjectLayout() {
  const { projectId } = Route.useParams();
  const navigate = useNavigate();
  const { role } = Route.useSearch();

  const [workspaceId, setWorkspaceId] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      return window.localStorage.getItem("currentWorkspaceId");
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);
  const [hasAccess, setHasAccess] = useState<boolean>(true);

  // Listen for workspace changes (cross-tab + same-tab custom event)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const sync = () => {
      try {
        setWorkspaceId(window.localStorage.getItem("currentWorkspaceId"));
      } catch {
        setWorkspaceId(null);
      }
    };
    window.addEventListener("storage", sync);
    window.addEventListener("workspace:changed", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("workspace:changed", sync);
    };
  }, []);

  // Validate project access whenever projectId or workspaceId changes
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setHasAccess(true);

    const run = async () => {
      try {
        if (!projectId || projectId.trim() === "") {
          if (!cancelled) {
            navigate({ to: "/projects", search: { role } });
          }
          return;
        }
        // No project table yet — treat all non-empty projectIds as accessible.
        // When workspace/project tables are added, replace this with a real check
        // and set setHasAccess(false) for invalid combinations.
        if (!cancelled) setHasAccess(true);
      } catch (e) {
        console.error("[ProjectLayout] access check failed:", e);
        if (!cancelled) setHasAccess(false);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [projectId, workspaceId, navigate, role]);

  if (loading) {
    return (
      <div className="min-h-screen bg-muted/30 p-6">
        <div className="max-w-7xl mx-auto space-y-4">
          <Skeleton className="h-12 w-1/3" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  if (!hasAccess) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-muted/30">
        <div className="max-w-md w-full bg-card border border-border rounded-lg p-6 text-center">
          <h1 className="text-lg font-semibold mb-2">项目不存在或无权限</h1>
          <p className="text-sm text-muted-foreground mb-4">
            当前工作区下无法访问该项目，请返回项目列表。
          </p>
          <button
            onClick={() => navigate({ to: "/projects", search: { role } })}
            className="text-sm px-4 py-2 rounded bg-primary text-primary-foreground hover:bg-primary/90"
          >
            返回项目列表
          </button>
        </div>
      </div>
    );
  }

  return (
    <ErrorBoundary
      fallback={
        <div className="min-h-screen flex items-center justify-center p-6 bg-muted/30">
          <div className="max-w-md w-full bg-card border border-border rounded-lg p-6 text-center">
            <h1 className="text-lg font-semibold mb-2">页面加载失败</h1>
            <p className="text-sm text-muted-foreground mb-4">
              请刷新页面，或返回项目列表后重试。
            </p>
            <div className="flex gap-2 justify-center">
              <button
                onClick={() => window.location.reload()}
                className="text-sm px-4 py-2 rounded border border-border hover:bg-muted"
              >
                刷新
              </button>
              <button
                onClick={() => navigate({ to: "/projects", search: { role } })}
                className="text-sm px-4 py-2 rounded bg-primary text-primary-foreground hover:bg-primary/90"
              >
                返回项目列表
              </button>
            </div>
          </div>
        </div>
      }
    >
      {/* key 强制在 projectId / workspaceId 变化时 remount，清空子路由内部 state，避免脏数据白屏 */}
      <div key={`${workspaceId ?? "_"}::${projectId}`}>
        <Outlet />
      </div>
    </ErrorBoundary>
  );
}
