import assert from 'node:assert/strict';
import { test } from 'node:test';
import { annotateTrackingRows, groupTrackingAnomalies, trackingRows, type ReturnRecord } from './wangdiantong-tracking-review';
const row = (source_key: string, order_no: string, shop = '店铺一', tracking_no = 'sf123'): ReturnRecord => ({source_key, order_no, shop, tracking_no, created_time: '2026-12-08'});

test('normal combined return clears all linked rows, other confirmed anomalies remain', () => {
  const rows = [row('a', '1'), row('b', '2', '店铺二', ' SF123 '), row('c', '3', '店铺一', 'xyz'), row('d','4','店铺一','xyz')];
  const groups = groupTrackingAnomalies(rows);
  assert.equal(groups.length, 2);
  groups[0].decision = 'normal';
  groups[1].decision = 'abnormal';
  assert.deepEqual(trackingRows(groups).map(item => item.source_key), ['c','d']);
  const annotated = annotateTrackingRows(rows, groups);
  assert.equal(annotated[0].tracking_anomaly, false);
  assert.equal(annotated[1].tracking_review, 'normal');
  assert.equal(annotated[2].tracking_anomaly, true);
});

test('group fingerprint is stable after repeated imports but changes when members change', () => {
  const first = row('a', '1');
  const second = row('b', '2');
  const original = groupTrackingAnomalies([first, second])[0];
  assert.equal(original.fingerprint, groupTrackingAnomalies([{...second, created_time: '2026-12-09'}, first])[0].fingerprint);
  assert.notEqual(original.fingerprint, groupTrackingAnomalies([first, second, row('c','3')])[0].fingerprint);
  assert.notEqual(original.fingerprint, groupTrackingAnomalies([first, {...second, order_no: '4'}])[0].fingerprint);
  assert.equal(groupTrackingAnomalies([first,row('b','1')]).length, 0);
});
