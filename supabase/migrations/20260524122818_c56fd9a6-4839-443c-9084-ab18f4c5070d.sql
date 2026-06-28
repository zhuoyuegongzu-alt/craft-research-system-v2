-- Templates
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
CREATE POLICY "Templates are readable by everyone" ON public.templates FOR SELECT USING (true);
CREATE POLICY "Anyone can insert templates" ON public.templates FOR INSERT WITH CHECK (true);
CREATE POLICY "Anyone can update templates" ON public.templates FOR UPDATE USING (true);
CREATE POLICY "Anyone can delete templates" ON public.templates FOR DELETE USING (true);

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_templates_updated_at BEFORE UPDATE ON public.templates
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

INSERT INTO storage.buckets (id, name, public) VALUES ('templates', 'templates', true);
CREATE POLICY "Template files are publicly readable" ON storage.objects FOR SELECT USING (bucket_id = 'templates');
CREATE POLICY "Anyone can upload template files" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'templates');
CREATE POLICY "Anyone can update template files" ON storage.objects FOR UPDATE USING (bucket_id = 'templates');
CREATE POLICY "Anyone can delete template files" ON storage.objects FOR DELETE USING (bucket_id = 'templates');

INSERT INTO public.templates (module, kind, title, description) VALUES
  ('method', 'file', '工法模板', '工法正文撰写模板，指导编制人员按规范填写'),
  ('photo', 'showcase', '照片模板', '照片拍摄要求与命名规则，含示例图'),
  ('application', 'file', '申报书模板', '工法申报书填写模板'),
  ('review', 'file', '评审意见单模板', '专家评审意见单模板');

-- Photos
INSERT INTO storage.buckets (id, name, public) VALUES ('photos', 'photos', true) ON CONFLICT (id) DO NOTHING;
CREATE POLICY "Photos public read" ON storage.objects FOR SELECT USING (bucket_id = 'photos');
CREATE POLICY "Photos public insert" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'photos');
CREATE POLICY "Photos public delete" ON storage.objects FOR DELETE USING (bucket_id = 'photos');

CREATE TYPE public.photo_status AS ENUM ('empty', 'uploaded', 'pending', 'approved', 'rejected');

CREATE TABLE public.photo_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id text NOT NULL UNIQUE,
  status public.photo_status NOT NULL DEFAULT 'empty',
  uploader text,
  uploaded_at timestamptz,
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by text,
  reject_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.photo_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NOT NULL REFERENCES public.photo_submissions(id) ON DELETE CASCADE,
  file_name text NOT NULL,
  file_path text NOT NULL,
  file_size bigint,
  mime_type text,
  uploaded_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_photo_files_submission ON public.photo_files(submission_id);

ALTER TABLE public.photo_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.photo_files ENABLE ROW LEVEL SECURITY;
CREATE POLICY "submissions read all" ON public.photo_submissions FOR SELECT USING (true);
CREATE POLICY "submissions insert all" ON public.photo_submissions FOR INSERT WITH CHECK (true);
CREATE POLICY "submissions update all" ON public.photo_submissions FOR UPDATE USING (true);
CREATE POLICY "submissions delete all" ON public.photo_submissions FOR DELETE USING (true);
CREATE POLICY "files read all" ON public.photo_files FOR SELECT USING (true);
CREATE POLICY "files insert all" ON public.photo_files FOR INSERT WITH CHECK (true);
CREATE POLICY "files update all" ON public.photo_files FOR UPDATE USING (true);
CREATE POLICY "files delete all" ON public.photo_files FOR DELETE USING (true);

CREATE TRIGGER trg_photo_submissions_updated_at BEFORE UPDATE ON public.photo_submissions
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Applications
CREATE TYPE public.application_status AS ENUM ('empty', 'submitted', 'approved', 'rejected');
CREATE TABLE public.application_submissions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id TEXT NOT NULL,
  status public.application_status NOT NULL DEFAULT 'empty',
  file_name TEXT,
  file_path TEXT,
  file_size BIGINT,
  mime_type TEXT,
  uploader TEXT,
  uploaded_at TIMESTAMPTZ,
  submitted_at TIMESTAMPTZ,
  reviewed_at TIMESTAMPTZ,
  reviewed_by TEXT,
  reject_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX application_submissions_project_id_key ON public.application_submissions(project_id);
