import { Router, type Response } from 'express';
import { z } from 'zod';
import {
  type AuthenticatedRequest,
  firestoreRestRequest,
  getFirebaseConfig,
  requireAuth,
} from '../lib/firebaseAuth';
import { getGeminiClient, MODEL_NAME, safeParseJson, Type, withRetry } from '../lib/gemini';
import { getOpportunities } from '../lib/jobsService';
import type {
  CareerPathSuggestion,
  LearningRoadmap,
  SkillGapAnalysis,
} from '../../src/types/career';

export const apiRouter = Router();

// 1. Health Check
apiRouter.get('/health', (_req, res) => {
  const { projectId, firestoreDatabaseId } = getFirebaseConfig();
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    aiConfigured: Boolean(getGeminiClient()),
    firebaseConfigured: Boolean(projectId),
    projectId,
    firestoreDatabaseId: firestoreDatabaseId || '(default)',
  });
});

// 2. Auth Session Verification
apiRouter.post('/auth', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  res.json({
    authenticated: true,
    user: {
      uid: req.authUser!.uid,
      email: req.authUser!.email ?? null,
      emailVerified: req.authUser!.emailVerified,
    },
  });
});

apiRouter.post('/auth/session', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  res.json({
    authenticated: true,
    user: {
      uid: req.authUser!.uid,
      email: req.authUser!.email ?? null,
      emailVerified: req.authUser!.emailVerified,
    },
  });
});

// Helper: Convert plain JSON value to Firestore REST Field Value
function toFirestoreValue(val: unknown): Record<string, unknown> {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'string') return { stringValue: val };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((item) => toFirestoreValue(item)) } };
  }
  if (typeof val === 'object') {
    const fields: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) fields[k] = toFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function toFirestoreFields(obj: Record<string, unknown>): Record<string, unknown> {
  const fields: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) fields[k] = toFirestoreValue(v);
  }
  return fields;
}

function fromFirestoreValue(val: Record<string, unknown>): unknown {
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return val.booleanValue;
  if ('timestampValue' in val) return val.timestampValue;
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    const arr = (val.arrayValue as { values?: Array<Record<string, unknown>> })?.values ?? [];
    return arr.map((item) => fromFirestoreValue(item));
  }
  if ('mapValue' in val) {
    const mapFields = (val.mapValue as { fields?: Record<string, Record<string, unknown>> })?.fields ?? {};
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(mapFields)) {
      out[k] = fromFirestoreValue(v);
    }
    return out;
  }
  return null;
}

function fromFirestoreDoc(doc: { name?: string; fields?: Record<string, Record<string, unknown>> }): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (doc.name) {
    out.id = doc.name.split('/').pop();
  }
  for (const [k, v] of Object.entries(doc.fields ?? {})) {
    out[k] = fromFirestoreValue(v);
  }
  return out;
}

// 3. Profile REST endpoints
const ProfileSchema = z.object({
  fullName: z.string().min(1).max(120),
  headline: z.string().max(160).optional().default(''),
  university: z.string().max(160).optional().default(''),
  degree: z.string().max(120).optional().default(''),
  graduationYear: z.string().max(10).optional().default(''),
  location: z.string().max(120).optional().default(''),
  bio: z.string().max(1500).optional().default(''),
  skills: z.array(z.string().max(50)).max(30).default([]),
  interests: z.array(z.string().max(50)).max(20).default([]),
  targetRoles: z.array(z.string().max(100)).max(10).optional().default([]),
  careerReadinessScore: z.number().min(0).max(100).optional().default(40),
  githubUrl: z.string().max(300).optional().default(''),
  linkedinUrl: z.string().max(300).optional().default(''),
  portfolioPublic: z.boolean().optional().default(true),
});

apiRouter.get('/profile', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const { uid, idToken } = req.authUser!;
  const result = await firestoreRestRequest(idToken, 'GET', `/profiles/${uid}`);
  if (result.status === 404) {
    res.json({ profile: null });
    return;
  }
  if (!result.ok) {
    res.status(result.status).json({ error: 'Unable to fetch profile.', details: result.data });
    return;
  }
  res.json({
    profile: fromFirestoreDoc(result.data as { name?: string; fields?: Record<string, Record<string, unknown>> }),
  });
});

apiRouter.put('/profile', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const parsed = ProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid profile data.', issues: parsed.error.issues });
    return;
  }
  const { uid, idToken } = req.authUser!;
  const payload = {
    ...parsed.data,
    userId: uid,
  };
  const nowIso = new Date().toISOString();
  const fields = {
    ...toFirestoreFields(payload),
    updatedAt: { timestampValue: nowIso },
  };
  const result = await firestoreRestRequest(idToken, 'PATCH', `/profiles/${uid}`, { fields });
  if (!result.ok) {
    res.status(result.status).json({ error: 'Unable to save profile.', details: result.data });
    return;
  }
  res.json({
    profile: fromFirestoreDoc(result.data as { name?: string; fields?: Record<string, Record<string, unknown>> }),
  });
});

