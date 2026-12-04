import { readMigratedBackup } from '@/lib/migrated-backups';

export const runtime = 'nodejs';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };
  try {
    const backup = await readMigratedBackup((await params).id);
    if (!backup) return new Response(null, { status: 404, headers });
    const fileName = backup.fileName.replace(/[\\/\u0000-\u001f\u007f]/g, '_') || 'backup.xlsx';
    const encodedName = encodeURIComponent(fileName).replace(/['()*]/g, char => '%' + char.charCodeAt(0).toString(16));
    return new Response(new Uint8Array(backup.bytes), { headers: {
      ...headers,
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': "attachment; filename=backup.xlsx; filename*=UTF-8''" + encodedName,
      'Content-Length': String(backup.bytes.length),
    } });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
