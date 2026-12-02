import React, { useEffect, useState } from 'react';
import { ArrowRight, Compass, Loader2, Plus, Sparkles, TrendingUp, X } from 'lucide-react';
import { useCareerData } from '../context/CareerDataContext';
import { apiRequest } from '../lib/apiClient';
import { useToast } from '../components/Toast';
import type { CareerPathSuggestion, LearningRoadmap, NavSection } from '../types/career';

export function CareerDiscoveryPage({
  onNavigate,
  onSelectRoleForLearning,
}: {
  onNavigate: (section: NavSection) => void;
  onSelectRoleForLearning: (role: string) => void;
}) {
  const { profile, saveProfile, saveRoadmap } = useCareerData();
  const { showToast } = useToast();

  const [skills, setSkills] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
  const [interestInput, setInterestInput] = useState('');
  const [education, setEducation] = useState('');
  const [goals, setGoals] = useState('');

  const [loading, setLoading] = useState(false);
  const [buildingRole, setBuildingRole] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<CareerPathSuggestion[]>([]);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (profile) {
      setSkills(profile.skills ?? []);
      setInterests(profile.interests ?? []);
      setEducation([profile.degree, profile.university].filter(Boolean).join(' at ') || 'Undergraduate Computer Science');
    }
  }, [profile]);

  const addTag = (value: string, list: string[], setter: React.Dispatch<React.SetStateAction<string[]>>, clear: () => void, max: number) => {
    const clean = value.trim();
    if (!clean) return;
    if (list.some((item) => item.toLowerCase() === clean.toLowerCase())) {
      clear();
      return;
    }
    if (list.length >= max) {
      showToast(`Maximum ${max} items allowed.`, 'info');
      return;
    }
    setter([...list, clean]);
    clear();
  };

  const handleDiscover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (skills.length === 0) {
      showToast('Add at least one skill so AI can tailor your career paths.', 'error');
      return;
    }
    setLoading(true);
    setNotice('');
    try {
      // Persist updated skills & interests to Firestore profile
      await saveProfile({ skills, interests });

      const data = await apiRequest<{
        suggestions: CareerPathSuggestion[];
        aiFallback?: boolean;
        notice?: string;
      }>('/api/career-suggest', {
        method: 'POST',
        body: {
          skills,
          interests,
          education: education.trim() || 'University Student',
          goals: goals.trim(),
        },
      });
      setSuggestions(data.suggestions ?? []);
      if (data.notice) setNotice(data.notice);
      showToast(`Generated ${data.suggestions?.length ?? 0} career recommendations.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to generate career paths.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateRoadmap = async (path: CareerPathSuggestion) => {
    setBuildingRole(path.roleTitle);
    try {
      const existingRoles = profile?.targetRoles ?? [];
      if (!existingRoles.includes(path.roleTitle)) {
        await saveProfile({ targetRoles: [path.roleTitle, ...existingRoles].slice(0, 10) });
      }
      const res = await apiRequest<{
        roadmap: Omit<LearningRoadmap, 'id' | 'userId' | 'completedModuleIds' | 'createdAt' | 'updatedAt'>;
      }>('/api/roadmap', {
        method: 'POST',
        body: {
          targetRole: path.roleTitle,
          currentSkills: skills,
          education,
        },
      });
      await saveRoadmap(res.roadmap);
      onSelectRoleForLearning(path.roleTitle);
      showToast(`Roadmap for ${path.roleTitle} saved!`, 'success');
      onNavigate('learning');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to build roadmap.', 'error');
    } finally {
      setBuildingRole(null);
    }
  };

  return (
    <div className="space-y-8">
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="space-y-1.5">
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            AI Career Path Discovery
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Enter your current skills, interests, and education. Gemini analyzes market demand to recommend tailored career tracks with salary benchmarks and roadmaps.
          </p>
        </div>

        <form onSubmit={handleDiscover} className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Skills Tag Input */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Your Skills ({skills.length}/30)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={skillInput}
                  onChange={(e) => setSkillInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addTag(skillInput, skills, setSkills, () => setSkillInput(''), 30);
                    }
                  }}
                  placeholder="e.g. TypeScript, Python, SQL, Figma"
                  className="flex-1 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="button"
                  onClick={() => addTag(skillInput, skills, setSkills, () => setSkillInput(''), 30)}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium inline-flex items-center gap-1"
                >
                  <Plus className="w-4 h-4" />
                  Add
                </button>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                {skills.map((skill) => (
                  <button
                    key={skill}
                    type="button"
                    onClick={() => setSkills((prev) => prev.filter((s) => s !== skill))}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/60 dark:hover:text-rose-300 transition-colors"
                  >
                    <span>{skill}</span>
                    <X className="w-3 h-3" />
                  </button>
                ))}
              </div>
            </div>

            {/* Interests Tag Input */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Career Interests ({interests.length}/20)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={interestInput}
                  onChange={(e) => setInterestInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addTag(interestInput, interests, setInterests, () => setInterestInput(''), 20);
                    }
                  }}
                  placeholder="e.g. Applied AI, FinTech, Cloud Systems"
                  className="flex-1 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="button"
                  onClick={() => addTag(interestInput, interests, setInterests, () => setInterestInput(''), 20)}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium inline-flex items-center gap-1"
                >
                  <Plus className="w-4 h-4" />
                  Add
                </button>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                {interests.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setInterests((prev) => prev.filter((s) => s !== item))}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/60 dark:hover:text-rose-300 transition-colors"
                  >
                    <span>{item}</span>
                    <X className="w-3 h-3" />
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div>
              <label
                htmlFor="disc-edu"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Education & Major
              </label>
              <input
                id="disc-edu"
                type="text"
                value={education}
                onChange={(e) => setEducation(e.target.value)}
                placeholder="B.Tech in Computer Science, 3rd Year"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label
                htmlFor="disc-goals"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Target Timeline or Preferences (optional)
              </label>
              <input
                id="disc-goals"
                type="text"
                value={goals}
                onChange={(e) => setGoals(e.target.value)}
                placeholder="Looking for Summer 2027 remote or hybrid internships"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-end">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 transition-all disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Analyzing Career Paths...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Suggest Career Paths
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {notice && (
        <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300">
          {notice}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-pulse">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-64 rounded-xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      ) : suggestions.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center space-y-3">
          <Compass className="w-8 h-8 text-indigo-500 mx-auto" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Ready to map your career options
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Click "Suggest Career Paths" above to receive personalized role recommendations with salary ranges, skill requirements, and step-by-step roadmaps.
          </p>
        </div>
      ) : (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {suggestions.map((path) => (
            <article
              key={path.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between space-y-5 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                      {path.roleTitle}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                        {path.salaryRange}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                        <TrendingUp className="w-3.5 h-3.5" />
                        {path.growthOutlook}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Demand: {path.demandLevel}</span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-xl font-bold font-mono tabular-nums text-indigo-600 dark:text-indigo-400">
                      {path.matchPercentage}%
                    </span>
                    <p className="text-[11px] text-slate-500">Fit</p>
                  </div>
                </div>

                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {path.summary}
                </p>

                <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <p className="text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">Required Skills: </span>
                    {path.requiredSkills.join(' · ')}
                  </p>
                  {path.missingSkills.length > 0 && (
                    <p className="text-amber-700 dark:text-amber-400">
                      <span className="font-semibold">Focus Gaps: </span>
                      {path.missingSkills.join(' · ')}
                    </p>
                  )}
                  {path.topCompanies.length > 0 && (
                    <p className="text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">Hiring Companies: </span>
                      {path.topCompanies.join(' · ')}
                    </p>
                  )}
                </div>

                {path.roadmapSteps.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Path Milestones
                    </p>
                    <ul className="space-y-1.5">
                      {path.roadmapSteps.map((step, i) => (
                        <li key={i} className="text-xs text-slate-600 dark:text-slate-400 flex items-baseline gap-2">
                          <span className="font-mono text-indigo-600 dark:text-indigo-400 shrink-0">
                            {step.phase}:
                          </span>
                          <span>
                            <strong className="font-medium text-slate-800 dark:text-slate-200">{step.title}</strong> — {step.outcome}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end">
                <button
                  type="button"
                  disabled={buildingRole === path.roleTitle}
                  onClick={() => handleCreateRoadmap(path)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors disabled:opacity-60"
                >
                  {buildingRole === path.roleTitle ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Building Roadmap...
                    </>
                  ) : (
                    <>
                      Build Learning Roadmap
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
