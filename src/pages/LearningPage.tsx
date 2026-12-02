import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  CheckSquare,
  ExternalLink,
  Loader2,
  Sparkles,
  Square,
  Target,
  Trash2,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useCareerData } from '../context/CareerDataContext';
import { apiRequest } from '../lib/apiClient';
import { safeUrl } from '../lib/firebase';
import { useToast } from '../components/Toast';
import type { LearningRoadmap, SkillGapAnalysis } from '../types/career';

export function LearningPage({ initialTargetRole }: { initialTargetRole?: string }) {
  const { profile, roadmaps, saveRoadmap, toggleRoadmapModule, deleteRoadmap } = useCareerData();
  const { showToast } = useToast();

  const [targetRole, setTargetRole] = useState(
    initialTargetRole || profile?.targetRoles?.[0] || 'Full-Stack AI Engineer',
  );
  const [selectedRoadmapId, setSelectedRoadmapId] = useState<string>('');
  const [skillGap, setSkillGap] = useState<SkillGapAnalysis | null>(null);
  const [generatingRoadmap, setGeneratingRoadmap] = useState(false);
  const [analyzingGap, setAnalyzingGap] = useState(false);

  useEffect(() => {
    if (initialTargetRole) {
      setTargetRole(initialTargetRole);
    }
  }, [initialTargetRole]);

  useEffect(() => {
    if (roadmaps.length > 0 && (!selectedRoadmapId || !roadmaps.some((r) => r.id === selectedRoadmapId))) {
      setSelectedRoadmapId(roadmaps[0].id);
    }
  }, [roadmaps, selectedRoadmapId]);

  const activeRoadmap = roadmaps.find((r) => r.id === selectedRoadmapId) ?? roadmaps[0] ?? null;

  const handleGenerateRoadmap = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetRole.trim()) {
      showToast('Enter a target role to generate a learning roadmap.', 'error');
      return;
    }
    setGeneratingRoadmap(true);
    try {
      const res = await apiRequest<{
        roadmap: Omit<LearningRoadmap, 'id' | 'userId' | 'completedModuleIds' | 'createdAt' | 'updatedAt'>;
      }>('/api/roadmap', {
        method: 'POST',
        body: {
          targetRole: targetRole.trim(),
          currentSkills: profile?.skills ?? [],
          education: profile?.degree || 'Undergraduate Student',
        },
      });
      const newId = await saveRoadmap(res.roadmap);
      setSelectedRoadmapId(newId);
      showToast(`Personalized roadmap for ${targetRole} created.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to generate roadmap.', 'error');
    } finally {
      setGeneratingRoadmap(false);
    }
  };

  const handleSkillGap = async () => {
    if (!targetRole.trim()) return;
    setAnalyzingGap(true);
    try {
      const res = await apiRequest<{ analysis: SkillGapAnalysis }>('/api/skill-gap', {
        method: 'POST',
        body: {
          targetRole: targetRole.trim(),
          currentSkills: profile?.skills ?? [],
        },
      });
      setSkillGap(res.analysis);
      showToast('Skill-gap analysis complete.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to analyze skill gaps.', 'error');
    } finally {
      setAnalyzingGap(false);
    }
  };

  const gapChartData = skillGap
    ? [
        { category: 'Matched Skills', count: skillGap.matchedSkills.length },
        {
          category: 'Critical Gaps',
          count: skillGap.missingSkills.filter((m) => m.priority === 'Critical').length,
        },
        {
          category: 'Recommended',
          count: skillGap.missingSkills.filter((m) => m.priority !== 'Critical').length,
        },
      ]
    : [];

  return (
    <div className="space-y-8">
      {/* Generator Bar */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Personalized Learning & Skill-Gap Engine
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Generate structured learning modules with curated courses from Coursera, NPTEL, YouTube, freeCodeCamp, and Udemy, and track your completion in real time.
          </p>
        </div>

        <form onSubmit={handleGenerateRoadmap} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            placeholder="Target career role (e.g. Cloud Backend Engineer)"
            className="flex-1 px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="button"
            onClick={handleSkillGap}
            disabled={analyzingGap}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            {analyzingGap ? <Loader2 className="w-4 h-4 animate-spin" /> : <Target className="w-4 h-4" />}
            Analyze Skill Gap
          </button>
          <button
            type="submit"
            disabled={generatingRoadmap}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 transition-all disabled:opacity-60 whitespace-nowrap"
          >
            {generatingRoadmap ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            Generate Roadmap
          </button>
        </form>
      </section>

      {/* Skill-Gap Analysis Result */}
      {skillGap && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Skill-Gap Report: {skillGap.targetRole}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300">{skillGap.summary}</p>
            </div>
            <div className="shrink-0 text-left md:text-right">
              <span className="text-3xl font-bold font-mono tabular-nums text-indigo-600 dark:text-indigo-400">
                {skillGap.readinessScore}%
              </span>
              <p className="text-xs text-slate-500">Current Role Readiness</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={gapChartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94A3B8" opacity={0.2} vertical={false} />
                  <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#4F46E5" radius={[6, 6, 0, 0]} maxBarSize={42} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="lg:col-span-2 space-y-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">Matched Skills: </span>
                {skillGap.matchedSkills.length > 0 ? skillGap.matchedSkills.join(' · ') : 'Build foundational skills below'}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {skillGap.missingSkills.map((gap) => (
                  <div
                    key={gap.skill}
                    className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-slate-900 dark:text-white">{gap.skill}</span>
                      <span className="text-xs font-mono text-amber-700 dark:text-amber-400">
                        {gap.priority} · {gap.estimatedHours}h
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">{gap.reason}</p>
                    {safeUrl(gap.recommendedCourse?.url) && (
                      <a
                        href={safeUrl(gap.recommendedCourse.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        <span>
                          {gap.recommendedCourse.provider}: {gap.recommendedCourse.title}
                        </span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Saved Roadmaps */}
      {roadmaps.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center space-y-3">
          <BookOpen className="w-8 h-8 text-indigo-500 mx-auto" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">No saved learning roadmaps yet</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Enter any target role above and click "Generate Roadmap" to create a persistent, trackable learning curriculum.
          </p>
        </div>
      ) : (
        <section className="space-y-6">
          {/* Roadmap Selector Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            {roadmaps.map((road) => (
              <button
                key={road.id}
                type="button"
                onClick={() => setSelectedRoadmapId(road.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeRoadmap?.id === road.id
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {road.targetRole} ({road.completedModuleIds?.length ?? 0}/{road.modules?.length ?? 0})
              </button>
            ))}
          </div>

          {activeRoadmap && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div className="space-y-1.5">
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                    {activeRoadmap.targetRole}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">{activeRoadmap.summary}</p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    {activeRoadmap.salaryRange && <span>{activeRoadmap.salaryRange}</span>}
                    {activeRoadmap.growthOutlook && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{activeRoadmap.growthOutlook}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums font-semibold text-indigo-600 dark:text-indigo-400">
                      {Math.round(
                        ((activeRoadmap.completedModuleIds?.length ?? 0) /
                          Math.max(1, activeRoadmap.modules?.length ?? 1)) *
                          100,
                      )}
                      % complete
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    await deleteRoadmap(activeRoadmap.id);
                    showToast('Roadmap removed.', 'info');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/60 hover:bg-rose-50 dark:hover:bg-rose-950/40 shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Roadmap
                </button>
              </div>

              <div className="space-y-4">
                {activeRoadmap.modules.map((mod) => {
                  const completed = (activeRoadmap.completedModuleIds ?? []).includes(mod.id);
                  return (
                    <div
                      key={mod.id}
                      className={`rounded-xl border p-5 transition-colors ${
                        completed
                          ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/30 dark:bg-emerald-950/10'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          onClick={() => toggleRoadmapModule(activeRoadmap.id, mod.id)}
                          aria-label={completed ? 'Mark module incomplete' : 'Mark module complete'}
                          className="mt-0.5 text-indigo-600 dark:text-indigo-400 shrink-0"
                        >
                          {completed ? (
                            <CheckSquare className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Square className="w-5 h-5" />
                          )}
                        </button>

                        <div className="flex-1 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="text-xs font-mono text-indigo-600 dark:text-indigo-400">
                                {mod.phase} · {mod.duration}
                              </p>
                              <h4
                                className={`text-base font-bold ${
                                  completed
                                    ? 'line-through text-slate-500 dark:text-slate-400'
                                    : 'text-slate-900 dark:text-white'
                                }`}
                              >
                                {mod.title}
                              </h4>
                            </div>
                          </div>

                          <p className="text-sm text-slate-600 dark:text-slate-300">{mod.description}</p>

                          {mod.skillsCovered?.length > 0 && (
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              <span className="font-semibold text-slate-700 dark:text-slate-200">Skills: </span>
                              {mod.skillsCovered.join(' · ')}
                            </p>
                          )}

                          {mod.projectIdea && (
                            <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/50 rounded-lg px-3 py-2">
                              <span className="font-semibold">Hands-on Project: </span>
                              {mod.projectIdea}
                            </p>
                          )}

                          {mod.resources?.length > 0 && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                              {mod.resources.map((res, rIdx) => {
                                const href = safeUrl(res.url);
                                return (
                                  <a
                                    key={rIdx}
                                    href={href || '#'}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 flex items-center justify-between gap-3 transition-colors"
                                  >
                                    <div className="min-w-0">
                                      <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                        {res.title}
                                      </p>
                                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                        {res.provider} · {res.duration} · {res.cost}
                                      </p>
                                    </div>
                                    <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                  </a>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
