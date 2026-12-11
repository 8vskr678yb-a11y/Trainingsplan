import { useSyncExternalStore } from 'react';
import { DEFAULT_SETTINGS, type Settings } from '../db';

/** Kleiner localStorage-Store mit React-Anbindung. */
function createStore<T>(key: string, initial: T, merge = false) {
  let value: T = initial;
  try {
    const raw = localStorage.getItem(key);
    if (raw != null) {
      const parsed = JSON.parse(raw);
      value = merge ? { ...initial, ...parsed } : parsed;
    }
  } catch {
    /* ignorieren */
  }
  const subs = new Set<() => void>();
  const get = () => value;
  const set = (next: T | ((prev: T) => T)) => {
    value = typeof next === 'function' ? (next as (p: T) => T)(value) : next;
    try {
      if (value === null || value === undefined) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* Speicher voll o.ä. */
    }
    subs.forEach((f) => f());
  };
  const subscribe = (f: () => void) => {
    subs.add(f);
    return () => subs.delete(f);
  };
  const use = () => useSyncExternalStore(subscribe, get, get);
  return { get, set, use };
}

export const settingsStore = createStore<Settings>('gym-settings', DEFAULT_SETTINGS, true);
export const useSettings = settingsStore.use;
export const updateSettings = (patch: Partial<Settings>) =>
  settingsStore.set((s) => ({ ...s, ...patch }));

export { createStore };
