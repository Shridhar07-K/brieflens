"use client";

import React, { useMemo, useState } from "react";
import {
  Calendar,
  Download,
  FileCode2,
  FileText,
  Printer,
  SlidersHorizontal,
} from "lucide-react";
import { HydratedProject, MilestonePreset } from "@/lib/domain";
import {
  calculatePaymentMilestones,
  exportHydratedBriefToMarkdown,
  generateProjectICS,
  MILESTONE_PRESET_LABELS,
  triggerFileDownload,
} from "@/lib/future-utils";
import { addWorkingDays, formatMoney, formatShortDate } from "@/lib/pricing";

interface BriefFinancialsPanelProps {
  project: HydratedProject;
  busy: string | null;
  onSaveFinancials: (payload: {
    contingencyPct: number;
    discountPct: number;
    taxPct: number;
    milestonePreset: MilestonePreset;
  }) => Promise<void>;
}

export function BriefFinancialsPanel({
  project,
  busy,
  onSaveFinancials,
}: BriefFinancialsPanelProps) {
  const [contingencyPct, setContingencyPct] = useState(project.pricing.contingencyPct);
  const [discountPct, setDiscountPct] = useState(project.pricing.discountPct);
  const [taxPct, setTaxPct] = useState(project.pricing.taxPct);
  const [milestonePreset, setMilestonePreset] = useState<MilestonePreset>(
    project.milestonePreset || "40_30_30"
  );
  // What-if simulator overrides (ephemeral until applied or reset)
  const [simHoursPerDay, setSimHoursPerDay] = useState(project.pricing.hoursPerDay);
  const [showSim, setShowSim] = useState(false);

  const preview = useMemo(() => {
    const subtotal = project.pricing.totalCost;
    const contingencyAmt = Math.round((subtotal * contingencyPct) / 100);
    const preDiscount = subtotal + contingencyAmt;
    const discountAmt = Math.round((preDiscount * discountPct) / 100);
    const taxable = Math.max(0, preDiscount - discountAmt);
    const taxAmt = Math.round((taxable * taxPct) / 100);
    const grandTotal = taxable + taxAmt;
    const days = Math.ceil(project.pricing.totalHours / Math.max(1, simHoursPerDay));
    const eta = addWorkingDays(project.pricing.availableFrom, days).toISOString();
    const milestones = calculatePaymentMilestones({
      grandTotalCost: grandTotal,
      preset: milestonePreset,
      startDateIso: project.pricing.availableFrom,
      deliveryDateIso: eta,
    });
    return {
      subtotal,
      contingencyAmt,
      discountAmt,
      taxAmt,
      grandTotal,
      days,
      eta,
      milestones,
    };
  }, [project, contingencyPct, discountPct, taxPct, milestonePreset, simHoursPerDay]);

  const slug = project.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  return (
    <div className="space-y-4">
      {/* Quote Breakdown & What-If Simulator */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Quote Breakdown, Buffer, Tax &amp; Payment Milestones
            </h3>
            <p className="text-[11px] text-slate-500">
              100% deterministic math — adjust contingency, discount, GST/tax, and milestone split.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowSim((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            {showSim ? "Hide What-If Sliders" : "What-If Launch Simulator"}
          </button>
        </div>

        {showSim && (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div>
              <div className="flex justify-between font-semibold text-slate-700 mb-1">
                <span>Contingency Buffer</span>
                <span>{contingencyPct}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={30}
                step={5}
                value={contingencyPct}
                onChange={(e) => setContingencyPct(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>
            <div>
              <div className="flex justify-between font-semibold text-slate-700 mb-1">
                <span>Discount</span>
                <span>{discountPct}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={25}
                step={5}
                value={discountPct}
                onChange={(e) => setDiscountPct(Number(e.target.value))}
                className="w-full accent-emerald-600"
              />
            </div>
            <div>
              <div className="flex justify-between font-semibold text-slate-700 mb-1">
                <span>Tax / GST</span>
                <span>{taxPct}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={28}
                step={1}
                value={taxPct}
                onChange={(e) => setTaxPct(Number(e.target.value))}
                className="w-full accent-amber-600"
              />
            </div>
            <div>
              <div className="flex justify-between font-semibold text-slate-700 mb-1">
                <span>Pace (hrs/day)</span>
                <span>{simHoursPerDay}h/d → {preview.days}d</span>
              </div>
              <input
                type="range"
                min={2}
                max={12}
                step={1}
                value={simHoursPerDay}
                onChange={(e) => setSimHoursPerDay(Number(e.target.value))}
                className="w-full accent-slate-800"
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Price Summary */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Scope Subtotal ({project.pricing.totalHours}h)</span>
              <span className="font-semibold text-slate-900">
                {formatMoney(preview.subtotal, project.currency)}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Contingency Buffer ({contingencyPct}%)</span>
              <span>+{formatMoney(preview.contingencyAmt, project.currency)}</span>
            </div>
            {preview.discountAmt > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Discount ({discountPct}%)</span>
                <span>-{formatMoney(preview.discountAmt, project.currency)}</span>
              </div>
            )}
            <div className="flex justify-between text-slate-600">
              <span>Tax / GST ({taxPct}%)</span>
              <span>+{formatMoney(preview.taxAmt, project.currency)}</span>
            </div>
            <div className="border-t border-slate-200 pt-2 mt-2 flex justify-between items-baseline">
              <span className="font-bold text-slate-900">Grand Total Quote</span>
              <span className="text-lg font-bold text-indigo-700">
                {formatMoney(preview.grandTotal, project.currency)}
              </span>
            </div>
            <div className="text-[11px] text-slate-500">
              Simulated ETA: <strong>{formatShortDate(preview.eta)}</strong> ({preview.days} working days at {simHoursPerDay}h/day)
            </div>
          </div>

          {/* Milestones */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-900">Payment Milestones</span>
              <select
                aria-label="Milestone preset"
                value={milestonePreset}
                onChange={(e) => setMilestonePreset(e.target.value as MilestonePreset)}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700"
              >
                {(Object.keys(MILESTONE_PRESET_LABELS) as MilestonePreset[]).map((k) => (
                  <option key={k} value={k}>
                    {MILESTONE_PRESET_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              {preview.milestones.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 rounded-lg bg-white border border-slate-200 px-2.5 py-1.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-800 truncate">
                      {m.label} ({m.percentage}%)
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      Target: {formatShortDate(m.dueDate)}
                    </div>
                  </div>
                  <span className="font-bold text-indigo-700 shrink-0">
                    {formatMoney(m.amount, project.currency)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
          {/* Export Suite */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-500 mr-1 inline-flex items-center gap-1">
              <Download className="w-3 h-3" />
              Export:
            </span>
            <button
              type="button"
              onClick={() =>
                triggerFileDownload(
                  `${slug || "brief"}-brief.md`,
                  exportHydratedBriefToMarkdown(project),
                  "text/markdown;charset=utf-8"
                )
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <FileText className="w-3 h-3" />
              Markdown
            </button>
            <button
              type="button"
              onClick={() =>
                triggerFileDownload(
                  `${slug || "brief"}-scope.json`,
                  JSON.stringify(project, null, 2),
                  "application/json;charset=utf-8"
                )
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <FileCode2 className="w-3 h-3" />
              JSON
            </button>
            <button
              type="button"
              onClick={() =>
                triggerFileDownload(
                  `${slug || "brief"}-milestones.ics`,
                  generateProjectICS(project),
                  "text/calendar;charset=utf-8"
                )
              }
              className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
            >
              <Calendar className="w-3 h-3" />
              Calendar (.ics)
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Printer className="w-3 h-3" />
              PDF
            </button>
          </div>

          <button
            type="button"
            disabled={busy === "save_fin"}
            onClick={() =>
              onSaveFinancials({
                contingencyPct,
                discountPct,
                taxPct,
                milestonePreset,
              })
            }
            className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
          >
            Save Quote &amp; Milestones
          </button>
        </div>
      </div>
    </div>
  );
}
