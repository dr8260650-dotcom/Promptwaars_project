export type ThemeMode = 'light' | 'dark';

export type NavSection =
  | 'dashboard'
  | 'discovery'
  | 'learning'
  | 'portfolio'
  | 'jobs'
  | 'assistant'
  | 'settings';

export type ApplicationStatus = 'Applied' | 'Interview' | 'Offer' | 'Rejected';

export interface StudentProfile {
  userId: string;
  fullName: string;
  headline: string;
  university: string;
  degree: string;
  graduationYear: string;
  location: string;
  bio: string;
  skills: string[];
  interests: string[];
  targetRoles: string[];
  careerReadinessScore: number;
  githubUrl: string;
  linkedinUrl: string;
  portfolioPublic: boolean;
  updatedAt?: unknown;
}

export interface PortfolioProject {
  id: string;
  userId: string;
  title: string;
  description: string;
  techStack: string[];
  githubUrl: string;
  liveUrl: string;
  imageUrl: string;
  isPublic: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CareerRoadmapStep {
  phase: string;
  title: string;
  duration: string;
  outcome: string;
}

export interface CareerPathSuggestion {
  id: string;
  roleTitle: string;
  matchPercentage: number;
  salaryRange: string;
  growthOutlook: string;
  demandLevel: 'High' | 'Very High' | 'Emerging';
  summary: string;
  requiredSkills: string[];
  missingSkills: string[];
  topCompanies: string[];
  roadmapSteps: CareerRoadmapStep[];
}

export interface CourseResource {
  title: string;
  provider: 'Coursera' | 'NPTEL' | 'YouTube' | 'freeCodeCamp' | 'Udemy' | 'Documentation';
  url: string;
  duration: string;
  cost: 'Free' | 'Free Audit' | 'Paid';
}

export interface RoadmapModule {
  id: string;
  phase: string;
  title: string;
  duration: string;
  description: string;
  skillsCovered: string[];
  projectIdea: string;
  resources: CourseResource[];
}

export interface LearningRoadmap {
  id: string;
  userId: string;
  targetRole: string;
  matchScore: number;
  salaryRange: string;
  growthOutlook: string;
  summary: string;
  requiredSkills: string[];
  missingSkills: string[];
  modules: RoadmapModule[];
  completedModuleIds: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SkillGapItem {
  skill: string;
  priority: 'Critical' | 'Recommended' | 'Nice to Have';
  estimatedHours: number;
  reason: string;
  recommendedCourse: CourseResource;
}

export interface SkillGapAnalysis {
  targetRole: string;
  readinessScore: number;
  matchedSkills: string[];
  missingSkills: SkillGapItem[];
  summary: string;
}

export interface JobOpportunity {
  id: string;
  title: string;
  company: string;
  logoInitials: string;
  logoUrl?: string;
  location: string;
  type: 'Internship' | 'Full-time' | 'Remote';
  stipend: string;
  stipendNumeric: number;
  skills: string[];
  postedAt: string;
  postedTimestamp: number;
  source:
    | 'Remotive'
    | 'LinkedIn'
    | 'Internshala'
    | 'Indeed'
    | 'Naukri'
    | 'Glassdoor'
    | 'Unstop'
    | 'Wellfound'
    | 'Google Careers'
    | 'Microsoft Careers'
    | 'Amazon Jobs'
    | 'Govt Internship'
    | 'Adzuna'
    | 'JSearch';
  applyUrl: string;
  description: string;
  matchScore?: number;
  matchReasons?: string[];
}

export interface SavedJobItem {
  id: string;
  userId: string;
  jobId: string;
  title: string;
  company: string;
  location: string;
  type: string;
  stipend: string;
  source: string;
  applyUrl: string;
  skills: string[];
  postedAt: string;
  matchScore?: number;
  matchReasons?: string[];
  savedAt?: unknown;
}

export interface JobApplication {
  id: string;
  userId: string;
  jobId: string;
  title: string;
  company: string;
  location: string;
  type: string;
  stipend: string;
  source: string;
  applyUrl: string;
  status: ApplicationStatus;
  notes: string;
  appliedAt?: unknown;
  updatedAt?: unknown;
}

export interface ChatMessageItem {
  id: string;
  userId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt?: unknown;
}
