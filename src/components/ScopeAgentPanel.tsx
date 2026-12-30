"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Loader2,
  Send,
  Sparkles,
  Square,
  Wrench,
} from "lucide-react";
import type { BriefLensAgentUIMessage } from "@/lib/ai/scope-agent";

const STARTER_PROMPTS = [
  "Summarize my project readiness, blockers, and live quote.",
  "Simulate a 10% contingency buffer, 18% GST, and 50/50 payment split.",
  "Evaluate this client request: 'Can we add a loyalty points program and coupons?'",
  "Draft a friendly WhatsApp follow-up message for the client.",
];

const TOOL_LABELS: Record<string, string> = {
  "tool-getProjectSummary": "Project Summary",
  "tool-simulatePricing": "Pricing Simulator",
  "tool-checkScopeChange": "Scope Guard",
  "tool-draftClientFollowUp": "Follow-Up Drafter",
  "tool-saveCheckpointSnapshot": "Checkpoint Snapshot",
};

interface ScopeAgentPanelProps {
  projectId: string;
  onProjectMutated: () => Promise<void>;
}

export function ScopeAgentPanel({
  projectId,
  onProjectMutated,
}: ScopeAgentPanelProps) {
  const [input, setInput] = useState("");
  const [gatewayState, setGatewayState] = useState<{
    checked: boolean;
    configured: boolean;
    model: string;
  }>({ checked: false, configured: false, model: "google/gemini-3-flash" });

  const transport = useMemo(
    () => new DefaultChatTransport({ api: `/api/projects/${projectId}/agent` }),
    [projectId]
  );

  const { messages, sendMessage, status, stop, error, clearError } =
    useChat<BriefLensAgentUIMessage>({
      transport,
      onFinish: async ({ message }) => {
        const mutated = message.parts.some(
          (p) =>
            p.type === "tool-checkScopeChange" ||
            p.type === "tool-saveCheckpointSnapshot"
        );
        if (mutated) {
          await onProjectMutated();
        }
      },
    });

  const endRef = useRef<HTMLDivElement | null>(null);
  const busy = status === "streaming" || status === "submitted";

  useEffect(() => {
    fetch(`/api/projects/${projectId}/agent`)
      .then((r) => r.json())
      .then((d) =>
        setGatewayState({
          checked: true,
          configured: Boolean(d.configured),
          model: d.model || "google/gemini-3-flash",
        })
      )
      .catch(() =>
        setGatewayState((prev) => ({ ...prev, checked: true, configured: false }))
      );
  }, [projectId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, status]);

  const submitPrompt = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    if (error) clearError();
    setInput("");
    await sendMessage({ text: trimmed });
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden flex flex-col min-h-[540px] max-h-[72vh]">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <Bot className="w-4 h-4" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              BriefLens Scope Agent
            </h3>
            <p className="text-[11px] text-slate-500">
              Built with Vercel AI SDK v7 <code className="font-mono">ToolLoopAgent</code> · Model:{" "}
              <code className="font-mono">{gatewayState.model}</code>
            </p>
          </div>
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
            !gatewayState.checked
              ? "bg-slate-100 text-slate-500"
              : gatewayState.configured
              ? "bg-emerald-100 text-emerald-800"
              : "bg-amber-100 text-amber-800"
          }`}
        >
          {gatewayState.checked
            ? gatewayState.configured
              ? "AI Gateway Connected"
              : "Needs AI_GATEWAY_API_KEY"
            : "Checking…"}
        </span>
      </div>

      {/* Setup callout when AI Gateway credentials aren't configured yet */}
      {gatewayState.checked && !gatewayState.configured && (
        <div className="mx-4 mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <strong>Live agent requires Vercel AI Gateway auth:</strong> add{" "}
            <code className="font-mono bg-white px-1 py-0.5 rounded border border-amber-200">
              AI_GATEWAY_API_KEY
            </code>{" "}
            to <code className="font-mono">.env.local</code> (or deploy to Vercel where{" "}
            <code className="font-mono">VERCEL_OIDC_TOKEN</code> works automatically).
          </div>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 ? (
          <div className="space-y-4 py-6">
            <div className="text-center space-y-1">
              <Sparkles className="w-6 h-6 text-indigo-500 mx-auto" />
              <div className="text-sm font-bold text-slate-900">
                Ask your agent to inspect, simulate, or update this brief
              </div>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Uses 5 deterministic tools: project summary, pricing simulator, Scope Guard checker, follow-up drafter, and checkpoint snapshots.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-2xl mx-auto">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => submitPrompt(prompt)}
                  disabled={busy}
                  className="text-left rounded-xl border border-slate-200 bg-slate-50 hover:border-indigo-300 hover:bg-indigo-50/50 px-3.5 py-2.5 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((message) => (
            <div
              key={message.id}
              className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[88%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed space-y-2 ${
                  message.role === "user"
                    ? "bg-slate-900 text-white"
                    : "bg-slate-50 border border-slate-200 text-slate-800"
                }`}
              >
                {message.parts.map((part, idx) => {
                  if (part.type === "text") {
                    return (
                      <div key={`${message.id}-${idx}`} className="whitespace-pre-wrap">
                        {part.text}
                      </div>
                    );
                  }

                  if (part.type in TOOL_LABELS) {
                    const label = TOOL_LABELS[part.type] || part.type;
                    const toolPart = part as {
                      type: string;
                      state?: string;
                      output?: unknown;
                      errorText?: string;
                    };
                    const done = toolPart.state === "output-available";
                    const errored = toolPart.state === "output-error";
                    return (
                      <div
                        key={`${message.id}-${idx}`}
                        className="rounded-xl border border-indigo-200 bg-white px-3 py-2 text-[11px] space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2 font-semibold text-indigo-800">
                          <span className="inline-flex items-center gap-1.5">
                            {done ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            ) : errored ? (
                              <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                            ) : (
                              <Wrench className="w-3.5 h-3.5 animate-pulse text-indigo-600" />
                            )}
                            Tool: {label}
                          </span>
                          <span className="text-[10px] uppercase text-slate-500">
                            {done ? "done" : errored ? "error" : "running"}
                          </span>
                        </div>
                        {errored && toolPart.errorText && (
                          <div className="text-rose-700">{toolPart.errorText}</div>
                        )}
                        {done && toolPart.output !== undefined && (
                          <details className="text-[10px] text-slate-600">
                            <summary className="cursor-pointer font-medium hover:text-indigo-700">
                              View tool result
                            </summary>
                            <pre className="mt-1 overflow-x-auto rounded bg-slate-50 p-2 border border-slate-100">
                              {JSON.stringify(toolPart.output, null, 2)}
                            </pre>
                          </details>
                        )}
                      </div>
                    );
                  }

                  return null;
                })}
              </div>
            </div>
          ))
        )}

        {busy && (
          <div className="flex items-center gap-2 text-xs text-slate-500 pl-1">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />
            <span>{status === "submitted" ? "Thinking…" : "Streaming response…"}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
          >
            {error.message || "Agent request failed."}
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitPrompt(input);
        }}
        className="border-t border-slate-200 p-3 bg-white flex items-center gap-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about blockers, run a quote simulation, check scope creep, or draft a follow-up…"
          className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        />
        {busy ? (
          <button
            type="button"
            onClick={stop}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
          >
            <Square className="w-3.5 h-3.5" />
            Stop
          </button>
        ) : (
          <button
            type="submit"
            disabled={!input.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            Send
          </button>
        )}
      </form>
    </div>
  );
}
