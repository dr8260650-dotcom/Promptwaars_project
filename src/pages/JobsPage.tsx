import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Briefcase,
  ExternalLink,
  Kanban,
  Loader2,
  MapPin,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useCareerData } from '../context/CareerDataContext';
import { apiRequest } from '../lib/apiClient';
import { safeUrl } from '../lib/firebase';
import { useToast } from '../components/Toast';
import type { ApplicationStatus, JobOpportunity } from '../types/career';

const JOB_SOURCES = [
  { name: 'LinkedIn', abbr: 'in', color: 'bg-sky-600 text-white', url: 'https://www.linkedin.com/jobs/' },
  { name: 'Internshala', abbr: 'IS', color: 'bg-blue-600 text-white', url: 'https://internshala.com/internships/' },
  { name: 'Indeed', abbr: 'id', color: 'bg-indigo-700 text-white', url: 'https://www.indeed.com/' },
  { name: 'Naukri', abbr: 'NK', color: 'bg-blue-700 text-white', url: 'https://www.naukri.com/' },
  { name: 'Glassdoor', abbr: 'GD', color: 'bg-emerald-600 text-white', url: 'https://www.glassdoor.com/Job/index.htm' },
  { name: 'Unstop', abbr: 'UN', color: 'bg-indigo-600 text-white', url: 'https://unstop.com/internships' },
  { name: 'Wellfound', abbr: 'WF', color: 'bg-slate-900 text-white dark:bg-slate-700', url: 'https://wellfound.com/jobs' },
  { name: 'Google Careers', abbr: 'G', color: 'bg-blue-500 text-white', url: 'https://www.google.com/about/careers/applications/jobs/results/' },
  { name: 'Microsoft Careers', abbr: 'MS', color: 'bg-slate-800 text-white', url: 'https://careers.microsoft.com/students/us/en' },
  { name: 'Amazon Jobs', abbr: 'AM', color: 'bg-amber-600 text-white', url: 'https://www.amazon.jobs/en/teams/internships-for-students' },
  { name: 'Govt Internship', abbr: 'IN', color: 'bg-emerald-700 text-white', url: 'https://internship.aicte-india.org/' },
];

const KANBAN_COLUMNS: ApplicationStatus[] = ['Applied', 'Interview', 'Offer', 'Rejected'];

