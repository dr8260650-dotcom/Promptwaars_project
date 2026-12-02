import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useAuth } from './AuthContext';
import type {
  ApplicationStatus,
  ChatMessageItem,
  JobApplication,
  JobOpportunity,
  LearningRoadmap,
  PortfolioProject,
  SavedJobItem,
  StudentProfile,
} from '../types/career';

interface CareerDataContextValue {
  profile: StudentProfile | null;
  projects: PortfolioProject[];
  roadmaps: LearningRoadmap[];
  savedJobs: SavedJobItem[];
  applications: JobApplication[];
  chatMessages: ChatMessageItem[];
  loadingData: boolean;
  saveProfile: (updates: Partial<StudentProfile>) => Promise<void>;
  addProject: (project: Omit<PortfolioProject, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateProject: (id: string, updates: Partial<PortfolioProject>) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  saveRoadmap: (roadmap: Omit<LearningRoadmap, 'id' | 'userId' | 'completedModuleIds' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  toggleRoadmapModule: (roadmapId: string, moduleId: string) => Promise<void>;
  deleteRoadmap: (roadmapId: string) => Promise<void>;
  toggleSaveJob: (job: JobOpportunity) => Promise<boolean>;
  applyToJob: (job: JobOpportunity, notes?: string) => Promise<void>;
  updateApplication: (id: string, updates: { status?: ApplicationStatus; notes?: string }) => Promise<void>;
  deleteApplication: (id: string) => Promise<void>;
  addChatMessage: (role: 'user' | 'assistant', content: string) => Promise<void>;
  clearChatHistory: () => Promise<void>;
}

const CareerDataContext = createContext<CareerDataContextValue | null>(null);

function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  if (typeof ts === 'object' && 'toMillis' in (ts as Record<string, unknown>)) {
    try {
      return (ts as { toMillis: () => number }).toMillis();
    } catch {
      return 0;
    }
  }
  if (typeof ts === 'object' && 'seconds' in (ts as Record<string, unknown>)) {
    return Number((ts as { seconds: number }).seconds) * 1000;
  }
  return 0;
}

export function CareerDataProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [projects, setProjects] = useState<PortfolioProject[]>([]);
  const [roadmaps, setRoadmaps] = useState<LearningRoadmap[]>([]);
  const [savedJobs, setSavedJobs] = useState<SavedJobItem[]>([]);
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessageItem[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  const isReady = Boolean(user && user.emailVerified);

  useEffect(() => {
    if (!isReady || !user) {
      setProfile(null);
      setProjects([]);
      setRoadmaps([]);
      setSavedJobs([]);
      setApplications([]);
      setChatMessages([]);
      setLoadingData(false);
      return;
    }

    setLoadingData(true);
    const uid = user.uid;

    const unsubProfile = onSnapshot(
      doc(db, 'profiles', uid),
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as StudentProfile);
        }
        setLoadingData(false);
      },
      (error) => handleFirestoreError(error, OperationType.GET, `profiles/${uid}`),
    );

