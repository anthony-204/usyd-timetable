import { type Choice, clash, type Plan, type Settings, visibleGroups } from './model';

export const defaults = {
  days: [0, 1, 2, 3, 4],
  start: 480,
  end: 1260,
  gap: 0,
  max: 5,
  mode: 'Any',
  lectures: true,
  keep: false,
};
export type Rules = typeof defaults;

// Send only day numbers and incompatible option pairs to the solver.
export function problem(plan: Plan, prefs: Settings, rules: Rules) {
  const groups = plan.units.flatMap((u) => visibleGroups(u, prefs).map((g) => ({ unit: u.code, g })));
  const fixed = groups.filter(
    ({ g }) => /exam/i.test(g.name) || (!rules.lectures && /lecture/i.test(g.name)) || (rules.keep && g.selected),
  );
  const busy = [...plan.events, ...fixed.flatMap(({ g }) => g.options.find((o) => o.id === g.selected)?.slots || [])];
  const candidates = groups.filter((row) => !fixed.includes(row) && row.g.options.length);
  const all: Choice[] = [];
  const choices = candidates.map(({ g }) => {
    let options = g.options.filter((o) => o.slots.length && (!prefs.openOnly || o.open));
    const online = (o: Choice) => o.slots.some((s) => /online|remote|zoom/i.test(s.room)) || /online/i.test(o.id);
    if (rules.mode !== 'Any' && options.some(online) && options.some((o) => !online(o)))
      options = options.filter((o) => online(o) === (rules.mode === 'Online'));
    return options
      .filter((o) =>
        o.slots.every(
          (s) =>
            rules.days.includes(s.day) &&
            s.start >= rules.start &&
            s.end <= rules.end &&
            !busy.some((b) => clash(s, b, rules.gap)),
        ),
      )
      .sort((a, b) => Number(b.id === g.selected) - Number(a.id === g.selected) || Number(b.open) - Number(a.open))
      .map((o) => all.push(o) - 1);
  });
  const incompatible: number[][] = [];
  for (const [i, group] of choices.entries())
    for (const a of group)
      for (const previous of choices.slice(0, i))
        for (const b of previous) {
          if (all[a].slots.some((s) => all[b].slots.some((t) => clash(s, t, rules.gap)))) incompatible.push([a, b]);
        }
  const fixedDays = fixed.flatMap(({ g }) => g.options.find((o) => o.id === g.selected)?.slots.map((s) => s.day) ?? []);
  const weekdays = all.map((o) => [...new Set([...fixedDays, ...o.slots.map((s) => s.day)])]);
  return { input: { choices, weekdays, incompatible, max: rules.max }, all, candidates };
}
type Input = ReturnType<typeof problem>['input'];
export function localSolve({ choices, weekdays, incompatible, max }: Input) {
  const blocked = weekdays.map(() => new Set<number>());
  for (const [a, b] of incompatible) {
    blocked[a].add(b);
    blocked[b].add(a);
  }
  const order = choices.map((_, i) => i).sort((a, b) => choices[a].length - choices[b].length);
  const selected: number[] = [];
  let budget = 180000;
  function visit(depth: number, days: Set<number>): boolean {
    if (depth === order.length) return true;
    for (const n of choices[order[depth]]) {
      if (--budget <= 0) throw Error('Search limit reached. Try fewer restrictions or pin some choices.');
      if (selected.some((m) => blocked[n].has(m))) continue;
      const next = new Set([...days, ...weekdays[n]]);
      if (next.size > max) continue;
      selected.push(n);
      if (visit(depth + 1, next)) return true;
      selected.pop();
    }
    return false;
  }
  if (!visit(0, new Set())) return [];
  return choices.map((group) => selected.find((n) => group.includes(n))!);
}
export async function solve(plan: Plan, prefs: Settings, rules: Rules) {
  const { input, all, candidates } = problem(plan, prefs, rules);
  if (!candidates.length) throw Error('No activities to schedule. Add a unit or change your preferences.');
  const url = import.meta.env.VITE_AUTO_API_URL || (import.meta.env.PROD ? '/api/auto' : '');
  let result: number[] | undefined;
  if (url && navigator.onLine && input.choices.every((g) => g.length)) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
        signal: AbortSignal.timeout(8500),
      });
      if (response.ok) {
        const { chosen } = await response.json();
        if (
          Array.isArray(chosen) &&
          chosen.length === candidates.length &&
          chosen.every((n, i) => input.choices[i].includes(n))
        )
          result = chosen;
      }
    } catch {
      /* A static preview or a cold function can still solve locally. */
    }
  }
  result ??= localSolve(input);
  if (!result.length)
    throw Error(
      'No timetable fits these preferences. Try more days, a shorter break or wider hours. Your plan is unchanged.',
    );
  const changes = new Map(candidates.map(({ g }, i) => [g, all[result[i]].id]));
  return {
    ...plan,
    units: plan.units.map((u) => ({
      ...u,
      groups: u.groups.map((g) => (changes.has(g) ? { ...g, selected: changes.get(g) } : g)),
    })),
  };
}
