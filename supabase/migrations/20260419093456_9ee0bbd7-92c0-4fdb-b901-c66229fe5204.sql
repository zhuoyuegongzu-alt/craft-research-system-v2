-- 批次表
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

-- 仅允许一个 is_current = true
CREATE UNIQUE INDEX batches_only_one_current ON public.batches ((is_current)) WHERE is_current = true;

-- 工法表（过渡期：project_id 唯一，强制 project = 1 method）
-- 注意：current_stage 仅作展示字段，不应手动维护，应由阶段流转同步
CREATE TABLE public.methods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  project_id text NOT NULL UNIQUE, -- 过渡期 1:1 约束
  project_name text NOT NULL,
  lead_author text NOT NULL,
  batch_id uuid NOT NULL REFERENCES public.batches(id),
  current_stage int NOT NULL DEFAULT 1, -- 展示字段，非数据源
  status public.method_status NOT NULL DEFAULT 'not_started',
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by text
);

COMMENT ON COLUMN public.methods.current_stage IS '展示字段，非真实数据源；应由阶段流转同步，不可手动维护';
COMMENT ON COLUMN public.methods.project_id IS '过渡期：1 project = 1 method，因 5 个阶段表仍以 project_id 关联';

ALTER TABLE public.methods ENABLE ROW LEVEL SECURITY;
CREATE POLICY "methods read all" ON public.methods FOR SELECT USING (true);
CREATE POLICY "methods insert all" ON public.methods FOR INSERT WITH CHECK (true);
CREATE POLICY "methods update all" ON public.methods FOR UPDATE USING (true);
CREATE POLICY "methods delete all" ON public.methods FOR DELETE USING (true);

CREATE TRIGGER methods_updated_at BEFORE UPDATE ON public.methods
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX methods_batch_idx ON public.methods(batch_id);
CREATE INDEX methods_status_idx ON public.methods(status);

-- 种子数据：批次
INSERT INTO public.batches (name, is_current) VALUES
  ('2026第一批', true),
  ('2026第二批', false),
  ('2025第二批', false);

-- 种子数据：工法（对应原 PROJECTS mock 数据，project_id 保持一致以兼容现有阶段数据）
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