ALTER TABLE public.application_submissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "application_submissions read all" ON public.application_submissions FOR SELECT USING (true);
CREATE POLICY "application_submissions insert all" ON public.application_submissions FOR INSERT WITH CHECK (true);
CREATE POLICY "application_submissions update all" ON public.application_submissions FOR UPDATE USING (true);
CREATE POLICY "application_submissions delete all" ON public.application_submissions FOR DELETE USING (true);
CREATE TRIGGER application_submissions_set_updated BEFORE UPDATE ON public.application_submissions
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Review Results
CREATE TYPE public.review_result_type AS ENUM ('company', 'group', 'rejected');
CREATE TABLE public.review_results (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id TEXT NOT NULL UNIQUE,
  project_name TEXT NOT NULL,
  result_type public.review_result_type NOT NULL,
  notes TEXT,
  recorded_by TEXT,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.review_results ENABLE ROW LEVEL SECURITY;
CREATE POLICY "review_results read all" ON public.review_results FOR SELECT USING (true);
CREATE POLICY "review_results insert all" ON public.review_results FOR INSERT WITH CHECK (true);
CREATE POLICY "review_results update all" ON public.review_results FOR UPDATE USING (true);
CREATE POLICY "review_results delete all" ON public.review_results FOR DELETE USING (true);
CREATE TRIGGER update_review_results_updated_at BEFORE UPDATE ON public.review_results
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Author Rosters
CREATE TYPE public.author_roster_status AS ENUM ('draft', 'confirmed');
CREATE TABLE public.author_rosters (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id text NOT NULL UNIQUE,
  project_name text NOT NULL,
  members jsonb NOT NULL DEFAULT '[]'::jsonb,
  status public.author_roster_status NOT NULL DEFAULT 'draft',
  confirmed_at timestamptz,
  confirmed_by text,
  updated_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.author_rosters ENABLE ROW LEVEL SECURITY;
CREATE POLICY "author_rosters read all" ON public.author_rosters FOR SELECT USING (true);
CREATE POLICY "author_rosters insert all" ON public.author_rosters FOR INSERT WITH CHECK (true);
CREATE POLICY "author_rosters update all" ON public.author_rosters FOR UPDATE USING (true);
CREATE POLICY "author_rosters delete all" ON public.author_rosters FOR DELETE USING (true);
CREATE TRIGGER update_author_rosters_updated_at BEFORE UPDATE ON public.author_rosters
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Revisions
CREATE TYPE public.revision_method_status AS ENUM ('empty', 'uploaded', 'editing', 'completed');
CREATE TYPE public.revision_photo_status AS ENUM ('empty', 'reuse_stage2', 'updated');
CREATE TYPE public.revision_application_resubmit AS ENUM ('unconfirmed', 'need_resubmit', 'reuse_original');

CREATE TABLE public.revision_methods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id text NOT NULL UNIQUE,
  project_name text NOT NULL,
  status public.revision_method_status NOT NULL DEFAULT 'empty',
  versions jsonb NOT NULL DEFAULT '[]'::jsonb,
  current_version int NOT NULL DEFAULT 0,
  updated_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.revision_methods ENABLE ROW LEVEL SECURITY;
CREATE POLICY "revision_methods read all" ON public.revision_methods FOR SELECT USING (true);
CREATE POLICY "revision_methods insert all" ON public.revision_methods FOR INSERT WITH CHECK (true);
CREATE POLICY "revision_methods update all" ON public.revision_methods FOR UPDATE USING (true);
CREATE POLICY "revision_methods delete all" ON public.revision_methods FOR DELETE USING (true);
CREATE TRIGGER trg_revision_methods_updated_at BEFORE UPDATE ON public.revision_methods
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.revision_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id text NOT NULL UNIQUE,
  project_name text NOT NULL,
  status public.revision_photo_status NOT NULL DEFAULT 'empty',
  file_name text,
  file_path text,
  file_size bigint,
  mime_type text,
  uploader text,
  uploaded_at timestamptz,
  updated_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.revision_photos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "revision_photos read all" ON public.revision_photos FOR SELECT USING (true);
CREATE POLICY "revision_photos insert all" ON public.revision_photos FOR INSERT WITH CHECK (true);
CREATE POLICY "revision_photos update all" ON public.revision_photos FOR UPDATE USING (true);
CREATE POLICY "revision_photos delete all" ON public.revision_photos FOR DELETE USING (true);
CREATE TRIGGER trg_revision_photos_updated_at BEFORE UPDATE ON public.revision_photos
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.revision_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id text NOT NULL UNIQUE,
  project_name text NOT NULL,
  need_resubmit public.revision_application_resubmit NOT NULL DEFAULT 'unconfirmed',
  confirmed_by text,
  confirmed_at timestamptz,
  file_name text,
  file_path text,
  file_size bigint,
  mime_type text,
  uploader text,
  uploaded_at timestamptz,
  updated_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.revision_applications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "revision_applications read all" ON public.revision_applications FOR SELECT USING (true);
CREATE POLICY "revision_applications insert all" ON public.revision_applications FOR INSERT WITH CHECK (true);
CREATE POLICY "revision_applications update all" ON public.revision_applications FOR UPDATE USING (true);
CREATE POLICY "revision_applications delete all" ON public.revision_applications FOR DELETE USING (true);
CREATE TRIGGER trg_revision_applications_updated_at BEFORE UPDATE ON public.revision_applications
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

INSERT INTO storage.buckets (id, name, public) VALUES ('revisions', 'revisions', true) ON CONFLICT (id) DO NOTHING;
CREATE POLICY "revisions read all" ON storage.objects FOR SELECT USING (bucket_id = 'revisions');
CREATE POLICY "revisions insert all" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'revisions');
CREATE POLICY "revisions update all" ON storage.objects FOR UPDATE USING (bucket_id = 'revisions');
CREATE POLICY "revisions delete all" ON storage.objects FOR DELETE USING (bucket_id = 'revisions');

-- Batches and Methods
CREATE TYPE public.method_status AS ENUM ('in_progress', 'pending', 'not_started', 'completed', 'archived');
CREATE TABLE public.batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  is_current boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.batches ENABLE ROW LEVEL SECURITY;
CREATE POLICY "batches read all" ON public.batches FOR SELECT USING (true);
CREATE POLICY "batches insert all" ON public.batches FOR INSERT WITH CHECK (true);
CREATE POLICY "batches update all" ON public.batches FOR UPDATE USING (true);
CREATE POLICY "batches delete all" ON public.batches FOR DELETE USING (true);
CREATE TRIGGER batches_updated_at BEFORE UPDATE ON public.batches
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE UNIQUE INDEX batches_only_one_current ON public.batches ((is_current)) WHERE is_current = true;

CREATE TABLE public.methods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  project_id text NOT NULL UNIQUE,
  project_name text NOT NULL,
  lead_author text NOT NULL,
  batch_id uuid NOT NULL REFERENCES public.batches(id),
  current_stage int NOT NULL DEFAULT 1,
  status public.method_status NOT NULL DEFAULT 'not_started',
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by text
);
ALTER TABLE public.methods ENABLE ROW LEVEL SECURITY;
CREATE POLICY "methods read all" ON public.methods FOR SELECT USING (true);
CREATE POLICY "methods insert all" ON public.methods FOR INSERT WITH CHECK (true);
CREATE POLICY "methods update all" ON public.methods FOR UPDATE USING (true);
CREATE POLICY "methods delete all" ON public.methods FOR DELETE USING (true);
CREATE TRIGGER methods_updated_at BEFORE UPDATE ON public.methods
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE INDEX methods_batch_idx ON public.methods(batch_id);
CREATE INDEX methods_status_idx ON public.methods(status);

