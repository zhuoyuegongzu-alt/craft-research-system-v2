import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Download, History } from "lucide-react";
import { toast } from "sonner";
import { STATUS_LABEL, STATUS_STYLE, type DocState, type RoleKey } from "./types";
import { getMethodDocumentVersionDownloadUrl } from "./api";

interface Props {
  state: DocState;
  viewerRole?: RoleKey;
  onShowHistory: () => void;
}

export function VersionInfo({ state, viewerRole, onShowHistory }: Props) {
  const versions = state?.versions ?? [];
  const latest = versions[versions.length - 1];
  // 审阅人/专家下载时，应拿到最近一次 author 上传的正式版本，而不是 manager 的内部修订版
  const isReviewer = viewerRole === "tech-lead" || viewerRole === "expert";
  const downloadTarget = isReviewer
    ? [...versions].reverse().find((v) => v.uploaderRole === "author") ?? latest
    : latest;

  const handleDownload = async () => {
    if (!downloadTarget?.filePath) {
      toast.error("文件路径为空，无法下载");
      return;
    }
    try {
      const url = await getMethodDocumentVersionDownloadUrl(downloadTarget.filePath);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "下载失败";
      toast.error(msg);
    }
  };

  if (!latest) {
    return (
      <section className="bg-card border border-border rounded-lg p-5 text-sm text-muted-foreground">
        暂无版本信息
      </section>
    );
  }

  return (
    <section className="bg-card border border-border rounded-lg p-5">
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold">当前版本信息</h2>
          <Badge className="bg-brand text-brand-foreground hover:bg-brand">{downloadTarget.label}</Badge>
          <span className={`text-xs px-2 py-0.5 rounded border ${STATUS_STYLE[state.status]}`}>
            {STATUS_LABEL[state.status]}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={handleDownload}>
            <Download className="h-4 w-4 mr-1.5" />
            下载当前文件
          </Button>
          <Button size="sm" variant="outline" onClick={onShowHistory}>
            <History className="h-4 w-4 mr-1.5" />
            历史版本（{state.versions.length}）
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <div className="text-xs text-muted-foreground mb-1">上传人</div>
          <div className="text-sm font-medium">{downloadTarget.uploader}</div>
        </div>
        <div>
          <div className="text-xs text-muted-foreground mb-1">更新时间</div>
          <div className="text-sm font-medium">{downloadTarget.uploadedAt}</div>
        </div>
        <div>
          <div className="text-xs text-muted-foreground mb-1">文件</div>
          <div className="text-sm font-medium truncate">{downloadTarget.fileName}</div>
        </div>
      </div>
      {isReviewer && downloadTarget.id !== latest.id && (
        <p className="text-xs text-muted-foreground mt-3">
          说明：审阅视角默认展示并下载最近一次编制人员提交的正式版本，管理人员的内部修订版可在历史版本中查看。
        </p>
      )}
    </section>
  );
}