// 4. Career Discovery AI Endpoint
const CareerSuggestSchema = z.object({
  skills: z.array(z.string().max(60)).max(30),
  interests: z.array(z.string().max(60)).max(20),
  education: z.string().min(1).max(200),
  goals: z.string().max(500).optional().default(''),
});

function buildCareerFallback(skills: string[], interests: string[]): CareerPathSuggestion[] {
  const primarySkill = skills[0] || 'TypeScript';
  const secondarySkill = skills[1] || 'Python';
  const focus = interests[0] || 'Software Products';
  return [
    {
      id: 'path-fullstack-ai',
      roleTitle: 'Full-Stack AI Product Engineer',
      matchPercentage: 86,
      salaryRange: '$85,000 – $135,000 / yr',
      growthOutlook: '+26% (5-year outlook)',
      demandLevel: 'Very High',
      summary: `Combines your foundation in ${primarySkill} and interest in ${focus} to build AI-native web products and APIs.`,
      requiredSkills: ['TypeScript', 'React', 'Node.js', 'LLM APIs', 'SQL', 'System Design'],
      missingSkills: ['LLM APIs', 'System Design'].filter((s) => !skills.includes(s)),
      topCompanies: ['Google', 'Vercel', 'Linear', 'Stripe', 'Atlassian'],
      roadmapSteps: [
        { phase: 'Weeks 1–3', title: 'Modern TypeScript & API Architecture', duration: '3 weeks', outcome: 'Ship typed REST endpoints with validation' },
        { phase: 'Weeks 4–6', title: 'Applied AI & Structured Outputs', duration: '3 weeks', outcome: 'Integrate Gemini API with resilient UI' },
        { phase: 'Weeks 7–10', title: 'Production Cloud Deployment', duration: '4 weeks', outcome: 'Deploy full-stack capstone with auth and DB' },
      ],
    },
    {
      id: 'path-backend-cloud',
      roleTitle: 'Cloud & Backend Software Engineer',
      matchPercentage: 79,
      salaryRange: '$80,000 – $128,000 / yr',
      growthOutlook: '+21% (5-year outlook)',
      demandLevel: 'High',
      summary: `Leverages ${secondarySkill} and problem-solving skills to design reliable distributed backends and cloud infrastructure.`,
      requiredSkills: ['Python', 'Node.js', 'Docker', 'PostgreSQL', 'AWS / GCP', 'REST APIs'],
      missingSkills: ['Docker', 'AWS / GCP'].filter((s) => !skills.includes(s)),
      topCompanies: ['Amazon', 'Microsoft', 'Cloudflare', 'Datadog'],
      roadmapSteps: [
        { phase: 'Weeks 1–3', title: 'Databases & Caching Patterns', duration: '3 weeks', outcome: 'Design indexed schemas and Redis queues' },
        { phase: 'Weeks 4–7', title: 'Containers & CI/CD Pipelines', duration: '4 weeks', outcome: 'Containerize and deploy microservices' },
      ],
    },
    {
      id: 'path-ml-data',
      roleTitle: 'Applied Machine Learning & Data Engineer',
      matchPercentage: 74,
      salaryRange: '$90,000 – $145,000 / yr',
      growthOutlook: '+31% (5-year outlook)',
      demandLevel: 'Very High',
      summary: 'Focuses on data pipelines, model evaluation, and applied ML workflows for predictive and generative products.',
      requiredSkills: ['Python', 'SQL', 'Pandas', 'Scikit-Learn', 'PyTorch', 'Evaluation'],
      missingSkills: ['PyTorch', 'Evaluation'].filter((s) => !skills.includes(s)),
      topCompanies: ['Google DeepMind', 'NVIDIA', 'Snowflake', 'Databricks'],
      roadmapSteps: [
        { phase: 'Weeks 1–4', title: 'Data Engineering & SQL Mastery', duration: '4 weeks', outcome: 'Build clean ETL notebooks and feature stores' },
        { phase: 'Weeks 5–9', title: 'Model Training & Evaluation', duration: '5 weeks', outcome: 'Benchmark and deploy an ML inference API' },
      ],
    },
  ];
}

