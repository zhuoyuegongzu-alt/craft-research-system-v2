-- 评审结果类型枚举
CREATE TYPE public.review_result_type AS ENUM ('company', 'group', 'rejected');

-- 评审结果表（每个项目最多一条）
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

CREATE TRIGGER update_review_results_updated_at
BEFORE UPDATE ON public.review_results
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();