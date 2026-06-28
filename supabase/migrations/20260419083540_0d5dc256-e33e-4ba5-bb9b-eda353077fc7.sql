-- ENUMs
CREATE TYPE public.revision_method_status AS ENUM ('empty', 'uploaded', 'editing', 'completed');
CREATE TYPE public.revision_photo_status AS ENUM ('empty', 'reuse_stage2', 'updated');
CREATE TYPE public.revision_application_resubmit AS ENUM ('unconfirmed', 'need_resubmit', 'reuse_original');

-- revision_methods (multi-version)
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

CREATE TRIGGER trg_revision_methods_updated_at
  BEFORE UPDATE ON public.revision_methods
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- revision_photos (single version, overwrite)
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

CREATE TRIGGER trg_revision_photos_updated_at
  BEFORE UPDATE ON public.revision_photos
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- revision_applications (conditional resubmit)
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

CREATE TRIGGER trg_revision_applications_updated_at
  BEFORE UPDATE ON public.revision_applications
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- storage bucket for revision files (reuse pattern; public read for demo)
INSERT INTO storage.buckets (id, name, public)
VALUES ('revisions', 'revisions', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "revisions read all" ON storage.objects FOR SELECT USING (bucket_id = 'revisions');
CREATE POLICY "revisions insert all" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'revisions');
CREATE POLICY "revisions update all" ON storage.objects FOR UPDATE USING (bucket_id = 'revisions');
CREATE POLICY "revisions delete all" ON storage.objects FOR DELETE USING (bucket_id = 'revisions');