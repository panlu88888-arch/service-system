import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';
import { KNOWLEDGE_CHUNK_SIZE as CHUNK, KNOWLEDGE_MAX_IMAGE, KNOWLEDGE_MAX_VIDEO, KNOWLEDGE_MEDIA_TYPES, knowledgeId, knowledgeMediaRange } from '@/lib/knowledge-base';

type Context = { params: Promise<{ id: string }> };
const fail = (error: string, status = 400) => NextResponse.json({ success: false, error }, { status });
function validSignature(mime: string, bytes: Buffer) {
  switch (mime) {
    case 'image/jpeg': return bytes.subarray(0, 3).equals(Buffer.from([255,216,255]));
    case 'image/png': return bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
    case 'image/gif': return /^(GIF87a|GIF89a)$/.test(bytes.subarray(0, 6).toString('ascii'));
    case 'image/webp': return bytes.subarray(0,4).toString('ascii') === 'RIFF' && bytes.subarray(8,12).toString('ascii') === 'WEBP';
    case 'video/mp4': return bytes.subarray(4,8).toString('ascii') === 'ftyp';
    case 'video/webm': return bytes.subarray(0,4).equals(Buffer.from([26,69,223,163]));
    default: return false;
  }
}
export async function POST(req: NextRequest, ctx: Context) {
  try {
    const { id } = await ctx.params;
    if (!knowledgeId(id)) return fail('附件编号无效');
    const form = await req.formData();
    const articleId = form.get('articleId'), mime = String(form.get('mime') || ''), name = String(form.get('name') || '').trim();
    const size = Number(form.get('size')), part = Number(form.get('part')), file = form.get('chunk');
    if (!knowledgeId(articleId) || !KNOWLEDGE_MEDIA_TYPES.includes(mime) || !name || name.length > 255 || !Number.isSafeInteger(size) || size < 1 || size > (mime.startsWith('image/') ? KNOWLEDGE_MAX_IMAGE : KNOWLEDGE_MAX_VIDEO) || !Number.isSafeInteger(part) || part < 0 || part >= Math.ceil(size / CHUNK) || !(file instanceof File) || file.size !== Math.min(CHUNK, size - part * CHUNK)) return fail('附件格式、大小或分片无效');
    const bytes = Buffer.from(await file.arrayBuffer());
    if (part === 0 && !validSignature(mime, bytes)) return fail('文件内容与格式不符');
    const db = getSupabaseClient();
    const { data: existing, error: findError } = await db.from('knowledge_media').select('article_id,name,mime,size,ready').eq('id', id).maybeSingle();
    if (findError) throw findError;
    if (!existing) {
      if (part !== 0) return fail('请重新上传该文件');
      const { error } = await db.from('knowledge_media').insert({ id, article_id: articleId, name, mime, size });
      if (error) throw error;
    } else if (existing.article_id !== articleId || existing.name !== name || existing.mime !== mime || existing.size !== size || existing.ready) return fail('附件状态不一致', 409);
    const { error: writeError } = await db.from('knowledge_media_chunks').upsert({ media_id: id, part, content: bytes.toString('base64') }, { onConflict: 'media_id,part' });
    if (writeError) throw writeError;
    if (part === Math.ceil(size / CHUNK) - 1) {
      const { count, error } = await db.from('knowledge_media_chunks').select('part', { count: 'exact', head: true }).eq('media_id', id);
      if (error) throw error;
      if (count !== Math.ceil(size / CHUNK)) return fail('上传不完整，请重新上传');
      const { error: updateError } = await db.from('knowledge_media').update({ ready: true }).eq('id', id);
      if (updateError) throw updateError;
    }
    return NextResponse.json({ success: true });
  } catch (e) { console.error('Knowledge media upload failed', e); return fail('附件上传失败', 500); }
}
export async function GET(req: NextRequest, ctx: Context) {
  try {
    const { id } = await ctx.params;
    if (!knowledgeId(id)) return fail('附件编号无效');
    const db = getSupabaseClient();
    const { data: media, error } = await db.from('knowledge_media').select('name,mime,size,ready').eq('id', id).maybeSingle();
    if (error) throw error;
    if (!media?.ready || !KNOWLEDGE_MEDIA_TYPES.includes(media.mime)) return fail('附件不存在', 404);
    const range = knowledgeMediaRange(req.headers.get('range'), media.size);
    if (!range) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${media.size}` } });
    const { start, end, partial } = range;
    const headers = new Headers({ 'Content-Type': media.mime, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(media.name)}` });
    if (partial) headers.set('Content-Range', `bytes ${start}-${end}/${media.size}`);
    let part = Math.floor(start / CHUNK);
    const stream = new ReadableStream<Uint8Array>({ async pull(controller) {
      if (part > Math.floor(end / CHUNK)) { controller.close(); return; }
      try {
        const { data, error } = await db.from('knowledge_media_chunks').select('content').eq('media_id', id).eq('part', part).single();
        if (error || !data) throw new Error('Missing attachment chunk');
        const bytes = Buffer.from(data.content, 'base64');
        if (bytes.length !== Math.min(CHUNK, media.size - part * CHUNK)) throw new Error('Invalid attachment chunk');
        controller.enqueue(new Uint8Array(bytes.subarray(Math.max(0, start - part * CHUNK), Math.min(bytes.length, end - part * CHUNK + 1))));
        part++;
      } catch (e) { controller.error(e); }
    } });
    return new Response(stream, { status: partial ? 206 : 200, headers });
  } catch (e) { console.error('Knowledge media read failed', e); return fail('附件读取失败', 500); }
}
export async function DELETE(_req: NextRequest, ctx: Context) {
  try {
    const { id } = await ctx.params;
    if (!knowledgeId(id)) return fail('附件编号无效');
    const { error } = await getSupabaseClient().from('knowledge_media').delete().eq('id', id);
    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (e) { console.error('Knowledge media delete failed', e); return fail('附件删除失败', 500); }
}
