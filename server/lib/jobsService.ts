import type { JobOpportunity } from '../../src/types/career';

export const SEEDED_JOBS: JobOpportunity[] = [
  {
    id: 'seed-google-swe-intern',
    title: 'Software Engineering Intern, Summer 2027',
    company: 'Google',
    logoInitials: 'GO',
    location: 'Bengaluru / Hybrid',
    type: 'Internship',
    stipend: '$3,200 / mo (₹1.25L / mo)',
    stipendNumeric: 3200,
    skills: ['TypeScript', 'Python', 'Data Structures', 'Algorithms', 'Distributed Systems'],
    postedAt: '2 days ago',
    postedTimestamp: Date.now() - 2 * 86400000,
    source: 'Google Careers',
    applyUrl: 'https://www.google.com/about/careers/applications/jobs/results/',
    description:
      'Work alongside Google engineers on scalable backend services, developer tooling, or AI-powered consumer experiences with mentorship and conversion potential.',
  },
  {
    id: 'seed-microsoft-explore',
    title: 'SWE & AI Engineering Intern',
    company: 'Microsoft',
    logoInitials: 'MS',
    location: 'Hyderabad / Remote Flexible',
    type: 'Internship',
    stipend: '$2,900 / mo (₹1.10L / mo)',
    stipendNumeric: 2900,
    skills: ['C#', 'TypeScript', 'React', 'Azure', 'SQL'],
    postedAt: '3 days ago',
    postedTimestamp: Date.now() - 3 * 86400000,
    source: 'Microsoft Careers',
    applyUrl: 'https://careers.microsoft.com/students/us/en',
    description:
      'Build cloud-native workflows and Copilot integrations across Microsoft 365 and Azure Cloud teams with structured code reviews.',
  },
  {
    id: 'seed-amazon-sde-intern',
    title: 'SDE Intern — Cloud Infrastructure',
    company: 'Amazon',
    logoInitials: 'AM',
    location: 'Chennai / Seattle',
    type: 'Internship',
    stipend: '$3,100 / mo (₹1.15L / mo)',
    stipendNumeric: 3100,
    skills: ['Java', 'Python', 'AWS', 'REST APIs', 'System Design'],
    postedAt: '1 day ago',
    postedTimestamp: Date.now() - 1 * 86400000,
    source: 'Amazon Jobs',
    applyUrl: 'https://www.amazon.jobs/en/teams/internships-for-students',
    description:
      'Design high-throughput microservices, automated deployment pipelines, and observability dashboards for AWS teams.',
  },
  {
    id: 'seed-internshala-fullstack',
    title: 'Full Stack Product Engineering Intern',
    company: 'FinStack Labs',
    logoInitials: 'FS',
    location: 'Remote (India / Global)',
    type: 'Remote',
    stipend: '$650 / mo (₹45,000 / mo)',
    stipendNumeric: 650,
    skills: ['React', 'Node.js', 'TypeScript', 'PostgreSQL', 'Tailwind CSS'],
    postedAt: '4 days ago',
    postedTimestamp: Date.now() - 4 * 86400000,
    source: 'Internshala',
    applyUrl: 'https://internshala.com/internships/',
    description:
      'Ship customer-facing fintech dashboards, build Express REST APIs, and collaborate directly with founding engineers.',
  },
  {
    id: 'seed-wellfound-ai-engineer',
    title: 'Junior Applied AI Engineer',
    company: 'Veridian AI',
    logoInitials: 'VA',
    location: 'San Francisco / Remote',
    type: 'Full-time',
    stipend: '$105,000 / yr',
    stipendNumeric: 8750,
    skills: ['Python', 'LLM APIs', 'Next.js', 'TypeScript', 'Vector Databases'],
    postedAt: '5 days ago',
    postedTimestamp: Date.now() - 5 * 86400000,
    source: 'Wellfound',
    applyUrl: 'https://wellfound.com/jobs',
    description:
      'Build evaluation harnesses, RAG pipelines, and interactive AI agent workflows for enterprise knowledge teams.',
  },
  {
    id: 'seed-unstop-data-analyst',
    title: 'Data Science & ML Trainee',
    company: 'QuantPulse Analytics',
    logoInitials: 'QP',
    location: 'Mumbai / Hybrid',
    type: 'Internship',
    stipend: '$550 / mo (₹35,000 / mo)',
    stipendNumeric: 550,
    skills: ['Python', 'Pandas', 'SQL', 'Scikit-Learn', 'Data Visualization'],
    postedAt: '6 days ago',
    postedTimestamp: Date.now() - 6 * 86400000,
    source: 'Unstop',
    applyUrl: 'https://unstop.com/internships',
    description:
      'Analyze user retention funnels, train forecasting models, and present weekly insights to product leads.',
  },
  {
    id: 'seed-govt-aicte-cyber',
    title: 'Digital Public Infrastructure Research Intern',
    company: 'National Digital Mission (AICTE)',
    logoInitials: 'ND',
    location: 'New Delhi / Remote',
    type: 'Internship',
    stipend: '$350 / mo (₹25,000 / mo)',
    stipendNumeric: 350,
    skills: ['JavaScript', 'Node.js', 'Cybersecurity', 'REST APIs', 'Linux'],
    postedAt: '3 days ago',
    postedTimestamp: Date.now() - 3 * 86400000,
    source: 'Govt Internship',
    applyUrl: 'https://internship.aicte-india.org/',
    description:
      'Contribute to open-source citizen-scale digital public goods, API security audits, and accessibility compliance.',
  },
  {
    id: 'seed-linkedin-frontend-grad',
    title: 'Associate Frontend Engineer (New Grad)',
    company: 'Linearity Cloud',
    logoInitials: 'LC',
    location: 'London / Remote',
    type: 'Full-time',
    stipend: '$78,000 / yr',
    stipendNumeric: 6500,
    skills: ['React', 'TypeScript', 'CSS', 'GraphQL', 'Testing'],
    postedAt: '2 days ago',
    postedTimestamp: Date.now() - 2 * 86400000,
    source: 'LinkedIn',
    applyUrl: 'https://www.linkedin.com/jobs/',
    description:
      'Craft accessible, high-performance design systems and real-time collaborative workspaces for distributed teams.',
  },
  {
    id: 'seed-naukri-backend-dev',
    title: 'Backend Developer — Node.js & Cloud',
    company: 'ScaleGrid Commerce',
    logoInitials: 'SG',
    location: 'Pune / Hybrid',
    type: 'Full-time',
    stipend: '$24,000 / yr (₹16 LPA)',
    stipendNumeric: 2000,
    skills: ['Node.js', 'Express', 'Redis', 'Docker', 'MongoDB'],
    postedAt: '1 week ago',
    postedTimestamp: Date.now() - 7 * 86400000,
    source: 'Naukri',
    applyUrl: 'https://www.naukri.com/',
    description:
      'Architect resilient checkout APIs, optimize database queries, and maintain CI/CD deployment pipelines.',
  },
  {
    id: 'seed-indeed-product-design',
    title: 'Product Engineering & UX Intern',
    company: 'Northstar Studio',
    logoInitials: 'NS',
    location: 'Austin / Remote',
    type: 'Remote',
    stipend: '$2,400 / mo',
    stipendNumeric: 2400,
    skills: ['Figma', 'React', 'Tailwind CSS', 'TypeScript', 'User Research'],
    postedAt: '4 days ago',
    postedTimestamp: Date.now() - 4 * 86400000,
    source: 'Indeed',
    applyUrl: 'https://www.indeed.com/',
    description:
      'Bridge product design and frontend engineering by prototyping interactive flows and shipping production React components.',
  },
  {
    id: 'seed-glassdoor-devops',
    title: 'Cloud & DevOps Engineering Intern',
    company: 'HarborStack Systems',
    logoInitials: 'HS',
    location: 'Toronto / Remote',
    type: 'Internship',
    stipend: '$2,600 / mo',
    stipendNumeric: 2600,
    skills: ['Docker', 'Kubernetes', 'Terraform', 'AWS', 'CI/CD'],
    postedAt: '5 days ago',
    postedTimestamp: Date.now() - 5 * 86400000,
    source: 'Glassdoor',
    applyUrl: 'https://www.glassdoor.com/Job/index.htm',
    description:
      'Automate infrastructure provisioning, monitor Kubernetes clusters, and improve deployment velocity.',
  },
];

