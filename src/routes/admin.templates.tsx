import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, FileCode2, Image as ImageIcon, Upload, Save, Trash2, Plus } from "lucide-react";
import { toast } from "sonner";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import {
  MODULE_LABEL,
  MODULE_ORDER,
  type TemplateRow,
  type ShowcaseImage,
} from "@/features/templates/types";
import {
  fetchAllTemplates,
  getPublicUrl,
  updateFileTemplate,
  updateShowcaseTemplate,
  uploadShowcaseImage,
  uploadTemplateFile,
} from "@/features/templates/api";

export const Route = createFileRoute("/admin/templates")({
  validateSearch: (s: Record<string, unknown>) => ({
    role: (s.role as string) || "",
  }),
  beforeLoad: ({ search }) => {
    // 非管理员强制跳走；redirect 通过 throw 触发，外层不要 try/catch 吞它
    if (search.role !== "manager") {
      throw redirect({ to: "/" });
    }
  },
  head: () => ({ meta: [{ title: "模板管理 — 系统级资源" }] }),
  component: AdminTemplatesPage,
});

function AdminTemplatesPage() {
  const [rows, setRows] = useState<TemplateRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const reload = async () => {
    setLoadError(null);
    try {
      const list = await fetchAllTemplates();
      // 按固定顺序排序
      const ordered = MODULE_ORDER.map((m) => list.find((r) => r.module === m)).filter(
        Boolean,
      ) as TemplateRow[];
      setRows(ordered);
    } catch (e: any) {
      console.error("[admin.templates] load failed", e);
      setLoadError(e?.message ?? "加载模板失败");
      toast.error(e?.message ?? "加载模板失败");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    reload().catch((e) => {
      console.error("[admin.templates] reload threw", e);
      setLoadError(e?.message ?? "加载失败");
      setLoading(false);
    });
  }, []);

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-muted/30">
        <header className="bg-card border-b border-border sticky top-0 z-10">
          <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileCode2 className="h-5 w-5 text-brand" />
              <div>
                <div className="text-base font-semibold leading-tight">模板管理</div>
                <div className="text-xs text-muted-foreground">系统级资源 · 修改后所有项目自动生效</div>
              </div>
            </div>
            <Link to="/manager">
              <Button variant="outline" size="sm">
                <ArrowLeft className="h-4 w-4 mr-1.5" />
                返回管理首页
              </Button>
            </Link>
          </div>
        </header>

        <main className="max-w-5xl mx-auto px-6 py-6 space-y-5">
          {loading ? (
            <div className="bg-card border border-border rounded-lg p-6 text-sm text-muted-foreground">
              加载中…
            </div>
          ) : loadError ? (
            <div className="bg-card border border-border rounded-lg p-6 text-center space-y-3">
              <div className="text-sm text-foreground">加载失败，请刷新或稍后重试</div>
              <div className="text-xs text-muted-foreground break-all">{loadError}</div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setLoading(true);
                  reload();
                }}
              >
                重试
              </Button>
            </div>
          ) : rows.length === 0 ? (
            <div className="bg-card border border-border rounded-lg p-6 text-sm text-muted-foreground">
              暂无模板数据
            </div>
          ) : (
            rows.map((row) =>
              row.kind === "showcase" ? (
                <ShowcaseEditor key={row.id} row={row} onSaved={reload} />
              ) : (
                <FileEditor key={row.id} row={row} onSaved={reload} />
              ),
            )
          )}
        </main>
      </div>
    </ErrorBoundary>
  );
}

function FileEditor({ row, onSaved }: { row: TemplateRow; onSaved: () => void }) {
  const [title, setTitle] = useState(row.title);
  const [desc, setDesc] = useState(row.description ?? "");
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const url = getPublicUrl(row.file_path);

  const onPick = () => fileRef.current?.click();

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setSaving(true);
    try {
      const up = await uploadTemplateFile(row.module, f);
      await updateFileTemplate(row.id, {
        file_name: up.name,
        file_path: up.path,
        file_size: up.size,
        mime_type: up.mime,
        updated_by: "管理员",
      });
      toast.success("模板文件已更新");
      onSaved();
    } catch (err: any) {
      toast.error(err?.message ?? "上传失败");
    } finally {
      setSaving(false);
    }
  };

  const onSaveMeta = async () => {
    setSaving(true);
    try {
      await updateFileTemplate(row.id, {
        title,
        description: desc || null,
        updated_by: "管理员",
      });
      toast.success("已保存");
      onSaved();
    } catch (err: any) {
      toast.error(err?.message ?? "保存失败");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="bg-card border border-border rounded-lg p-5">
      <div className="flex items-center gap-2 mb-4">
        <FileCode2 className="h-5 w-5 text-brand" />
        <h2 className="text-base font-semibold">{MODULE_LABEL[row.module]}</h2>
        <span className="text-[11px] px-1.5 py-0.5 rounded border bg-slate-50 text-slate-700 border-slate-200">
          文件类
        </span>
      </div>

      <div className="space-y-3">
        <div>
          <label className="text-xs text-muted-foreground">标题</label>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div>
          <label className="text-xs text-muted-foreground">说明</label>
          <Textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={2} />
        </div>

        <div className="rounded-md border border-border bg-muted/40 p-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="text-sm min-w-0">
              {row.file_name ? (
                <>
                  <div className="font-medium truncate">{row.file_name}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    {row.file_size ? `${(row.file_size / 1024).toFixed(1)} KB · ` : ""}
                    更新时间：{new Date(row.updated_at).toLocaleString("zh-CN")}
                  </div>
                </>
              ) : (
                <span className="text-muted-foreground">尚未上传模板文件</span>
              )}
            </div>
            <div className="flex gap-2">
              {url && (
                <a href={url} target="_blank" rel="noreferrer">
                  <Button size="sm" variant="outline">
                    查看
                  </Button>
                </a>
              )}
              <Button size="sm" onClick={onPick} disabled={saving}>
                <Upload className="h-4 w-4 mr-1.5" />
                {row.file_path ? "重新上传" : "上传文件"}
              </Button>
            </div>
          </div>
          <input
            ref={fileRef}
            type="file"
            className="hidden"
            accept=".doc,.docx,.pdf,.xls,.xlsx"
            onChange={onFile}
          />
        </div>

        <div className="flex justify-end">
          <Button size="sm" variant="outline" onClick={onSaveMeta} disabled={saving}>
            <Save className="h-4 w-4 mr-1.5" />
            保存标题与说明
          </Button>
        </div>
      </div>
    </section>
  );
}

