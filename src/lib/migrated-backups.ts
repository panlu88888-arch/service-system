import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { getSupabaseClient } from '@/storage/database/supabase-client';

type StoredObject = { key: string; path: string; bytes: number; sha256: string };

export async function migratedBackupIndex() {
  const directory = process.env.MIGRATED_BACKUP_DIRECTORY;
  if (!directory) return null;
  const manifest = JSON.parse(await readFile(join(directory, 'manifest.json'), 'utf8')) as { records: StoredObject[] };
  return new Map(manifest.records.filter(record => record.key.startsWith('backups/')).map(record => [record.key, record]));
}

export const backupDownloadPrefix = '/api/backup/history/';
export function migratedBackupDownloadUrl(id: string) {
  return backupDownloadPrefix + encodeURIComponent(id) + '/download';
}

export async function readMigratedBackup(id: string) {
  const directory = process.env.MIGRATED_BACKUP_DIRECTORY;
  if (!directory || !id || id.length > 128) return null;
  const database = getSupabaseClient();
  if (!database) throw new Error('Backup database unavailable');
  const { data, error } = await database.from('backup_history').select('file_path, file_name').eq('id', id).maybeSingle();
  if (error) throw new Error('Unable to read backup history');
  if (!data || typeof data.file_path !== 'string' || typeof data.file_name !== 'string') return null;
  const record = (await migratedBackupIndex())?.get(data.file_path);
  if (!record) return null;
  const path = 'objects/' + createHash('sha256').update(record.key).digest('hex');
  if (record.path !== path) throw new Error('Invalid migrated backup path');
  const bytes = await readFile(join(directory, path));
  if (bytes.length !== record.bytes || createHash('sha256').update(bytes).digest('hex') !== record.sha256) {
    throw new Error('Migrated backup checksum mismatch');
  }
  return { bytes, fileName: data.file_name };
}
