-- Author rosters table for stage 4 sub-module "编制人员名单"
CREATE TYPE public.author_roster_status AS ENUM ('draft', 'confirmed');

CREATE TABLE public.author_rosters (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id text NOT NULL UNIQUE,
  project_name text NOT NULL,
  members jsonb NOT NULL DEFAULT '[]'::jsonb,
  status public.author_roster_status NOT NULL DEFAULT 'draft',
  confirmed_at timestamp with time zone,
  confirmed_by text,
  updated_by text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.author_rosters ENABLE ROW LEVEL SECURITY;

CREATE POLICY "author_rosters read all" ON public.author_rosters FOR SELECT USING (true);
CREATE POLICY "author_rosters insert all" ON public.author_rosters FOR INSERT WITH CHECK (true);
CREATE POLICY "author_rosters update all" ON public.author_rosters FOR UPDATE USING (true);
CREATE POLICY "author_rosters delete all" ON public.author_rosters FOR DELETE USING (true);

CREATE TRIGGER update_author_rosters_updated_at
BEFORE UPDATE ON public.author_rosters
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();