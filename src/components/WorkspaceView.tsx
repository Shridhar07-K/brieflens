"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckSquare,
  Download,
  FileJson,
  GitCompareArrows,
  HelpCircle,
  Layers,
  ListChecks,
  MessageSquarePlus,
  Printer,
} from "lucide-react";
import { downloadTextFile, exportBriefToMarkdown } from "@/lib/exporters";
import { CATEGORY_LABEL_MAP, PROJECT_TYPE_LABELS } from "@/lib/rubrics";
import {
  BriefVersion,
  DeliverableState,
  ProjectRecord,
  RequirementCategory,
  RequirementItem,
  RequirementStatus,
} from "@/lib/types";
import { DeliverablesTab } from "./DeliverablesTab";
import { QuestionsTab } from "./QuestionsTab";
import { ReadinessGauge } from "./ReadinessGauge";
import { ReplyModal } from "./ReplyModal";
import { RequirementsTab } from "./RequirementsTab";
import { SourcePane } from "./SourcePane";
import { VersionDiffTab } from "./VersionDiffTab";

type WorkspaceTab = "requirements" | "deliverables" | "questions" | "diff";

interface WorkspaceViewProps {
  project: ProjectRecord;
  activeVersionIndex: number;
  isSubmittingReply: boolean;
  onSelectVersionIndex: (index: number) => void;
  onBackToIntake: () => void;
  onSubmitReply: (replyText: string) => Promise<boolean>;
  onUpdateRequirementStatus: (reqId: string, status: RequirementStatus) => void;
  onAddRequirement: (item: {
    category: RequirementCategory;
    title: string;
    status: RequirementStatus;
    detail: string;
  }) => void;
  onDeleteRequirement: (reqId: string) => void;
  onToggleDeliverable: (delId: string) => void;
  onAddDeliverable: (item: {
    title: string;
    description: string;
    phase: string;
    state: DeliverableState;
  }) => void;
  onDeleteDeliverable: (delId: string) => void;
  onToggleQuestionAnswered: (qId: string) => void;
}

