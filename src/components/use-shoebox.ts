'use client';
import { useSyncExternalStore } from 'react';
import { shoebox } from './shoebox';
import type { PageState } from './store';

const { store } = shoebox, atFirst = store.get();

/** One value out of the page's state. Give back plain values, not new objects. */
export function useShoebox<T>(pick: (s: PageState) => T): T {
  return useSyncExternalStore(store.subscribe, () => pick(store.get()), () => pick(atFirst));
}
