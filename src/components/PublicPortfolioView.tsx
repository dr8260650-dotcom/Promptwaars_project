import React, { useEffect, useState } from 'react';
import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { ArrowLeft, ExternalLink, FolderGit2, Github, Globe, GraduationCap, Loader2 } from 'lucide-react';
import { db, safeUrl } from '../lib/firebase';
import type { PortfolioProject } from '../types/career';

interface PublicProfileData {
  userId: string;
  fullName: string;
  headline?: string;
  university?: string;
  degree?: string;
  graduationYear?: string;
  bio?: string;
  skills?: string[];
  githubUrl?: string;
  linkedinUrl?: string;
  isPublic: boolean;
}

export function PublicPortfolioView({
  uid,
  onExit,
}: {
  uid: string;
  onExit: () => void;
}) {
  const [profile, setProfile] = useState<PublicProfileData | null>(null);
  const [projects, setProjects] = useState<PortfolioProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const snap = await getDoc(doc(db, 'publicPortfolios', uid));
        if (!snap.exists()) {
          if (active) setError('This portfolio is private or does not exist.');
          return;
        }
        const data = snap.data() as PublicProfileData;
        if (!data.isPublic) {
          if (active) setError('This portfolio is currently set to private.');
          return;
        }
        if (active) setProfile(data);

        const q = query(
          collection(db, 'projects'),
          where('userId', '==', uid),
          where('isPublic', '==', true),
        );
        const projSnap = await getDocs(q);
        if (active) {
          setProjects(
            projSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PortfolioProject, 'id'>) })),
          );
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load public portfolio.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [uid]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
          <span className="text-lg font-bold tracking-tight font-display bg-gradient-to-r from-indigo-600 to-blue-600 bg-clip-text text-transparent">
            AI Career OS
          </span>
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Workspace
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-10 space-y-10">
        {loading ? (
          <div className="flex items-center justify-center py-24 text-slate-500 gap-3">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span>Loading portfolio...</span>
          </div>
        ) : error || !profile ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
            <h1 className="text-xl font-bold">Portfolio Unavailable</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">{error}</p>
          </div>
        ) : (
          <>
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 space-y-5">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-2">
                  <h1 className="text-3xl font-bold tracking-tight">{profile.fullName}</h1>
                  {profile.headline && (
                    <p className="text-base text-slate-600 dark:text-slate-300">{profile.headline}</p>
                  )}
                  {(profile.university || profile.degree) && (
                    <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                      <GraduationCap className="w-4 h-4 shrink-0" />
                      <span>
                        {[profile.degree, profile.university, profile.graduationYear ? `Class of ${profile.graduationYear}` : '']
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {safeUrl(profile.githubUrl) && (
                    <a
                      href={safeUrl(profile.githubUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Github className="w-4 h-4" />
                      GitHub
                    </a>
                  )}
                  {safeUrl(profile.linkedinUrl) && (
                    <a
                      href={safeUrl(profile.linkedinUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700"
                    >
                      <ExternalLink className="w-4 h-4" />
                      LinkedIn
                    </a>
                  )}
                </div>
              </div>

              {profile.bio && (
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
                  {profile.bio}
                </p>
              )}

              {(profile.skills ?? []).length > 0 && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-slate-700 dark:text-slate-200 mr-2">Core Skills:</span>
                  {(profile.skills ?? []).join(' · ')}
                </div>
              )}
            </section>

            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold">Featured Projects ({projects.length})</h2>
              </div>

              {projects.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-sm text-slate-500">
                  No public projects published yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {projects.map((proj) => (
                    <article
                      key={proj.id}
                      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col"
                    >
                      {safeUrl(proj.imageUrl) ? (
                        <div className="aspect-[16/9] bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <img
                            src={safeUrl(proj.imageUrl)}
                            alt={proj.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ) : (
                        <div className="aspect-[16/9] bg-gradient-to-br from-slate-100 to-indigo-50 dark:from-slate-800 dark:to-indigo-950/40 flex items-center justify-center">
                          <FolderGit2 className="w-8 h-8 text-indigo-500" />
                        </div>
                      )}
                      <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                        <div className="space-y-2">
                          <h3 className="text-lg font-bold text-slate-900 dark:text-white">{proj.title}</h3>
                          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                            {proj.description}
                          </p>
                        </div>

                        <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                          {proj.techStack.length > 0 && (
                            <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                              {proj.techStack.join(' · ')}
                            </p>
                          )}
                          <div className="flex items-center gap-3">
                            {safeUrl(proj.githubUrl) && (
                              <a
                                href={safeUrl(proj.githubUrl)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400"
                              >
                                <Github className="w-3.5 h-3.5" />
                                Source Code
                              </a>
                            )}
                            {safeUrl(proj.liveUrl) && (
                              <a
                                href={safeUrl(proj.liveUrl)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                              >
                                <Globe className="w-3.5 h-3.5" />
                                Live Demo
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
