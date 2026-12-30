"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Layers,
  Loader2,
  Lock,
  MessageCircle,
  Printer,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import {
  BriefVersionEntity,
  ClientAssetEntity,
  ConflictEntity,
  DeliverableEntity,
  PaymentMilestone,
  PricingBreakdown,
  ProjectForkEntity,
  ReadinessSummary,
  ScopeChangeEntity,
} from "@/lib/domain";
import { formatMoney, formatShortDate } from "@/lib/pricing";
import { ForkMockup } from "./ForkMockup";

interface PublicClientProject {
  id: string;
  title: string;
  clientName?: string;
  developerName: string;
  status: string;
  shareExpiresAt?: string;
  briefSummary: string;
  targetDeadlineText?: string;
  targetDeadlineDate?: string;
  statedBudget?: number;
  currency: string;
  visibleForks: ProjectForkEntity[];
  deliverables: DeliverableEntity[];
  clientAssets: ClientAssetEntity[];
  milestones?: PaymentMilestone[];
  scopeChanges?: ScopeChangeEntity[];
  conflicts: ConflictEntity[];
  pricing: PricingBreakdown;
  readiness: ReadinessSummary;
  latestApprovedVersion: BriefVersionEntity | null;
  developerWhatsapp?: string;
}

export function ClientPortal({ token }: { token: string }) {
  const [project, setProject] = useState<PublicClientProject | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [customDrafts, setCustomDrafts] = useState<Record<string, string>>({});

  const [approvedBy, setApprovedBy] = useState("");
  const [approvedEmail, setApprovedEmail] = useState("");
  const [clientNote, setClientNote] = useState("");
  const [approving, setApproving] = useState(false);
  const [approveError, setApproveError] = useState<string | null>(null);
  const [approvedVersion, setApprovedVersion] = useState<BriefVersionEntity | null>(null);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/client/${token}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || "Link unavailable.");
        setProject(data.project);
        setApprovedVersion(data.project.latestApprovedVersion || null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load link."))
      .finally(() => setLoading(false));
  }, [token]);

  const chooseOption = async (
    forkKey: string,
    optionId: string | null,
    customAnswerText?: string
  ) => {
    setSavingKey(forkKey);
    try {
      const res = await fetch(`/api/client/${token}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ forkKey, optionId, customAnswerText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Could not save choice.");
      setProject(data.project);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update choice.");
    } finally {
      setSavingKey(null);
    }
  };

  const handleApprove = async (e: React.FormEvent) => {
    e.preventDefault();
    setApproving(true);
    setApproveError(null);
    try {
      const res = await fetch(`/api/client/${token}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approvedBy, approvedEmail, clientNote }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Could not approve brief.");
      setApprovedVersion(data.version);
    } catch (err) {
      setApproveError(err instanceof Error ? err.message : "Approval failed.");
    } finally {
      setApproving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500 gap-2">
        <Loader2 className="w-5 h-5 animate-spin" />
        <span className="text-sm font-medium">Loading your interactive brief…</span>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="max-w-md w-full rounded-2xl border border-rose-200 bg-white p-6 text-center space-y-2 shadow-sm">
          <AlertTriangle className="w-8 h-8 text-rose-500 mx-auto" />
          <h1 className="text-lg font-bold text-slate-900">Link Unavailable</h1>
          <p className="text-sm text-slate-600">{error || "Invalid link."}</p>
        </div>
      </div>
    );
  }

  const unresolved = project.visibleForks.filter((f) => !f.selectedOptionId);
  const answeredCount = project.visibleForks.length - unresolved.length;
  const progressPct =
    project.visibleForks.length === 0
      ? 100
      : Math.round((answeredCount / project.visibleForks.length) * 100);
  const waDigits = (project.developerWhatsapp || "").replace(/\D/g, "");

  return (
    <div className="min-h-screen bg-slate-50 pb-28">
      {/* Sticky Live Price & Date Bar (Mobile-First!) */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md shadow-xs no-print">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white shrink-0">
              <Layers className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 truncate">
                {project.title}
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                Prepared by {project.developerName}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0 text-right">
            <div>
              <div className="text-[10px] font-medium uppercase text-slate-500">
                Live Quote
              </div>
              <div className="text-sm sm:text-base font-bold text-indigo-700">
                {formatMoney(project.pricing.grandTotalCost, project.pricing.currency)}
              </div>
            </div>
            <div className="border-l border-slate-200 pl-3">
              <div className="text-[10px] font-medium uppercase text-slate-500">
                Est. Delivery
              </div>
              <div
                className={`text-xs sm:text-sm font-bold ${
                  project.pricing.exceedsDeadline ? "text-rose-600" : "text-slate-900"
                }`}
              >
                {formatShortDate(project.pricing.estimatedDeliveryDate)}
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-6 space-y-6">
        {/* Intro */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
              <ShieldCheck className="w-3.5 h-3.5" />
              No login required · Updates live
            </span>
            {project.shareExpiresAt && (
              <span className="text-[11px] text-slate-500">
                Valid until {formatShortDate(project.shareExpiresAt)}
              </span>
            )}
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            Quick choices to finalize your website
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Tap your preferred option for each section below. Pricing and delivery date update instantly — unanswered items stay <strong>Unresolved</strong> and are never assumed approved.
          </p>
          {/* Decision progress bar */}
          <div className="pt-2 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
              <span>
                Progress: {answeredCount} of {project.visibleForks.length} decisions answered
              </span>
              <span className="text-indigo-700">{progressPct}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </section>

        {/* Approved Banner */}
        {approvedVersion && (
          <section className="rounded-2xl border border-emerald-300 bg-emerald-50 p-5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-emerald-900 font-bold text-sm">
                <Lock className="w-4 h-4" />
                Locked &amp; Approved ({approvedVersion.label})
              </div>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1 rounded-lg bg-white border border-emerald-300 px-3 py-1.5 text-xs font-semibold text-emerald-800 cursor-pointer no-print"
              >
                <Printer className="w-3.5 h-3.5" />
                Save PDF
              </button>
            </div>
            <p className="text-xs text-emerald-800">
              Signed off by <strong>{approvedVersion.approvedBy}</strong> on{" "}
              {approvedVersion.approvedAt
                ? new Date(approvedVersion.approvedAt).toLocaleString()
                : ""}{" "}
              · Total:{" "}
              <strong>
                {formatMoney(approvedVersion.totalCost, approvedVersion.currency)}
              </strong>{" "}
              · Snapshot ID: <code className="font-mono">{approvedVersion.fingerprint}</code>
            </p>
          </section>
        )}

        {/* Deadline / Budget / Conflict Alert */}
        {(project.pricing.exceedsDeadline || project.pricing.exceedsBudget || project.conflicts.length > 0) && (
          <section className="rounded-2xl border border-amber-300 bg-amber-50 p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-900 uppercase">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              Heads up on timeline, budget or conflicts
            </div>
            {project.conflicts.map((c) => (
              <div key={c.id} className="text-xs text-amber-900">
                <strong>{c.title}:</strong> {c.explanation}
              </div>
            ))}
            {project.pricing.phaseSplitSuggestion && (
              <div className="mt-2 rounded-xl bg-white border border-amber-200 p-3 text-xs space-y-1">
                <div className="font-bold text-slate-900">
                  Suggested Launch-First Split:
                </div>
                <div>
                  <strong>Phase 1:</strong>{" "}
                  {formatMoney(project.pricing.phaseSplitSuggestion.phase1Cost, project.currency)} (
                  {project.pricing.phaseSplitSuggestion.phase1Days} working days) · Saves{" "}
                  <strong>
                    {formatMoney(project.pricing.phaseSplitSuggestion.savedCost, project.currency)}
                  </strong>{" "}
                  &amp; {project.pricing.phaseSplitSuggestion.savedDays} days by moving extras to Phase 2.
                </div>
              </div>
            )}
          </section>
        )}

        {/* Interactive Decision Forks */}
        <div className="space-y-4">
          {project.visibleForks.map((fork, idx) => (
            <section
              key={fork.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3 shadow-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5 mb-1">
                    <span className="font-mono text-[11px] font-bold text-indigo-600">
                      Step {idx + 1}
                    </span>
                    {fork.dependsOnForkKey && (
                      <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                        Follow-up based on your choice
                      </span>
                    )}
                    {!fork.selectedOptionId ? (
                      <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                        Unresolved
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        <CheckCircle2 className="w-3 h-3" />
                        Selected
                      </span>
                    )}
                  </div>
                  <h2 className="text-base font-bold text-slate-900">{fork.title}</h2>
                  <p className="text-xs text-slate-600 mt-0.5">{fork.question}</p>
                </div>
                {waDigits && (
                  <a
                    href={`https://wa.me/${waDigits}?text=${encodeURIComponent(
                      `Hi! Quick question about "${fork.title}" for ${project.title}: ${fork.question}`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 shrink-0"
                  >
                    <MessageCircle className="w-3 h-3" />
                    Ask on WhatsApp
                  </a>
                )}
                {savingKey === fork.forkKey && (
                  <Loader2 className="w-4 h-4 animate-spin text-indigo-600 shrink-0" />
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {fork.options.map((opt) => {
                  const selected = fork.selectedOptionId === opt.id;
                  const optCost = Math.round(opt.hours * project.pricing.hourlyRate);
                  return (
                    <div
                      key={opt.id}
                      className={`rounded-xl border p-3 transition-all flex flex-col gap-2 ${
                        selected
                          ? "border-indigo-600 bg-indigo-50/40 ring-2 ring-indigo-200"
                          : "border-slate-200 bg-white hover:border-indigo-300"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          chooseOption(fork.forkKey, opt.id, customDrafts[fork.forkKey])
                        }
                        className="text-left flex flex-col gap-2 flex-1 cursor-pointer"
                      >
                        <ForkMockup option={opt} />
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-sm font-bold text-slate-900">
                            {opt.label}
                          </span>
                          {!opt.isUnsure && !opt.isCustom && (
                            <span className="text-xs font-bold text-indigo-700 shrink-0">
                              +{formatMoney(optCost, project.currency)}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-600 leading-snug">
                          {opt.plainDescription}
                        </p>
                      </button>

                      {opt.isCustom && selected && (
                        <div className="pt-1 flex gap-2">
                          <input
                            type="text"
                            value={customDrafts[fork.forkKey] ?? fork.customAnswerText ?? ""}
                            onChange={(e) =>
                              setCustomDrafts((prev) => ({
                                ...prev,
                                [fork.forkKey]: e.target.value,
                              }))
                            }
                            placeholder="Tell us what you prefer..."
                            className="flex-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              chooseOption(
                                fork.forkKey,
                                opt.id,
                                customDrafts[fork.forkKey] || ""
                              )
                            }
                            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                          >
                            Save
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        {/* Payment Milestones Schedule */}
        {project.milestones && project.milestones.length > 0 && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900 inline-flex items-center gap-2">
                <Wallet className="w-4 h-4 text-indigo-600" />
                Payment Schedule
              </h2>
              <span className="text-xs font-bold text-indigo-700">
                Total: {formatMoney(project.pricing.grandTotalCost, project.currency)}
              </span>
            </div>
            {(project.pricing.contingencyAmount > 0 || project.pricing.taxAmount > 0 || project.pricing.discountAmount > 0) && (
              <div className="text-[11px] text-slate-500">
                Subtotal {formatMoney(project.pricing.totalCost, project.currency)}
                {project.pricing.contingencyAmount > 0
                  ? ` + ${project.pricing.contingencyPct}% buffer`
                  : ""}
                {project.pricing.discountAmount > 0
                  ? ` − ${project.pricing.discountPct}% discount`
                  : ""}
                {project.pricing.taxAmount > 0 ? ` + ${project.pricing.taxPct}% tax` : ""}
              </div>
            )}
            <div className="space-y-2">
              {project.milestones.map((m) => (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-100 px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900">
                      {m.label} ({m.percentage}%)
                    </div>
                    <div className="text-slate-600">{m.dueWhen}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-bold text-indigo-700">
                      {formatMoney(m.amount, project.currency)}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      Target: {formatShortDate(m.dueDate)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Scope Change Requests (post-approval transparency) */}
        {project.scopeChanges && project.scopeChanges.length > 0 && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900">
              Change Requests &amp; Add-Ons
            </h2>
            <div className="space-y-2">
              {project.scopeChanges.map((sc) => (
                <div
                  key={sc.id}
                  className="rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-xs space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-white border border-slate-200 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                        {sc.classification}
                      </span>
                      <span className="font-bold text-slate-900">{sc.title}</span>
                    </div>
                    <span className="font-bold text-indigo-700">
                      {sc.costImpact === 0
                        ? "Included"
                        : `+${formatMoney(sc.costImpact, project.currency)}`}
                    </span>
                  </div>
                  <div className="text-slate-600">{sc.rationale}</div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Client Assets Due Dates */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900">
            What we&apos;ll need from you
          </h2>
          <div className="space-y-2">
            {project.clientAssets.map((a) => (
              <div
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-100 px-3.5 py-2.5 text-xs"
              >
                <div>
                  <div className="font-bold text-slate-900">{a.title}</div>
                  <div className="text-slate-600">{a.description}</div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-semibold text-amber-800 shrink-0">
                  <CalendarClock className="w-3 h-3" />
                  Due {formatShortDate(a.dueDate)}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Client Approval Card */}
        <section className="rounded-2xl border border-indigo-200 bg-white p-5 space-y-3 shadow-sm no-print">
          <h2 className="text-base font-bold text-slate-900">
            Approve Brief &amp; Lock Scope
          </h2>
          {unresolved.length > 0 ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              Please answer <strong>{unresolved.length}</strong> remaining item(s) before approving:{" "}
              {unresolved.map((u) => u.title).join(", ")}.
            </div>
          ) : (
            <p className="text-xs text-slate-600">
              Approving locks a timestamped snapshot at{" "}
              <strong>{formatMoney(project.pricing.grandTotalCost, project.currency)}</strong> with
              estimated delivery{" "}
              <strong>{formatShortDate(project.pricing.estimatedDeliveryDate)}</strong>.
            </p>
          )}

          <form onSubmit={handleApprove} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                required
                value={approvedBy}
                onChange={(e) => setApprovedBy(e.target.value)}
                placeholder="Your full name *"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm"
              />
              <input
                type="email"
                value={approvedEmail}
                onChange={(e) => setApprovedEmail(e.target.value)}
                placeholder="Your email (optional)"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm"
              />
            </div>

            <textarea
              rows={2}
              value={clientNote}
              onChange={(e) => setClientNote(e.target.value)}
              placeholder="Optional note or comment to include with your approval..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs"
            />

            {approveError && (
              <div role="alert" className="text-xs font-medium text-rose-700">
                {approveError}
              </div>
            )}

            <button
              type="submit"
              disabled={approving || unresolved.length > 0}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {approving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Lock className="w-4 h-4" />
              )}
              Approve &amp; Lock Brief ({formatMoney(project.pricing.grandTotalCost, project.currency)})
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