apiRouter.post('/career-suggest', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const parsed = CareerSuggestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide skills, interests, and education.', issues: parsed.error.issues });
    return;
  }

  const { skills, interests, education, goals } = parsed.data;
  const fallback = buildCareerFallback(skills, interests);
  const ai = getGeminiClient();

  if (!ai) {
    res.json({
      suggestions: fallback,
      aiFallback: true,
      notice: 'Gemini API key is not configured on the server; showing curated career matches.',
    });
    return;
  }

  try {
    const prompt = `You are a senior technical career advisor. A student has:
- Skills: ${skills.join(', ') || 'Beginner / Exploring'}
- Interests: ${interests.join(', ') || 'Technology'}
- Education: ${education}
- Career Goals: ${goals || 'High-growth internships and full-time software/tech roles'}

Recommend 4 distinct, realistic career paths tailored to this student. Keep salary ranges realistic, growth outlook concise, and include concrete roadmap steps.`;

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction:
            'Return strictly valid JSON matching the schema. Be practical, accurate, and student-focused.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                roleTitle: { type: Type.STRING },
                matchPercentage: { type: Type.INTEGER },
                salaryRange: { type: Type.STRING },
                growthOutlook: { type: Type.STRING },
                demandLevel: { type: Type.STRING },
                summary: { type: Type.STRING },
                requiredSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                missingSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                topCompanies: { type: Type.ARRAY, items: { type: Type.STRING } },
                roadmapSteps: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      phase: { type: Type.STRING },
                      title: { type: Type.STRING },
                      duration: { type: Type.STRING },
                      outcome: { type: Type.STRING },
                    },
                  },
                },
              },
              required: [
                'id',
                'roleTitle',
                'matchPercentage',
                'salaryRange',
                'growthOutlook',
                'demandLevel',
                'summary',
                'requiredSkills',
                'missingSkills',
                'topCompanies',
                'roadmapSteps',
              ],
            },
          },
        },
      }),
    );

    const { data, parsed: ok } = safeParseJson<CareerPathSuggestion[]>(response.text, fallback);
    if (!ok || !Array.isArray(data) || data.length === 0) {
      res.json({
        suggestions: fallback,
        aiFallback: true,
        notice: 'Could not parse AI career response cleanly; showing curated matches.',
      });
      return;
    }

    const sanitized = data.slice(0, 5).map((item, idx) => ({
      id: String(item.id || `career-${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '-'),
      roleTitle: String(item.roleTitle || 'Software Engineer'),
      matchPercentage: Math.min(99, Math.max(40, Number(item.matchPercentage) || 75)),
      salaryRange: String(item.salaryRange || '$75,000 – $120,000 / yr'),
      growthOutlook: String(item.growthOutlook || '+18% (5-year outlook)'),
      demandLevel: (['High', 'Very High', 'Emerging'].includes(item.demandLevel)
        ? item.demandLevel
        : 'High') as 'High' | 'Very High' | 'Emerging',
      summary: String(item.summary || ''),
      requiredSkills: Array.isArray(item.requiredSkills) ? item.requiredSkills.slice(0, 10) : [],
      missingSkills: Array.isArray(item.missingSkills) ? item.missingSkills.slice(0, 8) : [],
      topCompanies: Array.isArray(item.topCompanies) ? item.topCompanies.slice(0, 6) : [],
      roadmapSteps: Array.isArray(item.roadmapSteps) ? item.roadmapSteps.slice(0, 5) : [],
    }));

    res.json({ suggestions: sanitized, aiFallback: false });
  } catch (error) {
    console.error('Gemini career-suggest error:', error);
    res.json({
      suggestions: fallback,
      aiFallback: true,
      notice: 'AI service temporarily unavailable; showing curated matches.',
    });
  }
});

// 5. Personalized Learning Roadmap AI Endpoint
const RoadmapRequestSchema = z.object({
  targetRole: z.string().min(2).max(140),
  currentSkills: z.array(z.string().max(60)).max(30).default([]),
  education: z.string().max(200).optional().default('Undergraduate Student'),
});

function buildRoadmapFallback(targetRole: string, currentSkills: string[]): Omit<LearningRoadmap, 'id' | 'userId' | 'completedModuleIds'> {
  return {
    targetRole,
    matchScore: Math.min(90, 45 + currentSkills.length * 5),
    salaryRange: '$80,000 – $130,000 / yr',
    growthOutlook: '+22% over 5 years',
    summary: `Structured 12-week upskilling track tailored for ${targetRole} covering core fundamentals, applied engineering, and capstone delivery.`,
    requiredSkills: ['TypeScript', 'Data Structures', 'System Design', 'SQL', 'Git', 'Testing'],
    missingSkills: ['System Design', 'Testing'].filter((s) => !currentSkills.includes(s)),
    modules: [
      {
        id: 'mod-1',
        phase: 'Phase 1 · Weeks 1–3',
        title: 'Core Foundations & Tooling',
        duration: '3 weeks',
        description: `Solidify language fluency, version control, and data modeling skills expected for ${targetRole} interviews.`,
        skillsCovered: ['TypeScript', 'Git', 'Data Structures'],
        projectIdea: 'Build a CLI productivity & task dependency analyzer with unit tests.',
        resources: [
          { title: 'CS50 / Software Engineering Fundamentals', provider: 'YouTube', url: 'https://www.youtube.com/@cs50', duration: '12 hrs', cost: 'Free' },
          { title: 'JavaScript & Algorithms Certification', provider: 'freeCodeCamp', url: 'https://www.freecodecamp.org/learn/', duration: '25 hrs', cost: 'Free' },
        ],
      },
      {
        id: 'mod-2',
        phase: 'Phase 2 · Weeks 4–7',
        title: 'Backend APIs, Databases & Architecture',
        duration: '4 weeks',
        description: 'Design normalized schemas, authenticated REST APIs, and resilient cloud data flows.',
        skillsCovered: ['SQL', 'REST APIs', 'Authentication'],
        projectIdea: 'Create a multi-user SaaS API with rate limiting, validation, and cloud persistence.',
        resources: [
          { title: 'Database Management Systems', provider: 'NPTEL', url: 'https://nptel.ac.in/courses', duration: '20 hrs', cost: 'Free' },
          { title: 'Full-Stack Web Development Specialization', provider: 'Coursera', url: 'https://www.coursera.org/', duration: '24 hrs', cost: 'Free Audit' },
        ],
      },
      {
        id: 'mod-3',
        phase: 'Phase 3 · Weeks 8–12',
        title: 'System Design, Testing & Capstone Launch',
        duration: '5 weeks',
        description: 'Master automated testing, observability, and ship an end-to-end portfolio capstone.',
        skillsCovered: ['System Design', 'Testing', 'Deployment'],
        projectIdea: `Deploy a flagship ${targetRole} capstone with live demo, README benchmarks, and CI.`,
        resources: [
          { title: 'System Design & Scalable Architecture', provider: 'Udemy', url: 'https://www.udemy.com/', duration: '15 hrs', cost: 'Paid' },
          { title: 'Software Testing & Automation', provider: 'freeCodeCamp', url: 'https://www.freecodecamp.org/', duration: '10 hrs', cost: 'Free' },
        ],
      },
    ],
  };
}

apiRouter.post('/roadmap', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const parsed = RoadmapRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid roadmap request.', issues: parsed.error.issues });
    return;
  }
  const { targetRole, currentSkills, education } = parsed.data;
  const fallback = buildRoadmapFallback(targetRole, currentSkills);
  const ai = getGeminiClient();

  if (!ai) {
    res.json({ roadmap: fallback, aiFallback: true });
    return;
  }

  try {
    const prompt = `Create a practical 4-module personalized learning roadmap for a student (${education}) targeting "${targetRole}".
Current skills: ${currentSkills.join(', ') || 'None specified'}.
Include curated learning resources from real platforms (Coursera, NPTEL, YouTube, freeCodeCamp, Udemy) with valid homepage/search URLs.`;

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction: 'Return strictly valid JSON matching the schema. Keep URLs real and safe (https://).',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              targetRole: { type: Type.STRING },
              matchScore: { type: Type.INTEGER },
              salaryRange: { type: Type.STRING },
              growthOutlook: { type: Type.STRING },
              summary: { type: Type.STRING },
              requiredSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
              missingSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
              modules: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    phase: { type: Type.STRING },
                    title: { type: Type.STRING },
                    duration: { type: Type.STRING },
                    description: { type: Type.STRING },
                    skillsCovered: { type: Type.ARRAY, items: { type: Type.STRING } },
                    projectIdea: { type: Type.STRING },
                    resources: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          title: { type: Type.STRING },
                          provider: { type: Type.STRING },
                          url: { type: Type.STRING },
                          duration: { type: Type.STRING },
                          cost: { type: Type.STRING },
                        },
                      },
                    },
                  },
                },
              },
            },
            required: [
              'targetRole',
              'matchScore',
              'salaryRange',
              'growthOutlook',
              'summary',
              'requiredSkills',
              'missingSkills',
              'modules',
            ],
          },
        },
      }),
    );

    const { data, parsed: ok } = safeParseJson(response.text, fallback);
    if (!ok || !Array.isArray(data.modules) || data.modules.length === 0) {
      res.json({ roadmap: fallback, aiFallback: true });
      return;
    }

    res.json({ roadmap: data, aiFallback: false });
  } catch (error) {
    console.error('Gemini roadmap error:', error);
    res.json({ roadmap: fallback, aiFallback: true });
  }
});

// 6. Skill-Gap Analysis AI Endpoint
const SkillGapSchema = z.object({
  targetRole: z.string().min(2).max(140),
  currentSkills: z.array(z.string().max(60)).max(30),
});

function buildSkillGapFallback(targetRole: string, currentSkills: string[]): SkillGapAnalysis {
  const baseline = ['TypeScript', 'React', 'Node.js', 'SQL', 'System Design', 'Testing'];
  const lowerCurrent = currentSkills.map((s) => s.toLowerCase());
  const matched = baseline.filter((s) => lowerCurrent.includes(s.toLowerCase()));
  const missing = baseline.filter((s) => !lowerCurrent.includes(s.toLowerCase()));

  return {
    targetRole,
    readinessScore: Math.min(95, Math.max(30, Math.round((matched.length / baseline.length) * 100))),
    matchedSkills: matched.length > 0 ? matched : currentSkills.slice(0, 4),
    missingSkills: missing.map((skill, idx) => ({
      skill,
      priority: idx < 2 ? 'Critical' : 'Recommended',
      estimatedHours: 14 + idx * 4,
      reason: `Core requirement frequently assessed in ${targetRole} technical screens.`,
      recommendedCourse: {
        title: `${skill} Essentials for Production Engineers`,
        provider: idx % 2 === 0 ? 'freeCodeCamp' : 'Coursera',
        url: idx % 2 === 0 ? 'https://www.freecodecamp.org/' : 'https://www.coursera.org/',
        duration: `${12 + idx * 4} hrs`,
        cost: idx % 2 === 0 ? 'Free' : 'Free Audit',
      },
    })),
    summary: `You currently match ${matched.length} of ${baseline.length} core competencies for ${targetRole}. Prioritizing the missing skills below will sharpen your interview readiness.`,
  };
}

apiRouter.post('/skill-gap', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const parsed = SkillGapSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid skill-gap payload.', issues: parsed.error.issues });
    return;
  }
  const { targetRole, currentSkills } = parsed.data;
  const fallback = buildSkillGapFallback(targetRole, currentSkills);
  const ai = getGeminiClient();

  if (!ai) {
    res.json({ analysis: fallback, aiFallback: true });
    return;
  }

  try {
    const prompt = `Perform a concise, accurate skill-gap analysis for a student targeting "${targetRole}" with current skills: ${currentSkills.join(', ') || 'None listed'}.
Return readinessScore (0-100), matchedSkills, 4-5 prioritized missingSkills with estimatedHours and a recommended course from Coursera, NPTEL, YouTube, freeCodeCamp, or Udemy.`;

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              targetRole: { type: Type.STRING },
              readinessScore: { type: Type.INTEGER },
              matchedSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
              summary: { type: Type.STRING },
              missingSkills: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    skill: { type: Type.STRING },
                    priority: { type: Type.STRING },
                    estimatedHours: { type: Type.INTEGER },
                    reason: { type: Type.STRING },
                    recommendedCourse: {
                      type: Type.OBJECT,
                      properties: {
                        title: { type: Type.STRING },
                        provider: { type: Type.STRING },
                        url: { type: Type.STRING },
                        duration: { type: Type.STRING },
                        cost: { type: Type.STRING },
                      },
                    },
                  },
                },
              },
            },
            required: ['targetRole', 'readinessScore', 'matchedSkills', 'missingSkills', 'summary'],
          },
        },
      }),
    );

    const { data, parsed: ok } = safeParseJson<SkillGapAnalysis>(response.text, fallback);
    if (!ok || !Array.isArray(data.missingSkills)) {
      res.json({ analysis: fallback, aiFallback: true });
      return;
    }

    res.json({ analysis: data, aiFallback: false });
  } catch (error) {
    console.error('Gemini skill-gap error:', error);
    res.json({ analysis: fallback, aiFallback: true });
  }
});

// 7. Projects CRUD REST endpoints
const ProjectSchema = z.object({
  title: z.string().min(1).max(140),
  description: z.string().min(1).max(2000),
  techStack: z.array(z.string().max(40)).max(15).default([]),
  githubUrl: z.string().max(400).optional().default(''),
  liveUrl: z.string().max(400).optional().default(''),
  imageUrl: z.string().max(500).optional().default(''),
  isPublic: z.boolean().optional().default(true),
});

apiRouter.get('/projects', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const { uid, idToken } = req.authUser!;
  const { projectId, firestoreDatabaseId } = getFirebaseConfig();
  const dbId = firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbId)}/documents:runQuery`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${idToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'projects' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'userId' },
            op: 'EQUAL',
            value: { stringValue: uid },
          },
        },
      },
    }),
  });
  const rows = (await response.json()) as Array<{ document?: { name?: string; fields?: Record<string, Record<string, unknown>> } }>;
  if (!response.ok) {
    res.status(response.status).json({ error: 'Failed to load projects', details: rows });
    return;
  }
  const projects = rows.filter((r) => r.document).map((r) => fromFirestoreDoc(r.document!));
  res.json({ projects });
});