function ShowcaseEditor({ row, onSaved }: { row: TemplateRow; onSaved: () => void }) {
  const [title, setTitle] = useState(row.title);
  const [desc, setDesc] = useState(row.description ?? "");
  const [notes, setNotes] = useState(row.showcase_notes ?? "");
  const [images, setImages] = useState<ShowcaseImage[]>(row.showcase_images ?? []);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const onAddImage = () => fileRef.current?.click();

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setSaving(true);
    try {
      const url = await uploadShowcaseImage(f);
      setImages((prev) => [...prev, { url, caption: "" }]);
      toast.success("已添加示例图（记得点击保存）");
    } catch (err: any) {
      toast.error(err?.message ?? "上传失败");
    } finally {
      setSaving(false);
    }
  };

  const onRemoveImage = (idx: number) => {
    setImages((prev) => prev.filter((_, i) => i !== idx));
  };

  const onCaption = (idx: number, caption: string) => {
    setImages((prev) => prev.map((it, i) => (i === idx ? { ...it, caption } : it)));
  };

  const onSave = async () => {
    setSaving(true);
    try {
      await updateShowcaseTemplate(row.id, {
        title,
        description: desc || null,
        showcase_images: images,
        showcase_notes: notes || null,
        updated_by: "管理员",
      });
      toast.success("已保存");
      onSaved();
    } catch (err: any) {
      toast.error(err?.message ?? "保存失败");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="bg-card border border-border rounded-lg p-5">
      <div className="flex items-center gap-2 mb-4">
        <ImageIcon className="h-5 w-5 text-brand" />
        <h2 className="text-base font-semibold">{MODULE_LABEL[row.module]}</h2>
        <span className="text-[11px] px-1.5 py-0.5 rounded border bg-amber-50 text-amber-700 border-amber-200">
          展示类
        </span>
      </div>

      <div className="space-y-3">
        <div>
          <label className="text-xs text-muted-foreground">标题</label>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div>
          <label className="text-xs text-muted-foreground">简介</label>
          <Textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={2} />
        </div>
        <div>
          <label className="text-xs text-muted-foreground">拍摄要求与命名规则</label>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={4}
            placeholder="例如：现场施工照片需横向拍摄，分辨率不低于 1920×1080，命名格式：项目编号_工序_序号.jpg"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs text-muted-foreground">示例图片</label>
            <Button size="sm" variant="outline" onClick={onAddImage} disabled={saving}>
              <Plus className="h-4 w-4 mr-1.5" />
              添加示例图
            </Button>
          </div>
          <input
            ref={fileRef}
            type="file"
            className="hidden"
            accept="image/*"
            onChange={onFile}
          />
          {images.length === 0 ? (
            <div className="rounded-md border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
              暂无示例图
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {images.map((img, i) => (
                <div key={i} className="rounded-md border border-border overflow-hidden bg-muted/30">
                  <img
                    src={img.url}
                    alt={img.caption || `示例 ${i + 1}`}
                    className="w-full h-40 object-cover"
                  />
                  <div className="p-2 space-y-2">
                    <Input
                      value={img.caption ?? ""}
                      placeholder="图片说明"
                      onChange={(e) => onCaption(i, e.target.value)}
                    />
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive hover:text-destructive"
                      onClick={() => onRemoveImage(i)}
                    >
                      <Trash2 className="h-4 w-4 mr-1.5" />
                      移除
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end">
          <Button size="sm" onClick={onSave} disabled={saving}>
            <Save className="h-4 w-4 mr-1.5" />
            保存全部
          </Button>
        </div>
      </div>
    </section>
  );
}
