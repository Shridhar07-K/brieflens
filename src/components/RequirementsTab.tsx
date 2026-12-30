"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  CircleHelp,
  Plus,
  Quote,
  Search,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { CATEGORY_LABEL_MAP, CATEGORY_META } from "@/lib/rubrics";
import {
  RequirementCategory,
  RequirementItem,
  RequirementStatus,
} from "@/lib/types";

interface RequirementsTabProps {
  requirements: RequirementItem[];
  activeRequirementId?: string;
  onHighlightEvidence: (req: RequirementItem) => void;
  onUpdateStatus: (id: string, status: RequirementStatus) => void;
  onAddRequirement: (item: {
    category: RequirementCategory;
    title: string;
    status: RequirementStatus;
    detail: string;
  }) => void;
  onDeleteRequirement: (id: string) => void;
}

const STATUS_META: Record<
  RequirementStatus,
  {
    label: string;
    pillClass: string;
    borderClass: string;
    icon: React.ReactNode;
  }
> = {
  confirmed: {
    label: "Confirmed",
    pillClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    borderClass: "border-l-emerald-500",
    icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />,
  },
  unclear: {
    label: "Unclear",
    pillClass: "bg-amber-50 text-amber-800 border-amber-200",
    borderClass: "border-l-amber-500",
    icon: <CircleHelp className="w-3.5 h-3.5 text-amber-600" />,
  },
  missing: {
    label: "Missing",
    pillClass: "bg-rose-50 text-rose-700 border-rose-200",
    borderClass: "border-l-rose-500",
    icon: <AlertCircle className="w-3.5 h-3.5 text-rose-600" />,
  },
};

