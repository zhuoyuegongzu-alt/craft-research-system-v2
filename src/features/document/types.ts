export type RoleKey = "author" | "manager" | "tech-lead" | "expert";

export const VALID_ROLES: RoleKey[] = ["author", "manager", "tech-lead", "expert"];

export const ROLE_LABEL: Record<RoleKey, string> = {
  author: "工法编制人员",
  manager: "工法管理人员",
  "tech-lead": "审阅人",
  expert: "专家组成员",
};

export const ROLE_BADGE: Record<RoleKey, string> = {
  author: "编制",
  manager: "管理",
  "tech-lead": "审阅",
  expert: "专家",
};

export type DocStatus = "pending" | "rejected" | "approved";

export const STATUS_LABEL: Record<DocStatus, string> = {
  pending: "待审核",
  rejected: "退回修改",
  approved: "已通过",
};

export const STATUS_STYLE: Record<DocStatus, string> = {
  pending: "bg-blue-50 text-blue-700 border-blue-200",
  rejected: "bg-amber-50 text-amber-700 border-amber-200",
  approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

export interface DocVersion {
  id: string;
  label: string; // V1, V2...
  fileName: string;
  filePath?: string;
  uploader: string;
  uploaderRole: RoleKey;
  uploadedAt: string;
  /** annotated version uploaded by manager during this round, if any */
  annotatedFileName?: string;
  annotatedFilePath?: string;
  annotatedAt?: string;
}

export interface Comment {
  id: string;
  author: string;
  role: RoleKey;
  content: string;
  createdAt: string;
  resolved: boolean;
  resolvedBy?: string;
  resolvedAt?: string;
}

export interface DocState {
  status: DocStatus;
  versions: DocVersion[];
  comments: Comment[];
}