INSERT INTO public.batches (name, is_current) VALUES
  ('2026第一批', true),
  ('2026第二批', false),
  ('2025第二批', false);

INSERT INTO public.methods (name, project_id, project_name, lead_author, batch_id, current_stage, status)
SELECT v.name, v.project_id, v.project_name, v.lead_author, b.id, v.stage, v.status::public.method_status
FROM (VALUES
  ('桥梁施工工法A', 'p1', '京港高速桥梁工程', '张三', '2026第一批', 2, 'in_progress'),
  ('隧道施工工法B', 'p2', '城西隧道工程', '李四', '2026第一批', 3, 'pending'),
  ('市政管网工法C', 'p3', '老城区管网改造', '王五', '2026第一批', 5, 'in_progress'),
  ('高层建筑模板工法D', 'p4', '中央商务区T1塔楼', '赵六', '2026第二批', 1, 'not_started'),
  ('地铁盾构施工工法E', 'p5', '地铁8号线工程', '孙七', '2025第二批', 5, 'completed'),
  ('装配式建筑工法F', 'p6', '保障房示范项目', '周八', '2026第一批', 3, 'pending')
) AS v(name, project_id, project_name, lead_author, batch_name, stage, status)
JOIN public.batches b ON b.name = v.batch_name;

-- Review Opinion Documents
CREATE TYPE public.review_opinion_stage AS ENUM ('draft', 'final');
CREATE TYPE public.review_opinion_status AS ENUM ('pending', 'approved');
CREATE TYPE public.review_opinion_uploader_role AS ENUM ('author', 'manager', 'tech-lead', 'expert');