interface CacheEntry {
  fetchedAt: number;
  jobs: JobOpportunity[];
  liveSources: string[];
}

let jobsCache: CacheEntry | null = null;
const CACHE_TTL_MS = 10 * 60 * 1000;

function extractInitials(company: string): string {
  const parts = company.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CO';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function formatRelativeDate(isoDate?: string): { label: string; ts: number } {
  if (!isoDate) return { label: 'Recently', ts: Date.now() };
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return { label: 'Recently', ts: Date.now() };
  const diffDays = Math.max(0, Math.floor((Date.now() - ts) / 86400000));
  if (diffDays === 0) return { label: 'Today', ts };
  if (diffDays === 1) return { label: '1 day ago', ts };
  if (diffDays < 7) return { label: `${diffDays} days ago`, ts };
  const weeks = Math.floor(diffDays / 7);
  return { label: `${weeks}w ago`, ts };
}

async function fetchRemotiveJobs(): Promise<JobOpportunity[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch('https://remotive.com/api/remote-jobs?limit=20', {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return [];
    const json = (await res.json()) as {
      jobs?: Array<{
        id: number;
        title: string;
        company_name: string;
        company_logo?: string;
        candidate_required_location?: string;
        job_type?: string;
        salary?: string;
        tags?: string[];
        publication_date?: string;
        url?: string;
        description?: string;
      }>;
    };
    const items = json.jobs ?? [];
    return items.slice(0, 14).map((job) => {
      const { label, ts } = formatRelativeDate(job.publication_date);
      const isIntern =
        job.title.toLowerCase().includes('intern') ||
        (job.job_type ?? '').toLowerCase().includes('intern');
      const cleanDesc = (job.description ?? '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 220);

      return {
        id: `remotive-${job.id}`,
        title: job.title,
        company: job.company_name,
        logoInitials: extractInitials(job.company_name),
        logoUrl: job.company_logo || undefined,
        location: job.candidate_required_location || 'Remote Worldwide',
        type: isIntern ? 'Internship' : 'Remote',
        stipend: job.salary?.trim() ? job.salary.trim() : 'Competitive Compensation',
        stipendNumeric: isIntern ? 1800 : 5000,
        skills: (job.tags ?? []).slice(0, 6).length > 0 ? (job.tags ?? []).slice(0, 6) : ['Software', 'Remote'],
        postedAt: label,
        postedTimestamp: ts,
        source: 'Remotive',
        applyUrl: job.url || 'https://remotive.com/',
        description: cleanDesc || 'Remote opportunity fetched live from Remotive.',
      };
    });
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchAdzunaJobs(): Promise<JobOpportunity[]> {
  const appId = process.env.ADZUNA_APP_ID?.trim();
  const appKey = process.env.ADZUNA_APP_KEY?.trim();
  if (!appId || !appKey) return [];

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const url = `https://api.adzuna.com/v1/api/jobs/us/search/1?app_id=${encodeURIComponent(appId)}&app_key=${encodeURIComponent(appKey)}&results_per_page=10&what=software+engineer+intern`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return [];
    const json = (await res.json()) as {
      results?: Array<{
        id: string;
        title: string;
        company?: { display_name?: string };
        location?: { display_name?: string };
        salary_min?: number;
        created?: string;
        redirect_url?: string;
        description?: string;
      }>;
    };
    return (json.results ?? []).map((item) => {
      const company = item.company?.display_name || 'Hiring Partner';
      const { label, ts } = formatRelativeDate(item.created);
      const salary = item.salary_min ? `$${Math.round(item.salary_min).toLocaleString()} / yr` : 'Competitive';
      return {
        id: `adzuna-${item.id}`,
        title: item.title,
        company,
        logoInitials: extractInitials(company),
        location: item.location?.display_name || 'United States',
        type: item.title.toLowerCase().includes('intern') ? 'Internship' : 'Full-time',
        stipend: salary,
        stipendNumeric: item.salary_min ? Math.round(item.salary_min / 12) : 4500,
        skills: ['Software Engineering', 'Problem Solving'],
        postedAt: label,
        postedTimestamp: ts,
        source: 'Adzuna',
        applyUrl: item.redirect_url || 'https://www.adzuna.com/',
        description: (item.description ?? '').slice(0, 220),
      };
    });
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

export async function getOpportunities(): Promise<{
  jobs: JobOpportunity[];
  liveSources: string[];
}> {
  if (jobsCache && Date.now() - jobsCache.fetchedAt < CACHE_TTL_MS) {
    return { jobs: jobsCache.jobs, liveSources: jobsCache.liveSources };
  }

  const [remotiveJobs, adzunaJobs] = await Promise.all([
    fetchRemotiveJobs(),
    fetchAdzunaJobs(),
  ]);

  const liveSources: string[] = [];
  if (remotiveJobs.length > 0) liveSources.push('Remotive');
  if (adzunaJobs.length > 0) liveSources.push('Adzuna');
  if (liveSources.length === 0) liveSources.push('Curated Student Feed');

  // Interleave curated student internships with live remote listings so students always see top internships + live jobs
  const combined = [...SEEDED_JOBS, ...adzunaJobs, ...remotiveJobs];
  jobsCache = {
    fetchedAt: Date.now(),
    jobs: combined,
    liveSources,
  };

  return { jobs: combined, liveSources };
}
