import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Download, Eye, FileCode2, Settings2 } from "lucide-react";
import { toast } from "sonner";
import type { RoleKey } from "./types";
import { fetchTemplateByModule, getPublicUrl } from "@/features/templates/api";
import type { TemplateRow } from "@/features/templates/types";

interface Props {
  role?: RoleKey;
}

export function TemplateSection({ role }: Props) {
  const isManager = role === "manager";
  const [tpl, setTpl] = useState<TemplateRow | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const row = await fetchTemplateByModule("method");
        if (active) setTpl(row);
      } catch (e: any) {
        toast.error(e?.message ?? "加载模板失败");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const url = getPublicUrl(tpl?.file_path);

  return (
    <section className="bg-card border border-border rounded-lg p-5">
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <FileCode2 className="h-5 w-5 text-brand" />
          <h2 className="text-base font-semibold">工法模板</h2>
          <span className="text-[11px] px-1.5 py-0.5 rounded border bg-slate-50 text-slate-700 border-slate-200">
            系统级资源 · 不参与版本流转
          </span>
        </div>
        {isManager && (
          <Link to="/admin/templates" search={{ role: "manager" }}>
            <Button size="sm" variant="outline">
              <Settings2 className="h-4 w-4 mr-1.5" />
              去模板管理
            </Button>
          </Link>
        )}
      </div>

      {loading ? (
        <div className="rounded-md border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
          加载中…
        </div>
      ) : !tpl || !tpl.file_path ? (
        <div className="rounded-md border border-dashed border-border bg-muted/40 p-4 text-sm text-muted-foreground flex items-center justify-between gap-3 flex-wrap">
          <span>
            {isManager
              ? "尚未配置模板，请前往模板管理设置。"
              : "管理员尚未配置工法模板，请联系工法管理人员。"}
          </span>
          {isManager && (
            <Link to="/admin/templates" search={{ role: "manager" }}>
              <Button size="sm">
                <Settings2 className="h-4 w-4 mr-1.5" />
                去模板管理
              </Button>
            </Link>
          )}
        </div>
      ) : (
        <div className="rounded-md border border-border bg-muted/40 p-3">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <FileCode2 className="h-4 w-4 text-brand shrink-0" />
                <span className="text-sm font-medium truncate">
                  {tpl.file_name ?? tpl.title}
                </span>
              </div>
              {tpl.description && (
                <div className="text-xs text-muted-foreground mt-1">{tpl.description}</div>
              )}
              <div className="text-xs text-muted-foreground mt-1">
                更新时间：{new Date(tpl.updated_at).toLocaleString("zh-CN")}
                {tpl.updated_by && <span className="ml-2">· 维护人：{tpl.updated_by}</span>}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {url && (
                <a href={url} target="_blank" rel="noreferrer">
                  <Button size="sm" variant="outline">
                    <Eye className="h-4 w-4 mr-1.5" />
                    预览
                  </Button>
                </a>
              )}
              {url && (
                <a href={url} download={tpl.file_name ?? undefined}>
                  <Button size="sm">
                    <Download className="h-4 w-4 mr-1.5" />
                    下载模板
                  </Button>
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      <p className="text-xs text-muted-foreground mt-3">
        模板由管理员统一维护，所有项目自动引用最新版本，仅作为编制参考，不参与版本流转。
      </p>
    </section>
  );
}
