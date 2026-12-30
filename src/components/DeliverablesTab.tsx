"use client";

import React, { useMemo, useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { Deliverable, DeliverableState } from "@/lib/types";

interface DeliverablesTabProps {
  deliverables: Deliverable[];
  onToggleDeliverable: (id: string) => void;
  onAddDeliverable: (item: {
    title: string;
    description: string;
    phase: string;
    state: DeliverableState;
  }) => void;
  onDeleteDeliverable: (id: string) => void;
}

const STATE_STYLES: Record<DeliverableState, { label: string; cls: string }> = {
  confirmed: {
    label: "Confirmed Scope",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  conditional: {
    label: "Pending Answer",
    cls: "bg-amber-50 text-amber-800 border-amber-200",
  },
  assumed: {
    label: "Standard Default",
    cls: "bg-slate-100 text-slate-600 border-slate-200",
  },
};

const PHASES = ["Discovery & Setup", "Design & Content", "Build", "QA & Launch"];

export function DeliverablesTab({
  deliverables,
  onToggleDeliverable,
  onAddDeliverable,
  onDeleteDeliverable,
}: DeliverablesTabProps) {
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [phase, setPhase] = useState("Build");
  const [state, setState] = useState<DeliverableState>("confirmed");

  const completedCount = deliverables.filter((d) => d.checked).length;
  const pct =
    deliverables.length === 0
      ? 0
      : Math.round((completedCount / deliverables.length) * 100);

  const grouped = useMemo(() => {
    const map = new Map<string, Deliverable[]>();
    for (const d of deliverables) {
      const list = map.get(d.phase) || [];
      list.push(d);
      map.set(d.phase, list);
    }
    const orderedPhases = [
      ...PHASES.filter((p) => map.has(p)),
      ...Array.from(map.keys()).filter((p) => !PHASES.includes(p)),
    ];
    return orderedPhases.map((p) => ({ phase: p, items: map.get(p)! }));
  }, [deliverables]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddDeliverable({
      title: title.trim(),
      description: description.trim() || "Custom deliverable added during review.",
      phase,
      state,
    });
    setTitle("");
    setDescription("");
    setShowAdd(false);
  };

  return (
    <div className="space-y-5">
      {/* Progress Header */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
            <span className="text-slate-700">Deliverables Checklist Progress</span>
            <span className="text-indigo-700">
              {completedCount} / {deliverables.length} completed ({pct}%)
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-indigo-600 rounded-full transition-all duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
        <button
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0 no-print"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Deliverable
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={handleAdd}
          className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Deliverable title"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
              required
            />
            <select
              value={phase}
              onChange={(e) => setPhase(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
            >
              {PHASES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <select
              value={state}
              onChange={(e) => setState(e.target.value as DeliverableState)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
            >
              <option value="confirmed">Confirmed Scope</option>
              <option value="conditional">Pending Answer</option>
              <option value="assumed">Standard Default</option>
            </select>
          </div>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Acceptance criteria / what gets handed off..."
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-3 py-1.5 text-xs font-medium text-slate-600 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3.5 py-1.5 rounded-lg bg-indigo-600 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
            >
              Add Item
            </button>
          </div>
        </form>
      )}

      {/* Phased Checklist */}
      <div className="space-y-4">
        {grouped.map(({ phase: groupPhase, items }) => (
          <div key={groupPhase} className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1">
              {groupPhase} ({items.length})
            </h3>
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white overflow-hidden print-card">
              {items.map((item) => {
                const badge = STATE_STYLES[item.state];
                return (
                  <div
                    key={item.id}
                    className={`flex items-start gap-3 p-3.5 transition-colors ${
                      item.checked ? "bg-slate-50/70" : "hover:bg-slate-50/50"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleDeliverable(item.id)}
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer ${
                        item.checked
                          ? "bg-indigo-600 border-indigo-600 text-white"
                          : "border-slate-300 bg-white hover:border-indigo-400"
                      }`}
                      aria-label={`Toggle ${item.title}`}
                    >
                      {item.checked && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-sm font-semibold ${
                            item.checked
                              ? "line-through text-slate-400"
                              : "text-slate-900"
                          }`}
                        >
                          {item.title}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </div>
                      <p
                        className={`mt-0.5 text-xs leading-relaxed ${
                          item.checked ? "text-slate-400" : "text-slate-600"
                        }`}
                      >
                        {item.description}
                      </p>
                    </div>

                    <button
                      onClick={() => onDeleteDeliverable(item.id)}
                      className="p-1 text-slate-300 hover:text-rose-600 rounded transition-colors cursor-pointer no-print"
                      title="Delete deliverable"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
