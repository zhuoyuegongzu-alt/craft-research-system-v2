
-- 状态枚举
CREATE TYPE public.application_status AS ENUM ('empty', 'submitted', 'approved', 'rejected');

-- 申报书提交表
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

CREATE TRIGGER application_submissions_set_updated
BEFORE UPDATE ON public.application_submissions
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
