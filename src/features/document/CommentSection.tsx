import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Check, MessageSquarePlus } from "lucide-react";
import { ROLE_BADGE, type Comment, type RoleKey } from "./types";

interface Props {
  comments: Comment[];
  currentRole: RoleKey;
  currentUser: string;
  canResolve: boolean;
  onAdd: (content: string) => void;
  onResolve: (id: string) => void;
}

const ROLE_BADGE_STYLE: Record<RoleKey, string> = {
  author: "bg-blue-50 text-blue-700 border-blue-200",
  manager: "bg-purple-50 text-purple-700 border-purple-200",
  "tech-lead": "bg-slate-50 text-slate-700 border-slate-200",
  expert: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

export function CommentSection({
  comments,
  currentRole,
  currentUser,
  canResolve,
  onAdd,
  onResolve,
}: Props) {
  const [text, setText] = useState("");
  const unresolved = comments.filter((c) => !c.resolved).length;

  const handleSubmit = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    onAdd(trimmed);
    setText("");
  };

  return (
    <section className="bg-card border border-border rounded-lg p-5">
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <h2 className="text-base font-semibold">
          评论区
          <span className="ml-2 text-xs font-normal text-muted-foreground">
            共 {comments.length} 条 · 未处理 {unresolved} 条
          </span>
        </h2>
      </div>

      <div className="space-y-3 mb-5">
        {comments.length === 0 && (
          <div className="text-sm text-muted-foreground py-6 text-center">暂无评论</div>
        )}
        {comments.map((c) => (
          <div key={c.id} className="flex items-start gap-3">
            <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center text-xs font-medium shrink-0">
              {c.author.slice(0, 1)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <span className="text-sm font-medium">{c.author}</span>
                <span
                  className={`text-[11px] px-1.5 py-0.5 rounded border ${ROLE_BADGE_STYLE[c.role]}`}
                >
                  {ROLE_BADGE[c.role]}
                </span>
              <span className="text-[11px] text-muted-foreground">{c.createdAt}</span>
                {(() => {
                  // 编制人员视角：标记别人的评论为「已处理」
                  // 管理人员视角：保持「已敦促」语义
                  const resolvedLabel = currentRole === "author" ? "已处理" : "已敦促";
                  if (c.resolved) {
                    return (
                      <span className="text-[11px] px-1.5 py-0.5 rounded border bg-emerald-50 text-emerald-700 border-emerald-200">
                        {resolvedLabel} · {c.resolvedBy}
                      </span>
                    );
                  }
                  return (
                    <span className="text-[11px] px-1.5 py-0.5 rounded border bg-amber-50 text-amber-700 border-amber-200">
                      未处理
                    </span>
                  );
                })()}
              </div>
              <div className="text-sm text-foreground/90 whitespace-pre-wrap">{c.content}</div>
              {(() => {
                if (c.resolved || !canResolve) return null;
                // 编制人员不需要处理自己发的评论
                const isOwn = c.author === currentUser;
                if (currentRole === "author" && isOwn) return null;
                const btnLabel =
                  currentRole === "author" ? "标记为已处理" : "标记为已敦促";
                return (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 mt-1 text-xs"
                    onClick={() => onResolve(c.id)}
                  >
                    <Check className="h-3.5 w-3.5 mr-1" />
                    {btnLabel}
                  </Button>
                );
              })()}
            </div>
          </div>
        ))}
      </div>

      <div className="border-t border-border pt-4 space-y-2">
        <div className="text-xs text-muted-foreground">
          以 {currentUser}（{ROLE_BADGE[currentRole]}） 身份发表评论
        </div>
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="输入评论内容..."
          className="min-h-[72px]"
        />
        <div className="flex justify-end">
          <Button size="sm" onClick={handleSubmit} disabled={!text.trim()}>
            <MessageSquarePlus className="h-4 w-4 mr-1.5" />
            发表评论
          </Button>
        </div>
      </div>
    </section>
  );
}
