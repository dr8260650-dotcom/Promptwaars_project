import { GoogleGenAI, Type } from '@google/genai';

const MODEL_NAME = 'gemini-4-hydrogen';

let cachedClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}

export async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (attempt < maxRetries) {
        const delayMs = 400 * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }
  throw lastError;
}

export function safeParseJson<T>(rawText: string | undefined, fallback: T): { data: T; parsed: boolean } {
  if (!rawText) {
    return { data: fallback, parsed: false };
  }
  const trimmed = rawText.trim();
  try {
    return { data: JSON.parse(trimmed) as T, parsed: true };
  } catch {
    // Attempt extracting JSON block if wrapped in markdown fences
    const match = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (match?.[1]) {
      try {
        return { data: JSON.parse(match[1].trim()) as T, parsed: true };
      } catch {
        // continue
      }
    }
    const objStart = trimmed.indexOf('{');
    const arrStart = trimmed.indexOf('[');
    const start =
      objStart === -1 ? arrStart : arrStart === -1 ? objStart : Math.min(objStart, arrStart);
    if (start !== -1) {
      const candidate = trimmed.slice(start);
      try {
        return { data: JSON.parse(candidate) as T, parsed: true };
      } catch {
        // continue
      }
    }
    return { data: fallback, parsed: false };
  }
}

export { MODEL_NAME, Type };
