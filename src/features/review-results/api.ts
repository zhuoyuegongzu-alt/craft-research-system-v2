import { supabase } from "@/integrations/supabase/client";

export type ResultType = "company" | "group" | "rejected";

export const RESULT_LABEL: Record<ResultType, string> = {
  company: "公司工法",
  group: "公司及集团级工法",
  rejected: "不通过",
};

export const RESULT_STYLE: Record<ResultType, string> = {
  company: "bg-blue-50 text-blue-700 border-blue-200",
  group: "bg-green-50 text-green-700 border-green-200",
  rejected: "bg-red-50 text-red-700 border-red-200",
};

export interface ReviewResult {
  id: string;
  project_id: string;
  project_name: string;
  result_type: ResultType;
  notes: string | null;
  recorded_by: string | null;
  recorded_at: string;
  updated_at: string;
}

export async function listResults(): Promise<ReviewResult[]> {
  const { data, error } = await supabase
    .from("review_results")
    .select("*")
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as ReviewResult[];
}

export async function getResultByProject(
  projectId: string,
): Promise<ReviewResult | null> {
  const { data, error } = await supabase
    .from("review_results")
    .select("*")
    .eq("project_id", projectId)
    .maybeSingle();
  if (error) throw error;
  return (data as ReviewResult | null) ?? null;
}

export async function upsertResult(input: {
  project_id: string;
  project_name: string;
  result_type: ResultType;
  notes?: string | null;
  recorded_by?: string | null;
}): Promise<ReviewResult> {
  const { data, error } = await supabase
    .from("review_results")
    .upsert(
      {
        project_id: input.project_id,
        project_name: input.project_name,
        result_type: input.result_type,
        notes: input.notes ?? null,
        recorded_by: input.recorded_by ?? null,
        recorded_at: new Date().toISOString(),
      },
      { onConflict: "project_id" },
    )
    .select()
    .single();
  if (error) throw error;
  return data as ReviewResult;
}