apiRouter.post('/projects', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const parsed = ProjectSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid project payload.', issues: parsed.error.issues });
    return;
  }
  const { uid, idToken } = req.authUser!;
  const nowIso = new Date().toISOString();
  const docId = `proj_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const fields = {
    ...toFirestoreFields({ ...parsed.data, userId: uid }),
    createdAt: { timestampValue: nowIso },
    updatedAt: { timestampValue: nowIso },
  };
  const result = await firestoreRestRequest(idToken, 'PATCH', `/projects/${docId}`, { fields });
  if (!result.ok) {
    res.status(result.status).json({ error: 'Unable to create project.', details: result.data });
    return;
  }
  res.status(201).json({
    project: fromFirestoreDoc(result.data as { name?: string; fields?: Record<string, Record<string, unknown>> }),
  });
});

apiRouter.put('/projects/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const parsed = ProjectSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid project payload.', issues: parsed.error.issues });
    return;
  }
  const { idToken } = req.authUser!;
  const docId = req.params.id.replace(/[^a-zA-Z0-9_-]/g, '');
  const fields = {
    ...toFirestoreFields(parsed.data),
    updatedAt: { timestampValue: new Date().toISOString() },
  };
  const result = await firestoreRestRequest(idToken, 'PATCH', `/projects/${docId}`, { fields });
  if (!result.ok) {
    res.status(result.status).json({ error: 'Unable to update project.', details: result.data });
    return;
  }
  res.json({
    project: fromFirestoreDoc(result.data as { name?: string; fields?: Record<string, Record<string, unknown>> }),
  });
});

apiRouter.delete('/projects/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const { idToken } = req.authUser!;
  const docId = req.params.id.replace(/[^a-zA-Z0-9_-]/g, '');
  const result = await firestoreRestRequest(idToken, 'DELETE', `/projects/${docId}`);
  if (!result.ok) {
    res.status(result.status).json({ error: 'Unable to delete project.', details: result.data });
    return;
  }
  res.json({ deleted: true, id: docId });
});

// 8. Live Internships & Jobs Endpoint + AI Match Scoring
apiRouter.get('/jobs', async (req, res) => {
  try {
    const { jobs, liveSources } = await getOpportunities();
    const search = String(req.query.search ?? '').toLowerCase().trim();
    const typeFilter = String(req.query.type ?? 'All');
    const locationFilter = String(req.query.location ?? '').toLowerCase().trim();
    const skillFilter = String(req.query.skill ?? '').toLowerCase().trim();
    const sortBy = String(req.query.sort ?? 'recent');

    let filtered = jobs.filter((job) => {
      if (typeFilter !== 'All' && job.type !== typeFilter) return false;
      if (locationFilter && !job.location.toLowerCase().includes(locationFilter)) return false;
      if (
        skillFilter &&
        !job.skills.some((s) => s.toLowerCase().includes(skillFilter)) &&
        !job.title.toLowerCase().includes(skillFilter)
      ) {
        return false;
      }
      if (search) {
        const hay = `${job.title} ${job.company} ${job.location} ${job.source} ${job.skills.join(' ')}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    if (sortBy === 'stipend') {
      filtered = [...filtered].sort((a, b) => b.stipendNumeric - a.stipendNumeric);
    } else {
      filtered = [...filtered].sort((a, b) => b.postedTimestamp - a.postedTimestamp);
    }

    res.json({ jobs: filtered, total: filtered.length, liveSources });
  } catch (error) {
    console.error('GET /api/jobs error:', error);
    res.status(500).json({ error: 'Unable to load job opportunities.' });
  }
});

