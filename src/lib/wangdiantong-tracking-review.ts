import { createHash } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { columns } from './wangdiantong-returns-import';

export type TrackingDecision = 'normal' | 'abnormal';
export type ReturnRecord = Record<string, string | number | boolean> & { source_key: string; tracking_no: string; shop: string; order_no: string; created_time: string };
export type TrackingGroup = {
  trackingNo: string;
  fingerprint: string;
  rows: ReturnRecord[];
  decision: TrackingDecision | null;
  reviewedBy?: string;
  reviewedAt?: string;
};
export const returnRecordFields = ['source_key', 'notice_pending', 'sync_status', 'sync_message', 'after_sales_id', 'manual_sync', 'updated_at', ...columns.map(([, key]) => key)].join(',');
const configKey = (fingerprint: string) => `wdtr:${fingerprint.slice(0, 40)}`;
const normalizedTracking = (value: string) => value.trim().toUpperCase();

export function groupTrackingAnomalies(rows: ReturnRecord[]): TrackingGroup[] {
  const byNumber = new Map<string, ReturnRecord[]>();
  for (const row of rows) {
    const trackingNo = normalizedTracking(row.tracking_no);
    if (!trackingNo) continue;
    const members = byNumber.get(trackingNo) ?? [];
    members.push(row);
    byNumber.set(trackingNo, members);
  }
  return [...byNumber].filter(([, members]) => members.some(row => members.some(other =>
    row.shop.trim() !== other.shop.trim() || (row.order_no.trim() && other.order_no.trim() && row.order_no.trim() !== other.order_no.trim())
  ))).map(([trackingNo, members]) => {
    const identity = members.map(row => JSON.stringify([row.source_key, row.shop.trim(), row.order_no.trim()])).sort();
    const fingerprint = createHash('sha256').update(JSON.stringify([trackingNo, identity])).digest('hex');
    return { trackingNo, fingerprint, rows: members, decision: null };
  });
}

// Reuse the existing database conflict detector and persist decisions per exact group identity.
export async function readTrackingGroups(db: SupabaseClient): Promise<TrackingGroup[]> {
  const keys: string[] = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await db.rpc('wdt_return_tracking_anomalies', { p_source_keys: null })
      .order('source_key').range(offset, offset + pageSize - 1);
    if (error) throw error;
    keys.push(...(data ?? []).map((row: { source_key: string }) => row.source_key));
    if (!data || data.length < pageSize) break;
  }
  const rows: ReturnRecord[] = [];
  for (let offset = 0; offset < keys.length; offset += 50) {
    const { data, error } = await db.from('wangdiantong_returns').select(returnRecordFields).in('source_key', keys.slice(offset, offset + 50));
    if (error) throw error;
    rows.push(...((data ?? []) as unknown as ReturnRecord[]));
  }
  const groups = groupTrackingAnomalies(rows);
  const groupByConfig = new Map(groups.map(group => [configKey(group.fingerprint), group]));
  const configKeys = [...groupByConfig.keys()];
  for (let offset = 0; offset < configKeys.length; offset += 50) {
    const { data, error } = await db.from('system_config').select('config_key,config_value').in('config_key', configKeys.slice(offset, offset + 50));
    if (error) throw error;
    for (const row of data ?? []) {
      const group = groupByConfig.get(row.config_key);
      const value = row.config_value;
      if (group && value?.fingerprint === group.fingerprint && (value.decision === 'normal' || value.decision === 'abnormal')) {
        group.decision = value.decision;
        group.reviewedBy = value.reviewedBy;
        group.reviewedAt = value.reviewedAt;
      }
    }
  }
  return groups;
}

export function trackingRows(groups: TrackingGroup[]) {
  return groups.filter(group => group.decision !== 'normal')
    .sort((a, b) => a.trackingNo.localeCompare(b.trackingNo))
    .flatMap(group => [...group.rows].sort((a, b) => b.created_time.localeCompare(a.created_time) || a.source_key.localeCompare(b.source_key)));
}

export function annotateTrackingRows<T extends { source_key: string }>(rows: T[], groups: TrackingGroup[]) {
  const index = new Map(groups.flatMap(group => group.rows.map(row => [row.source_key, group] as const)));
  return rows.map(row => {
    const group = index.get(row.source_key);
    return {
      ...row,
      tracking_anomaly: !!group && group.decision !== 'normal',
      tracking_review: group?.decision ?? '',
      tracking_fingerprint: group?.fingerprint ?? '',
    };
  });
}

export async function saveTrackingDecision(db: SupabaseClient, group: TrackingGroup, decision: TrackingDecision, reviewer: string) {
  const { error } = await db.from('system_config').upsert({
    config_key: configKey(group.fingerprint),
    config_value: { fingerprint: group.fingerprint, decision, reviewedBy: reviewer, reviewedAt: new Date().toISOString() },
    updated_at: new Date().toISOString(),
  }, { onConflict: 'config_key' });
  if (error) throw error;
}