export function RequirementsTab({
  requirements,
  activeRequirementId,
  onHighlightEvidence,
  onUpdateStatus,
  onAddRequirement,
  onDeleteRequirement,
}: RequirementsTabProps) {
  const [statusFilter, setStatusFilter] = useState<"all" | RequirementStatus>("all");
  const [categoryFilter, setCategoryFilter] = useState<"all" | RequirementCategory>("all");
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);

  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState<RequirementCategory>("features");
  const [newStatus, setNewStatus] = useState<RequirementStatus>("confirmed");
  const [newDetail, setNewDetail] = useState("");

  const counts = useMemo(
    () => ({
      all: requirements.length,
      confirmed: requirements.filter((r) => r.status === "confirmed").length,
      unclear: requirements.filter((r) => r.status === "unclear").length,
      missing: requirements.filter((r) => r.status === "missing").length,
    }),
    [requirements]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requirements
      .filter((r) => (statusFilter === "all" ? true : r.status === statusFilter))
      .filter((r) => (categoryFilter === "all" ? true : r.category === categoryFilter))
      .filter((r) =>
        q
          ? r.title.toLowerCase().includes(q) ||
            r.detail.toLowerCase().includes(q) ||
            (r.evidenceQuote || "").toLowerCase().includes(q)
          : true
      )
      .sort((a, b) => {
        const order: Record<RequirementStatus, number> = {
          missing: 0,
          unclear: 1,
          confirmed: 2,
        };
        return order[a.status] - order[b.status];
      });
  }, [requirements, statusFilter, categoryFilter, search]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    onAddRequirement({
      category: newCategory,
      title: newTitle.trim(),
      status: newStatus,
      detail: newDetail.trim() || "Added manually during review.",
    });
    setNewTitle("");
    setNewDetail("");
    setShowAdd(false);
  };

  return (
    <div className="space-y-4">
      {/* Filter Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(["all", "missing", "unclear", "confirmed"] as const).map((key) => {
            const active = statusFilter === key;
            const label =
              key === "all"
                ? `All (${counts.all})`
                : `${STATUS_META[key].label} (${counts[key]})`;
            return (
              <button
                key={key}
                onClick={() => setStatusFilter(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer border ${
                  active
                    ? key === "missing"
                      ? "bg-rose-600 text-white border-rose-600"
                      : key === "unclear"
                      ? "bg-amber-500 text-white border-amber-500"
                      : key === "confirmed"
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-slate-900 text-white border-slate-900"
                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <button
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Requirement
        </button>
      </div>

      {/* Search + Category */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search requirements or quoted evidence..."
            className="w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) =>
            setCategoryFilter(e.target.value as "all" | RequirementCategory)
          }
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400"
        >
          <option value="all">All categories</option>
          {CATEGORY_META.map((c) => (
            <option key={c.key} value={c.key}>
              {c.label}
            </option>
          ))}
        </select>
      </div>

      {/* Manual Add Form */}
      {showAdd && (
        <form
          onSubmit={handleAdd}
          className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Requirement title (e.g., Dark mode toggle)"
              className="sm:col-span-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              required
            />
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as RequirementCategory)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
            >
              {CATEGORY_META.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
            <select
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value as RequirementStatus)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
            >
              <option value="confirmed">Confirmed</option>
              <option value="unclear">Unclear</option>
              <option value="missing">Missing</option>
            </select>
          </div>
          <input
            type="text"
            value={newDetail}
            onChange={(e) => setNewDetail(e.target.value)}
            placeholder="Brief detail or acceptance criteria..."
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3.5 py-1.5 rounded-lg bg-indigo-600 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
            >
              Save Requirement
            </button>
          </div>
        </form>
      )}

      {/* Requirement Cards */}
      <div className="space-y-2.5">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/50 p-8 text-center">
            <p className="text-sm font-medium text-slate-600">
              No requirements match the current filters.
            </p>
          </div>
        ) : (
          filtered.map((req) => {
            const meta = STATUS_META[req.status];
            const isHighlighted = activeRequirementId === req.id;

            return (
              <div
                key={req.id}
                className={`rounded-xl border border-slate-200 border-l-4 ${meta.borderClass} bg-white p-4 transition-all print-card ${
                  isHighlighted
                    ? "ring-2 ring-amber-300 shadow-sm"
                    : "hover:border-slate-300 hover:shadow-xs"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.pillClass}`}
                      >
                        {meta.icon}
                        {meta.label}
                      </span>
                      <span className="text-[11px] font-medium text-slate-500 bg-slate-100 rounded-md px-2 py-0.5">
                        {CATEGORY_LABEL_MAP[req.category]}
                      </span>
                      {req.isManualOverride && (
                        <span className="text-[10px] font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 rounded px-1.5 py-0.5">
                          Manual
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      {req.title}
                    </h3>
                  </div>

                  {/* Quick Inline Status Override */}
                  <div className="flex items-center gap-1.5 no-print shrink-0">
                    <select
                      aria-label={`Change status for ${req.title}`}
                      value={req.status}
                      onChange={(e) =>
                        onUpdateStatus(req.id, e.target.value as RequirementStatus)
                      }
                      className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
                    >
                      <option value="confirmed">Confirmed</option>
                      <option value="unclear">Unclear</option>
                      <option value="missing">Missing</option>
                    </select>
                    <button
                      onClick={() => onDeleteRequirement(req.id)}
                      className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors cursor-pointer"
                      title="Remove item"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <p className="mt-1.5 text-[13px] text-slate-600 leading-relaxed">
                  {req.detail}
                </p>

                {req.ambiguityReason && (
                  <div className="mt-2 rounded-lg bg-amber-50/80 border border-amber-200/80 px-3 py-2 text-xs text-amber-900">
                    <span className="font-semibold">Why unclear:</span>{" "}
                    {req.ambiguityReason}
                  </div>
                )}

                {req.evidenceQuote && (
                  <button
                    type="button"
                    onClick={() => onHighlightEvidence(req)}
                    className="mt-2.5 w-full text-left group rounded-lg bg-slate-50 hover:bg-amber-50 border border-slate-200 hover:border-amber-300 px-3 py-2 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 group-hover:text-amber-800">
                        <Quote className="w-3 h-3" />
                        Source Evidence ({req.messageId || "thread"})
                      </span>
                      {req.quoteVerified && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-1.5 py-0.5">
                          <ShieldCheck className="w-3 h-3" />
                          Verified Quote
                        </span>
                      )}
                    </div>
                    <p className="text-xs italic text-slate-700 line-clamp-2">
                      &ldquo;{req.evidenceQuote}&rdquo;
                    </p>
                  </button>
                )}

                {req.suggestedOptions && req.suggestedOptions.length > 0 && req.status !== "confirmed" && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-medium text-slate-500">
                      Typical options:
                    </span>
                    {req.suggestedOptions.map((opt) => (
                      <span
                        key={opt}
                        className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700"
                      >
                        {opt}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
