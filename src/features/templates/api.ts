import { supabase } from "@/integrations/supabase/client";
import type { TemplateModule, TemplateRow, ShowcaseImage } from "./types";

const BUCKET = "templates";

function normalize(row: any): TemplateRow {
  return {
    ...row,
    showcase_images: Array.isArray(row?.showcase_images) ? row.showcase_images : [],
  } as TemplateRow;
}

export async function fetchAllTemplates(): Promise<TemplateRow[]> {
  const { data, error } = await supabase.from("templates").select("*");
  if (error) throw error;
  return (data ?? []).map(normalize);
}

export async function fetchTemplateByModule(
  module: TemplateModule,
): Promise<TemplateRow | null> {
  const { data, error } = await supabase
    .from("templates")
    .select("*")
    .eq("module", module)
    .maybeSingle();
  if (error) throw error;
  return data ? normalize(data) : null;
}

export function getPublicUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  return data?.publicUrl ?? null;
}

export async function uploadTemplateFile(
  module: TemplateModule,
  file: File,
): Promise<{ path: string; size: number; mime: string; name: string }> {
  const ext = file.name.split(".").pop() || "bin";
  const path = `${module}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
    cacheControl: "3600",
    upsert: false,
  });
  if (error) throw error;
  return { path, size: file.size, mime: file.type || "application/octet-stream", name: file.name };
}

export async function uploadShowcaseImage(file: File): Promise<string> {
  const ext = file.name.split(".").pop() || "png";
  const path = `photo/showcase/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
    cacheControl: "3600",
    upsert: false,
  });
  if (error) throw error;
  const url = getPublicUrl(path);
  if (!url) throw new Error("无法获取图片链接");
  return url;
}

export async function updateFileTemplate(
  id: string,
  patch: {
    title?: string;
    description?: string | null;
    file_name?: string | null;
    file_path?: string | null;
    file_size?: number | null;
    mime_type?: string | null;
    updated_by?: string | null;
  },
): Promise<void> {
  const { error } = await supabase.from("templates").update(patch).eq("id", id);
  if (error) throw error;
}

export async function updateShowcaseTemplate(
  id: string,
  patch: {
    title?: string;
    description?: string | null;
    showcase_images?: ShowcaseImage[];
    showcase_notes?: string | null;
    updated_by?: string | null;
  },
): Promise<void> {
  const { error } = await supabase
    .from("templates")
    .update(patch as any)
    .eq("id", id);
  if (error) throw error;
}
