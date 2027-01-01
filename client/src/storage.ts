import { newBook, settings, type State } from './model';

export const storageKey = 'weekline.v1';

export function load(): State {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      const state = JSON.parse(saved) as State;
      const book = state.books?.[state.term];
      if (state.prefs && book?.plans.some((p) => p.id === book.current)) return state;
    }
  } catch {
    // The planner can still be used when storage is blocked or unreadable.
  }
  return {
    term: 'pending',
    books: { pending: newBook() },
    prefs: { ...settings, dark: window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false },
  };
}

export function save(state: State) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