const JobMatchSchema = z.object({
  studentSkills: z.array(z.string().max(60)).max(30),
  targetRoles: z.array(z.string().max(100)).max(10).optional().default([]),
  jobs: z
    .array(
      z.object({
        id: z.string().max(128),
        title: z.string().max(160),
        company: z.string().max(120),
        skills: z.array(z.string().max(60)).max(15),
        description: z.string().max(500).optional().default(''),
      }),
    )
    .min(1)
    .max(12),
});

function computeHeuristicMatch(
  studentSkills: string[],
  job: { id: string; title: string; skills: string[] },
): { id: string; matchScore: number; reasons: string[] } {
  const lower = studentSkills.map((s) => s.toLowerCase());
  const matched = job.skills.filter((s) =>
    lower.some((st) => st.includes(s.toLowerCase()) || s.toLowerCase().includes(st)),
  );
  const ratio = job.skills.length > 0 ? matched.length / job.skills.length : 0.4;
  const score = Math.min(96, Math.max(42, Math.round(45 + ratio * 50)));
  const reasons = [
    matched.length > 0
      ? `Matches your skills in ${matched.slice(0, 3).join(', ')}.`
      : `Transferable engineering fit for ${job.title}.`,
    job.skills.length > matched.length
      ? `Upskilling in ${job.skills.filter((s) => !matched.includes(s)).slice(0, 2).join(', ')} will strengthen your application.`
      : 'Strong alignment with all listed technical requirements.',
  ];
  return { id: job.id, matchScore: score, reasons };
}

