"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Bot,
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  ExternalLink,
  FileUp,
  GitFork,
  Layers,
  Link2,
  Loader2,
  Lock,
  Merge,
  MessageSquareText,
  Plus,
  Printer,
  Quote,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  ALL_CATEGORIES,
  CATEGORY_LABELS,
  HydratedProject,
  MilestonePreset,
  RequirementCategory,
  RequirementEntity,
  RequirementStatus,
} from "@/lib/domain";
import { formatMoney, formatShortDate } from "@/lib/pricing";
import { BriefFinancialsPanel } from "./BriefFinancialsPanel";
import { FollowUpModal } from "./FollowUpModal";
import { ForkMockup } from "./ForkMockup";
import { ScopeAgentPanel } from "./ScopeAgentPanel";
import { VersionsAndActivityPanel } from "./VersionsAndActivityPanel";

type TabId = "requirements" | "forks" | "brief" | "conflicts" | "scope" | "versions" | "agent";

export function ProjectWorkspace({
  initialProject,
}: {
  initialProject: HydratedProject;
}) {
  const [project, setProject] = useState<HydratedProject>(initialProject);
  const [tab, setTab] = useState<TabId>("requirements");
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Source highlight
  const [activeMsgId, setActiveMsgId] = useState<string | undefined>();
  const [activeQuote, setActiveQuote] = useState<string | undefined>();

  // Phase 1: Requirement edit/merge/add/ingest
  const [selectedForMerge, setSelectedForMerge] = useState<string[]>([]);
  const [mergeTitle, setMergeTitle] = useState("");
  const [editingReqId, setEditingReqId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    title: string;
    detail: string;
    category: RequirementCategory;
    status: RequirementStatus;
  } | null>(null);
  const [showAddReq, setShowAddReq] = useState(false);
  const [newReq, setNewReq] = useState({
    title: "",
    detail: "",
    category: "features" as RequirementCategory,
    status: "unclear" as RequirementStatus,
  });

  // Incremental message ingestion
  const [moreMsg, setMoreMsg] = useState("");
  const msgFileRef = useRef<HTMLInputElement | null>(null);

  // Phase 2: Share link copy
  const [copiedLink, setCopiedLink] = useState(false);

  // Phase 3: Brief edit + Add deliverable
  const [briefSummaryDraft, setBriefSummaryDraft] = useState(project.briefSummary);
  const [briefNotesDraft, setBriefNotesDraft] = useState(project.briefNotes);
  const [budgetDraft, setBudgetDraft] = useState(
    project.statedBudget ? String(project.statedBudget) : ""
  );
  const [deadlineDraft, setDeadlineDraft] = useState(project.targetDeadlineText || "");
  const [newDel, setNewDel] = useState({
    title: "",
    doneWhen: "",
    responsible: "developer" as "developer" | "client" | "shared",
    phase: 1 as 1 | 2,
    estimatedHours: 4,
  });

  // Phase 4: Scope guard & Follow-up modal
  const [scopeMsg, setScopeMsg] = useState("");
  const [showFollowUp, setShowFollowUp] = useState(false);

  const flash = (msg: string) => {
    setNotice(msg);
    setError(null);
    setTimeout(() => setNotice(null), 3500);
  };

  const apiMutate = async (
    key: string,
    url: string,
    method: string,
    body?: unknown,
    successMsg?: string
  ) => {
    setBusy(key);
    setError(null);
    try {
      const res = await fetch(url, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Request failed.");
      if (data.project) {
        setProject(data.project);
        setBriefSummaryDraft(data.project.briefSummary);
        setBriefNotesDraft(data.project.briefNotes);
      }
      if (successMsg) flash(successMsg);
      return data;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      return null;
    } finally {
      setBusy(null);
    }
  };

  const handleIngestMore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moreMsg.trim()) return;
    const data = await apiMutate(
      "ingest",
      `/api/projects/${project.id}/ingest`,
      "POST",
      { rawText: moreMsg.trim() }
    );
    if (data) {
      setMoreMsg("");
      flash(
        data.newMessagesProcessed === 0
          ? "No new messages — served from SHA-256 cache."
          : `Processed ${data.newMessagesProcessed} new message(s)${data.cacheHit ? " (cache hit)" : ""}.`
      );
    }
  };

  const handleMerge = async () => {
    if (selectedForMerge.length < 2 || !mergeTitle.trim()) return;
    const first = project.requirements.find((r) => r.id === selectedForMerge[0]);
    const res = await apiMutate(
      "merge",
      `/api/projects/${project.id}/requirements`,
      "POST",
      {
        action: "merge",
        ids: selectedForMerge,
        title: mergeTitle.trim(),
        category: first?.category || "features",
        status: "unclear",
      },
      `Merged ${selectedForMerge.length} requirements.`
    );
    if (res) {
      setSelectedForMerge([]);
      setMergeTitle("");
    }
  };

  const handleGenerateShareLink = async () => {
    const data = await apiMutate(
      "share",
      `/api/projects/${project.id}/share`,
      "POST",
      { expiresInDays: 14 },
      "Created expiring 14-day client link."
    );
    if (data?.sharePath) {
      const full = `${window.location.origin}${data.sharePath}`;
      try {
        await navigator.clipboard.writeText(full);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2500);
      } catch {
        // ignore
      }
    }
  };

  const handleCopyExistingLink = async () => {
    if (!project.shareToken) return;
    const full = `${window.location.origin}/c/${project.shareToken}`;
    try {
      await navigator.clipboard.writeText(full);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleCheckScope = async (e: React.FormEvent) => {
    e.preventDefault();
    if (scopeMsg.trim().length < 5) return;
    const data = await apiMutate(
      "scope",
      `/api/projects/${project.id}/scope-guard`,
      "POST",
      { newMessage: scopeMsg.trim() },
      "Scope Guard classified the new request."
    );
    if (data) setScopeMsg("");
  };

  const openConflicts = project.conflicts.filter((c) => !c.resolved);
  const fullShareUrl = useMemo(() => {
    if (!project.shareToken) return "";
    if (typeof window === "undefined") return `/c/${project.shareToken}`;
    return `${window.location.origin}/c/${project.shareToken}`;
  }, [project.shareToken]);

  const highlightText = (text: string, quote?: string) => {
    if (!quote || quote.length < 3) return text;
    const idx = text.toLowerCase().indexOf(quote.toLowerCase());
    if (idx === -1) return text;
    return (
      <>
        {text.slice(0, idx)}
        <mark className="quote-highlight">{text.slice(idx, idx + quote.length)}</mark>
        {text.slice(idx + quote.length)}
      </>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md no-print">
        <div className="max-w-[1520px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Projects</span>
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                  {project.title}
                </h1>
                <span
                  className={`hidden md:inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                    project.status === "approved"
                      ? "bg-emerald-100 text-emerald-800"
                      : project.status === "awaiting_client"
                      ? "bg-indigo-100 text-indigo-800"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {project.status.replace("_", " ")}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                {project.clientName ? `${project.clientName} · ` : ""}
                {formatMoney(project.pricing.grandTotalCost, project.pricing.currency)} · ETA{" "}
                {formatShortDate(project.pricing.estimatedDeliveryDate)}
                {project.targetDeadlineText ? ` (Target: ${project.targetDeadlineText})` : ""}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setShowFollowUp(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
              title="Compose client follow-up message"
            >
              <MessageSquareText className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Follow-Up</span>
            </button>
            <button
              onClick={project.shareToken ? handleCopyExistingLink : handleGenerateShareLink}
              disabled={busy === "share"}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
              {copiedLink
                ? "Copied!"
                : project.shareToken
                ? "Copy Client Link"
                : "Create Client Link"}
            </button>
            {project.shareToken && (
              <Link
                href={`/c/${project.shareToken}`}
                target="_blank"
                className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                Preview
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            )}
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              title="Export Brief as PDF"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden md:inline">PDF</span>
            </button>
          </div>
        </div>
      </header>

      {/* Toasts */}
      <div className="max-w-[1520px] mx-auto px-4 sm:px-6 pt-3 no-print">
        {notice && (
          <div className="mb-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            {notice}
          </div>
        )}
        {error && (
          <div
            role="alert"
            className="mb-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-800 flex items-center gap-2"
          >
            <AlertTriangle className="w-4 h-4" />
            {error}
          </div>
        )}
      </div>

      {/* Main Layout */}
      <main className="max-w-[1520px] mx-auto px-4 sm:px-6 py-4 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start no-print">
        {/* Left: Source Thread + Incremental Add */}
        <aside className="lg:col-span-4 lg:sticky lg:top-[84px] space-y-3">
          <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden flex flex-col max-h-[60vh]">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Source Messages</h2>
                <p className="text-[11px] text-slate-500">
                  {project.messages.length} cached message(s) · verbatim quotes preserved
                </p>
              </div>
              <span className="text-[10px] font-semibold uppercase rounded bg-slate-200/80 px-1.5 py-0.5 text-slate-600">
                {project.llmMode}
              </span>
            </div>
            <div className="p-3 space-y-2.5 overflow-y-auto flex-1">
              {project.messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-xl border p-3 text-xs leading-relaxed ${
                    activeMsgId === m.id
                      ? "border-amber-400 bg-amber-50/40 ring-2 ring-amber-200/70"
                      : "border-slate-200 bg-slate-50/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-semibold text-slate-800">
                      #{m.msgIndex} {m.sender}
                    </span>
                    <div className="flex items-center gap-1">
                      {m.language && m.language !== "English" && (
                        <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[9px] font-semibold text-indigo-700">
                          {m.language}
                        </span>
                      )}
                      <span className="rounded bg-white border border-slate-200 px-1.5 py-0.5 text-[9px] uppercase text-slate-500">
                        {m.channel}
                      </span>
                    </div>
                  </div>
                  <p className="whitespace-pre-wrap text-slate-700">
                    {activeMsgId === m.id ? highlightText(m.rawText, activeQuote) : m.rawText}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Incremental New Message Box */}
          <form
            onSubmit={handleIngestMore}
            className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <label
                htmlFor="more-msg"
                className="text-xs font-semibold text-slate-700"
              >
                Add new message (processes only new text)
              </label>
              <input
                ref={msgFileRef}
                type="file"
                accept=".txt,.eml,.md"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) setMoreMsg(await f.text());
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                onClick={() => msgFileRef.current?.click()}
                className="text-[11px] font-semibold text-indigo-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <FileUp className="w-3 h-3" />
                Upload
              </button>
            </div>
            <textarea
              id="more-msg"
              rows={3}
              value={moreMsg}
              onChange={(e) => setMoreMsg(e.target.value)}
              placeholder="Paste follow-up WhatsApp/email (PII auto-masked)..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            <button
              type="submit"
              disabled={busy === "ingest" || !moreMsg.trim()}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              {busy === "ingest" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              Analyze New Messages Only
            </button>
          </form>
        </aside>

        {/* Right: Multi-tab Workspace */}
        <section className="lg:col-span-8 space-y-4 min-w-0">
          {/* Live KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
              <div className="text-[11px] font-medium text-slate-500">Readiness Score</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-slate-900">
                  {project.readiness.score}%
                </span>
              </div>
              <div className="text-[11px] font-semibold text-indigo-700 truncate">
                {project.readiness.label}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
              <div className="text-[11px] font-medium text-slate-500">Grand Total Quote</div>
              <div className="mt-1 text-2xl font-bold text-indigo-700">
                {formatMoney(project.pricing.grandTotalCost, project.pricing.currency)}
              </div>
              <div className="text-[11px] text-slate-500">
                {project.pricing.totalHours}h @ {formatMoney(project.pricing.hourlyRate, project.pricing.currency)}/hr
                {project.pricing.taxPct > 0 ? ` · incl. ${project.pricing.taxPct}% tax` : ""}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
              <div className="text-[11px] font-medium text-slate-500">Delivery ETA</div>
              <div className="mt-1 text-lg font-bold text-slate-900">
                {formatShortDate(project.pricing.estimatedDeliveryDate)}
              </div>
              <div
                className={`text-[11px] font-semibold ${
                  project.pricing.exceedsDeadline ? "text-rose-600" : "text-emerald-700"
                }`}
              >
                {project.pricing.estimatedWorkingDays} working days
                {project.pricing.exceedsDeadline ? " (Late!)" : ""}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
              <div className="text-[11px] font-medium text-slate-500">Blocking Items</div>
              <div
                className={`mt-1 text-2xl font-bold ${
                  project.readiness.blockers.length > 0 ? "text-rose-600" : "text-emerald-600"
                }`}
              >
                {project.readiness.blockers.length}
              </div>
              <div className="text-[11px] text-slate-500">
                {openConflicts.length} conflict(s) · {project.readiness.counts.unresolvedForks} unresolved
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
            {(
              [
                { id: "requirements" as const, label: "Requirements", icon: Layers, count: project.requirements.length },
                { id: "forks" as const, label: "Forks & Client Link", icon: GitFork, count: project.visibleForks.length },
                { id: "brief" as const, label: "Brief & Checklist", icon: ClipboardCheck, count: project.deliverables.length },
                { id: "conflicts" as const, label: "Readiness & Conflicts", icon: ShieldAlert, count: openConflicts.length },
                { id: "scope" as const, label: "Scope Guard", icon: Sparkles, count: project.scopeChanges.length },
                { id: "versions" as const, label: "Locked Versions", icon: Lock, count: project.briefVersions.length },
                { id: "agent" as const, label: "AI Agent", icon: Bot, count: 5 },
              ] as const
            ).map(({ id, label, icon: Icon, count }) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-all cursor-pointer ${
                  tab === id
                    ? "bg-slate-900 text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-200/60"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    tab === id ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"
                  }`}
                >
                  {count}
                </span>
              </button>
            ))}
          </div>

          {/* TAB 1: REQUIREMENTS */}
          {tab === "requirements" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-slate-600">
                  Confirmed: <strong>{project.readiness.counts.confirmed}</strong> · Unclear:{" "}
                  <strong>{project.readiness.counts.unclear}</strong> · Missing:{" "}
                  <strong>{project.readiness.counts.missing}</strong>
                </div>
                <button
                  onClick={() => setShowAddReq((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Item
                </button>
              </div>

              {/* Merge Bar */}
              {selectedForMerge.length >= 2 && (
                <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-3 flex flex-wrap items-center gap-2">
                  <Merge className="w-4 h-4 text-indigo-700 shrink-0" />
                  <span className="text-xs font-semibold text-indigo-900">
                    Merge {selectedForMerge.length} items into:
                  </span>
                  <input
                    type="text"
                    value={mergeTitle}
                    onChange={(e) => setMergeTitle(e.target.value)}
                    placeholder="Combined requirement title"
                    className="flex-1 min-w-[180px] rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <button
                    onClick={handleMerge}
                    disabled={!mergeTitle.trim() || busy === "merge"}
                    className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                  >
                    Merge Selected
                  </button>
                  <button
                    onClick={() => setSelectedForMerge([])}
                    className="text-xs text-indigo-700 hover:underline cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              )}

              {showAddReq && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const ok = await apiMutate(
                      "add_req",
                      `/api/projects/${project.id}/requirements`,
                      "POST",
                      { action: "create", ...newReq },
                      "Requirement added."
                    );
                    if (ok) {
                      setNewReq({ title: "", detail: "", category: "features", status: "unclear" });
                      setShowAddReq(false);
                    }
                  }}
                  className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5 space-y-2.5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      required
                      value={newReq.title}
                      onChange={(e) => setNewReq({ ...newReq, title: e.target.value })}
                      placeholder="Title"
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                    />
                    <select
                      value={newReq.category}
                      onChange={(e) =>
                        setNewReq({ ...newReq, category: e.target.value as RequirementCategory })
                      }
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                    >
                      {ALL_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {CATEGORY_LABELS[c]}
                        </option>
                      ))}
                    </select>
                    <select
                      value={newReq.status}
                      onChange={(e) =>
                        setNewReq({ ...newReq, status: e.target.value as RequirementStatus })
                      }
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                    >
                      <option value="confirmed">Confirmed</option>
                      <option value="unclear">Unclear</option>
                      <option value="missing">Missing</option>
                    </select>
                  </div>
                  <input
                    value={newReq.detail}
                    onChange={(e) => setNewReq({ ...newReq, detail: e.target.value })}
                    placeholder="Requirement detail..."
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddReq(false)}
                      className="text-xs text-slate-600 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      Save
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-2.5">
                {project.requirements.map((req: RequirementEntity) => {
                  const isEditing = editingReqId === req.id && editDraft;
                  const checkedMerge = selectedForMerge.includes(req.id);
                  return (
                    <div
                      key={req.id}
                      className={`rounded-xl border border-slate-200 border-l-4 bg-white p-4 ${
                        req.status === "confirmed"
                          ? "border-l-emerald-500"
                          : req.status === "unclear"
                          ? "border-l-amber-500"
                          : "border-l-rose-500"
                      }`}
                    >
                      {isEditing ? (
                        <div className="space-y-2">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <input
                              value={editDraft.title}
                              onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })}
                              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold"
                            />
                            <select
                              value={editDraft.category}
                              onChange={(e) =>
                                setEditDraft({
                                  ...editDraft,
                                  category: e.target.value as RequirementCategory,
                                })
                              }
                              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                            >
                              {ALL_CATEGORIES.map((c) => (
                                <option key={c} value={c}>
                                  {CATEGORY_LABELS[c]}
                                </option>
                              ))}
                            </select>
                            <select
                              value={editDraft.status}
                              onChange={(e) =>
                                setEditDraft({
                                  ...editDraft,
                                  status: e.target.value as RequirementStatus,
                                })
                              }
                              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                            >
                              <option value="confirmed">Confirmed</option>
                              <option value="unclear">Unclear</option>
                              <option value="missing">Missing</option>
                            </select>
                          </div>
                          <textarea
                            rows={2}
                            value={editDraft.detail}
                            onChange={(e) => setEditDraft({ ...editDraft, detail: e.target.value })}
                            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              onClick={() => {
                                setEditingReqId(null);
                                setEditDraft(null);
                              }}
                              className="text-xs text-slate-600 cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              onClick={async () => {
                                await apiMutate(
                                  "edit_req",
                                  `/api/projects/${project.id}/requirements`,
                                  "PATCH",
                                  { requirementId: req.id, ...editDraft },
                                  "Requirement updated."
                                );
                                setEditingReqId(null);
                                setEditDraft(null);
                              }}
                              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                            >
                              Save Changes
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="flex items-start gap-2.5 min-w-0 flex-1">
                              <input
                                type="checkbox"
                                checked={checkedMerge}
                                onChange={(e) =>
                                  setSelectedForMerge((prev) =>
                                    e.target.checked
                                      ? [...prev, req.id]
                                      : prev.filter((x) => x !== req.id)
                                  )
                                }
                                aria-label={`Select ${req.title} to merge`}
                                className="mt-1 rounded border-slate-300 cursor-pointer"
                              />
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5 mb-1">
                                  <span
                                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                      req.status === "confirmed"
                                        ? "bg-emerald-50 text-emerald-700"
                                        : req.status === "unclear"
                                        ? "bg-amber-50 text-amber-800"
                                        : "bg-rose-50 text-rose-700"
                                    }`}
                                  >
                                    {req.status}
                                  </span>
                                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                                    {CATEGORY_LABELS[req.category]}
                                  </span>
                                  {req.originalLanguage && req.originalLanguage !== "English" && (
                                    <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-medium text-indigo-700">
                                      {req.originalLanguage}
                                    </span>
                                  )}
                                  {req.mergedFromIds.length > 0 && (
                                    <span className="rounded bg-purple-50 px-1.5 py-0.5 text-[10px] font-medium text-purple-700">
                                      Merged ({req.mergedFromIds.length})
                                    </span>
                                  )}
                                </div>
                                <h3 className="text-sm font-bold text-slate-900">{req.title}</h3>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <select
                                aria-label={`Reclassify ${req.title}`}
                                value={req.status}
                                onChange={(e) =>
                                  apiMutate(
                                    "reclass",
                                    `/api/projects/${project.id}/requirements`,
                                    "PATCH",
                                    {
                                      requirementId: req.id,
                                      status: e.target.value as RequirementStatus,
                                    }
                                  )
                                }
                                className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium"
                              >
                                <option value="confirmed">Confirmed</option>
                                <option value="unclear">Unclear</option>
                                <option value="missing">Missing</option>
                              </select>
                              <button
                                onClick={() => {
                                  setEditingReqId(req.id);
                                  setEditDraft({
                                    title: req.title,
                                    detail: req.detail,
                                    category: req.category,
                                    status: req.status,
                                  });
                                }}
                                className="rounded-md border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                              >
                                Edit
                              </button>
                              <button
                                onClick={() =>
                                  apiMutate(
                                    "del_req",
                                    `/api/projects/${project.id}/requirements?requirementId=${req.id}`,
                                    "DELETE",
                                    undefined,
                                    "Requirement deleted."
                                  )
                                }
                                className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                                aria-label={`Delete ${req.title}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <p className="text-xs text-slate-600 pl-6 leading-relaxed">
                            {req.detail}
                          </p>

                          {req.sourceQuote && (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveMsgId(req.sourceMessageId);
                                setActiveQuote(req.sourceQuote);
                              }}
                              className="ml-6 w-[calc(100%-1.5rem)] text-left rounded-lg border border-slate-200 bg-slate-50 hover:bg-amber-50 hover:border-amber-300 px-3 py-2 cursor-pointer transition-colors"
                            >
                              <div className="flex items-center justify-between gap-2 text-[10px] font-semibold text-slate-600 mb-0.5">
                                <span className="inline-flex items-center gap-1">
                                  <Quote className="w-3 h-3" />
                                  Verbatim Source Quote
                                </span>
                                {req.quoteVerified && (
                                  <span className="inline-flex items-center gap-1 text-emerald-700">
                                    <ShieldCheck className="w-3 h-3" />
                                    Verified in source
                                  </span>
                                )}
                              </div>
                              <div className="text-xs italic text-slate-800">
                                &ldquo;{req.sourceQuote}&rdquo;
                              </div>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: FORKS & CLIENT LINK */}
          {tab === "forks" && (
            <div className="space-y-4">
              {/* Share Link Card */}
              <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-indigo-900">
                    Secure, Expiring Client Link (No Login Required · Mobile-First)
                  </div>
                  {project.shareToken ? (
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-indigo-700">
                      <code className="rounded bg-white border border-indigo-200 px-2 py-0.5 truncate max-w-[320px]">
                        {fullShareUrl}
                      </code>
                      <span className="text-[11px]">
                        Expires {formatShortDate(project.shareExpiresAt)}
                      </span>
                    </div>
                  ) : (
                    <div className="mt-0.5 text-xs text-indigo-700">
                      Generate a unique link so your client can tap options and see live price &amp; ETA updates.
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={handleGenerateShareLink}
                    className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                  >
                    {project.shareToken ? "Regenerate" : "Generate Link"}
                  </button>
                  {project.shareToken && (
                    <button
                      onClick={() =>
                        apiMutate(
                          "revoke",
                          `/api/projects/${project.id}/share`,
                          "DELETE",
                          undefined,
                          "Client link revoked."
                        )
                      }
                      className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                    >
                      Revoke
                    </button>
                  )}
                </div>
              </div>

              {/* Phase 1 / Phase 2 Budget & Deadline Split Suggestion */}
              {project.pricing.phaseSplitSuggestion && (
                <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider text-amber-900">
                        Budget &amp; Deadline Fit — Suggested Phase 1 / Phase 2 Split
                      </div>
                      <p className="text-xs text-amber-800 mt-0.5">
                        {project.pricing.phaseSplitSuggestion.reason}
                      </p>
                    </div>
                    <button
                      onClick={() =>
                        apiMutate(
                          "split",
                          `/api/projects/${project.id}/brief`,
                          "PATCH",
                          { action: "apply_phase_split" },
                          "Applied Phase-1 / Phase-2 split."
                        )
                      }
                      className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 cursor-pointer"
                    >
                      Apply Split
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="rounded-xl bg-white border border-amber-200 p-3 space-y-1">
                      <div className="font-bold text-emerald-800">
                        Phase 1 Launch —{" "}
                        {formatMoney(
                          project.pricing.phaseSplitSuggestion.phase1Cost,
                          project.pricing.currency
                        )}{" "}
                        ({project.pricing.phaseSplitSuggestion.phase1Days} days)
                      </div>
                      <ul className="list-disc pl-4 text-slate-600 space-y-0.5">
                        {project.pricing.phaseSplitSuggestion.phase1Items.map((it, i) => (
                          <li key={i}>{it}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-xl bg-white border border-amber-200 p-3 space-y-1">
                      <div className="font-bold text-indigo-800">
                        Phase 2 Post-Launch (Saves{" "}
                        {formatMoney(
                          project.pricing.phaseSplitSuggestion.savedCost,
                          project.pricing.currency
                        )}{" "}
                        &amp; {project.pricing.phaseSplitSuggestion.savedDays} days)
                      </div>
                      <ul className="list-disc pl-4 text-slate-600 space-y-0.5">
                        {project.pricing.phaseSplitSuggestion.phase2Items.map((it, i) => (
                          <li key={i}>{it}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {/* Forks Grid */}
              <div className="space-y-4">
                {project.visibleForks.map((fork) => (
                  <div
                    key={fork.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5 mb-1">
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                            {fork.source === "library" ? "Fork Library" : "Custom Generated"}
                          </span>
                          {fork.dependsOnForkKey && (
                            <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                              Revealed by: {fork.dependsOnForkKey.replace("_", " ")}
                            </span>
                          )}
                          {!fork.selectedOptionId && (
                            <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                              Unresolved
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm font-bold text-slate-900">{fork.title}</h3>
                        <p className="text-xs text-slate-500">{fork.question}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                      {fork.options.map((opt) => {
                        const selected = fork.selectedOptionId === opt.id;
                        const optCost = Math.round(opt.hours * project.pricing.hourlyRate);
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              apiMutate(
                                `fork_${fork.forkKey}`,
                                `/api/projects/${project.id}/forks`,
                                "PATCH",
                                { forkKey: fork.forkKey, optionId: selected ? null : opt.id }
                              )
                            }
                            className={`text-left rounded-xl border p-3 flex flex-col gap-2 transition-all cursor-pointer ${
                              selected
                                ? "border-indigo-600 bg-indigo-50/40 ring-2 ring-indigo-200"
                                : "border-slate-200 hover:border-indigo-300 bg-white"
                            }`}
                          >
                            <ForkMockup option={opt} />
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-xs font-bold text-slate-900">
                                {opt.label}
                              </span>
                              {!opt.isUnsure && !opt.isCustom && (
                                <span className="text-[11px] font-bold text-indigo-700 shrink-0">
                                  +{formatMoney(optCost, project.pricing.currency)}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-600 leading-snug">
                              {opt.plainDescription}
                            </p>
                            {!opt.isUnsure && !opt.isCustom && (
                              <div className="text-[10px] font-medium text-slate-500 mt-auto">
                                Effort: {opt.hours}h · Phase {opt.phase}
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: BRIEF, FINANCIALS, DELIVERABLES ("Done when") & CLIENT ASSETS */}
          {tab === "brief" && (
            <div className="space-y-5">
              <BriefFinancialsPanel
                project={project}
                busy={busy}
                onSaveFinancials={async (payload: {
                  contingencyPct: number;
                  discountPct: number;
                  taxPct: number;
                  milestonePreset: MilestonePreset;
                }) => {
                  await apiMutate(
                    "save_fin",
                    `/api/projects/${project.id}`,
                    "PATCH",
                    payload,
                    "Quote buffer, tax & milestone schedule saved."
                  );
                }}
              />

              {/* Editable Brief Settings */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                <h3 className="text-sm font-bold text-slate-900">Editable Brief Summary</h3>
                <textarea
                  rows={2}
                  value={briefSummaryDraft}
                  onChange={(e) => setBriefSummaryDraft(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Target Deadline (e.g., &ldquo;before Pongal&rdquo;)
                    </label>
                    <input
                      value={deadlineDraft}
                      onChange={(e) => setDeadlineDraft(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Client Stated Budget ({project.currency})
                    </label>
                    <input
                      type="number"
                      value={budgetDraft}
                      onChange={(e) => setBudgetDraft(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                    />
                  </div>
                </div>
                <textarea
                  rows={2}
                  value={briefNotesDraft}
                  onChange={(e) => setBriefNotesDraft(e.target.value)}
                  placeholder="Developer notes / key assumptions..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                />
                <div className="flex justify-end">
                  <button
                    onClick={() =>
                      apiMutate(
                        "save_brief",
                        `/api/projects/${project.id}`,
                        "PATCH",
                        {
                          briefSummary: briefSummaryDraft,
                          briefNotes: briefNotesDraft,
                          targetDeadlineText: deadlineDraft || null,
                          statedBudget: budgetDraft ? Number(budgetDraft) : null,
                        },
                        "Brief details updated & dates recalculated."
                      )
                    }
                    className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                  >
                    Save Brief Settings
                  </button>
                </div>
              </div>

              {/* Deliverables with testable "Done when" + Responsible */}
              <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70">
                  <h3 className="text-sm font-bold text-slate-900">
                    Deliverables Checklist ({project.deliverables.length})
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Every deliverable includes a testable &ldquo;Done when&rdquo; line and responsible owner.
                  </p>
                </div>
                <div className="divide-y divide-slate-100">
                  {project.deliverables.map((d) => (
                    <div key={d.id} className="p-3.5 flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={d.checked}
                        onChange={(e) =>
                          apiMutate("del_t", `/api/projects/${project.id}/brief`, "PATCH", {
                            action: "toggle_deliverable",
                            deliverableId: d.id,
                            checked: e.target.checked,
                          })
                        }
                        aria-label={`Mark ${d.title} done`}
                        className="mt-1 cursor-pointer"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`text-xs font-bold ${d.checked ? "line-through text-slate-400" : "text-slate-900"}`}>
                            {d.title}
                          </span>
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                            Phase {d.phase}
                          </span>
                          <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold capitalize text-indigo-700">
                            Owner: {d.responsible}
                          </span>
                          {d.estimatedHours > 0 && (
                            <span className="text-[10px] text-slate-500">
                              {d.estimatedHours}h
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-emerald-800 bg-emerald-50/70 border border-emerald-100 rounded-md px-2.5 py-1">
                          <strong>Done when:</strong> {d.doneWhen}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Add custom deliverable */}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!newDel.title || !newDel.doneWhen) return;
                    const res = await apiMutate(
                      "add_del",
                      `/api/projects/${project.id}/brief`,
                      "PATCH",
                      {
                        action: "add_deliverable",
                        title: newDel.title,
                        description: "Added during brief editing.",
                        doneWhen: newDel.doneWhen,
                        responsible: newDel.responsible,
                        phase: newDel.phase,
                        estimatedHours: Number(newDel.estimatedHours) || 2,
                      },
                      "Deliverable added."
                    );
                    if (res) {
                      setNewDel({ title: "", doneWhen: "", responsible: "developer", phase: 1, estimatedHours: 4 });
                    }
                  }}
                  className="p-3.5 border-t border-slate-200 bg-slate-50/50 grid grid-cols-1 sm:grid-cols-12 gap-2"
                >
                  <input
                    required
                    value={newDel.title}
                    onChange={(e) => setNewDel({ ...newDel, title: e.target.value })}
                    placeholder="New deliverable title"
                    className="sm:col-span-3 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    required
                    value={newDel.doneWhen}
                    onChange={(e) => setNewDel({ ...newDel, doneWhen: e.target.value })}
                    placeholder="Testable Done when..."
                    className="sm:col-span-4 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <select
                    value={newDel.responsible}
                    onChange={(e) =>
                      setNewDel({
                        ...newDel,
                        responsible: e.target.value as "developer" | "client" | "shared",
                      })
                    }
                    className="sm:col-span-2 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                  >
                    <option value="developer">Developer</option>
                    <option value="client">Client</option>
                    <option value="shared">Shared</option>
                  </select>
                  <select
                    value={newDel.phase}
                    onChange={(e) =>
                      setNewDel({ ...newDel, phase: Number(e.target.value) as 1 | 2 })
                    }
                    className="sm:col-span-1 rounded-lg border border-slate-200 bg-white px-1.5 py-1.5 text-xs"
                  >
                    <option value={1}>P1</option>
                    <option value={2}>P2</option>
                  </select>
                  <button
                    type="submit"
                    className="sm:col-span-2 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                  >
                    + Add
                  </button>
                </form>
              </div>

              {/* Client-Supplied Content & Access Checklist */}
              <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70">
                  <h3 className="text-sm font-bold text-slate-900">
                    Content &amp; Access Client Must Supply ({project.clientAssets.length})
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Due dates calculated backward from estimated delivery so launches stay on schedule.
                  </p>
                </div>
                <div className="divide-y divide-slate-100">
                  {project.clientAssets.map((asset) => (
                    <div key={asset.id} className="p-3.5 flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <input
                          type="checkbox"
                          checked={asset.received}
                          onChange={(e) =>
                            apiMutate("asset_t", `/api/projects/${project.id}/brief`, "PATCH", {
                              action: "toggle_asset",
                              assetId: asset.id,
                              received: e.target.checked,
                            })
                          }
                          aria-label={`Mark ${asset.title} received`}
                          className="mt-1 cursor-pointer"
                        />
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`text-xs font-bold ${asset.received ? "line-through text-slate-400" : "text-slate-900"}`}>
                              {asset.title}
                            </span>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium uppercase text-slate-600">
                              {asset.assetType}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600 mt-0.5">{asset.description}</p>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-200 px-2 py-1 text-[10px] font-semibold text-amber-800 shrink-0">
                        <CalendarClock className="w-3 h-3" />
                        Due {formatShortDate(asset.dueDate)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: READINESS & CONFLICTS */}
          {tab === "conflicts" && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
                <h3 className="text-sm font-bold text-slate-900">
                  Blocking Items ({project.readiness.blockers.length})
                </h3>
                {project.readiness.blockers.length === 0 ? (
                  <p className="text-xs text-emerald-700 font-medium">
                    No blockers left — this brief is ready for final approval!
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {project.readiness.blockers.map((b) => (
                      <li
                        key={b.id}
                        className="rounded-xl border border-rose-200 bg-rose-50/60 px-3.5 py-2.5 text-xs"
                      >
                        <div className="font-bold text-rose-900">{b.title}</div>
                        <div className="text-rose-800 mt-0.5">{b.detail}</div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
                <h3 className="text-sm font-bold text-slate-900">
                  Detected Conflicts &amp; Contradictions ({project.conflicts.length})
                </h3>
                {project.conflicts.length === 0 ? (
                  <p className="text-xs text-slate-500">No contradictory messages or choice clashes detected.</p>
                ) : (
                  <div className="space-y-2">
                    {project.conflicts.map((c) => (
                      <div
                        key={c.id}
                        className={`rounded-xl border p-3.5 flex items-start justify-between gap-3 ${
                          c.resolved
                            ? "border-slate-200 bg-slate-50 opacity-70"
                            : "border-amber-200 bg-amber-50/50"
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-900">{c.title}</span>
                            <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold uppercase text-rose-700">
                              {c.severity}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 mt-1">{c.explanation}</p>
                        </div>
                        {!c.id.startsWith("dyn_conf_") && (
                          <button
                            onClick={() =>
                              apiMutate("res_c", `/api/projects/${project.id}/brief`, "PATCH", {
                                action: "resolve_conflict",
                                conflictId: c.id,
                                resolved: !c.resolved,
                              })
                            }
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold cursor-pointer shrink-0"
                          >
                            {c.resolved ? "Reopen" : "Mark Resolved"}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: SCOPE GUARD */}
          {tab === "scope" && (
            <div className="space-y-4">
              <form
                onSubmit={handleCheckScope}
                className="rounded-2xl border border-indigo-200 bg-white p-4 space-y-3"
              >
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Scope Guard — Check a New Client Request
                  </h3>
                  <p className="text-xs text-slate-500">
                    Paste a new message to classify it as <strong>Included</strong>,{" "}
                    <strong>Changed</strong>, or <strong>New</strong> with code-calculated cost &amp; time impact.
                  </p>
                </div>
                <textarea
                  rows={3}
                  required
                  value={scopeMsg}
                  onChange={(e) => setScopeMsg(e.target.value)}
                  placeholder="Example: Can we also add a loyalty points program and a custom cake 3D builder?"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                <div className="flex flex-wrap justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setScopeMsg("Can you also add a loyalty points program and promo coupon codes?")
                      }
                      className="rounded-md bg-slate-100 px-2 py-1 text-[11px] text-slate-700 hover:bg-slate-200 cursor-pointer"
                    >
                      Try New Feature
                    </button>
                    <button
                      type="button"
                      onClick={() => setScopeMsg("Quick typo fix on our bakery store hours.")}
                      className="rounded-md bg-slate-100 px-2 py-1 text-[11px] text-slate-700 hover:bg-slate-200 cursor-pointer"
                    >
                      Try Included Fix
                    </button>
                  </div>
                  <button
                    type="submit"
                    disabled={busy === "scope"}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                  >
                    {busy === "scope" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    Evaluate Scope Impact
                  </button>
                </div>
              </form>

              <div className="space-y-2.5">
                {project.scopeChanges.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
                    No change requests checked yet.
                  </div>
                ) : (
                  project.scopeChanges.map((sc) => (
                    <div
                      key={sc.id}
                      className="rounded-xl border border-slate-200 bg-white p-4 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                              sc.classification === "included"
                                ? "bg-emerald-100 text-emerald-800"
                                : sc.classification === "changed"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-rose-100 text-rose-800"
                            }`}
                          >
                            {sc.classification}
                          </span>
                          <span className="text-xs font-bold text-slate-900">{sc.title}</span>
                        </div>
                        <span className="text-xs font-bold text-indigo-700">
                          {sc.costImpact === 0
                            ? "No extra cost"
                            : `+${formatMoney(sc.costImpact, project.currency)} (+${sc.hoursImpact}h / +${sc.daysImpact}d)`}
                        </span>
                      </div>
                      <p className="text-xs italic text-slate-600">&ldquo;{sc.rawMessage}&rdquo;</p>
                      <p className="text-xs text-slate-700">{sc.rationale}</p>
                      <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                        <span className="text-[11px] font-semibold uppercase text-slate-500">
                          Status: {sc.status}
                        </span>
                        <div className="flex gap-1.5">
                          <button
                            onClick={() =>
                              apiMutate("dec_sc", `/api/projects/${project.id}/scope-guard`, "PATCH", {
                                changeRequestId: sc.id,
                                status: "approved",
                              })
                            }
                            className="rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                          >
                            Approve CR
                          </button>
                          <button
                            onClick={() =>
                              apiMutate("dec_sc", `/api/projects/${project.id}/scope-guard`, "PATCH", {
                                changeRequestId: sc.id,
                                status: "declined",
                              })
                            }
                            className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 cursor-pointer"
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 6: LOCKED VERSIONS, DIFFS & ACTIVITY TIMELINE */}
          {tab === "versions" && (
            <VersionsAndActivityPanel
              project={project}
              busy={busy}
              onCreateSnapshot={async (label) => {
                await apiMutate(
                  "snapshot",
                  `/api/projects/${project.id}/snapshot`,
                  "POST",
                  { label: label || undefined },
                  "Checkpoint snapshot saved."
                );
              }}
            />
          )}

          {/* TAB 7: VERCEL AI SDK SCOPE AGENT */}
          {tab === "agent" && (
            <ScopeAgentPanel
              projectId={project.id}
              onProjectMutated={async () => {
                const res = await fetch(`/api/projects/${project.id}`);
                if (res.ok) {
                  const data = await res.json();
                  if (data.project) setProject(data.project);
                }
              }}
            />
          )}
        </section>
      </main>

      {showFollowUp && (
        <FollowUpModal
          project={project}
          onClose={() => setShowFollowUp(false)}
          onLogged={async (channel, tone) => {
            await apiMutate("followup", `/api/projects/${project.id}/brief`, "PATCH", {
              action: "log_followup_sent",
              channel,
              tone,
            });
          }}
        />
      )}

      {/* Clean Print-Only PDF Brief */}
      <article className="print-only max-w-4xl mx-auto p-6 space-y-5 text-slate-900">
        <div className="border-b-2 border-slate-900 pb-3">
          <div className="text-xs font-bold uppercase tracking-widest text-indigo-700">
            BriefLens Project Brief &amp; Deliverables Agreement
          </div>
          <h1 className="text-2xl font-bold mt-1">{project.title}</h1>
          <p className="text-xs text-slate-600 mt-1">
            Client: {project.clientName || "—"} · Grand Total Quote:{" "}
            <strong>{formatMoney(project.pricing.grandTotalCost, project.currency)}</strong> (
            {project.pricing.totalHours}h
            {project.pricing.contingencyPct > 0 ? ` · ${project.pricing.contingencyPct}% buffer` : ""}
            {project.pricing.taxPct > 0 ? ` · ${project.pricing.taxPct}% tax` : ""}) · Estimated Delivery:{" "}
            <strong>{formatShortDate(project.pricing.estimatedDeliveryDate)}</strong>
          </p>
        </div>

        <section>
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">Summary</h2>
          <p className="text-sm">{project.briefSummary}</p>
        </section>

        <section>
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
            Payment Milestones
          </h2>
          <table className="w-full text-xs border-collapse border border-slate-300">
            <thead>
              <tr className="bg-slate-100 text-left">
                <th className="border border-slate-300 p-2">Milestone</th>
                <th className="border border-slate-300 p-2">Due When</th>
                <th className="border border-slate-300 p-2">Target Date</th>
                <th className="border border-slate-300 p-2 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {project.milestones.map((m) => (
                <tr key={m.id}>
                  <td className="border border-slate-300 p-2 font-semibold">
                    {m.label} ({m.percentage}%)
                  </td>
                  <td className="border border-slate-300 p-2">{m.dueWhen}</td>
                  <td className="border border-slate-300 p-2">{formatShortDate(m.dueDate)}</td>
                  <td className="border border-slate-300 p-2 text-right font-semibold">
                    {formatMoney(m.amount, project.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section>
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
            Deliverables (&ldquo;Done When&rdquo; Acceptance)
          </h2>
          <table className="w-full text-xs border-collapse border border-slate-300">
            <thead>
              <tr className="bg-slate-100 text-left">
                <th className="border border-slate-300 p-2">Deliverable</th>
                <th className="border border-slate-300 p-2">Done When</th>
                <th className="border border-slate-300 p-2">Owner</th>
                <th className="border border-slate-300 p-2">Phase</th>
              </tr>
            </thead>
            <tbody>
              {project.deliverables.map((d) => (
                <tr key={d.id}>
                  <td className="border border-slate-300 p-2 font-semibold">{d.title}</td>
                  <td className="border border-slate-300 p-2">{d.doneWhen}</td>
                  <td className="border border-slate-300 p-2 capitalize">{d.responsible}</td>
                  <td className="border border-slate-300 p-2">P{d.phase}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section>
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
            Client-Supplied Content &amp; Access
          </h2>
          <ul className="list-disc pl-5 text-xs space-y-1">
            {project.clientAssets.map((a) => (
              <li key={a.id}>
                <strong>{a.title}</strong> (Due {formatShortDate(a.dueDate)}) — {a.description}
              </li>
            ))}
          </ul>
        </section>

        {project.briefVersions[0] && (
          <section className="border-t border-slate-300 pt-3 text-xs">
            <strong>Approved Snapshot:</strong> {project.briefVersions[0].label} by{" "}
            {project.briefVersions[0].approvedBy} on{" "}
            {new Date(project.briefVersions[0].approvedAt || "").toLocaleString()} (Hash:{" "}
            <code>{project.briefVersions[0].fingerprint}</code>)
          </section>
        )}
      </article>
    </div>
  );
}
