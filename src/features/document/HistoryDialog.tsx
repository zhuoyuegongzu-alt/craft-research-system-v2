import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { FileText, Download, PencilLine, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { ROLE_BADGE, type DocVersion, type RoleKey } from "./types";
import { getMethodDocumentVersionDownloadUrl } from "./api";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  versions: DocVersion[];
  /** 当前查看者角色，用于决定是否显示"审阅视角"提示 */
  viewerRole?: RoleKey;
}

export function HistoryDialog({ open, onOpenChange, versions, viewerRole }: Props) {
  const ordered = [...versions].reverse();
  const isReviewer = viewerRole === "tech-lead" || viewerRole === "expert";
  const canDownloadAnnotated = viewerRole === "author" || viewerRole === "manager";

  const handleDownload = async (filePath?: string) => {
    if (!filePath) {
      toast.error("文件路径为空，无法下载");
      return;
    }
    try {
      const url = await getMethodDocumentVersionDownloadUrl(filePath);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "下载失败";
      toast.error(msg);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>历史版本</DialogTitle>
          <DialogDescription>
            共 {versions.length} 个版本，按时间倒序展示编制与管理的完整往返记录
          </DialogDescription>
        </DialogHeader>

        {isReviewer && (
          <div className="rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800">
            审阅视角：以下记录完整呈现「编制人员提交 → 管理人员批注」的每一轮往返，便于您同时把控写作质量与管理执行情况。
          </div>
        )}

        <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
          {ordered.map((v, idx) => (
            <div key={v.id} className="border border-border rounded-md overflow-hidden">
              {/* 版本头 */}
              <div className="bg-muted/40 px-3 py-2 flex items-center gap-2 border-b border-border">
                <span className="text-sm font-semibold">{v.label}</span>
                {idx === 0 && (
                  <span className="text-[11px] px-1.5 py-0.5 rounded border bg-blue-50 text-blue-700 border-blue-200">
                    最新
                  </span>
                )}
                {!v.annotatedFileName && (
                  <span className="text-[11px] px-1.5 py-0.5 rounded border bg-amber-50 text-amber-700 border-amber-200">
                    待管理批注
                  </span>
                )}
              </div>

              {/* 时间线：编制提交 → 管理批注 */}
              <div className="p-3 space-y-3">
                {/* 编制提交记录 */}
                <div className="flex gap-3">
                  <div className="flex flex-col items-center pt-1">
                    <div className="h-2.5 w-2.5 rounded-full bg-blue-500 ring-4 ring-blue-50" />
                    {v.annotatedFileName && (
                      <div className="w-px flex-1 bg-border mt-1.5" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                      <span className="font-medium text-blue-700">
                        {v.uploader}（{ROLE_BADGE[v.uploaderRole]}）提交
                      </span>
                      <span>·</span>
                      <span>{v.uploadedAt}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="h-4 w-4 text-brand shrink-0" />
                        <span className="text-sm truncate">{v.fileName}</span>
                      </div>
                      <div className="flex gap-1.5 shrink-0">
                        <Button size="sm" variant="ghost" className="h-7">
                          <Eye className="h-3.5 w-3.5 mr-1" />
                          预览
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7"
                          onClick={() => handleDownload(v.filePath)}
                        >
                          <Download className="h-3.5 w-3.5 mr-1" />
                          下载
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 管理批注记录（如果有） */}
                {v.annotatedFileName && (
                  <div className="flex gap-3">
                    <div className="flex flex-col items-center pt-1">
                      <div className="h-2.5 w-2.5 rounded-full bg-amber-500 ring-4 ring-amber-50" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                        <span className="font-medium text-amber-700 inline-flex items-center gap-1">
                          <PencilLine className="h-3 w-3" />
                          管理人员批注
                        </span>
                        <span>·</span>
                        <span>{v.annotatedAt}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="h-4 w-4 text-amber-600 shrink-0" />
                          <span className="text-sm truncate">{v.annotatedFileName}</span>
                        </div>
                        <div className="flex gap-1.5 shrink-0">
                          <Button size="sm" variant="ghost" className="h-7">
                            <Eye className="h-3.5 w-3.5 mr-1" />
                            预览
                          </Button>
                          {canDownloadAnnotated ? (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7"
                              onClick={() => handleDownload(v.annotatedFilePath)}
                            >
                              <Download className="h-3.5 w-3.5 mr-1" />
                              下载
                            </Button>
                          ) : (
                            <span className="text-[11px] text-muted-foreground px-2 py-1 rounded border border-dashed border-border">
                              批注版仅限编制 / 管理下载
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
