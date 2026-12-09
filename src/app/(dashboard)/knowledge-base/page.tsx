"use client";

import { useEffect, useState } from 'react';
import { BookOpen, Search, Plus, Pencil, Trash2, Paperclip, Copy, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { usePageState } from '@/hooks/use-page-state';
import { toast } from 'sonner';
import { KNOWLEDGE_CHUNK_SIZE, KNOWLEDGE_MAX_IMAGE, KNOWLEDGE_MAX_VIDEO, KNOWLEDGE_MEDIA_TYPES, type KnowledgeArticle, type KnowledgeMedia } from '@/lib/knowledge-base';

const API = '/api/knowledge-base';
const blank = (category: '售前' | '售后' = '售前') => ({ category, question: '', answer: '', keywords: '' });
async function request(url: string, init?: RequestInit) {
  const res = await fetch(url, init);
  const body = await res.json();
  if (!res.ok || !body.success) throw new Error(body.error || '操作失败，请重试');
  return body;
}
function Media({ media }: { media: KnowledgeMedia }) {
  const url = `${API}/media/${media.id}`;
  return <div className="min-w-0 overflow-hidden rounded-lg border bg-white">
    {media.mime.startsWith('image/') ? <a href={url} target="_blank" rel="noreferrer"><img src={url} alt={media.name} loading="lazy" className="h-40 w-full object-contain bg-gray-50" /></a> : <video src={url} controls playsInline preload="none" className="h-40 w-full bg-black" />}
    <a href={url} target="_blank" rel="noreferrer" className="block truncate p-2 text-xs text-blue-600" title={media.name}>{media.name}</a>
  </div>;
}
export default function KnowledgeBasePage() {
  const [category, setCategory] = usePageState<'全部'|'售前'|'售后'>('knowledge:category', '全部');
  const [search, setSearch] = usePageState('knowledge:search', '');
  const [page, setPage] = usePageState('knowledge:page', 1);
  const [rows, setRows] = useState<KnowledgeArticle[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, refresh] = useState(0);
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(blank());
  const [existing, setExisting] = useState<KnowledgeMedia[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState('');
  useEffect(() => {
    const ctl = new AbortController();
    setLoading(true); setError('');
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ category, search, page: String(page) });
        const result = await request(`${API}?${params}`, { signal: ctl.signal });
        if (!ctl.signal.aborted) { setRows(result.data); setTotal(result.total); }
      } catch (e) { if (!ctl.signal.aborted) { setError(e instanceof Error ? e.message : '加载失败'); setRows([]); } }
      finally { if (!ctl.signal.aborted) setLoading(false); }
    }, 180);
    return () => { clearTimeout(timer); ctl.abort(); };
  }, [category, search, page, revision]);
  function edit(row?: KnowledgeArticle) {
    setEditingId(row?.id || null); setForm(row ? { category: row.category, question: row.question, answer: row.answer, keywords: row.keywords } : blank(category === '售后' ? '售后' : '售前'));
    setExisting(row?.knowledge_media || []); setFiles([]); setProgress(''); setOpen(true);
  }
  function addFiles(list: FileList | null) {
    if (!list) return;
    const accepted: File[] = [];
    for (const f of Array.from(list)) {
      if (!KNOWLEDGE_MEDIA_TYPES.includes(f.type) || f.size < 1 || f.size > (f.type.startsWith('image/') ? KNOWLEDGE_MAX_IMAGE : KNOWLEDGE_MAX_VIDEO)) { toast.error(`${f.name}：格式不支持或超过大小限制`); continue; }
      accepted.push(f);
    }
    setFiles(prev => [...prev, ...accepted]);
  }
  async function save() {
    if (!form.question.trim() || !form.answer.trim()) { toast.error('请填写问题及答案'); return; }
    setSaving(true);
    try {
      const result = await request(API, { method: editingId ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, id: editingId }) });
      const articleId = result.id as string;
      setEditingId(articleId);
      for (let index=0; index<files.length; index++) {
        const file = files[index], id = crypto.randomUUID();
        try {
          for (let offset=0, part=0; offset<file.size; offset+=KNOWLEDGE_CHUNK_SIZE, part++) {
            setProgress(`正在上传 ${index+1}/${files.length}：${file.name} ${Math.round(offset/file.size*100)}%`);
            const data = new FormData();
            data.set('articleId', articleId); data.set('name', file.name); data.set('mime', file.type); data.set('size', String(file.size)); data.set('part', String(part)); data.set('chunk', file.slice(offset, offset+KNOWLEDGE_CHUNK_SIZE), 'chunk');
            await request(`${API}/media/${id}`, { method: 'POST', body: data });
          }
          setExisting(prev => [...prev, { id, name: file.name, mime: file.type, size: file.size, ready: true }]);
          setFiles(prev => prev.filter(f => f !== file));
        } catch (e) { await request(`${API}/media/${id}`, { method: 'DELETE' }).catch(() => {}); throw e; }
      }
      toast.success('问答已保存'); setOpen(false);
    } catch (e) { toast.error(e instanceof Error ? e.message : '保存失败'); }
    finally { setSaving(false); setProgress(''); refresh(n => n+1); }
  }
  async function remove(row: KnowledgeArticle) {
    if (!window.confirm(`确定删除「${row.question}」及其全部附件吗？`)) return;
    try { await request(`${API}?id=${row.id}`, { method:'DELETE' }); toast.success('已删除'); if (rows.length === 1 && page > 1) setPage(page-1); refresh(n=>n+1); }
    catch (e) { toast.error(e instanceof Error ? e.message : '删除失败'); }
  }
  async function removeMedia(media: KnowledgeMedia) {
    if (!window.confirm(`确定删除附件「${media.name}」吗？`)) return;
    try { await request(`${API}/media/${media.id}`, { method:'DELETE' }); setExisting(prev=>prev.filter(m=>m.id!==media.id)); refresh(n=>n+1); }
    catch (e) { toast.error(e instanceof Error ? e.message : '删除失败'); }
  }
  return <div className="space-y-4 p-4 md:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="flex items-center gap-2 text-xl font-semibold"><BookOpen className="h-6 w-6 text-blue-600"/> 知识库</h1><p className="mt-1 text-sm text-gray-500">统一维护售前、售后常见问题，快速查找并复制客服话术。</p></div>
      <Button onClick={()=>edit()}><Plus className="h-4 w-4"/> 新增问答</Button>
    </div>
    <div className="rounded-lg border bg-white p-4 space-y-3">
      <div className="flex flex-wrap items-center gap-2">{(['全部','售前','售后'] as const).map(c=><Button key={c} variant={category===c?'default':'outline'} size="sm" onClick={()=>{setCategory(c);setPage(1);}}>{c}</Button>)}<span className="ml-auto text-sm text-gray-500">共 {total} 条问答</span></div>
      <div className="relative"><Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400"/><Input value={search} onChange={e=>{setSearch(e.target.value);setPage(1);}} placeholder="搜索问题、答案或关键词，例如：蓝牙 连接" className="pl-9"/></div>
    </div>
    {loading ? <div className="py-12 text-center text-gray-500">正在搜索…</div> : error ? <div className="rounded-lg border p-8 text-center text-red-600">{error} <Button variant="outline" onClick={()=>refresh(n=>n+1)}>重试</Button></div> : !rows.length ? <div className="rounded-lg border bg-white py-16 text-center text-gray-500">{search?'没有找到相关问答，试试其他关键词。':'暂无问答，点击右上角新增。'}</div> : <div className="space-y-3">{rows.map(row=><article key={row.id} className="rounded-lg border bg-white p-4 md:p-5">
      <div className="flex flex-wrap items-start gap-2"><span className={`shrink-0 rounded px-2 py-0.5 text-xs ${row.category==='售前'?'bg-blue-100 text-blue-700':'bg-green-100 text-green-700'}`}>{row.category}</span><h2 className="min-w-0 flex-1 break-words font-semibold text-gray-900">{row.question}</h2><div className="flex gap-1"><Button variant="ghost" size="sm" onClick={async()=>{try{await navigator.clipboard.writeText(row.answer);toast.success('答案已复制');}catch{toast.error('复制失败，请手动复制');}}}><Copy className="h-4 w-4"/> 复制答案</Button><Button variant="ghost" size="icon" title="编辑" onClick={()=>edit(row)}><Pencil className="h-4 w-4"/></Button><Button variant="ghost" size="icon" title="删除" onClick={()=>remove(row)}><Trash2 className="h-4 w-4 text-red-500"/></Button></div></div>
      <p className="mt-3 whitespace-pre-wrap break-words rounded-md bg-gray-50 p-3 text-sm leading-6 text-gray-800">{row.answer}</p>
      {!!row.keywords && <div className="mt-2 break-words text-xs text-gray-500">关键词：{row.keywords}</div>}
      {!!row.knowledge_media.length && <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">{row.knowledge_media.map(m=><Media key={m.id} media={m}/>)}</div>}
    </article>)}</div>}
    {total>20 && <div className="flex items-center justify-end gap-2"><Button variant="outline" size="sm" disabled={page<=1} onClick={()=>setPage(page-1)}>上一页</Button><span className="text-sm">第 {page} / {Math.ceil(total/20)} 页</span><Button variant="outline" size="sm" disabled={page>=Math.ceil(total/20)} onClick={()=>setPage(page+1)}>下一页</Button></div>}
    <Dialog open={open} onOpenChange={value=>{if(!saving)setOpen(value);}}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"><DialogHeader><DialogTitle>{editingId?'编辑问答':'新增问答'}</DialogTitle></DialogHeader>
      <div className="space-y-4"><div className="space-y-1"><label className="text-sm font-medium">分类</label><div className="flex gap-2">{(['售前','售后'] as const).map(c=><Button type="button" key={c} size="sm" disabled={saving} variant={form.category===c?'default':'outline'} onClick={()=>setForm(f=>({...f,category:c}))}>{c}</Button>)}</div></div>
      <div className="space-y-1"><label className="text-sm font-medium">问题 *</label><Input disabled={saving} maxLength={300} value={form.question} onChange={e=>setForm(f=>({...f,question:e.target.value}))} placeholder="客户常见问题"/></div>
      <div className="space-y-1"><label className="text-sm font-medium">答案 *</label><Textarea disabled={saving} rows={7} maxLength={30000} value={form.answer} onChange={e=>setForm(f=>({...f,answer:e.target.value}))} placeholder="标准答案或处理步骤"/></div>
      <div className="space-y-1"><label className="text-sm font-medium">关键词（选填）</label><Input disabled={saving} maxLength={1000} value={form.keywords} onChange={e=>setForm(f=>({...f,keywords:e.target.value}))} placeholder="例如：充电、没电、无法开机"/></div>
      <div className="space-y-2"><label className="flex items-center gap-2 text-sm font-medium"><Paperclip className="h-4 w-4"/> 图片、视频附件</label><Input type="file" multiple accept={KNOWLEDGE_MEDIA_TYPES.join(',')} disabled={saving} onChange={e=>{addFiles(e.target.files);e.target.value='';}}/><p className="text-xs text-gray-500">支持 JPG / PNG / WEBP / GIF（每张 10MB 内），MP4 / WEBM（每个 50MB 内）。</p>
      {existing.map(m=><div key={m.id} className="flex items-center gap-2 rounded border p-2 text-sm"><a className="flex-1 truncate text-blue-600" href={`${API}/media/${m.id}`} target="_blank" rel="noreferrer">{m.name}</a><Button disabled={saving} variant="ghost" size="sm" onClick={()=>removeMedia(m)}>移除</Button></div>)}
      {files.map((f,i)=><div key={`${i}-${f.name}`} className="flex items-center gap-2 rounded border p-2 text-sm"><span className="flex-1 truncate">{f.name}（{(f.size/1024/1024).toFixed(2)}MB）</span><Button disabled={saving} variant="ghost" size="sm" onClick={()=>setFiles(prev=>prev.filter((_,j)=>i!==j))}>移除</Button></div>)}</div>
      {!!progress && <p role="status" className="text-sm text-blue-600">{progress}</p>}
      <div className="flex justify-end gap-2"><Button variant="outline" disabled={saving} onClick={()=>setOpen(false)}>取消</Button><Button disabled={saving} onClick={save}>{saving&&<Loader2 className="h-4 w-4 animate-spin"/>} 保存</Button></div></div>
    </DialogContent></Dialog>
  </div>;
}