apiRouter.post('/jobs/match', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const parsed = JobMatchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid job match request.', issues: parsed.error.issues });
    return;
  }
  const { studentSkills, targetRoles, jobs } = parsed.data;
  const fallbackResults = jobs.map((j) => computeHeuristicMatch(studentSkills, j));
  const ai = getGeminiClient();

  if (!ai) {
    res.json({ matches: fallbackResults, aiFallback: true });
    return;
  }

  try {
    const prompt = `Compare a student's profile against these job listings.
Student skills: ${studentSkills.join(', ') || 'General CS fundamentals'}
Student target roles: ${targetRoles.join(', ') || 'Software / Product / Data Internships'}

Jobs:
${jobs.map((j) => `- ID: ${j.id} | Title: ${j.title} at ${j.company} | Skills: ${j.skills.join(', ')}`).join('\n')}

For each job ID, compute a realistic matchScore (0-100) and 2 concise bullet reasons referencing the student's actual skills and gaps.`;

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                matchScore: { type: Type.INTEGER },
                reasons: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['id', 'matchScore', 'reasons'],
            },
          },
        },
      }),
    );

    const { data, parsed: ok } = safeParseJson<Array<{ id: string; matchScore: number; reasons: string[] }>>(
      response.text,
      fallbackResults,
    );
    if (!ok || !Array.isArray(data) || data.length === 0) {
      res.json({ matches: fallbackResults, aiFallback: true });
      return;
    }

    res.json({ matches: data, aiFallback: false });
  } catch (error) {
    console.error('Gemini jobs/match error:', error);
    res.json({ matches: fallbackResults, aiFallback: true });
  }
});

