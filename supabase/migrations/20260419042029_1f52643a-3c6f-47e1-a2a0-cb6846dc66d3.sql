-- 1. photos storage bucket（公开读）
INSERT INTO storage.buckets (id, name, public)
VALUES ('photos', 'photos', true)
ON CONFLICT (id) DO NOTHING;

-- 2. storage policies (允许公共读写,后续接入认证再收紧)
CREATE POLICY "Photos public read"
ON storage.objects FOR SELECT
USING (bucket_id = 'photos');

CREATE POLICY "Photos public insert"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'photos');

CREATE POLICY "Photos public delete"
ON storage.objects FOR DELETE
USING (bucket_id = 'photos');

-- 3. photo_status 枚举
CREATE TYPE public.photo_status AS ENUM ('empty', 'uploaded', 'pending', 'approved', 'rejected');

-- 4. 项目级照片提交表(每个项目一行)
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

-- 5. 单张照片记录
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

-- 6. RLS(公共可读写,后续随认证收紧)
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

-- 7. updated_at 触发器
CREATE TRIGGER trg_photo_submissions_updated_at
BEFORE UPDATE ON public.photo_submissions
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();