import { supabase } from "@/integrations/supabase/client";

export type RosterStatus = "draft" | "confirmed";
export const ROSTER_SIZE = 5;

export interface RosterMember {
  name: string;
  role: string;
}

export interface AuthorRoster {
  id: string;
  project_id: string;
  project_name: string;
  members: RosterMember[];
  status: RosterStatus;
  confirmed_at: string | null;
  confirmed_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

function normalize(row: any): AuthorRoster {
  const raw = Array.isArray(row.members) ? row.members : [];
  const members: RosterMember[] = raw.map((m: any) => ({
    name: typeof m?.name === "string" ? m.name : "",
    role: typeof m?.role === "string" ? m.role : "",
  }));
  return { ...row, members } as AuthorRoster;
}

export async function listRosters(): Promise<AuthorRoster[]> {
  const { data, error } = await supabase
    .from("author_rosters")
    .select("*")
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(normalize);
}

export async function getRosterByProject(
  projectId: string,
): Promise<AuthorRoster | null> {
  const { data, error } = await supabase
    .from("author_rosters")
    .select("*")
    .eq("project_id", projectId)
    .maybeSingle();
  if (error) throw error;
  return data ? normalize(data) : null;
}

export async function upsertRoster(input: {
  project_id: string;
  project_name: string;
  members: RosterMember[];
  status: RosterStatus;
  updated_by?: string | null;
  confirmed_by?: string | null;
}): Promise<AuthorRoster> {
  const isConfirmed = input.status === "confirmed";
  const { data, error } = await supabase
    .from("author_rosters")
    .upsert(
      {
        project_id: input.project_id,
        project_name: input.project_name,
        members: input.members as unknown as any,
        status: input.status,
        updated_by: input.updated_by ?? null,
        confirmed_at: isConfirmed ? new Date().toISOString() : null,
        confirmed_by: isConfirmed
          ? (input.confirmed_by ?? input.updated_by ?? null)
          : null,
      },
      { onConflict: "project_id" },
    )
    .select()
    .single();
  if (error) throw error;
  return normalize(data);
}

export function rosterDisplayStatus(
  r: AuthorRoster | null,
): "empty" | "draft" | "confirmed" {
  if (!r) return "empty";
  return r.status;
}

export const ROSTER_STATUS_LABEL: Record<"empty" | "draft" | "confirmed", string> = {
  empty: "未录入",
  draft: "待编制人确认",
  confirmed: "已完成",
};

export const ROSTER_STATUS_STYLE: Record<"empty" | "draft" | "confirmed", string> = {
  empty: "bg-orange-50 text-orange-700 border-orange-200",
  draft: "bg-blue-50 text-blue-700 border-blue-200",
  confirmed: "bg-green-50 text-green-700 border-green-200",
};
