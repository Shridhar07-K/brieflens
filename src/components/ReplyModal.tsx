"use client";

import React, { useState } from "react";
import { Loader2, MessageSquarePlus, Sparkles, X } from "lucide-react";
import { getSampleScenario } from "@/lib/samples";

interface ReplyModalProps {
  open: boolean;
  onClose: () => void;
  nextVersionNumber: number;
  sampleScenarioId?: string;
  isSubmitting: boolean;
  onSubmitReply: (replyText: string) => void;
}

export function ReplyModal({
  open,
  onClose,
  nextVersionNumber,
  sampleScenarioId,
  isSubmitting,
  onSubmitReply,
}: ReplyModalProps) {
  const [replyText, setReplyText] = useState("");
  const sample = getSampleScenario(sampleScenarioId);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (replyText.trim().length < 10) return;
    onSubmitReply(replyText.trim());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 no-print">
      <div className="w-full max-w-2xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <MessageSquarePlus className="w-4.5 h-4.5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Add Client Reply (Generate v{nextVersionNumber})
              </h2>
              <p className="text-xs text-slate-500">
                Re-analyzes the thread, resolves open questions, and calculates a v{nextVersionNumber - 1} → v{nextVersionNumber} diff.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {sample && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-indigo-900">
                <span className="font-semibold">Demo shortcut:</span> Load the simulated client answers for{" "}
                <span className="font-semibold">{sample.label}</span>.
              </div>
              <button
                type="button"
                onClick={() => setReplyText(sample.sampleReplyText)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {sample.sampleReplyLabel}
              </button>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Client&apos;s follow-up email, Slack, or WhatsApp reply
            </label>
            <textarea
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              rows={9}
              placeholder="Paste the client's answers here (dates, payment provider, exact pages, handoff preferences, budget)..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 resize-y"
              required
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || replyText.trim().length < 10}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Re-analyzing &amp; Diffing…
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Analyze Reply &amp; Show Diff
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
