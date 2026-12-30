"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Copy,
  Cpu,
  Database,
  ExternalLink,
  FileUp,
  Layers,
  Loader2,
  LogOut,
  Plus,
  Search,
  Settings,
  Sparkles,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import { HydratedProject, MilestonePreset, PublicUser } from "@/lib/domain";
import { MILESTONE_PRESET_LABELS, PROJECT_TEMPLATES } from "@/lib/future-utils";
import { formatMoney, formatShortDate } from "@/lib/pricing";

const WEEK_DAYS = [
  { day: 1, label: "Mon" },
  { day: 2, label: "Tue" },
  { day: 3, label: "Wed" },
  { day: 4, label: "Thu" },
  { day: 5, label: "Fri" },
  { day: 6, label: "Sat" },
  { day: 0, label: "Sun" },
];

interface DashboardClientProps {
  initialUser: PublicUser;
  initialProjects: HydratedProject[];
  storageMode: "postgres" | "local_json";
  llmMode: "gemini" | "mock";
}

export function DashboardClient({
  initialUser,
  initialProjects,
  storageMode,
  llmMode,
}: DashboardClientProps) {
  const router = useRouter();
  const [user, setUser] = useState<PublicUser>(initialUser);
  const [projects, setProjects] = useState<HydratedProject[]>(initialProjects);

  const [showNew, setShowNew] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [rawText, setRawText] = useState("");
  const [title, setTitle] = useState("");
  const [clientName, setClientName] = useState("");
  const [statedBudget, setStatedBudget] = useState("");
  const [channelHint, setChannelHint] = useState<"auto" | "whatsapp" | "email" | "paste">("auto");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  // Portfolio search / filter / sort
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"updated" | "cost" | "readiness" | "deadline">("updated");
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);

  // Settings state
  const [hourlyRate, setHourlyRate] = useState(String(initialUser.hourlyRate));
  const [hoursPerDay, setHoursPerDay] = useState(String(initialUser.hoursPerDay));
  const [currency, setCurrency] = useState(initialUser.currency);
  const [workDays, setWorkDays] = useState<number[]>(initialUser.workDays || [1, 2, 3, 4, 5]);
  const [availableFrom, setAvailableFrom] = useState(
    (initialUser.availableFrom || new Date().toISOString()).slice(0, 10)
  );
  const [defaultTaxPct, setDefaultTaxPct] = useState(String(initialUser.defaultTaxPct ?? 0));
  const [defaultContingencyPct, setDefaultContingencyPct] = useState(
    String(initialUser.defaultContingencyPct ?? 0)
  );
  const [defaultMilestonePreset, setDefaultMilestonePreset] = useState<MilestonePreset>(
    initialUser.defaultMilestonePreset || "40_30_30"
  );
  const [whatsappNumber, setWhatsappNumber] = useState(initialUser.whatsappNumber || "");
  const [savingSettings, setSavingSettings] = useState(false);

  const portfolioStats = useMemo(() => {
    const pipeline = projects.reduce((sum, p) => sum + p.pricing.grandTotalCost, 0);
    const approvedVal = projects
      .filter((p) => p.status === "approved" || p.status === "in_progress")
      .reduce((sum, p) => sum + p.pricing.grandTotalCost, 0);
    const avgReadiness =
      projects.length === 0
        ? 0
        : Math.round(projects.reduce((s, p) => s + p.readiness.score, 0) / projects.length);
    const awaiting = projects.filter((p) => p.status === "awaiting_client").length;
    const openBlockers = projects.reduce((s, p) => s + p.readiness.blockers.length, 0);
    return { pipeline, approvedVal, avgReadiness, awaiting, openBlockers };
  }, [projects]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects
      .filter((p) => {
        if (statusFilter !== "all" && p.status !== statusFilter) return false;
        if (!q) return true;
        return (
          p.title.toLowerCase().includes(q) ||
          (p.clientName || "").toLowerCase().includes(q) ||
          p.briefSummary.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === "cost") return b.pricing.grandTotalCost - a.pricing.grandTotalCost;
        if (sortBy === "readiness") return b.readiness.score - a.readiness.score;
        if (sortBy === "deadline") {
          const da = a.targetDeadlineDate ? new Date(a.targetDeadlineDate).getTime() : Infinity;
          const db = b.targetDeadlineDate ? new Date(b.targetDeadlineDate).getTime() : Infinity;
          return da - db;
        }
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }, [projects, searchQuery, statusFilter, sortBy]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setRawText(text);
    if (file.name.toLowerCase().endsWith(".eml")) setChannelHint("email");
    else if (file.name.toLowerCase().endsWith(".txt")) setChannelHint("whatsapp");
    if (!title) setTitle(file.name.replace(/\.(txt|eml|md)$/i, ""));
    e.target.value = "";
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawText,
          channelHint,
          title: title.trim() || undefined,
          clientName: clientName.trim() || undefined,
          statedBudget: statedBudget ? Number(statedBudget) : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Failed to analyze request.");
      router.push(`/projects/${data.project.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create project.");
      setCreating(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/projects/${id}`, { method: "DELETE" });
    if (res.ok) {
      setProjects((prev) => prev.filter((p) => p.id !== id));
    }
  };

  const handleDuplicate = async (id: string) => {
    setDuplicatingId(id);
    try {
      const res = await fetch(`/api/projects/${id}/duplicate`, { method: "POST" });
      const data = await res.json();
      if (res.ok && data.project) {
        setProjects((prev) => [data.project, ...prev]);
      }
    } finally {
      setDuplicatingId(null);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currency,
          hourlyRate: Number(hourlyRate),
          hoursPerDay: Number(hoursPerDay),
          workDays: workDays.length > 0 ? workDays : [1, 2, 3, 4, 5],
          availableFrom: new Date(`${availableFrom}T09:00:00.000Z`).toISOString(),
          defaultTaxPct: Number(defaultTaxPct) || 0,
          defaultContingencyPct: Number(defaultContingencyPct) || 0,
          defaultMilestonePreset,
          whatsappNumber: whatsappNumber.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.user) {
        setUser(data.user);
        setShowSettings(false);
        // Refresh project estimates computed with updated rates
        const pRes = await fetch("/api/projects");
        if (pRes.ok) {
          const pData = await pRes.json();
          setProjects(pData.projects || []);
        }
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <div className="text-base font-bold text-slate-900 leading-none">
                BriefLens
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {user.name} · {formatMoney(user.hourlyRate, user.currency)}/hr · {user.hoursPerDay}h/day
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden md:inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600">
              <Database className="w-3 h-3 text-emerald-600" />
              {storageMode === "postgres" ? "PostgreSQL" : "Local Store (Postgres-ready)"}
            </span>
            <span className="hidden md:inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600">
              <Cpu className="w-3 h-3 text-indigo-600" />
              {llmMode === "gemini" ? "Gemini API" : "Mock LLM Provider"}
            </span>
            <button
              onClick={() => setShowSettings(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              aria-label="Developer rate and availability settings"
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Rates</span>
            </button>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              aria-label="Sign out"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Top Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Client Projects
            </h1>
            <p className="text-sm text-slate-600">
              Extract verified requirements, send visual fork links, and lock approved briefs.
            </p>
          </div>
          <button
            onClick={() => {
              setShowNew(true);
              setError(null);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New Client Request
          </button>
        </div>

        {/* Portfolio Analytics KPI Strip */}
        {projects.length > 0 && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-500">
                <span>Total Pipeline Value</span>
                <TrendingUp className="w-3.5 h-3.5 text-indigo-500" />
              </div>
              <div className="mt-1 text-xl font-bold text-slate-900">
                {formatMoney(portfolioStats.pipeline, user.currency)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {projects.length} project{projects.length === 1 ? "" : "s"} scoped
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="text-[11px] font-medium text-slate-500">Approved &amp; Locked</div>
              <div className="mt-1 text-xl font-bold text-emerald-700">
                {formatMoney(portfolioStats.approvedVal, user.currency)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {portfolioStats.awaiting} awaiting client link
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="text-[11px] font-medium text-slate-500">Avg. Scope Readiness</div>
              <div className="mt-1 text-xl font-bold text-indigo-700">
                {portfolioStats.avgReadiness}%
              </div>
              <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-indigo-600 transition-all"
                  style={{ width: `${portfolioStats.avgReadiness}%` }}
                />
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="text-[11px] font-medium text-slate-500">Open Blockers</div>
              <div
                className={`mt-1 text-xl font-bold ${
                  portfolioStats.openBlockers > 0 ? "text-amber-600" : "text-emerald-600"
                }`}
              >
                {portfolioStats.openBlockers}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Across all active briefs
              </div>
            </div>
          </div>
        )}

        {/* Search, Filter & Sort Toolbar */}
        {projects.length > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search projects or clients..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap gap-1">
                {[
                  { id: "all", label: "All" },
                  { id: "draft", label: "Draft" },
                  { id: "awaiting_client", label: "Awaiting" },
                  { id: "approved", label: "Approved" },
                  { id: "in_progress", label: "In Progress" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStatusFilter(opt.id)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer transition-colors ${
                      statusFilter === opt.id
                        ? "bg-slate-900 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <select
                aria-label="Sort projects"
                value={sortBy}
                onChange={(e) =>
                  setSortBy(e.target.value as "updated" | "cost" | "readiness" | "deadline")
                }
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700"
              >
                <option value="updated">Sort: Recent</option>
                <option value="cost">Sort: Highest Quote</option>
                <option value="readiness">Sort: Readiness</option>
                <option value="deadline">Sort: Deadline</option>
              </select>
            </div>
          </div>
        )}

        {/* Projects Grid */}
        {projects.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-3">
            <h2 className="text-base font-semibold text-slate-900">No projects yet</h2>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              Paste a WhatsApp chat, upload an `.eml` file, or try one of the industry templates.
            </p>
            <button
              onClick={() => setShowNew(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              Analyze First Request
            </button>
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-2">
            <h2 className="text-sm font-semibold text-slate-900">No matching projects</h2>
            <p className="text-xs text-slate-500">Try clearing your search or status filter.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredProjects.map((p) => {
              const highConflicts = p.conflicts.filter(
                (c) => !c.resolved && c.severity === "high"
              ).length;
              return (
                <article
                  key={p.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs hover:border-indigo-300 hover:shadow-md transition-all flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                              p.status === "approved"
                                ? "bg-emerald-100 text-emerald-800"
                                : p.status === "awaiting_client"
                                ? "bg-indigo-100 text-indigo-800"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {p.status.replace("_", " ")}
                          </span>
                          {highConflicts > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                              <AlertTriangle className="w-3 h-3" />
                              {highConflicts} conflict{highConflicts === 1 ? "" : "s"}
                            </span>
                          )}
                          {p.status === "approved" && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Locked v{p.briefVersions[0]?.versionNumber || 1}
                            </span>
                          )}
                        </div>
                        <Link
                          href={`/projects/${p.id}`}
                          className="text-base font-bold text-slate-900 hover:text-indigo-700 transition-colors"
                        >
                          {p.title}
                        </Link>
                        {p.clientName && (
                          <div className="text-xs text-slate-500">{p.clientName}</div>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => handleDuplicate(p.id)}
                          disabled={duplicatingId === p.id}
                          className="p-1.5 text-slate-400 hover:text-indigo-600 rounded-lg hover:bg-indigo-50 cursor-pointer"
                          title="Duplicate project as template"
                          aria-label={`Duplicate ${p.title}`}
                        >
                          {duplicatingId === p.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          onClick={() => handleDelete(p.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 cursor-pointer"
                          aria-label={`Delete ${p.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      {p.briefSummary}
                    </p>

                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <div className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2">
                        <div className="text-[10px] font-medium text-slate-500">Readiness</div>
                        <div className="text-sm font-bold text-slate-900">
                          {p.readiness.score}%
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2">
                        <div className="text-[10px] font-medium text-slate-500">Live Quote</div>
                        <div className="text-sm font-bold text-indigo-700">
                          {formatMoney(p.pricing.grandTotalCost, p.pricing.currency)}
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2">
                        <div className="text-[10px] font-medium text-slate-500">Target / ETA</div>
                        <div className="text-xs font-bold text-slate-800 truncate mt-0.5">
                          {p.targetDeadlineText || formatShortDate(p.pricing.estimatedDeliveryDate)}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                    <div className="text-[11px] text-slate-500">
                      {p.readiness.counts.unresolvedForks} unresolved fork
                      {p.readiness.counts.unresolvedForks === 1 ? "" : "s"} ·{" "}
                      {p.requirements.length} requirements
                    </div>
                    <div className="flex items-center gap-2">
                      {p.shareToken && (
                        <Link
                          href={`/c/${p.shareToken}`}
                          target="_blank"
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                        >
                          Client Link
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      )}
                      <Link
                        href={`/projects/${p.id}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800"
                      >
                        Open
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* New Client Request Modal */}
      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Analyze New Client Request
                </h2>
                <p className="text-xs text-slate-500">
                  Paste text or upload a WhatsApp `.txt` export or `.eml` email. PII is masked before any LLM call.
                </p>
              </div>
              <button
                onClick={() => setShowNew(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-5 space-y-4 overflow-y-auto">
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Quick-Start Templates
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {PROJECT_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        setRawText(tpl.rawText);
                        setTitle(tpl.title);
                        setClientName(tpl.clientName);
                        setStatedBudget(tpl.budget);
                        setChannelHint(tpl.channelHint);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:border-indigo-300 hover:bg-indigo-50/60 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3 text-indigo-600" />
                      {tpl.label}
                      <span className="rounded bg-white border border-slate-200 px-1 py-0.2 text-[9px] text-slate-500">
                        {tpl.badge}
                      </span>
                    </button>
                  ))}
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".txt,.eml,.md"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <FileUp className="w-3.5 h-3.5" />
                    Upload .txt / .eml
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Project title (optional)"
                  className="rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Client name (optional)"
                  className="rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  min={1000}
                  value={statedBudget}
                  onChange={(e) => setStatedBudget(e.target.value)}
                  placeholder={`Budget (${user.currency}) optional`}
                  className="rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="new-req-text"
                    className="text-xs font-semibold text-slate-700"
                  >
                    Client message / exported chat
                  </label>
                  <select
                    value={channelHint}
                    onChange={(e) =>
                      setChannelHint(e.target.value as "auto" | "whatsapp" | "email" | "paste")
                    }
                    className="text-[11px] border border-slate-200 rounded-md px-2 py-0.5 bg-white text-slate-600"
                  >
                    <option value="auto">Auto-detect format</option>
                    <option value="whatsapp">WhatsApp .txt</option>
                    <option value="email">Email .eml</option>
                    <option value="paste">Plain text</option>
                  </select>
                </div>
                <textarea
                  id="new-req-text"
                  rows={7}
                  required
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder="Paste the client's WhatsApp, email, or brief message..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 text-sm leading-relaxed focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
                >
                  {error}
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNew(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating || rawText.trim().length < 8}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                >
                  {creating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Extracting &amp; Building Forks…
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      Analyze &amp; Open Workspace
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Developer Rates & Availability Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSaveSettings}
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-2xl max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Developer Rates, Availability &amp; Defaults
              </h2>
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              All project quotes, milestones, and delivery dates are calculated deterministically from these settings — the LLM never invents numbers.
            </p>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Currency
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Hourly Rate
                </label>
                <input
                  type="number"
                  min={100}
                  value={hourlyRate}
                  onChange={(e) => setHourlyRate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Hours / Day
                </label>
                <input
                  type="number"
                  min={1}
                  max={14}
                  value={hoursPerDay}
                  onChange={(e) => setHoursPerDay(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Working Days
              </label>
              <div className="flex flex-wrap gap-1.5">
                {WEEK_DAYS.map((wd) => {
                  const active = workDays.includes(wd.day);
                  return (
                    <button
                      key={wd.day}
                      type="button"
                      onClick={() =>
                        setWorkDays((prev) =>
                          prev.includes(wd.day)
                            ? prev.length > 1
                              ? prev.filter((d) => d !== wd.day)
                              : prev
                            : [...prev, wd.day]
                        )
                      }
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold border cursor-pointer ${
                        active
                          ? "bg-indigo-600 text-white border-indigo-600"
                          : "bg-slate-50 text-slate-600 border-slate-200"
                      }`}
                    >
                      {wd.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Earliest Available Start
                </label>
                <input
                  type="date"
                  value={availableFrom}
                  onChange={(e) => setAvailableFrom(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  WhatsApp # (Client Quick-Ask)
                </label>
                <input
                  type="text"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  placeholder="919876543210"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Default Contingency Buffer (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={defaultContingencyPct}
                  onChange={(e) => setDefaultContingencyPct(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Default Tax / GST (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={35}
                  value={defaultTaxPct}
                  onChange={(e) => setDefaultTaxPct(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Default Payment Milestone Split
              </label>
              <select
                value={defaultMilestonePreset}
                onChange={(e) => setDefaultMilestonePreset(e.target.value as MilestonePreset)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                {(Object.keys(MILESTONE_PRESET_LABELS) as MilestonePreset[]).map((k) => (
                  <option key={k} value={k}>
                    {MILESTONE_PRESET_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingSettings}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
              >
                {savingSettings ? "Saving…" : "Save Defaults"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
