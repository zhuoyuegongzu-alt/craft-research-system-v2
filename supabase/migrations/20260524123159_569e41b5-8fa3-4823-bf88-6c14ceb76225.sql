-- Create enums for review comments
CREATE TYPE public.review_comment_status AS ENUM ('pending', 'urged', 'resolved');
CREATE TYPE public.review_comment_role AS ENUM ('expert', 'tech_lead');

-- Create review_comments table
CREATE TABLE public.review_comments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id TEXT NOT NULL,
  project_name TEXT NOT NULL,
  stage INTEGER NOT NULL,
  content TEXT NOT NULL,
  commenter TEXT NOT NULL,
  commenter_role public.review_comment_role NOT NULL,
  status public.review_comment_status NOT NULL DEFAULT 'pending',
  urged_by TEXT,
  urged_at TIMESTAMP WITH TIME ZONE,
  resolved_by TEXT,
  resolved_at TIMESTAMP WITH TIME ZONE,
  resolution_note TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX idx_review_comments_project ON public.review_comments(project_id);
CREATE INDEX idx_review_comments_status ON public.review_comments(status);

ALTER TABLE public.review_comments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "review_comments read all" ON public.review_comments FOR SELECT USING (true);
CREATE POLICY "review_comments insert all" ON public.review_comments FOR INSERT WITH CHECK (true);
CREATE POLICY "review_comments update all" ON public.review_comments FOR UPDATE USING (true);
CREATE POLICY "review_comments delete all" ON public.review_comments FOR DELETE USING (true);

CREATE TRIGGER update_review_comments_updated_at
BEFORE UPDATE ON public.review_comments
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();