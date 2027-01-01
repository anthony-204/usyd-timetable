import { type Choice, days, type Group, minutes, pad, shift, type Slot, type Unit } from './model';

interface Activity {
  activity_group_code: string;
  activity_code: string;
  day_of_week: string;
  start_time: string;
  duration: string;
  location: string;
  selectable: string;
  activitiesDays?: string[];
  week_pattern?: string;
  start_date?: string;
}
export interface Subject {
  subject_code: string;
  callista_code: string;
  description: string;
  semester: string;
  activities: Record<string, Activity>;
}
function parseDate(s: string) {
  if (/^\d{4}-\d\d-\d\d$/.test(s)) return s;
  const [d, m, y] = s.split('/').map(Number);
  return y && m && d ? y + '-' + pad(m) + '-' + pad(d) : '';
}
export function dates(a: Activity, day: number) {
  if (a.activitiesDays?.length) return a.activitiesDays.map(parseDate).filter(Boolean).sort();
  const base = parseDate(a.start_date || '');
  if (!base) return [];
  return Array.from(a.week_pattern || '').flatMap((flag, w) => (flag === '1' ? [shift(base, w * 7 + day)] : []));
}
export function unitsFor(subjects: Subject[], term: string): Unit[] {
  const units = new Map<string, Unit>();
  for (const subject of subjects) {
    if (subject.semester !== term.slice(0, -4)) continue;
    const code = subject.callista_code;
    const unit: Unit = units.get(code) ?? { code, name: subject.description, colour: '', groups: [] };
    for (const a of Object.values(subject.activities || {})) {
      const day = days.findIndex((d) => d.slice(0, 3) === a.day_of_week?.slice(0, 3));
      const start = minutes(a.start_time || '');
      const duration = Number(a.duration);
      const on = dates(a, day);
      if (on.length && !on.some((d) => d.startsWith(term.slice(-4)))) continue;
      const groupName = a.activity_group_code;
      let group: Group | undefined = unit.groups.find((g) => g.name === groupName);
      if (!group) {
        group = { name: groupName, options: [] };
        unit.groups.push(group);
      }
      if (day < 0 || !Number.isFinite(start) || !(duration > 0) || duration > 1440) continue;
      // Allocate+ uses e.g. 01-P1 and 01-P2 for linked parts of a single selection.
      const section = a.activity_code.replace(/-P\d+$/i, '');
      const id = [subject.subject_code, groupName, section].join('|');
      let choice: Choice | undefined = group.options.find((c) => c.id === id);
      if (!choice) {
        choice = { id, section, slots: [], open: true };
        group.options.push(choice);
      }
      if (/full|closed/i.test(a.selectable)) choice.open = false;
      const slot: Slot = {
        day,
        start,
        end: Math.min(1440, start + duration),
        room: a.location === '-' ? '' : a.location || '',
        dates: on,
      };
      choice.slots.push(slot);
      if (start + duration > 1440)
        choice.slots.push({
          ...slot,
          day: (day + 1) % 7,
          start: 0,
          end: start + duration - 1440,
          dates: on.map((d) => shift(d, 1)),
        });
    }
    if (unit.groups.length) units.set(code, unit);
  }
  return [...units.values()];
}
export async function search(year: number, q: string, signal?: AbortSignal) {
  const url =
    (import.meta.env.VITE_TIMETABLE_API_URL || '/api/timetable') +
    '/subjects?' +
    new URLSearchParams({ year: String(year), search: q });
  const response = await fetch(url, {
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000),
  });
  if (!response.ok) throw Error('Could not reach Sydney Timetable');
  const { subjects } = (await response.json()) as { subjects: Record<string, Subject> };
  if (!subjects || typeof subjects !== 'object') throw Error('Unexpected timetable response');
  return Object.values(subjects);
}
export function calendarNow() {
  const [month, year] = new Intl.DateTimeFormat('en-AU', {
    timeZone: 'Australia/Sydney',
    month: '2-digit',
    year: 'numeric',
  })
    .format(new Date())
    .split('/')
    .map(Number);
  return { month, year };
}
export async function discover(signal: AbortSignal) {
  const { year, month } = calendarNow();
  const years = [year, month >= 10 ? year + 1 : year - 1];
  const found = await Promise.allSettled(
    years.map(async (y) => {
      // Check actual offerings before exposing a semester. A breadth search also covers years without the usual unit.
      let data: Subject[] = [];
      try {
        data = await search(y, 'ECON1002', signal);
      } catch {
        signal.throwIfAborted();
      }
      if (!data.some((s) => s.semester === 'S1C' || s.semester === 'S2C')) data = await search(y, 'COMP', signal);
      return ['S1C', 'S2C']
        .map((s) => s + y)
        .filter((t) =>
          unitsFor(data, t).some((u) =>
            u.groups.some((g) => g.options.some((c) => c.slots.some((s) => s.dates.length))),
          ),
        );
    }),
  );
  const terms = found.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
  const preferred = (month >= 6 && month < 12 ? 'S2C' : 'S1C') + (month === 12 ? year + 1 : year);
  if (!terms.length) throw Error('No semester data');
  return [...new Set([...(terms.includes(preferred) ? [preferred] : []), ...terms])];
}
export function refreshUnit(unit: Unit, fresh: Unit): Unit {
  const groups = fresh.groups.map((group) => {
    const prev = unit.groups.find((g) => g.name === group.name);
    if (!prev?.selected) return group;
    const id = prev.selected.replace(/-P\d+$/i, '');
    const match =
      group.options.find((o) => o.id === id) ?? (unit.legacy ? group.options.find((o) => o.section === id) : undefined);
    if (!match) throw Error('A saved class has changed');
    return { ...group, selected: match.id };
  });
  if (unit.groups.some((g) => g.selected && !groups.some((n) => n.name === g.name)))
    throw Error('A saved group has changed');
  return { ...fresh, colour: unit.colour, groups };
}
