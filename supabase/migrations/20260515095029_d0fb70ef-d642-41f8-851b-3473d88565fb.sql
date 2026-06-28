-- Enums
CREATE TYPE public.review_opinion_stage AS ENUM ('draft', 'final');
CREATE TYPE public.review_opinion_status AS ENUM ('pending', 'approved');
CREATE TYPE public.review_opinion_uploader_role AS ENUM ('author', 'manager', 'tech-lead', 'expert');

-- Main record: one per (project_id, stage)
CREATE TABLE public.review_opinion_documents (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id TEXT NOT NULL,
  project_name TEXT NOT NULL,
  stage public.review_opinion_stage NOT NULL,
  status public.review_opinion_status NOT NULL DEFAULT 'pending',
  current_version INTEGER NOT NULL DEFAULT 0,
  updated_by TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (project_id, stage)
);

CREATE INDEX idx_review_opinion_documents_project ON public.review_opinion_documents(project_id);

ALTER TABLE public.review_opinion_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "review_opinion_documents read all" ON public.review_opinion_documents FOR SELECT USING (true);
CREATE POLICY "review_opinion_documents insert all" ON public.review_opinion_documents FOR INSERT WITH CHECK (true);
CREATE POLICY "review_opinion_documents update all" ON public.review_opinion_documents FOR UPDATE USING (true);
CREATE POLICY "review_opinion_documents delete all" ON public.review_opinion_documents FOR DELETE USING (true);

CREATE TRIGGER update_review_opinion_documents_updated_at
BEFORE UPDATE ON public.review_opinion_documents
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Versions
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
  uploaded_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (document_id, version_no)
);

CREATE INDEX idx_review_opinion_document_versions_doc ON public.review_opinion_document_versions(document_id);

ALTER TABLE public.review_opinion_document_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "review_opinion_document_versions read all" ON public.review_opinion_document_versions FOR SELECT USING (true);
CREATE POLICY "review_opinion_document_versions insert all" ON public.review_opinion_document_versions FOR INSERT WITH CHECK (true);
CREATE POLICY "review_opinion_document_versions update all" ON public.review_opinion_document_versions FOR UPDATE USING (true);
CREATE POLICY "review_opinion_document_versions delete all" ON public.review_opinion_document_versions FOR DELETE USING (true);