"use client";

import React, { useMemo, useState } from "react";
import { Check, Copy, Mail, MessageSquare, Sparkles } from "lucide-react";
import {
  buildClientFollowUpMessage,
  MessageChannel,
  MessageTone,
} from "@/lib/exporters";
import { CATEGORY_LABEL_MAP } from "@/lib/rubrics";
import { BriefVersion, Priority } from "@/lib/types";

interface QuestionsTabProps {
  brief: BriefVersion;
  onToggleQuestionAnswered: (id: string) => void;
}

const PRIORITY_META: Record<
  Priority,
  { label: string; badgeClass: string; dotClass: string }
> = {
  blocker: {
    label: "Blocker",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
    dotClass: "bg-rose-500",
  },
  important: {
    label: "Important",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    dotClass: "bg-amber-500",
  },
  nice_to_have: {
    label: "Nice to Have",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
    dotClass: "bg-slate-400",
  },
};

export function QuestionsTab({
  brief,
  onToggleQuestionAnswered,
}: QuestionsTabProps) {
  const [tone, setTone] = useState<MessageTone>("friendly");
  const [channel, setChannel] = useState<MessageChannel>("email");
  const [copied, setCopied] = useState(false);

  const messageText = useMemo(
    () => buildClientFollowUpMessage(brief, tone, channel),
    [brief, tone, channel]
  );

  const openCount = brief.clarificationQuestions.filter((q) => !q.answered).length;
  const blockerCount = brief.clarificationQuestions.filter(
    (q) => !q.answered && q.priority === "blocker"
  ).length;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(messageText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  return (
    <div className="space-y-6">
      {/* Questions List */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Clarification Questions ({openCount} open)
            </h3>
            <p className="text-xs text-slate-500">
              {blockerCount > 0
                ? `${blockerCount} blocker${blockerCount === 1 ? "" : "s"} should be answered before quoting or kickoff.`
                : "All blockers resolved! Only optional refinements remain."}
            </p>
          </div>
        </div>

        {brief.clarificationQuestions.length === 0 ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-6 text-center">
            <p className="text-sm font-semibold text-emerald-800">
              No open clarification questions!
            </p>
            <p className="mt-1 text-xs text-emerald-700">
              All rubric items are confirmed and ready for kickoff.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {brief.clarificationQuestions.map((q, idx) => {
              const meta = PRIORITY_META[q.priority];
              return (
                <div
                  key={q.id}
                  className={`rounded-xl border p-4 transition-all print-card ${
                    q.answered
                      ? "border-slate-200 bg-slate-50/70 opacity-75"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => onToggleQuestionAnswered(q.id)}
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer no-print ${
                        q.answered
                          ? "bg-emerald-600 border-emerald-600 text-white"
                          : "border-slate-300 bg-white hover:border-indigo-400"
                      }`}
                      title={q.answered ? "Mark unanswered" : "Mark answered"}
                    >
                      {q.answered && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="font-mono text-[11px] font-semibold text-slate-400">
                          Q{idx + 1}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                          {meta.label}
                        </span>
                        <span className="text-[11px] font-medium text-slate-500 bg-slate-100 rounded px-1.5 py-0.5">
                          {CATEGORY_LABEL_MAP[q.category]}
                        </span>
                      </div>

                      <p
                        className={`text-sm font-medium leading-snug ${
                          q.answered ? "line-through text-slate-400" : "text-slate-900"
                        }`}
                      >
                        {q.question}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        <span className="font-semibold text-slate-600">
                          Why it matters:
                        </span>{" "}
                        {q.whyItMatters}
                      </p>

                      {q.suggestedOptions && q.suggestedOptions.length > 0 && !q.answered && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {q.suggestedOptions.map((opt) => (
                            <span
                              key={opt}
                              className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-700"
                            >
                              {opt}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Ready-to-Send Client Follow-up Message Builder */}
      <div className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/60 via-white to-white p-4 space-y-3 no-print">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <Sparkles className="w-4 h-4" />
            </span>
            <div>
              <h4 className="text-sm font-semibold text-slate-900">
                Ready-to-Send Client Follow-up
              </h4>
              <p className="text-xs text-slate-500">
                Auto-drafted from your open questions
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Channel Toggle */}
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
              <button
                onClick={() => setChannel("email")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                  channel === "email"
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Mail className="w-3 h-3" />
                Email
              </button>
              <button
                onClick={() => setChannel("chat")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                  channel === "chat"
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <MessageSquare className="w-3 h-3" />
                Chat
              </button>
            </div>

            {/* Tone Toggle */}
            <select
              value={tone}
              onChange={(e) => setTone(e.target.value as MessageTone)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 cursor-pointer"
            >
              <option value="friendly">Friendly tone</option>
              <option value="professional">Professional tone</option>
              <option value="concise">Concise tone</option>
            </select>

            <button
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? "Copied!" : "Copy Message"}
            </button>
          </div>
        </div>

        <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-700 rounded-xl border border-slate-200 bg-white p-4 max-h-72 overflow-y-auto">
          {messageText}
        </pre>
      </div>
    </div>
  );
}
