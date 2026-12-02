import React, { useMemo } from 'react';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Compass,
  FolderGit2,
  Sparkles,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { useCareerData } from '../context/CareerDataContext';
import type { NavSection } from '../types/career';

export function DashboardPage({ onNavigate }: { onNavigate: (section: NavSection) => void }) {
  const { user } = useAuth();
  const { profile, projects, roadmaps, savedJobs, applications, loadingData } = useCareerData();

  const profileCompletion = useMemo(() => {
    if (!profile) return 0;
    const checks = [
      Boolean(profile.fullName?.trim()),
      Boolean(profile.headline?.trim()),
      Boolean(profile.university?.trim()),
      Boolean(profile.degree?.trim()),
      Boolean(profile.bio?.trim()),
      (profile.skills?.length ?? 0) >= 3,
      (profile.interests?.length ?? 0) >= 1,
      Boolean(profile.githubUrl?.trim() || profile.linkedinUrl?.trim()),
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [profile]);

  const roadmapStats = useMemo(() => {
    const totalModules = roadmaps.reduce((sum, r) => sum + (r.modules?.length ?? 0), 0);
    const completedModules = roadmaps.reduce((sum, r) => sum + (r.completedModuleIds?.length ?? 0), 0);
    const pct = totalModules > 0 ? Math.round((completedModules / totalModules) * 100) : 0;
    return { totalModules, completedModules, pct };
  }, [roadmaps]);

  const readinessScore = useMemo(() => {
    const base = profileCompletion * 0.4;
    const skillPts = Math.min(25, (profile?.skills?.length ?? 0) * 4);
    const projectPts = Math.min(20, projects.length * 10);
    const learningPts = roadmapStats.totalModules > 0 ? Math.round(roadmapStats.pct * 0.15) : roadmaps.length > 0 ? 5 : 0;
    return Math.min(100, Math.round(base + skillPts + projectPts + learningPts));
  }, [profile?.skills?.length, profileCompletion, projects.length, roadmapStats, roadmaps.length]);

  const chartData = useMemo(
    () => [
      { name: 'Profile', score: profileCompletion },
      { name: 'Skills', score: Math.min(100, (profile?.skills?.length ?? 0) * 15) },
      { name: 'Projects', score: Math.min(100, projects.length * 35) },
      { name: 'Roadmap', score: roadmapStats.pct || (roadmaps.length > 0 ? 25 : 0) },
      { name: 'Outreach', score: Math.min(100, applications.length * 25) },
    ],
    [applications.length, profile?.skills?.length, profileCompletion, projects.length, roadmapStats.pct, roadmaps.length],
  );

  const pipelineCounts = useMemo(() => {
    const stages = { Applied: 0, Interview: 0, Offer: 0, Rejected: 0 };
    for (const app of applications) {
      if (app.status in stages) {
        stages[app.status] += 1;
      }
    }
    return [
      { stage: 'Applied', count: stages.Applied, color: '#4F46E5' },
      { stage: 'Interview', count: stages.Interview, color: '#2563EB' },
      { stage: 'Offer', count: stages.Offer, color: '#16A34A' },
      { stage: 'Rejected', count: stages.Rejected, color: '#64748B' },
    ];
  }, [applications]);

  const recentActivities = useMemo(() => {
    const items: Array<{ id: string; label: string; detail: string; target: NavSection }> = [];
    for (const app of applications.slice(0, 2)) {
      items.push({
        id: `app-${app.id}`,
        label: `Application · ${app.status}`,
        detail: `${app.title} at ${app.company}`,
        target: 'jobs',
      });
    }
    for (const proj of projects.slice(0, 2)) {
      items.push({
        id: `proj-${proj.id}`,
        label: 'Portfolio Project',
        detail: proj.title,
        target: 'portfolio',
      });
    }
    for (const road of roadmaps.slice(0, 2)) {
      items.push({
        id: `road-${road.id}`,
        label: 'Learning Roadmap',
        detail: `${road.targetRole} (${road.completedModuleIds?.length ?? 0}/${road.modules?.length ?? 0} modules)`,
        target: 'learning',
      });
    }
    for (const job of savedJobs.slice(0, 1)) {
      items.push({
        id: `saved-${job.id}`,
        label: 'Saved Opportunity',
        detail: `${job.title} at ${job.company}`,
        target: 'jobs',
      });
    }
    return items.slice(0, 5);
  }, [applications, projects, roadmaps, savedJobs]);

  const nextSteps = useMemo(() => {
    const steps: Array<{
      title: string;
      description: string;
      actionLabel: string;
      target: NavSection;
      done: boolean;
    }> = [
      {
        title: 'Complete your student profile & skills',
        description: 'Add your university, degree, and at least 5 technical skills for accurate AI matching.',
        actionLabel: profileCompletion >= 80 ? 'Review Profile' : 'Complete Profile',
        target: 'settings',
        done: profileCompletion >= 80,
      },
      {
        title: 'Discover AI-matched career paths',
        description: 'Generate 3–5 tailored career trajectories with salary benchmarks and skill requirements.',
        actionLabel: 'Explore Careers',
        target: 'discovery',
        done: roadmaps.length > 0,
      },
      {
        title: 'Publish your first portfolio project',
        description: 'Showcase your GitHub repositories and live demos to share with recruiters.',
        actionLabel: projects.length > 0 ? 'Manage Portfolio' : 'Add Project',
        target: 'portfolio',
        done: projects.length > 0,
      },
      {
        title: 'Track internships & AI match scores',
        description: 'Browse live listings, compute Gemini match scores, and manage applications on your Kanban board.',
        actionLabel: 'Browse Jobs',
        target: 'jobs',
        done: applications.length > 0,
      },
    ];
    return steps;
  }, [applications.length, profileCompletion, projects.length, roadmaps.length]);

  if (loadingData) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-24 rounded-xl bg-slate-200 dark:bg-slate-800" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 rounded-xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-72 rounded-xl bg-slate-200 dark:bg-slate-800" />
          <div className="h-72 rounded-xl bg-slate-200 dark:bg-slate-800" />
        </div>
      </div>
    );
  }

  const firstName = (profile?.fullName || user?.displayName || 'Student').split(' ')[0];

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
            {profile?.degree || 'Student Career Workspace'}
            {profile?.university ? ` · ${profile.university}` : ''}
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Welcome back, {firstName}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            Monitor your career readiness, track upskilling milestones, and apply to high-fit internships from one workspace.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('discovery')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 transition-all whitespace-nowrap"
          >
            <Compass className="w-4 h-4" />
            Discover Careers
          </button>
          <button
            type="button"
            onClick={() => onNavigate('jobs')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Briefcase className="w-4 h-4" />
            Find Internships
          </button>
        </div>
      </section>

      {/* KPI Metrics Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Profile Completion</p>
          <div className="flex items-baseline justify-between">
            <span className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {profileCompletion}%
            </span>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Edit
            </button>
          </div>
          <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-indigo-600 rounded-full transition-all duration-300"
              style={{ width: `${profileCompletion}%` }}
            />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Career Readiness Score</p>
          <div className="flex items-baseline justify-between">
            <span className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {readinessScore}
              <span className="text-sm font-normal text-slate-400">/100</span>
            </span>
            <span className="text-xs text-slate-500">
              {readinessScore >= 75 ? 'Interview Ready' : readinessScore >= 50 ? 'Building Momentum' : 'Getting Started'}
            </span>
          </div>
          <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-indigo-600 to-blue-500 rounded-full transition-all duration-300"
              style={{ width: `${readinessScore}%` }}
            />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Learning Progress</p>
          <div className="flex items-baseline justify-between">
            <span className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {roadmapStats.completedModules}
              <span className="text-sm font-normal text-slate-400">/{roadmapStats.totalModules}</span>
            </span>
            <span className="text-xs text-slate-500">{roadmaps.length} roadmaps</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">Modules completed across active tracks</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Portfolio & Pipeline</p>
          <div className="flex items-baseline justify-between">
            <span className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {projects.length}
              <span className="text-sm font-normal text-slate-400"> proj</span>
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {applications.length} applied · {savedJobs.length} saved
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">Synced live to Firestore</p>
        </div>
      </section>

      {/* Charts & Activity */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Readiness Breakdown
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Real-time balance across profile, skills, portfolio projects, learning, and applications
              </p>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94A3B8" opacity={0.2} vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(79, 70, 229, 0.06)' }}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #CBD5E1',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="score" radius={[6, 6, 0, 0]} maxBarSize={48}>
                  {chartData.map((_, index) => (
                    <Cell key={index} fill={index % 2 === 0 ? '#4F46E5' : '#2563EB'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Application Funnel</h3>
            <button
              type="button"
              onClick={() => onNavigate('jobs')}
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Open Kanban
            </button>
          </div>

          <div className="space-y-3">
            {pipelineCounts.map((item) => (
              <div key={item.stage} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-300">{item.stage}</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                    {item.count}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${applications.length > 0 ? Math.max(8, (item.count / applications.length) * 100) : 0}%`,
                      backgroundColor: item.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">Recent Activity</h4>
            {recentActivities.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No activity recorded yet. Start by exploring career paths or adding a project.
              </p>
            ) : (
              <ul className="space-y-2">
                {recentActivities.map((act) => (
                  <li key={act.id}>
                    <button
                      type="button"
                      onClick={() => onNavigate(act.target)}
                      className="w-full text-left py-1.5 px-2.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                    >
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{act.label}</p>
                      <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{act.detail}</p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* Recommended Next Steps */}
      <section className="space-y-4">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">Recommended Next Steps</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {nextSteps.map((step) => (
            <div
              key={step.title}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex items-start justify-between gap-4 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors"
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 ${
                      step.done ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-300 dark:text-slate-700'
                    }`}
                  />
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">{step.title}</h4>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed pl-6">
                  {step.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate(step.target)}
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition-colors whitespace-nowrap"
              >
                {step.actionLabel}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Quick Tools Footer */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('learning')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors flex items-center gap-4"
        >
          <BookOpen className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">Skill-Gap Analysis</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Benchmark against target roles</p>
          </div>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('portfolio')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors flex items-center gap-4"
        >
          <FolderGit2 className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">Shareable Portfolio</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Publish projects & GitHub links</p>
          </div>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('assistant')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors flex items-center gap-4"
        >
          <Sparkles className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">AI Career Coach</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Resume & mock interview prep</p>
          </div>
        </button>
      </section>
    </div>
  );
}
