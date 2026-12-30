"use client";

import React, { useRef, useState } from "react";
import {
  ArrowRight,
  Clock,
  Cpu,
  FileText,
  FileUp,
  Layers,
  Loader2,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { PROJECT_TYPE_LABELS } from "@/lib/rubrics";
import { SAMPLE_SCENARIOS, SampleScenario } from "@/lib/samples";
import { AnalysisEngine, ProjectRecord, ProjectType } from "@/lib/types";

interface IntakeViewProps {
  isAnalyzing: boolean;
  error?: string;
  savedProjects: ProjectRecord[];
  availableEngines: {
    gemini: boolean;
    openai: boolean;
    defaultEngine: AnalysisEngine;
  };
  onAnalyze: (input: {
    rawText: string;
    projectType: ProjectType;
    projectTitle?: string;
    sampleScenarioId?: string;
  }) => void;
  onOpenProject: (project: ProjectRecord) => void;
  onDeleteProject: (id: string) => void;
}

export function IntakeView({
  isAnalyzing,
  error,
  savedProjects,
  availableEngines,
  onAnalyze,
  onOpenProject,
  onDeleteProject,
}: IntakeViewProps) {
  const [rawText, setRawText] = useState("");
  const [projectTitle, setProjectTitle] = useState("");
  const [projectType, setProjectType] = useState<ProjectType>("auto");
  const [selectedSampleId, setSelectedSampleId] = useState<string | undefined>();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleLoadSample = (sample: SampleScenario) => {
    setRawText(sample.rawText);
    setProjectTitle(sample.projectTitle);
    setProjectType(sample.projectType);
    setSelectedSampleId(sample.id);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setRawText(text);
    setSelectedSampleId(undefined);
    if (!projectTitle) {
      setProjectTitle(file.name.replace(/\.(txt|md|eml)$/i, ""));
    }
    e.target.value = "";
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (rawText.trim().length < 10) return;
    onAnalyze({
      rawText: rawText.trim(),
      projectType,
      projectTitle: projectTitle.trim() || undefined,
      sampleScenarioId: selectedSampleId,
    });
  };

  const engineBadgeText = availableEngines.gemini
    ? "Gemini API + Quote Verifier"
    : availableEngines.openai
    ? "OpenAI API + Quote Verifier"
    : "Smart Local Engine (Offline Ready)";

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-50">
      {/* Top Navbar */}
      <header className="border-b border-slate-200/80 bg-white/80 backdrop-blur-md sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-slate-900">
                BriefLens
              </span>
              <span className="hidden sm:inline ml-2 text-xs font-medium text-slate-500">
                Client Requirement Analyzer
              </span>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700">
            <Cpu className="w-3.5 h-3.5 text-indigo-600" />
            {engineBadgeText}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-10">
        {/* Hero */}
        <div className="max-w-3xl mx-auto text-center space-y-3">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            <ShieldCheck className="w-3.5 h-3.5" />
            Evidence-linked · Rubric-verified · Zero guesswork
          </div>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-tight">
            Turn messy client chats into{" "}
            <span className="text-indigo-600">crystal-clear project briefs</span>
          </h1>
          <p className="text-sm sm:text-base text-slate-600 max-w-2xl mx-auto leading-relaxed">
            Paste any email thread, Slack dump, or WhatsApp chat. BriefLens separates{" "}
            <strong className="text-emerald-700">confirmed</strong>,{" "}
            <strong className="text-amber-700">unclear</strong>, and{" "}
            <strong className="text-rose-700">missing</strong> requirements, flags timeline risks, and drafts your deliverables checklist &amp; client follow-up.
          </p>
        </div>

        {/* Main Analyzer Card */}
        <form
          onSubmit={handleSubmit}
          className="max-w-4xl mx-auto rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-200/50 overflow-hidden"
        >
          <div className="p-5 sm:p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Project Title <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <input
                  type="text"
                  value={projectTitle}
                  onChange={(e) => setProjectTitle(e.target.value)}
                  placeholder="e.g., BeanCraft Online Storefront"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Project Type Rubric
                </label>
                <select
                  value={projectType}
                  onChange={(e) => setProjectType(e.target.value as ProjectType)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2.5 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 cursor-pointer"
                >
                  <option value="auto">Auto-detect type</option>
                  {(Object.keys(PROJECT_TYPE_LABELS) as (keyof typeof PROJECT_TYPE_LABELS)[]).map(
                    (k) => (
                      <option key={k} value={k}>
                        {PROJECT_TYPE_LABELS[k]}
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  Client Request Thread (Chats, Emails, Notes)
                </label>
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".txt,.md,.eml"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                  >
                    <FileUp className="w-3.5 h-3.5" />
                    Upload .txt / .md
                  </button>
                </div>
              </div>
              <textarea
                value={rawText}
                onChange={(e) => {
                  setRawText(e.target.value);
                  if (selectedSampleId) setSelectedSampleId(undefined);
                }}
                rows={9}
                placeholder={`Paste raw client messages here...\n\nExample:\n[10:02 AM] Alex: Hey! We need a web app ASAP where our team can track orders.\n[10:04 AM] Alex: Should look modern and include payments maybe. We'll send copy next week!`}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-4 text-sm leading-relaxed text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 resize-y"
                required
              />
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <div className="text-xs text-slate-500">
                Checks 7 categories · Verifies verbatim quotes · Generates MD/PDF brief
              </div>
              <button
                type="submit"
                disabled={isAnalyzing || rawText.trim().length < 10}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Analyzing Requirements…
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Analyze &amp; Generate Brief
                  </>
                )}
              </button>
            </div>
          </div>

          {/* 1-Click Sample Scenarios Bar */}
          <div className="border-t border-slate-200 bg-slate-50/70 px-5 py-4 sm:px-6">
            <div className="text-xs font-semibold text-slate-600 mb-2.5">
              Or try a realistic client thread in one click:
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {SAMPLE_SCENARIOS.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => handleLoadSample(sample)}
                  className={`text-left rounded-xl border p-3 transition-all cursor-pointer ${
                    selectedSampleId === sample.id
                      ? "border-indigo-400 bg-indigo-50/70 ring-2 ring-indigo-200/70"
                      : "border-slate-200 bg-white hover:border-indigo-300 hover:shadow-xs"
                  }`}
                >
                  <div className="text-xs font-semibold text-slate-900">
                    {sample.label}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500 leading-snug">
                    {sample.subtitle}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </form>

        {/* Saved Projects History */}
        {savedProjects.length > 0 && (
          <section className="max-w-4xl mx-auto space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1">
              Recent Saved Briefs ({savedProjects.length})
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {savedProjects.map((project) => {
                const latest = project.versions[project.versions.length - 1];
                return (
                  <div
                    key={project.id}
                    className="group rounded-xl border border-slate-200 bg-white p-4 flex items-center justify-between gap-3 hover:border-indigo-300 hover:shadow-sm transition-all"
                  >
                    <button
                      onClick={() => onOpenProject(project)}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-indigo-600 shrink-0" />
                        <span className="text-sm font-semibold text-slate-900 truncate">
                          {project.title}
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                        <span className="font-semibold text-slate-700">
                          {latest.readinessScore}% ready
                        </span>
                        <span>·</span>
                        <span>v{latest.versionNumber}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {new Date(project.updatedAt).toLocaleDateString()}
                        </span>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => onDeleteProject(project.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 cursor-pointer"
                        title="Delete brief"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onOpenProject(project)}
                        className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg cursor-pointer"
                        title="Open brief"
                      >
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
