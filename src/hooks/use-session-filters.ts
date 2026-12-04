"use client";

import { useEffect, useState } from 'react';

// Dashboard pages mount after the authenticated client layout has loaded.
// Keep each page's filters for the current browser tab and account.
export function useSessionFilters<T extends object>(page: string, defaults: () => T) {
  const [key] = useState(() => {
    let userId = 'session';
    try { userId = String(JSON.parse(localStorage.getItem('user') || '{}').id || userId); } catch { /* storage unavailable */ }
    return 'kefu:filters:v1:' + userId + ':' + page;
  });
  const [value, setValue] = useState<T>(() => {
    const initial = defaults();
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) || 'null');
      if (saved && typeof saved === 'object' && !Array.isArray(saved)) return { ...initial, ...saved };
    } catch { /* use defaults */ }
    return initial;
  });
  useEffect(() => {
    try { sessionStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
  }, [key, value]);
  return [value, setValue] as const;
}

export function chinaDate(offset = 0) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(Date.now() + offset * 86400000));
}

export function monthRange(month = chinaDate().slice(0, 7)) {
  const [year, m] = month.split('-').map(Number);
  const last = new Date(Date.UTC(year, m, 0)).getUTCDate();
  return { start: month + '-01', end: month + '-' + String(last).padStart(2, '0') };
}
