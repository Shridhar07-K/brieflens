"use client";

import React, { useEffect, useState } from "react";
import { deleteProject, loadProjects, upsertProject } from "@/lib/storage";
import {
  AnalysisEngine,
  BriefVersion,
  DeliverableState,
  ProjectRecord,
  ProjectType,
  RequirementCategory,
  RequirementStatus,
} from "@/lib/types";
import { computeReadiness } from "@/lib/verifier";
import { IntakeView } from "./IntakeView";
import { WorkspaceView } from "./WorkspaceView";

export function BriefLensApp() {
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeVersionIndex, setActiveVersionIndex] = useState(0);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [availableEngines, setAvailableEngines] = useState<{
    gemini: boolean;
    openai: boolean;
    defaultEngine: AnalysisEngine;
  }>({
    gemini: false,
    openai: false,
    defaultEngine: "local_smart",
  });

  useEffect(() => {
    setProjects(loadProjects());
    fetch("/api/engines")
      .then((res) => res.json())
      .then((data) => {
        if (data?.defaultEngine) setAvailableEngines(data);
      })
      .catch(() => {
        // Ignore gracefully; defaults to Smart Local Engine
      });
  }, []);

  const activeProject = projects.find((p) => p.id === activeProjectId) || null;

  const persistProject = (updated: ProjectRecord) => {
    const nextList = upsertProject(updated);
    setProjects(nextList);
  };

  const mutateActiveVersion = (
    updater: (brief: BriefVersion) => BriefVersion
  ) => {
    if (!activeProject) return;
    const versionIdx =
      activeVersionIndex < activeProject.versions.length
        ? activeVersionIndex
        : activeProject.versions.length - 1;
    const nextVersions = activeProject.versions.map((v, i) =>
      i === versionIdx ? updater(v) : v
    );
    const updated: ProjectRecord = {
      ...activeProject,
      updatedAt: new Date().toISOString(),
      versions: nextVersions,
    };
    persistProject(updated);
  };

  const handleAnalyze = async (input: {
    rawText: string;
    projectType: ProjectType;
    projectTitle?: string;
    sampleScenarioId?: string;
  }) => {
    setError(undefined);
    setIsAnalyzing(true);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawText: input.rawText,
          projectType: input.projectType,
          projectTitle: input.projectTitle,
          sampleScenarioId: input.sampleScenarioId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Analysis failed");
      }

      const version: BriefVersion = data.version;
      const now = new Date().toISOString();
      const newProject: ProjectRecord = {
        id: `proj_${Date.now()}`,
        title: version.projectTitle,
        projectType: input.projectType,
        createdAt: now,
        updatedAt: now,
        sampleScenarioId: input.sampleScenarioId,
        versions: [version],
      };
      persistProject(newProject);
      setActiveProjectId(newProject.id);
      setActiveVersionIndex(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSubmitReply = async (replyText: string): Promise<boolean> => {
    if (!activeProject) return false;
    setIsSubmittingReply(true);
    try {
      const latestVersion =
        activeProject.versions[activeProject.versions.length - 1];
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawText: latestVersion.sourceText,
          replyText,
          projectType: activeProject.projectType,
          projectTitle: activeProject.title,
          previousVersion: latestVersion,
          sampleScenarioId: activeProject.sampleScenarioId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Failed to analyze reply");
      }

      const nextVersion: BriefVersion = data.version;
      const updated: ProjectRecord = {
        ...activeProject,
        updatedAt: new Date().toISOString(),
        versions: [...activeProject.versions, nextVersion],
      };
      persistProject(updated);
      setActiveVersionIndex(updated.versions.length - 1);
      return true;
    } catch {
      return false;
    } finally {
      setIsSubmittingReply(false);
    }
  };

  const handleUpdateRequirementStatus = (
    reqId: string,
    status: RequirementStatus
  ) => {
    mutateActiveVersion((brief) => {
      const requirements = brief.requirements.map((r) =>
        r.id === reqId ? { ...r, status, isManualOverride: true } : r
      );
      const scoring = computeReadiness(requirements);
      return { ...brief, requirements, ...scoring };
    });
  };

  const handleAddRequirement = (item: {
    category: RequirementCategory;
    title: string;
    status: RequirementStatus;
    detail: string;
  }) => {
    mutateActiveVersion((brief) => {
      const requirements = [
        ...brief.requirements,
        {
          id: `req_custom_${Date.now()}`,
          category: item.category,
          title: item.title,
          status: item.status,
          detail: item.detail,
          isManualOverride: true,
        },
      ];
      const scoring = computeReadiness(requirements);
      return { ...brief, requirements, ...scoring };
    });
  };

  const handleDeleteRequirement = (reqId: string) => {
    mutateActiveVersion((brief) => {
      const requirements = brief.requirements.filter((r) => r.id !== reqId);
      const scoring = computeReadiness(requirements);
      return { ...brief, requirements, ...scoring };
    });
  };

  const handleToggleDeliverable = (delId: string) => {
    mutateActiveVersion((brief) => ({
      ...brief,
      deliverables: brief.deliverables.map((d) =>
        d.id === delId ? { ...d, checked: !d.checked } : d
      ),
    }));
  };

  const handleAddDeliverable = (item: {
    title: string;
    description: string;
    phase: string;
    state: DeliverableState;
  }) => {
    mutateActiveVersion((brief) => ({
      ...brief,
      deliverables: [
        ...brief.deliverables,
        {
          id: `del_custom_${Date.now()}`,
          title: item.title,
          description: item.description,
          phase: item.phase,
          state: item.state,
          linkedRequirementIds: [],
          checked: false,
        },
      ],
    }));
  };

  const handleDeleteDeliverable = (delId: string) => {
    mutateActiveVersion((brief) => ({
      ...brief,
      deliverables: brief.deliverables.filter((d) => d.id !== delId),
    }));
  };

  const handleToggleQuestionAnswered = (qId: string) => {
    mutateActiveVersion((brief) => ({
      ...brief,
      clarificationQuestions: brief.clarificationQuestions.map((q) =>
        q.id === qId ? { ...q, answered: !q.answered } : q
      ),
    }));
  };

  const handleDeleteProject = (id: string) => {
    const next = deleteProject(id);
    setProjects(next);
    if (activeProjectId === id) {
      setActiveProjectId(null);
    }
  };

  if (activeProject) {
    return (
      <WorkspaceView
        project={activeProject}
        activeVersionIndex={activeVersionIndex}
        isSubmittingReply={isSubmittingReply}
        onSelectVersionIndex={setActiveVersionIndex}
        onBackToIntake={() => setActiveProjectId(null)}
        onSubmitReply={handleSubmitReply}
        onUpdateRequirementStatus={handleUpdateRequirementStatus}
        onAddRequirement={handleAddRequirement}
        onDeleteRequirement={handleDeleteRequirement}
        onToggleDeliverable={handleToggleDeliverable}
        onAddDeliverable={handleAddDeliverable}
        onDeleteDeliverable={handleDeleteDeliverable}
        onToggleQuestionAnswered={handleToggleQuestionAnswered}
      />
    );
  }

  return (
    <IntakeView
      isAnalyzing={isAnalyzing}
      error={error}
      savedProjects={projects}
      availableEngines={availableEngines}
      onAnalyze={handleAnalyze}
      onOpenProject={(proj) => {
        setActiveProjectId(proj.id);
        setActiveVersionIndex(proj.versions.length - 1);
      }}
      onDeleteProject={handleDeleteProject}
    />
  );
}
