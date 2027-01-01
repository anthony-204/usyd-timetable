export const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const palette = ['#4875ec', '#9361dd', '#11a181', '#e48737', '#dd5084', '#1b98bd', '#7279bd', '#c09a2c'];
export const palettes: Record<string, string[]> = {
  Weekline: palette,
  Classic: ['#117683', '#a44098', '#1b5383', '#198953', '#ba5248', '#92772a', '#4485df', '#624bd3'],
  'Pastel Bliss': ['#cd779a', '#de854b', '#9a8938', '#62a646', '#3aa982', '#4a9ca9', '#578de0', '#9074d9'],
  'Vibrant Sunset': ['#44507d', '#715caa', '#a25d9e', '#ca5180', '#de5461', '#e7653d', '#e98a30', '#dfaa31'],
  'Cool Twilight': ['#757faf', '#556585', '#37729a', '#316374', '#9097a8', '#708fa0', '#4d96ae', '#52619a'],
  'Soft Dawn': ['#d79161', '#cda02b', '#3ba58c', '#62a1cf', '#8077c7', '#a772c8', '#c784ac', '#de8c9f'],
};
export type Slot = { day: number; start: number; end: number; room: string; dates: string[] };
export type Choice = { id: string; section: string; slots: Slot[]; open: boolean };
export type Group = { name: string; options: Choice[]; selected?: string };
export type Unit = { code: string; name: string; colour: string; groups: Group[]; legacy?: boolean };
export type Personal = Slot & { id: string; title: string; notes: string; colour: string };
export type Plan = { id: string; name: string; units: Unit[]; events: Personal[] };
export type Book = { plans: Plan[]; current: string; primary: string };
export const settings = {
  dark: false,
  twelve: true,
  openOnly: false,
  unscheduled: false,
  square: false,
  compact: false,
  hideExam: false,
  local: false,
  hideDays: false,
  fit: true,
  palette: 'Weekline',
};
export type Settings = typeof settings;
export type State = { term: string; books: Record<string, Book>; prefs: Settings };
export type Focus = { code: string; group: string };
export type Block = Slot & {
  id: string;
  title: string;
  activity: string;
  colour: string;
  focus?: Focus;
  option?: Choice;
  event?: Personal;
  preview?: boolean;
};
export function emptyPlan(name = 'Plan 1'): Plan {
  return { name, id: crypto.randomUUID(), units: [], events: [] };
}
export function newBook() {
  const plan = emptyPlan();
  return { plans: [plan], current: plan.id, primary: plan.id };
}
export function termName(term: string) {
  return 'Semester ' + term[1] + ', ' + term.slice(-4);
}
export function pretty(s: string) {
  return s.replace(/([a-z])([A-Z0-9])/g, '$1 $2').replace(/_/g, ' ');
}
export const pad = (v: number) => String(v).padStart(2, '0');
export function hhmm(minutes: number) {
  return pad(Math.floor(minutes / 60) % 24) + ':' + pad(minutes % 60);
}
export function minutes(s: string) {
  const [h, m] = s.split(':').map(Number);
  return h * 60 + m;
}
export function time(v: number, twelve = true, short = false) {
  const h = Math.floor(v / 60) % 24;
  return twelve
    ? (h % 12 || 12) + (short && v % 60 === 0 ? '' : ':' + pad(v % 60)) + (h < 12 ? ' am' : ' pm')
    : hhmm(v);
}
export function range(s: Slot, twelve = true) {
  let start = time(s.start, twelve);
  const end = time(s.end, twelve);
  if (twelve && start.slice(-2) === end.slice(-2)) start = start.slice(0, -3);
  return start + ' – ' + end;
}
export function shortRoom(room: string) {
  const parts = room.split('.');
  return parts.length > 3 ? parts.at(-1) || room : room;
}
export function shift(date: string, n: number) {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function dateLabel(date: string) {
  return new Date(date + 'T00:00:00Z').toLocaleDateString('en-AU', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}
export function sameTime(a: Slot, b: Slot, gap = 0) {
  return a.day === b.day && a.start < b.end + gap && b.start < a.end + gap;
}
export function clash(a: Slot, b: Slot, gap = 0) {
  return sameTime(a, b, gap) && (!a.dates.length || !b.dates.length || a.dates.some((d) => b.dates.includes(d)));
}
export function active(group: Group) {
  return group.options.find((c) => c.id === group.selected);
}
export function visibleGroups(unit: Unit, prefs: Settings) {
  return unit.groups.filter((g) => !prefs.hideExam || !/exam/i.test(g.name));
}
export function blocks(plan: Plan, prefs: Settings, focus?: Focus): Block[] {
  const result: Block[] = plan.events.map((event) => ({ ...event, event, activity: '' }));
  for (const unit of plan.units)
    for (const g of visibleGroups(unit, prefs)) {
      const f = { code: unit.code, group: g.name };
      const editing = focus?.code === unit.code && focus.group === g.name;
      for (const option of g.options) {
        const preview = option.id !== g.selected;
        if (preview && (!editing || (prefs.openOnly && !option.open))) continue;
        option.slots.forEach((slot, i) =>
          result.push({
            ...slot,
            id: option.id + '-' + i,
            title: unit.code,
            activity: pretty(g.name),
            colour: unit.colour,
            focus: f,
            option,
            preview,
          }),
        );
      }
    }
  return result;
}
export function conflicts(b: Block, all: Block[]) {
  return all.filter(
    (x) =>
      x !== b &&
      !x.preview &&
      !(x.focus && x.focus.code === b.focus?.code && x.focus.group === b.focus.group) &&
      clash(x, b),
  );
}
// A connected set of overlapping rectangles shares a column count, even across disjoint teaching weeks.
export function position(items: Block[]) {
  const rows: { item: Block; column: number; count: number }[] = [];
  let cluster: typeof rows = [],
    ends: number[] = [];
  const finish = () => {
    for (const row of cluster) row.count = ends.length;
    cluster = [];
    ends = [];
  };
  for (const item of [...items].sort((a, b) => a.start - b.start || b.end - a.end)) {
    if (ends.every((end) => end <= item.start)) finish();
    let column = ends.findIndex((end) => end <= item.start);
    if (column < 0) column = ends.length;
    ends[column] = item.end;
    const row = { item, column, count: 1 };
    cluster.push(row);
    rows.push(row);
  }
  finish();
  return rows;
}
export function choose(plan: Plan, f: Focus, id?: string): Plan {
  return {
    ...plan,
    units: plan.units.map((u) =>
      u.code !== f.code ? u : { ...u, groups: u.groups.map((g) => (g.name === f.group ? { ...g, selected: id } : g)) },
    ),
  };
}
export function teachingMondays(plan: Plan) {
  return [
    ...new Set(
      plan.units.flatMap((u) =>
        u.groups.flatMap((g) => g.options.flatMap((o) => o.slots.flatMap((s) => s.dates.map((d) => shift(d, -s.day))))),
      ),
    ),
  ].sort();
}
