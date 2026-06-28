export type TemplateModule = "method" | "photo" | "application" | "review";
export type TemplateKind = "file" | "showcase";

export const MODULE_LABEL: Record<TemplateModule, string> = {
  method: "工法模板",
  photo: "照片模板",
  application: "申报书模板",
  review: "评审意见单模板",
};

export const MODULE_ORDER: TemplateModule[] = ["method", "photo", "application", "review"];

export interface ShowcaseImage {
  url: string;
  caption?: string;
}

export interface TemplateRow {
  id: string;
  module: TemplateModule;
  kind: TemplateKind;
  title: string;
  description: string | null;
  file_name: string | null;
  file_path: string | null;
  file_size: number | null;
  mime_type: string | null;
  showcase_images: ShowcaseImage[];
  showcase_notes: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}