// 9. Saved Jobs REST endpoints
const SavedJobSchema = z.object({
  jobId: z.string().min(1).max(128),
  title: z.string().min(1).max(160),
  company: z.string().min(1).max(120),
  location: z.string().max(120).optional().default('Remote'),
  type: z.string().max(40).optional().default('Internship'),
  stipend: z.string().max(80).optional().default('Competitive'),
  source: z.string().min(1).max(60),
  applyUrl: z.string().max(500).optional().default(''),
  skills: z.array(z.string().max(50)).max(15).optional().default([]),
  postedAt: z.string().max(60).optional().default('Recently'),
});

apiRouter.get('/saved-jobs', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const { uid, idToken } = req.authUser!;
  const { projectId, firestoreDatabaseId } = getFirebaseConfig();
  const dbId = firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbId)}/documents:runQuery`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${idToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'savedJobs' }],
        where: { fieldFilter: { field: { fieldPath: 'userId' }, op: 'EQUAL', value: { stringValue: uid } } },
      },
    }),
  });
  const rows = (await response.json()) as Array<{ document?: { name?: string; fields?: Record<string, Record<string, unknown>> } }>;
  res.json({ savedJobs: rows.filter((r) => r.document).map((r) => fromFirestoreDoc(r.document!)) });
});

apiRouter.post('/saved-jobs', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const parsed = SavedJobSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid saved job payload.', issues: parsed.error.issues });
    return;
  }
  const { uid, idToken } = req.authUser!;
  const safeJobId = parsed.data.jobId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const docId = `${uid}_${safeJobId}`.slice(0, 128);
  const fields = {
    ...toFirestoreFields({ ...parsed.data, userId: uid }),
    savedAt: { timestampValue: new Date().toISOString() },
  };
  const result = await firestoreRestRequest(idToken, 'PATCH', `/savedJobs/${docId}`, { fields });
  if (!result.ok) {
    res.status(result.status).json({ error: 'Unable to save job.', details: result.data });
    return;
  }
  res.status(201).json({ savedJob: fromFirestoreDoc(result.data as { name?: string; fields?: Record<string, Record<string, unknown>> }) });
});

apiRouter.delete('/saved-jobs/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const { idToken } = req.authUser!;
  const docId = req.params.id.replace(/[^a-zA-Z0-9_-]/g, '');
  const result = await firestoreRestRequest(idToken, 'DELETE', `/savedJobs/${docId}`);
  if (!result.ok) {
    res.status(result.status).json({ error: 'Unable to remove saved job.', details: result.data });
    return;
  }
  res.json({ deleted: true, id: docId });
});

// 10. Applications Kanban REST endpoints
const ApplicationSchema = z.object({
  jobId: z.string().min(1).max(128),
  title: z.string().min(1).max(160),
  company: z.string().min(1).max(120),
  location: z.string().max(120).optional().default('Remote'),
  type: z.string().max(40).optional().default('Internship'),
  stipend: z.string().max(80).optional().default('Competitive'),
  source: z.string().max(60).optional().default('Direct'),
  applyUrl: z.string().max(500).optional().default(''),
  status: z.enum(['Applied', 'Interview', 'Offer', 'Rejected']).default('Applied'),
  notes: z.string().max(1000).optional().default(''),
});

apiRouter.get('/applications', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const { uid, idToken } = req.authUser!;
  const { projectId, firestoreDatabaseId } = getFirebaseConfig();
  const dbId = firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbId)}/documents:runQuery`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${idToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'applications' }],
        where: { fieldFilter: { field: { fieldPath: 'userId' }, op: 'EQUAL', value: { stringValue: uid } } },
      },
    }),
  });
  const rows = (await response.json()) as Array<{ document?: { name?: string; fields?: Record<string, Record<string, unknown>> } }>;
  res.json({ applications: rows.filter((r) => r.document).map((r) => fromFirestoreDoc(r.document!)) });
});