export function JobsPage() {
  const {
    profile,
    savedJobs,
    applications,
    toggleSaveJob,
    applyToJob,
    updateApplication,
    deleteApplication,
  } = useCareerData();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'browse' | 'saved' | 'kanban'>('browse');
  const [jobs, setJobs] = useState<JobOpportunity[]>([]);
  const [liveSources, setLiveSources] = useState<string[]>([]);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [jobsError, setJobsError] = useState('');

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'All' | 'Internship' | 'Full-time' | 'Remote'>('All');
  const [locationFilter, setLocationFilter] = useState('');
  const [skillFilter, setSkillFilter] = useState('');
  const [sortBy, setSortBy] = useState<'recent' | 'stipend' | 'match'>('recent');

  const [matchingAll, setMatchingAll] = useState(false);
  const [matchingJobId, setMatchingJobId] = useState<string | null>(null);
  const [matchMap, setMatchMap] = useState<Record<string, { score: number; reasons: string[] }>>({});
  const [editingNotesId, setEditingNotesId] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState('');

  useEffect(() => {
    let active = true;
    async function loadJobs() {
      setLoadingJobs(true);
      setJobsError('');
      try {
        const res = await apiRequest<{ jobs: JobOpportunity[]; liveSources: string[] }>('/api/jobs', {
          requireAuth: false,
        });
        if (active) {
          setJobs(res.jobs ?? []);
          setLiveSources(res.liveSources ?? []);
        }
      } catch (err) {
        if (active) {
          setJobsError(err instanceof Error ? err.message : 'Unable to load opportunities.');
        }
      } finally {
        if (active) setLoadingJobs(false);
      }
    }
    void loadJobs();
    return () => {
      active = false;
    };
  }, []);

  const filteredJobs = useMemo(() => {
    const q = search.trim().toLowerCase();
    const loc = locationFilter.trim().toLowerCase();
    const sk = skillFilter.trim().toLowerCase();

    const list = jobs
      .map((j) => {
        const m = matchMap[j.id];
        return m ? { ...j, matchScore: m.score, matchReasons: m.reasons } : j;
      })
      .filter((job) => {
        if (typeFilter !== 'All' && job.type !== typeFilter) return false;
        if (loc && !job.location.toLowerCase().includes(loc)) return false;
        if (
          sk &&
          !job.skills.some((s) => s.toLowerCase().includes(sk)) &&
          !job.title.toLowerCase().includes(sk)
        ) {
          return false;
        }
        if (q) {
          const hay = `${job.title} ${job.company} ${job.location} ${job.source} ${job.skills.join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

    if (sortBy === 'stipend') {
      list.sort((a, b) => b.stipendNumeric - a.stipendNumeric);
    } else if (sortBy === 'match') {
      list.sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0));
    } else {
      list.sort((a, b) => b.postedTimestamp - a.postedTimestamp);
    }
    return list;
  }, [jobs, locationFilter, matchMap, search, skillFilter, sortBy, typeFilter]);

  const runAiMatch = async (targetJobs: JobOpportunity[]) => {
    if (targetJobs.length === 0) return;
    const isSingle = targetJobs.length === 1;
    if (isSingle) setMatchingJobId(targetJobs[0].id);
    else setMatchingAll(true);

    try {
      const payloadJobs = targetJobs.slice(0, 10).map((j) => ({
        id: j.id,
        title: j.title,
        company: j.company,
        skills: j.skills,
        description: j.description.slice(0, 300),
      }));

      const res = await apiRequest<{
        matches: Array<{ id: string; matchScore: number; reasons: string[] }>;
      }>('/api/jobs/match', {
        method: 'POST',
        body: {
          studentSkills: profile?.skills ?? ['TypeScript', 'Python'],
          targetRoles: profile?.targetRoles ?? [],
          jobs: payloadJobs,
        },
      });

      setMatchMap((prev) => {
        const next = { ...prev };
        for (const m of res.matches ?? []) {
          next[m.id] = { score: m.matchScore, reasons: m.reasons };
        }
        return next;
      });
      showToast(
        isSingle ? 'AI Match Score calculated.' : `Scored ${res.matches?.length ?? 0} opportunities with Gemini.`,
        'success',
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to calculate AI match.', 'error');
    } finally {
      setMatchingAll(false);
      setMatchingJobId(null);
    }
  };

  const handleApply = async (job: JobOpportunity) => {
    try {
      await applyToJob(job);
      showToast(`Tracked "${job.title}" in Applied column.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to track application.', 'error');
    }
  };

  const handleSaveToggle = async (job: JobOpportunity) => {
    try {
      const saved = await toggleSaveJob(job);
      showToast(saved ? 'Job saved.' : 'Removed from saved jobs.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update saved job.', 'error');
    }
  };

  return (
    <div className="space-y-8">
      {/* Clickable Sources Directory */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Career & Internship Portals</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Jump directly to verified university, startup, enterprise, and government internship portals.
            </p>
          </div>
          {liveSources.length > 0 && (
            <span className="text-xs font-mono text-indigo-600 dark:text-indigo-400">
              Feed: {liveSources.join(' · ')}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
          {JOB_SOURCES.map((src) => (
            <a
              key={src.name}
              href={src.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-2.5 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-600 bg-slate-50/50 dark:bg-slate-950/40 transition-colors"
            >
              <span
                className={`w-7 h-7 rounded-md text-[11px] font-bold flex items-center justify-center shrink-0 ${src.color}`}
              >
                {src.abbr}
              </span>
              <span className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate flex-1">
                {src.name}
              </span>
              <ExternalLink className="w-3 h-3 text-slate-400 group-hover:text-indigo-500 shrink-0" />
            </a>
          ))}
        </div>
      </section>

      {/* Main View Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setTab('browse')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'browse'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Opportunities ({filteredJobs.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('saved')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'saved'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Saved ({savedJobs.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('kanban')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'kanban'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Kanban className="w-3.5 h-3.5" />
            Application Tracker ({applications.length})
          </button>
        </div>

        {tab === 'browse' && filteredJobs.length > 0 && (
          <button
            type="button"
            disabled={matchingAll}
            onClick={() => runAiMatch(filteredJobs)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 transition-all disabled:opacity-60"
          >
            {matchingAll ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            Score Top 10 Matches with AI
          </button>
        )}
      </div>

      {/* TAB 1: BROWSE OPPORTUNITIES */}
      {tab === 'browse' && (
        <div className="space-y-6">
          {/* Filters Toolbar */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="relative md:col-span-2">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search role, company, or portal..."
                  className="w-full pl-9 pr-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <input
                type="text"
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                placeholder="Filter location (e.g. Remote)"
                className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />

              <input
                type="text"
                value={skillFilter}
                onChange={(e) => setSkillFilter(e.target.value)}
                placeholder="Filter skill (e.g. React, Python)"
                className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['All', 'Internship', 'Full-time', 'Remote'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTypeFilter(t)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      typeFilter === t
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-500">Sort by:</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'recent' | 'stipend' | 'match')}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200"
                >
                  <option value="recent">Most Recent</option>
                  <option value="stipend">Highest Stipend / Salary</option>
                  <option value="match">AI Match Score</option>
                </select>
              </div>
            </div>
          </div>

          {loadingJobs ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-pulse">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-52 rounded-xl bg-slate-200 dark:bg-slate-800" />
              ))}
            </div>
          ) : jobsError ? (
            <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl p-6 text-sm text-rose-700 dark:text-rose-300">
              {jobsError}
            </div>
          ) : filteredJobs.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center space-y-2">
              <Briefcase className="w-8 h-8 text-slate-400 mx-auto" />
              <h3 className="text-base font-bold">No matching opportunities</h3>
              <p className="text-sm text-slate-500">Try clearing one of your search or skill filters.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredJobs.map((job) => {
                const isSaved = savedJobs.some((s) => s.jobId === job.id);
                const appRecord = applications.find((a) => a.jobId === job.id);
                const isMatching = matchingJobId === job.id;

                return (
                  <article
                    key={job.id}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between space-y-4 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          {safeUrl(job.logoUrl) ? (
                            <img
                              src={safeUrl(job.logoUrl)}
                              alt={job.company}
                              referrerPolicy="no-referrer"
                              className="w-11 h-11 rounded-lg object-contain bg-white border border-slate-200 p-1 shrink-0"
                            />
                          ) : (
                            <div className="w-11 h-11 rounded-lg bg-indigo-50 dark:bg-indigo-950/70 border border-indigo-100 dark:border-indigo-900 text-indigo-700 dark:text-indigo-300 font-bold text-sm flex items-center justify-center shrink-0">
                              {job.logoInitials}
                            </div>
                          )}

                          <div className="min-w-0">
                            <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                              {job.title}
                            </h3>
                            <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                              {job.company}
                            </p>
                          </div>
                        </div>

                        <span className="text-xs font-medium text-indigo-600 dark:text-indigo-400 shrink-0">
                          {job.source}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" />
                          {job.location}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{job.type}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                          {job.stipend}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{job.postedAt}</span>
                      </div>

                      <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                        {job.description}
                      </p>

                      {job.skills.length > 0 && (
                        <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                          {job.skills.join(' · ')}
                        </p>
                      )}

                      {job.matchScore !== undefined && (
                        <div className="p-3 rounded-lg bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/60 space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-indigo-700 dark:text-indigo-300">
                              Gemini AI Match
                            </span>
                            <span className="font-mono tabular-nums font-bold text-indigo-700 dark:text-indigo-300">
                              {job.matchScore}%
                            </span>
                          </div>
                          {(job.matchReasons ?? []).map((reason, idx) => (
                            <p key={idx} className="text-[11px] text-slate-600 dark:text-slate-300">
                              • {reason}
                            </p>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleSaveToggle(job)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                            isSaved
                              ? 'border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                              : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          {isSaved ? <BookmarkCheck className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
                          {isSaved ? 'Saved' : 'Save'}
                        </button>

                        <button
                          type="button"
                          disabled={isMatching}
                          onClick={() => runAiMatch([job])}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
                        >
                          {isMatching ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                          )}
                          {job.matchScore !== undefined ? `${job.matchScore}% Match` : 'Match %'}
                        </button>
                      </div>

                      {safeUrl(job.applyUrl) ? (
                        <a
                          href={safeUrl(job.applyUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => void handleApply(job)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors"
                        >
                          {appRecord ? `Tracked (${appRecord.status})` : 'Apply & Track'}
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleApply(job)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors"
                        >
                          {appRecord ? `Tracked (${appRecord.status})` : 'Track Application'}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: SAVED JOBS */}
      {tab === 'saved' && (
        <div className="space-y-4">
          {savedJobs.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center space-y-2">
              <Bookmark className="w-8 h-8 text-slate-400 mx-auto" />
              <h3 className="text-base font-bold">No saved opportunities yet</h3>
              <p className="text-sm text-slate-500">Bookmark roles in the Opportunities tab to revisit them later.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {savedJobs.map((saved) => (
                <div
                  key={saved.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-slate-900 dark:text-white">{saved.title}</h3>
                        <p className="text-sm text-slate-600 dark:text-slate-300">{saved.company}</p>
                      </div>
                      <span className="text-xs text-indigo-600 dark:text-indigo-400">{saved.source}</span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {saved.location} · {saved.type} · {saved.stipend}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() =>
                        handleSaveToggle({
                          id: saved.jobId,
                          title: saved.title,
                          company: saved.company,
                          logoInitials: saved.company.slice(0, 2).toUpperCase(),
                          location: saved.location,
                          type: (saved.type as JobOpportunity['type']) || 'Internship',
                          stipend: saved.stipend,
                          stipendNumeric: 0,
                          skills: saved.skills ?? [],
                          postedAt: saved.postedAt,
                          postedTimestamp: 0,
                          source: (saved.source as JobOpportunity['source']) || 'LinkedIn',
                          applyUrl: saved.applyUrl,
                          description: '',
                        })
                      }
                      className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline"
                    >
                      Remove
                    </button>

                    <a
                      href={safeUrl(saved.applyUrl) || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() =>
                        void handleApply({
                          id: saved.jobId,
                          title: saved.title,
                          company: saved.company,
                          logoInitials: saved.company.slice(0, 2).toUpperCase(),
                          location: saved.location,
                          type: (saved.type as JobOpportunity['type']) || 'Internship',
                          stipend: saved.stipend,
                          stipendNumeric: 0,
                          skills: saved.skills ?? [],
                          postedAt: saved.postedAt,
                          postedTimestamp: 0,
                          source: (saved.source as JobOpportunity['source']) || 'LinkedIn',
                          applyUrl: saved.applyUrl,
                          description: '',
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700"
                    >
                      Apply & Track
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: KANBAN APPLICATION TRACKER */}
      {tab === 'kanban' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
          {KANBAN_COLUMNS.map((column) => {
            const colItems = applications.filter((a) => a.status === column);
            return (
              <div
                key={column}
                className="bg-slate-100/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 min-h-[260px]"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{column}</h3>
                  <span className="text-xs font-mono tabular-nums font-semibold text-slate-500">
                    {colItems.length}
                  </span>
                </div>

                {colItems.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                    No applications in {column}.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {colItems.map((app) => (
                      <div
                        key={app.id}
                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                              {app.title}
                            </p>
                            <p className="text-xs text-slate-600 dark:text-slate-400">{app.company}</p>
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteApplication(app.id);
                              showToast('Application removed.', 'info');
                            }}
                            aria-label="Delete application"
                            className="p-1 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <p className="text-[11px] text-slate-500">
                          {app.source} · {app.stipend}
                        </p>

                        {editingNotesId === app.id ? (
                          <div className="space-y-2">
                            <textarea
                              rows={2}
                              value={notesDraft}
                              onChange={(e) => setNotesDraft(e.target.value)}
                              placeholder="Interview date, recruiter contact..."
                              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingNotesId(null)}
                                className="text-[11px] text-slate-500"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await updateApplication(app.id, { notes: notesDraft });
                                  setEditingNotesId(null);
                                  showToast('Notes saved.', 'success');
                                }}
                                className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400"
                              >
                                Save
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNotesId(app.id);
                              setNotesDraft(app.notes ?? '');
                            }}
                            className="w-full text-left text-[11px] text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                          >
                            {app.notes ? app.notes : '+ Add interview notes'}
                          </button>
                        )}

                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                          <select
                            value={app.status}
                            aria-label="Move application stage"
                            onChange={async (e) => {
                              const next = e.target.value as ApplicationStatus;
                              await updateApplication(app.id, { status: next });
                              showToast(`Moved to ${next}.`, 'success');
                            }}
                            className="text-xs px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200"
                          >
                            {KANBAN_COLUMNS.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>

                          {safeUrl(app.applyUrl) && (
                            <a
                              href={safeUrl(app.applyUrl)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
                            >
                              Link
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
