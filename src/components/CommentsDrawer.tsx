"use client";

import { useEffect, useState } from "react";
import { MessageSquare, Send, X } from "lucide-react";
import {
  useCommentsQuery,
  useCreateCommentMutation,
} from "@/hooks/useScenarios";

interface CommentsDrawerProps {
  scenarioId: string;
  scenarioName: string;
  open: boolean;
  onClose: () => void;
}

const METRIC_TAGS = [
  "General",
  "Revenue Growth",
  "Monthly Churn",
  "Payroll",
  "Cash Runway",
  "Bridge Note",
];

export function CommentsDrawer({
  scenarioId,
  scenarioName,
  open,
  onClose,
}: CommentsDrawerProps) {
  const { data: comments = [] } = useCommentsQuery(scenarioId);
  const createComment = useCreateCommentMutation(scenarioId);
  const [author, setAuthor] = useState("Saba B.");
  const [metricTag, setMetricTag] = useState("General");
  const [body, setBody] = useState("");

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim() || !author.trim()) return;
    createComment.mutate(
      {
        author: author.trim(),
        metricTag: metricTag === "General" ? undefined : metricTag,
        body: body.trim(),
      },
      {
        onSuccess: () => setBody(""),
      }
    );
  };

  return (
    <>
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 z-30 bg-[#141413]/20 backdrop-blur-[1px]"
      />
      <div
        data-testid="comments-drawer"
        className="fixed inset-y-0 right-0 z-40 flex w-full max-w-md flex-col border-l border-[var(--border-strong)] bg-[var(--surface)] shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--card)] px-5 py-4">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-[var(--verdigris)]" />
            <div>
              <h2 className="font-display text-base font-medium text-[var(--ink)]">
                Scenario Notes
              </h2>
              <p className="text-xs text-[var(--muted)]">{scenarioName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comments"
            className="rounded-[3px] p-1 text-[var(--muted)] hover:bg-[var(--paper)] hover:text-[var(--ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {comments.map((cmt) => (
            <article
              key={cmt.id}
              className="rounded-[4px] border border-[var(--border)] bg-[var(--card)] p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--ink)]">
                  {cmt.author}
                </span>
                {cmt.metricTag && (
                  <span className="rounded-[3px] border border-[var(--border)] bg-[var(--paper)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--verdigris)]">
                    {cmt.metricTag}
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink)]/90">
                {cmt.body}
              </p>
              <p className="mt-2 font-mono text-[10px] text-[var(--muted)]">
                {new Date(cmt.createdAt).toLocaleString("en-US", {
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
            </article>
          ))}

          {comments.length === 0 && (
            <p className="py-8 text-center text-xs text-[var(--muted)]">
              No notes on this scenario yet. Add an assumption note below.
            </p>
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-2.5 border-t border-[var(--border)] bg-[var(--card)] p-4"
        >
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Your name"
              aria-label="Author name"
              className="rounded-[3px] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs outline-none focus:border-[var(--ink)]"
              required
            />
            <select
              value={metricTag}
              onChange={(e) => setMetricTag(e.target.value)}
              aria-label="Assumption tag"
              className="rounded-[3px] border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-xs outline-none focus:border-[var(--ink)]"
            >
              {METRIC_TAGS.map((tag) => (
                <option key={tag} value={tag}>
                  {tag}
                </option>
              ))}
            </select>
          </div>

          <textarea
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Document an assumption, sensitivity takeaway, or decision…"
            data-testid="comment-body-input"
            className="w-full resize-none rounded-[3px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs outline-none focus:border-[var(--ink)]"
            required
          />

          <button
            type="submit"
            data-testid="comment-submit-btn"
            disabled={createComment.isPending}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-[4px] bg-[var(--ink)] px-3 py-2 text-xs font-medium text-[var(--surface)] transition hover:bg-[#2c2b28] disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            Post Note
          </button>
        </form>
      </div>
    </>
  );
}
