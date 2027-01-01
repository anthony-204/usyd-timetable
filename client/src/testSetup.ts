import { vi } from 'vitest';

// Recent Node versions expose their own Web Storage globals ahead of jsdom.
const entries = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (key: string) => entries.get(key) ?? null,
  setItem: (key: string, value: string) => entries.set(key, value),
  clear: () => entries.clear(),
});
