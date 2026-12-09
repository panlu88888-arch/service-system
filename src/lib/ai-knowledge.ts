import type { SupabaseClient } from '@supabase/supabase-js';

type Article = { category: string; question: string; answer: string; keywords: string };
const stopWords = new Set(['请问', '请帮', '帮我', '我们', '你们', '可以', '怎么', '如何', '什么', '一下', '问题', '客户', '需要', '是否', '总结', '归纳', '整理', '一下子']);

export function knowledgeTerms(message: string): string[] {
  const segmenter = new Intl.Segmenter('zh-CN', { granularity: 'word' });
  return [...new Set(Array.from(segmenter.segment(message.slice(0, 500)))
    .filter(part => part.isWordLike)
    .map(part => part.segment.toLowerCase())
    .filter(word => /^[\p{Script=Han}a-z0-9]{2,24}$/u.test(word) && !stopWords.has(word) && !/^\d+$/.test(word)))].slice(0, 10);
}

export function rankKnowledge(articles: Article[], message: string): Article[] {
  const terms = knowledgeTerms(message);
  const normalized = message.replace(/[\p{P}\p{Z}\s]/gu, '').toLowerCase();
  return articles.map(article => {
    const question = article.question.replace(/[\p{P}\p{Z}\s]/gu, '').toLowerCase();
    const keywords = article.keywords.toLowerCase();
    const answer = article.answer.toLowerCase();
    const exact = question.length > 2 && normalized.includes(question);
    const score = terms.reduce((sum, term) => sum + (question.includes(term) ? 4 : keywords.includes(term) ? 3 : answer.includes(term) ? 1 : 0), exact ? 30 : 0);
    return { article, score };
  }).filter(item => item.score >= 3).sort((a, b) => b.score - a.score).slice(0, 3).map(item => item.article);
}

export async function findKnowledge(db: SupabaseClient, message: string): Promise<Article[]> {
  const terms = knowledgeTerms(message);
  if (!terms.length) return [];
  // Segmented words contain only letters, digits and Han characters.
  const criteria = terms.map(term => `search_text.ilike.%${term}%`).join(',');
  const { data, error } = await db.from('knowledge_articles').select('category,question,answer,keywords').or(criteria).limit(100);
  if (error) throw error;
  return rankKnowledge((data || []) as Article[], message);
}

export function formatKnowledge(articles: Article[]): string {
  return ['知识库中找到以下相关问答：', ...articles.map(article => `【${article.category} · ${article.question}】\n${article.answer}`)].join('\n\n');
}

// Extractive summaries work offline and preserve the source wording.
export function summarizeProvidedText(message: string, previousText = ''): string | null {
  const request = /^(?:请|帮我|麻烦你|请帮我)?\s*(?:归纳总结|归纳|总结|概括|提炼|整理)(?:一下|以下|这段|上面|上述|这些|要点|文字|内容)*\s*[:：\n]?\s*/u.exec(message.trim());
  if (!request) return null;
  const source = message.trim().slice(request[0].length).trim() || previousText.trim();
  if (source.length < 12) return null;
  const sentences = [...new Set(source.split(/(?<=[。！？!?；;])|\r?\n/u).map(line => line.trim()).filter(Boolean))];
  if (!sentences.length) return null;
  const words = sentences.map(sentence => knowledgeTerms(sentence));
  const frequency = new Map<string, number>();
  for (const terms of words) for (const word of terms) frequency.set(word, (frequency.get(word) || 0) + 1);
  const selected = sentences.map((sentence, index) => ({ sentence, index,
    score: words[index].reduce((total, word) => total + (frequency.get(word) || 0), 0) / Math.max(1, words[index].length),
  })).sort((a, b) => b.score - a.score).slice(0, 5).sort((a, b) => a.index - b.index).map(item => item.sentence);
  return `我从原文整理了以下要点：\n${selected.map(line => `• ${line}`).join('\n')}`;
}