    const unsubProjects = onSnapshot(
      query(collection(db, 'projects'), where('userId', '==', uid)),
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PortfolioProject, 'id'>) }));
        items.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setProjects(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'projects'),
    );

    const unsubRoadmaps = onSnapshot(
      query(collection(db, 'roadmaps'), where('userId', '==', uid)),
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LearningRoadmap, 'id'>) }));
        items.sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));
        setRoadmaps(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'roadmaps'),
    );

    const unsubSavedJobs = onSnapshot(
      query(collection(db, 'savedJobs'), where('userId', '==', uid)),
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SavedJobItem, 'id'>) }));
        items.sort((a, b) => toMillis(b.savedAt) - toMillis(a.savedAt));
        setSavedJobs(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'savedJobs'),
    );

    const unsubApps = onSnapshot(
      query(collection(db, 'applications'), where('userId', '==', uid)),
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<JobApplication, 'id'>) }));
        items.sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));
        setApplications(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'applications'),
    );

    const unsubChat = onSnapshot(
      query(collection(db, 'chatHistory'), where('userId', '==', uid)),
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChatMessageItem, 'id'>) }));
        items.sort((a, b) => toMillis(a.createdAt) - toMillis(b.createdAt));
        setChatMessages(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'chatHistory'),
    );

    return () => {
      unsubProfile();
      unsubProjects();
      unsubRoadmaps();
      unsubSavedJobs();
      unsubApps();
      unsubChat();
    };
  }, [isReady, user]);

  const computeReadinessScore = (p: Partial<StudentProfile>, projCount: number, roadCount: number) => {
    let score = 20;
    if ((p.fullName ?? '').trim().length > 1) score += 10;
    if ((p.university ?? '').trim().length > 1) score += 10;
    if ((p.bio ?? '').trim().length > 10) score += 10;
    if ((p.skills ?? []).length >= 3) score += 15;
    if ((p.githubUrl ?? '').trim().length > 5 || (p.linkedinUrl ?? '').trim().length > 5) score += 10;
    if (projCount > 0) score += 15;
    if (roadCount > 0) score += 10;
    return Math.min(100, score);
  };

  const saveProfile = useCallback(
    async (updates: Partial<StudentProfile>) => {
      if (!user) throw new Error('Must be signed in.');
      const uid = user.uid;
      const merged: StudentProfile = {
        userId: uid,
        fullName: (updates.fullName ?? profile?.fullName ?? user.displayName ?? 'Student').slice(0, 120),
        headline: (updates.headline ?? profile?.headline ?? '').slice(0, 160),
        university: (updates.university ?? profile?.university ?? '').slice(0, 160),
        degree: (updates.degree ?? profile?.degree ?? '').slice(0, 120),
        graduationYear: (updates.graduationYear ?? profile?.graduationYear ?? '').slice(0, 10),
        location: (updates.location ?? profile?.location ?? '').slice(0, 120),
        bio: (updates.bio ?? profile?.bio ?? '').slice(0, 1500),
        skills: (updates.skills ?? profile?.skills ?? []).slice(0, 30),
        interests: (updates.interests ?? profile?.interests ?? []).slice(0, 20),
        targetRoles: (updates.targetRoles ?? profile?.targetRoles ?? []).slice(0, 10),
        careerReadinessScore: 0,
        githubUrl: (updates.githubUrl ?? profile?.githubUrl ?? '').slice(0, 300),
        linkedinUrl: (updates.linkedinUrl ?? profile?.linkedinUrl ?? '').slice(0, 300),
        portfolioPublic: updates.portfolioPublic ?? profile?.portfolioPublic ?? true,
      };
      merged.careerReadinessScore =
        updates.careerReadinessScore ?? computeReadinessScore(merged, projects.length, roadmaps.length);

      try {
        await setDoc(doc(db, 'profiles', uid), {
          ...merged,
          updatedAt: serverTimestamp(),
        });

        await setDoc(doc(db, 'publicPortfolios', uid), {
          userId: uid,
          fullName: merged.fullName,
          headline: merged.headline,
          university: merged.university,
          degree: merged.degree,
          graduationYear: merged.graduationYear,
          bio: merged.bio,
          skills: merged.skills,
          githubUrl: merged.githubUrl,
          linkedinUrl: merged.linkedinUrl,
          isPublic: merged.portfolioPublic,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `profiles/${uid}`);
      }
    },
    [profile, projects.length, roadmaps.length, user],
  );

  const addProject = useCallback(
    async (project: Omit<PortfolioProject, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
      if (!user) throw new Error('Must be signed in.');
      const docId = `proj_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      try {
        await setDoc(doc(db, 'projects', docId), {
          userId: user.uid,
          title: project.title.trim().slice(0, 140),
          description: project.description.trim().slice(0, 2000),
          techStack: (project.techStack ?? []).slice(0, 15),
          githubUrl: (project.githubUrl ?? '').trim().slice(0, 400),
          liveUrl: (project.liveUrl ?? '').trim().slice(0, 400),
          imageUrl: (project.imageUrl ?? '').trim().slice(0, 500),
          isPublic: Boolean(project.isPublic),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `projects/${docId}`);
      }
    },
    [user],
  );

  const updateProject = useCallback(
    async (id: string, updates: Partial<PortfolioProject>) => {
      if (!user) throw new Error('Must be signed in.');
      try {
        const cleanUpdates: Record<string, unknown> = {
          updatedAt: serverTimestamp(),
        };
        if (updates.title !== undefined) cleanUpdates.title = updates.title.trim().slice(0, 140);
        if (updates.description !== undefined) cleanUpdates.description = updates.description.trim().slice(0, 2000);
        if (updates.techStack !== undefined) cleanUpdates.techStack = updates.techStack.slice(0, 15);
        if (updates.githubUrl !== undefined) cleanUpdates.githubUrl = updates.githubUrl.trim().slice(0, 400);
        if (updates.liveUrl !== undefined) cleanUpdates.liveUrl = updates.liveUrl.trim().slice(0, 400);
        if (updates.imageUrl !== undefined) cleanUpdates.imageUrl = updates.imageUrl.trim().slice(0, 500);
        if (updates.isPublic !== undefined) cleanUpdates.isPublic = Boolean(updates.isPublic);

        await updateDoc(doc(db, 'projects', id), cleanUpdates);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `projects/${id}`);
      }
    },
    [user],
  );

  const deleteProject = useCallback(
    async (id: string) => {
      if (!user) throw new Error('Must be signed in.');
      try {
        await deleteDoc(doc(db, 'projects', id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `projects/${id}`);
      }
    },
    [user],
  );

  const saveRoadmap = useCallback(
    async (roadmap: Omit<LearningRoadmap, 'id' | 'userId' | 'completedModuleIds' | 'createdAt' | 'updatedAt'>) => {
      if (!user) throw new Error('Must be signed in.');
      const docId = `road_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      try {
        await setDoc(doc(db, 'roadmaps', docId), {
          userId: user.uid,
          targetRole: roadmap.targetRole.slice(0, 140),
          matchScore: Math.min(100, Math.max(0, Number(roadmap.matchScore) || 70)),
          salaryRange: (roadmap.salaryRange ?? '').slice(0, 80),
          growthOutlook: (roadmap.growthOutlook ?? '').slice(0, 80),
          summary: (roadmap.summary ?? '').slice(0, 1500),
          requiredSkills: (roadmap.requiredSkills ?? []).slice(0, 25),
          missingSkills: (roadmap.missingSkills ?? []).slice(0, 25),
          modules: (roadmap.modules ?? []).slice(0, 20),
          completedModuleIds: [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return docId;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `roadmaps/${docId}`);
      }
    },
    [user],
  );

  const toggleRoadmapModule = useCallback(
    async (roadmapId: string, moduleId: string) => {
      if (!user) throw new Error('Must be signed in.');
      const target = roadmaps.find((r) => r.id === roadmapId);
      if (!target) return;
      const existing = target.completedModuleIds ?? [];
      const next = existing.includes(moduleId)
        ? existing.filter((id) => id !== moduleId)
        : [...existing, moduleId].slice(0, 20);
      try {
        await updateDoc(doc(db, 'roadmaps', roadmapId), {
          completedModuleIds: next,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `roadmaps/${roadmapId}`);
      }
    },
    [roadmaps, user],
  );

  const deleteRoadmap = useCallback(
    async (roadmapId: string) => {
      if (!user) throw new Error('Must be signed in.');
      try {
        await deleteDoc(doc(db, 'roadmaps', roadmapId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `roadmaps/${roadmapId}`);
      }
    },
    [user],
  );

  const toggleSaveJob = useCallback(
    async (job: JobOpportunity) => {
      if (!user) throw new Error('Must be signed in.');
      const existing = savedJobs.find((s) => s.jobId === job.id);
      if (existing) {
        try {
          await deleteDoc(doc(db, 'savedJobs', existing.id));
          return false;
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, `savedJobs/${existing.id}`);
        }
      }
      const safeJobId = job.id.replace(/[^a-zA-Z0-9_-]/g, '_');
      const docId = `save_${user.uid.slice(0, 12)}_${safeJobId}`.slice(0, 128);
      try {
        await setDoc(doc(db, 'savedJobs', docId), {
          userId: user.uid,
          jobId: job.id.slice(0, 128),
          title: job.title.slice(0, 160),
          company: job.company.slice(0, 120),
          location: job.location.slice(0, 120),
          type: job.type.slice(0, 40),
          stipend: job.stipend.slice(0, 80),
          source: job.source.slice(0, 60),
          applyUrl: job.applyUrl.slice(0, 500),
          skills: (job.skills ?? []).slice(0, 15),
          postedAt: job.postedAt.slice(0, 60),
          ...(job.matchScore !== undefined ? { matchScore: job.matchScore } : {}),
          ...(job.matchReasons ? { matchReasons: job.matchReasons.slice(0, 10) } : {}),
          savedAt: serverTimestamp(),
        });
        return true;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `savedJobs/${docId}`);
      }
    },
    [savedJobs, user],
  );

  const applyToJob = useCallback(
    async (job: JobOpportunity, notes = '') => {
      if (!user) throw new Error('Must be signed in.');
      const existing = applications.find((a) => a.jobId === job.id);
      if (existing) return;
      const safeJobId = job.id.replace(/[^a-zA-Z0-9_-]/g, '_');
      const docId = `app_${user.uid.slice(0, 12)}_${safeJobId}`.slice(0, 128);
      try {
        await setDoc(doc(db, 'applications', docId), {
          userId: user.uid,
          jobId: job.id.slice(0, 128),
          title: job.title.slice(0, 160),
          company: job.company.slice(0, 120),
          location: job.location.slice(0, 120),
          type: job.type.slice(0, 40),
          stipend: job.stipend.slice(0, 80),
          source: job.source.slice(0, 60),
          applyUrl: job.applyUrl.slice(0, 500),
          status: 'Applied',
          notes: notes.slice(0, 1000),
          appliedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `applications/${docId}`);
      }
    },
    [applications, user],
  );

  const updateApplication = useCallback(
    async (id: string, updates: { status?: ApplicationStatus; notes?: string }) => {
      if (!user) throw new Error('Must be signed in.');
      try {
        const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
        if (updates.status !== undefined) clean.status = updates.status;
        if (updates.notes !== undefined) clean.notes = updates.notes.slice(0, 1000);
        await updateDoc(doc(db, 'applications', id), clean);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `applications/${id}`);
      }
    },
    [user],
  );

  const deleteApplication = useCallback(
    async (id: string) => {
      if (!user) throw new Error('Must be signed in.');
      try {
        await deleteDoc(doc(db, 'applications', id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `applications/${id}`);
      }
    },
    [user],
  );

  const addChatMessage = useCallback(
    async (role: 'user' | 'assistant', content: string) => {
      if (!user) throw new Error('Must be signed in.');
      const docId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      try {
        await setDoc(doc(db, 'chatHistory', docId), {
          userId: user.uid,
          role,
          content: content.slice(0, 12000),
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `chatHistory/${docId}`);
      }
    },
    [user],
  );

  const clearChatHistory = useCallback(async () => {
    if (!user || chatMessages.length === 0) return;
    try {
      const batch = writeBatch(db);
      for (const msg of chatMessages) {
        batch.delete(doc(db, 'chatHistory', msg.id));
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'chatHistory');
    }
  }, [chatMessages, user]);

  return (
    <CareerDataContext.Provider
      value={{
        profile,
        projects,
        roadmaps,
        savedJobs,
        applications,
        chatMessages,
        loadingData,
        saveProfile,
        addProject,
        updateProject,
        deleteProject,
        saveRoadmap,
        toggleRoadmapModule,
        deleteRoadmap,
        toggleSaveJob,
        applyToJob,
        updateApplication,
        deleteApplication,
        addChatMessage,
        clearChatHistory,
      }}
    >
      {children}
    </CareerDataContext.Provider>
  );
}

export function useCareerData() {
  const ctx = useContext(CareerDataContext);
  if (!ctx) {
    throw new Error('useCareerData must be used inside CareerDataProvider');
  }
  return ctx;
}
