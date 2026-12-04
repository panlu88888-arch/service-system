"use client";
import { useLayoutEffect, useState } from 'react';

// Preserve view preferences in this browser tab and isolate different accounts.
const pageState = new Map<string, unknown>();
export function usePageState<T>(name: string, initial: T | (() => T)) {
  const [key] = useState(() => {
    let account = 'session';
    try { account = String(JSON.parse(localStorage.getItem('user') || '{}').id || account); } catch { /* storage unavailable */ }
    return account + ':' + name;
  });
  const [value, setValue] = useState<T>(() => pageState.has(key)
    ? pageState.get(key) as T
    : typeof initial === 'function' ? (initial as () => T)() : initial);
  useLayoutEffect(() => { pageState.set(key, value); }, [key, value]);
  return [value, setValue] as const;
}
