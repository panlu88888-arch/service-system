export const KNOWLEDGE_CHUNK_SIZE = 384 * 1024;
export const KNOWLEDGE_MEDIA_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm'];
export const KNOWLEDGE_MAX_IMAGE = 10 * 1024 * 1024;
export const KNOWLEDGE_MAX_VIDEO = 50 * 1024 * 1024;
export const knowledgeId = (value: unknown): value is string => typeof value === 'string' && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(value);
export const escapeKnowledgeSearch = (value: string) => `%${value.replace(/[\\%_]/g, '\\$&')}%`;
export function parseKnowledgeArticle(body: Record<string, unknown>) {
  const category = body.category;
  const question = typeof body.question === 'string' ? body.question.trim() : '';
  const answer = typeof body.answer === 'string' ? body.answer.trim() : '';
  const keywords = typeof body.keywords === 'string' ? body.keywords.trim() : '';
  if ((category !== '售前' && category !== '售后') || !question || question.length > 300 || !answer || answer.length > 30000 || keywords.length > 1000) return null;
  return { category, question, answer, keywords };
}
export function knowledgeMediaRange(header: string | null, size: number): { start: number; end: number; partial: boolean } | null {
  if (!header) return { start: 0, end: size - 1, partial: false };
  const match = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!match || (!match[1] && !match[2])) return null;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  return Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= 0 && start <= end && start < size ? { start, end, partial: true } : null;
}
export interface KnowledgeMedia { id: string; name: string; mime: string; size: number; ready: boolean }
export interface KnowledgeArticle { id: string; category: '售前' | '售后'; question: string; answer: string; keywords: string; updated_at: string; knowledge_media: KnowledgeMedia[] }