apiRouter.post('/applications', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const parsed = ApplicationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid application payload.', issues: parsed.error.issues });
    return;
  }
  const { uid, idToken } = req.authUser!;
  const safeJobId = parsed.data.jobId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const docId = `${uid}_${safeJobId}`.slice(0, 128);
  const nowIso = new Date().toISOString();
  const fields = {
    ...toFirestoreFields({ ...parsed.data, userId: uid }),
    appliedAt: { timestampValue: nowIso },
    updatedAt: { timestampValue: nowIso },
  };
  const result = await firestoreRestRequest(idToken, 'PATCH', `/applications/${docId}`, { fields });
  if (!result.ok) {
    res.status(result.status).json({ error: 'Unable to save application.', details: result.data });
    return;
  }
  res.status(201).json({ application: fromFirestoreDoc(result.data as { name?: string; fields?: Record<string, Record<string, unknown>> }) });
});

apiRouter.patch('/applications/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const PatchSchema = z.object({
    status: z.enum(['Applied', 'Interview', 'Offer', 'Rejected']).optional(),
    notes: z.string().max(1000).optional(),
  });
  const parsed = PatchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid update payload.', issues: parsed.error.issues });
    return;
  }
  const { idToken } = req.authUser!;
  const docId = req.params.id.replace(/[^a-zA-Z0-9_-]/g, '');
  const fields = {
    ...toFirestoreFields(parsed.data),
    updatedAt: { timestampValue: new Date().toISOString() },
  };
  const result = await firestoreRestRequest(idToken, 'PATCH', `/applications/${docId}`, { fields });
  if (!result.ok) {
    res.status(result.status).json({ error: 'Unable to update application.', details: result.data });
    return;
  }
  res.json({ application: fromFirestoreDoc(result.data as { name?: string; fields?: Record<string, Record<string, unknown>> }) });
});

apiRouter.delete('/applications/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const { idToken } = req.authUser!;
  const docId = req.params.id.replace(/[^a-zA-Z0-9_-]/g, '');
  const result = await firestoreRestRequest(idToken, 'DELETE', `/applications/${docId}`);
  if (!result.ok) {
    res.status(result.status).json({ error: 'Unable to delete application.', details: result.data });
    return;
  }
  res.json({ deleted: true, id: docId });
});

// 11. AI Career Assistant Chat Endpoint
const ChatRequestSchema = z.object({
  message: z.string().min(1).max(4000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(6000),
      }),
    )
    .max(20)
    .optional()
    .default([]),
  profileContext: z
    .object({
      fullName: z.string().max(120).optional(),
      degree: z.string().max(120).optional(),
      skills: z.array(z.string().max(50)).max(30).optional(),
      targetRoles: z.array(z.string().max(100)).max(10).optional(),
    })
    .optional(),
});

apiRouter.post('/chat', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const parsed = ChatRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid message.', issues: parsed.error.issues });
    return;
  }

  const { message, history, profileContext } = parsed.data;
  const ai = getGeminiClient();
  const contextSummary = profileContext
    ? `Student context: Name=${profileContext.fullName || 'Student'}, Degree=${profileContext.degree || 'Undergraduate'}, Skills=[${(profileContext.skills ?? []).join(', ')}], Target Roles=[${(profileContext.targetRoles ?? []).join(', ')}].`
    : '';

  if (!ai) {
    res.json({
      reply: `Here is structured guidance for your question ("${message.slice(0, 80)}"):\n\n1. Tailor your top 3 resume bullets to highlight measurable impact (metrics, latency, users, or code quality).\n2. Practice 2 structured STAR behavioral stories and 1 system design walkthrough.\n3. Connect your GitHub projects directly to the skills requested in the job description.\n\n(Note: Configure GEMINI_API_KEY in server environment to enable live Gemini AI responses.)`,
      aiFallback: true,
    });
    return;
  }

  try {
    const conversationText = [
      ...history.slice(-8).map((h) => `${h.role === 'user' ? 'Student' : 'Career Coach'}: ${h.content}`),
      `Student: ${message}`,
    ].join('\n\n');

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: MODEL_NAME,
        contents: conversationText,
        config: {
          systemInstruction: `You are AI Career OS Coach, an expert, encouraging, practical career advisor for university students and new grads. Give concise, actionable, structured advice for resumes, technical interviews, cold outreach, and career planning. ${contextSummary}`,
        },
      }),
    );

    const reply = response.text?.trim() || 'I could not generate a response right now. Please try rephrasing your question.';
    res.json({ reply, aiFallback: false });
  } catch (error) {
    console.error('Gemini chat error:', error);
    res.status(502).json({
      error: 'The AI Career Assistant encountered a temporary issue. Please try again in a moment.',
    });
  }
});
