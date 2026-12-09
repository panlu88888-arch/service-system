import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';
import { escapeKnowledgeSearch, knowledgeId, parseKnowledgeArticle } from '@/lib/knowledge-base';

const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const failure = (error: string, status = 400) => json({ success: false, error }, status);
export async function GET(req: NextRequest) {
  try {
    const params = req.nextUrl.searchParams;
    const page = Math.max(1, Math.min(100000, Math.floor(Number(params.get('page')) || 1)));
    const search = (params.get('search') || '').trim().slice(0, 200);
    const category = params.get('category');
    let query = getSupabaseClient().from('knowledge_articles').select('id,category,question,answer,keywords,updated_at,knowledge_media(id,name,mime,size,ready)', { count: 'exact' });
    if (category === '售前' || category === '售后') query = query.eq('category', category);
    for (const word of search.split(/\s+/).filter(Boolean).slice(0, 10)) query = query.ilike('search_text', escapeKnowledgeSearch(word));
    const { data, count, error } = await query.order('updated_at', { ascending: false }).order('id').range((page-1)*20, page*20-1);
    if (error) throw error;
    return json({ success: true, data: (data || []).map(row => ({ ...row, knowledge_media: (row.knowledge_media || []).filter(m => m.ready) })), total: count || 0 });
  } catch (e) { console.error('Knowledge search failed', e); return failure('知识库加载失败，请稍后重试', 500); }
}
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const article = parseKnowledgeArticle(body || {});
    if (!article) return failure('请填写有效的分类、问题及答案');
    const { data, error } = await getSupabaseClient().from('knowledge_articles').insert(article).select('id').single();
    if (error) throw error;
    return json({ success: true, id: data.id });
  } catch (e) { console.error('Knowledge create failed', e); return failure('新增问答失败', 500); }
}
export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const article = parseKnowledgeArticle(body || {});
    if (!article || !knowledgeId(body?.id)) return failure('问答内容或编号无效');
    const { data, error } = await getSupabaseClient().from('knowledge_articles').update({ ...article, updated_at: new Date().toISOString() }).eq('id', body.id).select('id').maybeSingle();
    if (error) throw error;
    return data ? json({ success: true, id: data.id }) : failure('该问答已不存在', 404);
  } catch (e) { console.error('Knowledge update failed', e); return failure('保存问答失败', 500); }
}
export async function DELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get('id');
    if (!knowledgeId(id)) return failure('问答编号无效');
    const { error } = await getSupabaseClient().from('knowledge_articles').delete().eq('id', id);
    if (error) throw error;
    return json({ success: true });
  } catch (e) { console.error('Knowledge delete failed', e); return failure('删除问答失败', 500); }
}
