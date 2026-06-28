
-- 1. Templates table: system-level templates per module
CREATE TYPE public.template_module AS ENUM ('method', 'photo', 'application', 'review');
CREATE TYPE public.template_kind AS ENUM ('file', 'showcase');

CREATE TABLE public.templates (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  module public.template_module NOT NULL UNIQUE,
  kind public.template_kind NOT NULL DEFAULT 'file',
  title TEXT NOT NULL,
  description TEXT,
  file_name TEXT,
  file_path TEXT,
  file_size BIGINT,
  mime_type TEXT,
  showcase_images JSONB DEFAULT '[]'::jsonb,
  showcase_notes TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.templates ENABLE ROW LEVEL SECURITY;

-- Public read (templates are system-level reference content, not sensitive)
CREATE POLICY "Templates are readable by everyone"
  ON public.templates FOR SELECT USING (true);

-- Open write for now (admin auth to be wired later)
CREATE POLICY "Anyone can insert templates"
  ON public.templates FOR INSERT WITH CHECK (true);
CREATE POLICY "Anyone can update templates"
  ON public.templates FOR UPDATE USING (true);
CREATE POLICY "Anyone can delete templates"
  ON public.templates FOR DELETE USING (true);

-- updated_at trigger
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_templates_updated_at
  BEFORE UPDATE ON public.templates
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 2. Storage bucket for template files (public read)
INSERT INTO storage.buckets (id, name, public) VALUES ('templates', 'templates', true);

-- Storage policies
CREATE POLICY "Template files are publicly readable"
  ON storage.objects FOR SELECT USING (bucket_id = 'templates');
CREATE POLICY "Anyone can upload template files"
  ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'templates');
CREATE POLICY "Anyone can update template files"
  ON storage.objects FOR UPDATE USING (bucket_id = 'templates');
CREATE POLICY "Anyone can delete template files"
  ON storage.objects FOR DELETE USING (bucket_id = 'templates');

-- 3. Seed four module rows so admin page always shows all four
INSERT INTO public.templates (module, kind, title, description) VALUES
  ('method', 'file', '工法模板', '工法正文撰写模板，指导编制人员按规范填写'),
  ('photo', 'showcase', '照片模板', '照片拍摄要求与命名规则，含示例图'),
  ('application', 'file', '申报书模板', '工法申报书填写模板'),
  ('review', 'file', '评审意见单模板', '专家评审意见单模板');
