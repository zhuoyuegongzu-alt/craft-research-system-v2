import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Upload, Check, X, FileText, Eye, RefreshCw, AlertCircle, Lock, Loader2, Download } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ROLE_LABEL, type DocState, type RoleKey } from "./types";
import { getMethodDocumentVersionDownloadUrl } from "./api";

interface Props {
  role: RoleKey;
  state: DocState;
  unresolvedCount: number;
  uploading?: boolean;
  annotating?: boolean;
  reviewing?: boolean;
  onAuthorUpload: (file: File) => void;
  onManagerUploadAnnotated: (versionId: string, file: File) => void;
  onApprove: () => void;
  onReject: () => void;
}

export function ActionPanel({
  role,
  state,
  unresolvedCount,
  uploading = false,
  annotating = false,
  reviewing = false,
  onAuthorUpload,
  onManagerUploadAnnotated,
  onApprove,
  onReject,
}: Props) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);

  const isAuthor = role === "author";
  const isManager = role === "manager";
  const isViewerOnly = role === "tech-lead" || role === "expert";
  const isApproved = state.status === "approved";
  const versions = state.versions ?? [];
  const latest = versions[versions.length - 1];
  const hasAnnotated = !!latest?.annotatedFileName;

  if (!latest) {
    return (
      <section className="bg-card border border-border rounded-lg p-5 text-sm text-muted-foreground">
        暂无版本数据
      </section>
    );
  }

  const pickFile = (cb: (file: File) => void) => {
    const input = fileInputRef.current;
    if (!input) return;
    input.onchange = (e) => {
      const f = (e.target as HTMLInputElement).files?.[0];
      if (f) cb(f);
      input.value = "";
    };
    input.click();
  };

  const pickAnnotatedFile = () => pickFile((f) => onManagerUploadAnnotated(latest.id, f));

  const handleDownloadAnnotated = async () => {
    if (!latest.annotatedFilePath) {
      toast.error("批注版文件路径为空，无法下载");
      return;
    }
    try {
      const url = await getMethodDocumentVersionDownloadUrl(latest.annotatedFilePath);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "下载失败";
      toast.error(msg);
    }
  };

  return (
    <section className="bg-card border border-border rounded-lg p-5">
      <h2 className="text-base font-semibold mb-1">操作区</h2>
      <p className="text-xs text-muted-foreground mb-4">当前角色：{ROLE_LABEL[role]}</p>

      <input ref={fileInputRef} type="file" className="hidden" accept=".doc,.docx,.pdf" />

      {isApproved && (
        <div className="flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2">
          <Check className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
          <span className="text-xs text-emerald-800">
            工法正文已通过审核，本模块已完成，可进入下一阶段。
          </span>
        </div>
      )}

      {!isApproved && isAuthor && (
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => pickFile(onAuthorUpload)} disabled={uploading}>
            {uploading ? (
              <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
            ) : (
              <Upload className="h-4 w-4 mr-1.5" />
            )}
            {uploading ? "上传中..." : "上传新版本"}
          </Button>
          {state.status === "rejected" && (
            <p className="text-xs text-amber-700 self-center">
              文档已退回修改，请根据批注版与评论修改后上传新版本
            </p>
          )}
        </div>
      )}

      {!isApproved && isManager && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => pickFile(onAuthorUpload)}
              disabled={uploading}
            >
              {uploading ? (
                <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
              ) : (
                <Upload className="h-4 w-4 mr-1.5" />
              )}
              {uploading ? "上传中..." : "上传新版本"}
            </Button>
          </div>
          {!hasAnnotated ? (
            <div className="flex flex-wrap gap-2">
              <Button onClick={pickAnnotatedFile} disabled={annotating}>
                {annotating ? (
                  <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4 mr-1.5" />
                )}
                {annotating ? "上传中..." : "上传批注版"}
              </Button>
              <p className="text-xs text-muted-foreground self-center">
                可选：上传批注版后再执行通过 / 退回操作
              </p>
            </div>
          ) : (
            <div className="rounded-md border border-border bg-muted/40 p-3">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-brand shrink-0" />
                    <span className="text-sm font-medium truncate">
                      {latest.annotatedFileName}
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    上传时间：{latest.annotatedAt}
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={handleDownloadAnnotated}>
                    <Download className="h-4 w-4 mr-1.5" />
                    下载
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={pickAnnotatedFile}
                    disabled={annotating}
                  >
                    {annotating ? (
                      <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-4 w-4 mr-1.5" />
                    )}
                    {annotating ? "上传中..." : "重新上传"}
                  </Button>
                </div>
              </div>
            </div>
          )}

          {unresolvedCount > 0 && (
            <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2">
              <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <span className="text-xs text-amber-800">
                当前还有 {unresolvedCount} 条未处理评论，必须全部敦促后方可点击「通过」。
              </span>
            </div>
          )}

          <div className="flex flex-wrap gap-2 pt-1">
            <Button
              onClick={() => setConfirmOpen(true)}
              disabled={unresolvedCount > 0 || reviewing}
              title={unresolvedCount > 0 ? "请先处理所有评论" : undefined}
            >
              {reviewing ? (
                <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
              ) : unresolvedCount > 0 ? (
                <Lock className="h-4 w-4 mr-1.5" />
              ) : (
                <Check className="h-4 w-4 mr-1.5" />
              )}
              通过
            </Button>
            <Button variant="outline" onClick={() => setRejectOpen(true)} disabled={reviewing}>
              {reviewing ? (
                <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
              ) : (
                <X className="h-4 w-4 mr-1.5" />
              )}
              退回修改
            </Button>
          </div>

          <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>确认通过该版本？</AlertDialogTitle>
                <AlertDialogDescription>
                  通过后工法正文模块将完成，可进入下一阶段，操作不可撤销。
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>取消</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    setConfirmOpen(false);
                    onApprove();
                  }}
                >
                  确认通过
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <AlertDialog open={rejectOpen} onOpenChange={setRejectOpen}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>确认退回修改？</AlertDialogTitle>
                <AlertDialogDescription>
                  退回后将通知编制人员根据批注版与评论修改并上传新版本。
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>取消</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    setRejectOpen(false);
                    onReject();
                  }}
                >
                  确认退回
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      )}

      {!isApproved && isViewerOnly && (
        <p className="text-sm text-muted-foreground">
          当前角色无操作权限，仅可在下方评论区发表评审意见。
        </p>
      )}
    </section>
  );
}