CREATE TABLE public.review_opinion_documents (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id TEXT NOT NULL,
  project_name TEXT NOT NULL,
  stage public.review_opinion_stage NOT NULL,
  status public.review_opinion_status NOT NULL DEFAULT 'pending',
  current_version INTEGER NOT NULL DEFAULT 0,
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (project_id, stage)
);
CREATE INDEX idx_review_opinion_documents_project ON public.review_opinion_documents(project_id);
ALTER TABLE public.review_opinion_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "review_opinion_documents read all" ON public.review_opinion_documents FOR SELECT USING (true);
CREATE POLICY "review_opinion_documents insert all" ON public.review_opinion_documents FOR INSERT WITH CHECK (true);
CREATE POLICY "review_opinion_documents update all" ON public.review_opinion_documents FOR UPDATE USING (true);
CREATE POLICY "review_opinion_documents delete all" ON public.review_opinion_documents FOR DELETE USING (true);
CREATE TRIGGER update_review_opinion_documents_updated_at BEFORE UPDATE ON public.review_opinion_documents
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.review_opinion_document_versions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  document_id UUID NOT NULL REFERENCES public.review_opinion_documents(id) ON DELETE CASCADE,
  version_no INTEGER NOT NULL,
  label TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_size BIGINT,
  mime_type TEXT,
  uploader TEXT NOT NULL,
  uploader_role public.review_opinion_uploader_role NOT NULL,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (document_id, version_no)
);
CREATE INDEX idx_review_opinion_document_versions_doc ON public.review_opinion_document_versions(document_id);
ALTER TABLE public.review_opinion_document_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "review_opinion_document_versions read all" ON public.review_opinion_document_versions FOR SELECT USING (true);
CREATE POLICY "review_opinion_document_versions insert all" ON public.review_opinion_document_versions FOR INSERT WITH CHECK (true);
CREATE POLICY "review_opinion_document_versions update all" ON public.review_opinion_document_versions FOR UPDATE USING (true);
CREATE POLICY "review_opinion_document_versions delete all" ON public.review_opinion_document_versions FOR DELETE USING (true);

-- Method Documents (referenced by code; not in original migration set)
CREATE TYPE public.method_document_status AS ENUM ('pending', 'rejected', 'approved');
CREATE TYPE public.method_document_role AS ENUM ('author', 'manager', 'tech_lead', 'expert');

CREATE TABLE public.method_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id text NOT NULL UNIQUE,
  project_name text NOT NULL,
  status public.method_document_status NOT NULL DEFAULT 'pending',
  current_version integer NOT NULL DEFAULT 0,
  updated_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.method_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "method_documents read all" ON public.method_documents FOR SELECT USING (true);
CREATE POLICY "method_documents insert all" ON public.method_documents FOR INSERT WITH CHECK (true);
CREATE POLICY "method_documents update all" ON public.method_documents FOR UPDATE USING (true);
CREATE POLICY "method_documents delete all" ON public.method_documents FOR DELETE USING (true);
CREATE TRIGGER trg_method_documents_updated_at BEFORE UPDATE ON public.method_documents
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.method_document_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES public.method_documents(id) ON DELETE CASCADE,
  version_no integer NOT NULL,
  label text NOT NULL,
  file_name text NOT NULL,
  file_path text NOT NULL,
  file_size bigint,
  mime_type text,
  uploader text NOT NULL,
  uploader_role public.method_document_role NOT NULL,
  uploaded_at timestamptz NOT NULL DEFAULT now(),
  annotated_file_name text,
  annotated_file_path text,
  annotated_file_size bigint,
  annotated_mime_type text,
  annotated_by text,
  annotated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (document_id, version_no)
);
CREATE INDEX idx_method_document_versions_doc ON public.method_document_versions(document_id);
ALTER TABLE public.method_document_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "method_document_versions read all" ON public.method_document_versions FOR SELECT USING (true);
CREATE POLICY "method_document_versions insert all" ON public.method_document_versions FOR INSERT WITH CHECK (true);
CREATE POLICY "method_document_versions update all" ON public.method_document_versions FOR UPDATE USING (true);
CREATE POLICY "method_document_versions delete all" ON public.method_document_versions FOR DELETE USING (true);

CREATE TABLE public.method_document_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES public.method_documents(id) ON DELETE CASCADE,
  version_id uuid REFERENCES public.method_document_versions(id) ON DELETE SET NULL,
  author text NOT NULL,
  role public.method_document_role NOT NULL,
  content text NOT NULL,
  resolved boolean NOT NULL DEFAULT false,
  resolved_by text,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_method_document_comments_doc ON public.method_document_comments(document_id);
ALTER TABLE public.method_document_comments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "method_document_comments read all" ON public.method_document_comments FOR SELECT USING (true);
CREATE POLICY "method_document_comments insert all" ON public.method_document_comments FOR INSERT WITH CHECK (true);
CREATE POLICY "method_document_comments update all" ON public.method_document_comments FOR UPDATE USING (true);
CREATE POLICY "method_document_comments delete all" ON public.method_document_comments FOR DELETE USING (true);