export function WorkspaceView({
  project,
  activeVersionIndex,
  isSubmittingReply,
  onSelectVersionIndex,
  onBackToIntake,
  onSubmitReply,
  onUpdateRequirementStatus,
  onAddRequirement,
  onDeleteRequirement,
  onToggleDeliverable,
  onAddDeliverable,
  onDeleteDeliverable,
  onToggleQuestionAnswered,
}: WorkspaceViewProps) {
  const brief: BriefVersion =
    project.versions[activeVersionIndex] ||
    project.versions[project.versions.length - 1];

  const [tab, setTab] = useState<WorkspaceTab>("requirements");
  const [replyModalOpen, setReplyModalOpen] = useState(false);
  const [copiedMd, setCopiedMd] = useState(false);

  const [highlightState, setHighlightState] = useState<{
    messageId?: string;
    quote?: string;
    label?: string;
    requirementId?: string;
  }>({});

  const confirmedCount = brief.requirements.filter((r) => r.status === "confirmed").length;
  const unclearCount = brief.requirements.filter((r) => r.status === "unclear").length;
  const missingCount = brief.requirements.filter((r) => r.status === "missing").length;
  const openQuestions = brief.clarificationQuestions.filter((q) => !q.answered).length;

  const handleHighlight = (req: RequirementItem) => {
    setHighlightState({
      messageId: req.messageId,
      quote: req.evidenceQuote,
      label: req.title,
      requirementId: req.id,
    });
  };

  const handleExportMd = () => {
    const md = exportBriefToMarkdown(brief);
    const slug = brief.projectTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    downloadTextFile(`${slug}-v${brief.versionNumber}-brief.md`, md, "text/markdown");
  };

  const handleCopyMd = async () => {
    try {
      await navigator.clipboard.writeText(exportBriefToMarkdown(brief));
      setCopiedMd(true);
      setTimeout(() => setCopiedMd(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleExportJson = () => {
    const slug = brief.projectTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    downloadTextFile(
      `${slug}-v${brief.versionNumber}-brief.json`,
      JSON.stringify(brief, null, 2),
      "application/json"
    );
  };

  const handleReplySubmit = async (replyText: string) => {
    const ok = await onSubmitReply(replyText);
    if (ok) {
      setReplyModalOpen(false);
      setTab("diff");
    }
  };

  const engineLabel =
    brief.engine === "gemini"
      ? "Gemini AI"
      : brief.engine === "openai"
      ? "OpenAI"
      : "Smart Local Engine";

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Action Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md no-print">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={onBackToIntake}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">All Briefs</span>
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                  {brief.projectTitle}
                </h1>
                <span className="hidden md:inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 shrink-0">
                  {PROJECT_TYPE_LABELS[brief.detectedType]}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                {engineLabel} · Updated {new Date(brief.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Version Switcher */}
            {project.versions.length > 1 && (
              <select
                value={activeVersionIndex}
                onChange={(e) => onSelectVersionIndex(Number(e.target.value))}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer"
                aria-label="Select brief version"
              >
                {project.versions.map((v, idx) => (
                  <option key={v.id} value={idx}>
                    v{v.versionNumber} · {v.readinessScore}% ({v.label})
                  </option>
                ))}
              </select>
            )}

            <button
              onClick={() => setReplyModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer"
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Add Client Reply</span>
              <span className="sm:hidden">Reply</span>
            </button>

            <button
              onClick={handleCopyMd}
              className="hidden lg:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              title="Copy brief as Markdown"
            >
              {copiedMd ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Download className="w-3.5 h-3.5" />}
              {copiedMd ? "Copied MD" : "Copy MD"}
            </button>

            <button
              onClick={handleExportMd}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              title="Download Markdown brief"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden md:inline">MD</span>
            </button>

            <button
              onClick={handleExportJson}
              className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              title="Download JSON output"
            >
              <FileJson className="w-3.5 h-3.5" />
              <span className="hidden md:inline">JSON</span>
            </button>

            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              title="Print / Save as PDF"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden md:inline">PDF</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Split-Pane Layout */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 py-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start no-print">
        {/* Left Pane: Source Messages */}
        <div className="lg:col-span-4 lg:sticky lg:top-[84px] lg:h-[calc(100vh-104px)]">
          <SourcePane
            messages={brief.messages}
            activeMessageId={highlightState.messageId}
            activeQuote={highlightState.quote}
            activeLabel={highlightState.label}
            onClearHighlight={() => setHighlightState({})}
            onOpenReplyModal={() => setReplyModalOpen(true)}
          />
        </div>

        {/* Right Pane: Structured Brief */}
        <div className="lg:col-span-8 space-y-5 min-w-0">
          {/* Executive Readiness Card */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
              <ReadinessGauge
                score={brief.readinessScore}
                label={brief.readinessLabel}
                delta={brief.diffFromPrevious?.scoreDelta}
              />

              <div className="grid grid-cols-3 gap-2.5 flex-1 md:max-w-sm">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-center">
                  <div className="text-xl font-bold text-emerald-700">
                    {confirmedCount}
                  </div>
                  <div className="text-[11px] font-semibold text-emerald-800">
                    Confirmed
                  </div>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-center">
                  <div className="text-xl font-bold text-amber-700">
                    {unclearCount}
                  </div>
                  <div className="text-[11px] font-semibold text-amber-800">
                    Unclear
                  </div>
                </div>
                <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3 text-center">
                  <div className="text-xl font-bold text-rose-700">
                    {missingCount}
                  </div>
                  <div className="text-[11px] font-semibold text-rose-800">
                    Missing
                  </div>
                </div>
              </div>
            </div>

            <p className="text-[13px] leading-relaxed text-slate-600 border-t border-slate-100 pt-3.5">
              {brief.projectSummary}
            </p>

            {/* Category Breakdown Bars */}
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5 pt-1">
              {brief.categoryScores.map((cs) => (
                <div key={cs.category} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-slate-600 truncate">
                      {cs.label}
                    </span>
                    <span className="font-semibold text-slate-800 ml-1">
                      {cs.score}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        cs.score >= 85
                          ? "bg-emerald-500"
                          : cs.score >= 60
                          ? "bg-indigo-500"
                          : cs.score >= 35
                          ? "bg-amber-500"
                          : "bg-rose-500"
                      }`}
                      style={{ width: `${cs.score}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {brief.engineNote && (
              <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                <Layers className="w-3 h-3" />
                {brief.engineNote}
              </div>
            )}
          </section>

          {/* Contradiction / Risk Banner */}
          {brief.contradictions.length > 0 && (
            <section className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-rose-800">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                Scope &amp; Timeline Conflicts Detected ({brief.contradictions.length})
              </div>
              <div className="space-y-2">
                {brief.contradictions.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border border-rose-200/80 bg-white px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900">
                          {c.title}
                        </span>
                        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-rose-700">
                          {c.severity}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600">
                        {c.explanation}
                      </p>
                    </div>
                    {c.relatedMessageIds[0] && (
                      <button
                        onClick={() =>
                          setHighlightState({
                            messageId: c.relatedMessageIds[0],
                            quote: c.evidenceQuotes?.[0],
                            label: c.title,
                          })
                        }
                        className="text-[11px] font-semibold text-rose-700 hover:underline shrink-0 cursor-pointer"
                      >
                        Jump to {c.relatedMessageIds[0]}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Tab Navigation */}
          <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-2">
            {(
              [
                {
                  id: "requirements" as const,
                  label: "Requirements",
                  count: brief.requirements.length,
                  icon: ListChecks,
                },
                {
                  id: "deliverables" as const,
                  label: "Deliverables",
                  count: brief.deliverables.length,
                  icon: CheckSquare,
                },
                {
                  id: "questions" as const,
                  label: "Clarification Qs",
                  count: openQuestions,
                  icon: HelpCircle,
                },
                {
                  id: "diff" as const,
                  label: "Version Diff",
                  count: brief.diffFromPrevious?.resolvedCount,
                  icon: GitCompareArrows,
                },
              ] as const
            ).map(({ id, label, count, icon: Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  onClick={() => setTab(id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? "bg-slate-900 text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-200/70 hover:text-slate-900"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                  {typeof count === "number" && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                        active
                          ? "bg-white/20 text-white"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Active Tab Content */}
          <div className="pb-10">
            {tab === "requirements" && (
              <RequirementsTab
                requirements={brief.requirements}
                activeRequirementId={highlightState.requirementId}
                onHighlightEvidence={handleHighlight}
                onUpdateStatus={onUpdateRequirementStatus}
                onAddRequirement={onAddRequirement}
                onDeleteRequirement={onDeleteRequirement}
              />
            )}

            {tab === "deliverables" && (
              <DeliverablesTab
                deliverables={brief.deliverables}
                onToggleDeliverable={onToggleDeliverable}
                onAddDeliverable={onAddDeliverable}
                onDeleteDeliverable={onDeleteDeliverable}
              />
            )}

            {tab === "questions" && (
              <QuestionsTab
                brief={brief}
                onToggleQuestionAnswered={onToggleQuestionAnswered}
              />
            )}

            {tab === "diff" && (
              <VersionDiffTab
                diff={brief.diffFromPrevious}
                currentVersion={brief.versionNumber}
                onOpenReplyModal={() => setReplyModalOpen(true)}
              />
            )}
          </div>
        </div>
      </main>

      {/* Clean Print-Only Full Project Brief for PDF Export */}
      <article className="print-only max-w-4xl mx-auto space-y-6 text-slate-900">
        <div className="border-b-2 border-slate-900 pb-4">
          <div className="text-xs font-bold uppercase tracking-widest text-indigo-700">
            BriefLens Project Brief · v{brief.versionNumber}
          </div>
          <h1 className="text-2xl font-bold mt-1">{brief.projectTitle}</h1>
          <p className="text-sm text-slate-600 mt-1">
            {PROJECT_TYPE_LABELS[brief.detectedType]} · Readiness Score:{" "}
            <strong>{brief.readinessScore}%</strong> ({brief.readinessLabel}) ·{" "}
            {new Date(brief.createdAt).toLocaleDateString()}
          </p>
        </div>

        <section>
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700 mb-2">
            Executive Summary
          </h2>
          <p className="text-sm leading-relaxed">{brief.projectSummary}</p>
        </section>

        {(["confirmed", "unclear", "missing"] as const).map((status) => {
          const items = brief.requirements.filter((r) => r.status === status);
          return (
            <section key={status}>
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700 mb-2 capitalize">
                {status} Requirements ({items.length})
              </h2>
              <ul className="space-y-1.5 text-sm">
                {items.map((r) => (
                  <li key={r.id} className="border-l-2 border-slate-300 pl-3">
                    <strong>{r.title}</strong> ({CATEGORY_LABEL_MAP[r.category]}):{" "}
                    {r.detail}
                    {r.evidenceQuote && (
                      <div className="text-xs italic text-slate-500">
                        &ldquo;{r.evidenceQuote}&rdquo;
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}

        <section>
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700 mb-2">
            Deliverables Checklist
          </h2>
          <ul className="space-y-1 text-sm">
            {brief.deliverables.map((d) => (
              <li key={d.id}>
                {d.checked ? "☑" : "☐"} <strong>{d.title}</strong> ({d.phase} ·{" "}
                {d.state}) — {d.description}
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700 mb-2">
            Clarification Questions
          </h2>
          <ol className="list-decimal pl-5 space-y-1 text-sm">
            {brief.clarificationQuestions.map((q) => (
              <li key={q.id}>
                <strong>[{q.priority.toUpperCase()}]</strong> {q.question}
              </li>
            ))}
          </ol>
        </section>
      </article>

      {/* Client Reply Modal */}
      <ReplyModal
        open={replyModalOpen}
        onClose={() => setReplyModalOpen(false)}
        nextVersionNumber={project.versions.length + 1}
        sampleScenarioId={project.sampleScenarioId}
        isSubmitting={isSubmittingReply}
        onSubmitReply={handleReplySubmit}
      />
    </div>
  );
}
