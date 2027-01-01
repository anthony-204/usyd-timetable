import { useCallback, useEffect, useRef, useState } from 'react';

import { type Book, emptyPlan, newBook, type Plan, type State } from './model';
import { load, save } from './storage';
import { discover, refreshUnit, search, unitsFor } from './sydney';

type History = { past: Plan[]; future: Plan[] };
export function usePlanner() {
  const [state, set] = useState(load);
  const [terms, setTerms] = useState<string[]>([]);
  const [disconnected, setDisconnected] = useState(!navigator.onLine);
  const [offline, setOffline] = useState(false);
  const [saved, setSaved] = useState(true);
  const [retry, setRetry] = useState(0);
  const [refreshId, setRefresh] = useState(0);
  const [status, setStatus] = useState('');
  const histories = useRef(new Map<string, History>());
  const { term, books, prefs } = state;
  const book = books[term];
  const plan = book.plans.find((p) => p.id === book.current)!;
  const key = term + plan.id;
  if (!histories.current.has(key)) histories.current.set(key, { past: [], future: [] });
  const history = histories.current.get(key)!;
  useEffect(() => {
    setSaved(save(state));
  }, [state]);
  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', prefs.dark ? '#17191e' : '#ffffff');
    document.documentElement.dataset.theme = prefs.dark ? 'dark' : 'light';
  }, [prefs.dark]);
  useEffect(() => {
    function online() {
      setDisconnected(false);
      setRetry((v) => v + 1);
      setRefresh((v) => v + 1);
    }
    const offline = () => setDisconnected(true);
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    return () => {
      window.removeEventListener('online', online);
      window.removeEventListener('offline', offline);
    };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    setOffline(false);
    discover(controller.signal)
      .then((available) => {
        if (controller.signal.aborted) return;
        setTerms(available);
        set((prev) => {
          if (prev.term !== 'pending') return prev;
          const { pending, ...others } = prev.books;
          return { ...prev, term: available[0], books: { ...others, [available[0]]: pending } };
        });
      })
      .catch(() => {
        if (!controller.signal.aborted) setOffline(true);
      });
    return () => controller.abort();
  }, [retry]);
  const replace = useCallback(
    (p: Plan) => {
      set((prev) => {
        const b = prev.books[term];
        if (!b) return prev;
        return {
          ...prev,
          books: { ...prev.books, [term]: { ...b, plans: b.plans.map((item) => (item.id === p.id ? p : item)) } },
        };
      });
    },
    [term],
  );
  // Retain cached options if a refresh fails or a previously selected section disappears.
  const requested = useRef('');
  useEffect(() => {
    const token = key + ':' + refreshId;
    if (!plan.units.length || term === 'pending') {
      setStatus('');
      return;
    }
    if (requested.current === token) return;
    if (!requested.current && !refreshId && history.past.length) {
      requested.current = token;
      return;
    }
    const controller = new AbortController();
    setStatus('Refreshing classes…');
    Promise.all(
      plan.units.map(async (u) => {
        const fresh = unitsFor(await search(Number(term.slice(-4)), u.code, controller.signal), term).find(
          (x) => x.code === u.code,
        );
        if (!fresh) throw Error();
        return refreshUnit(u, fresh);
      }),
    )
      .then((units) => {
        if (controller.signal.aborted) return;
        requested.current = token;
        setStatus('');
        replace({ ...plan, units });
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          requested.current = token;
          setStatus('Could not update all classes. Your saved choices are still here.');
        }
      });
    return () => controller.abort();
  }, [plan, term, key, replace, refreshId, history]);
  function update(b: Book) {
    set((prev) => ({ ...prev, books: { ...prev.books, [term]: b } }));
  }
  function switchTerm(t: string) {
    set((prev) => ({ ...prev, term: t, books: { ...prev.books, [t]: prev.books[t] ?? newBook() } }));
  }
  function commit(p: Plan) {
    history.past = [...history.past.slice(-49), plan];
    history.future = [];
    replace(p);
  }
  function travel(redo = false) {
    const current = redo ? history.future : history.past;
    const next = current.pop();
    if (next) {
      (redo ? history.past : history.future).push(plan);
      replace(next);
    }
  }
  function create(copy = false) {
    let number = book.plans.length + 1;
    while (book.plans.some((p) => p.name === 'Plan ' + number)) number++;
    const p = emptyPlan('Plan ' + number);
    if (copy) Object.assign(p, { ...plan, id: p.id, name: plan.name.slice(0, 25) + ' copy' });
    update({ ...book, current: p.id, plans: [...book.plans, p] });
  }
  function remove() {
    if (book.primary === plan.id) return;
    update({ ...book, current: book.primary, plans: book.plans.filter((p) => p !== plan) });
  }
  return {
    term: term === 'pending' ? '' : term,
    terms: [...new Set([...terms, ...Object.keys(books).filter((t) => t !== 'pending')])],
    plan,
    book,
    prefs,
    setPrefs: (prefs: State['prefs']) => set((prev) => ({ ...prev, prefs })),
    offline: disconnected || offline,
    disconnected,
    saved,
    retry: () => {
      setSaved(save(state));
      setRetry((v) => v + 1);
    },
    refresh: () => setRefresh((v) => v + 1),
    status,
    update,
    switchTerm,
    commit,
    travel,
    history,
    create,
    remove,
  };
}
