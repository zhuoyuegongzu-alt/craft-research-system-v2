import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { createMethod, type Batch } from "./api";

export function MethodCreateDialog({
  open,
  onOpenChange,
  batches,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  batches: Batch[];
  onCreated: () => void;
}) {
  const [name, setName] = useState("");
  const [projectName, setProjectName] = useState("");
  const [leadAuthor, setLeadAuthor] = useState("");
  const [batchId, setBatchId] = useState<string>(
    batches.find((b) => b.is_current)?.id ?? batches[0]?.id ?? ""
  );
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit() {
    if (!name.trim() || !projectName.trim() || !leadAuthor.trim() || !batchId) {
      toast.error("请填写完整信息");
      return;
    }
    setSubmitting(true);
    try {
      // 过渡期：1 project = 1 method，project_id 用时间戳生成保证唯一
      const projectId = `m_${Date.now().toString(36)}`;
      await createMethod({
        name: name.trim(),
        project_id: projectId,
        project_name: projectName.trim(),
        lead_author: leadAuthor.trim(),
        batch_id: batchId,
      });
      toast.success("工法创建成功");
      setName("");
      setProjectName("");
      setLeadAuthor("");
      onOpenChange(false);
      onCreated();
    } catch (e) {
      toast.error("创建失败：" + (e as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>新建工法</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label>工法名称 *</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="如：桥梁施工工法A" />
          </div>
          <div className="space-y-1.5">
            <Label>所属项目 *</Label>
            <Input
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="如：京港高速桥梁工程"
            />
          </div>
          <div className="space-y-1.5">
            <Label>主笔人 *</Label>
            <Input value={leadAuthor} onChange={(e) => setLeadAuthor(e.target.value)} placeholder="编制负责人姓名" />
          </div>
          <div className="space-y-1.5">
            <Label>批次 *</Label>
            <Select value={batchId} onValueChange={setBatchId}>
              <SelectTrigger>
                <SelectValue placeholder="选择批次" />
              </SelectTrigger>
              <SelectContent>
                {batches.map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.name}
                    {b.is_current && "（当前批次）"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <p className="text-xs text-muted-foreground">
            提示：当前阶段（默认 1）由后续阶段流转自动同步，不可手动设置。
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
            取消
          </Button>
          <Button onClick={handleSubmit} disabled={submitting}>
            {submitting ? "创建中..." : "创建"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
