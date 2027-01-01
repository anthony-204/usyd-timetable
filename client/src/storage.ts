import { type Book, palette, palettes, type Personal, type Plan, settings, type Slot, type State } from './model';

export const storageKey = 'weekline.v1';
interface OldPeriod {
  time: { day: number; start: number; end: number };
  locations?: string[];
}
interface OldEvent extends OldPeriod {
  dates?: string[];
  event: { name: string; description: string; location: string; color: string };
}
interface OldClass {
  classNo?: string;
  section: string;
  periods: OldPeriod[];
  status: string;
}
interface OldPlan {
  id: string;
  name: string;
  isPrimary: boolean;
  selectedCourses: { code: string; name: string; activities: Record<string, OldClass[]> }[];
  createdEvents: Record<string, OldEvent>;
  assignedColors: Record<string, string>;
  selectedClasses: Record<string, Record<string, OldClass | null>>;
}
interface OldData {
  currentTheme?: string;
  isDarkMode?: boolean;
  is12HourMode?: boolean;
  isSquareEdges?: boolean;
  isShowOnlyOpenClasses?: boolean;
  isDefaultUnscheduled?: boolean;
  isHideClassInfo?: boolean;
  isHideExamClasses?: boolean;
  isConvertToLocalTimezone?: boolean;
  timetables?: Record<string, OldPlan[]>;
}
function oldColour(v: string, theme: string, index = 0) {
  const i = v?.startsWith('default-') ? Number(v.slice(8)) - 1 : index;
  return /^#[a-f0-9]{6}$/i.test(v) ? v : (palettes[theme] ?? palette)[i % 8] || palette[0];
}
function oldSlot(p: OldPeriod): Slot {
  return {
    day: p.time.day - 1,
    start: Math.round(p.time.start * 60),
    end: Math.round(p.time.end * 60),
    dates: [],
    room: p.locations?.[0] || '',
  };
}
function oldEvent(e: OldEvent, theme: string): Personal {
  return {
    ...oldSlot(e),
    id: crypto.randomUUID(),
    title: e.event.name,
    notes: e.event.description || '',
    room: e.event.location || '',
    colour: oldColour(e.event.color, theme),
  };
}
export function migrate(data: OldData, preferred = ''): State {
  const books: Record<string, Book> = {};
  const theme = data.currentTheme || 'Classic';
  for (const [key, old] of Object.entries(data.timetables ?? {})) {
    if (!Array.isArray(old) || !old.length) continue;
    const plans: Plan[] = old.map((t) => ({
      name: t.name || 'My timetable',
      id: t.id || crypto.randomUUID(),
      events: Object.values(t.createdEvents || {}).map((e) => oldEvent(e, theme)),
      units: (t.selectedCourses || []).map((u, i) => ({
        code: u.code,
        name: u.name,
        legacy: true,
        colour: oldColour(t.assignedColors?.[u.code], theme, i),
        groups: Object.entries(u.activities || {}).map(([name, classes]) => {
          const choice = t.selectedClasses?.[u.code]?.[name];
          return {
            name,
            selected: choice?.classNo || choice?.section,
            options: classes.map((c) => ({
              id: c.classNo || c.section,
              section: c.section,
              open: c.status === 'Open',
              slots: c.periods.map(oldSlot),
            })),
          };
        }),
      })),
    }));
    if (plans.length === 1 && !plans[0].units.length && !plans[0].events.length && plans[0].name === 'My timetable')
      continue;
    const primary =
      plans[
        Math.max(
          0,
          old.findIndex((p) => p.isPrimary),
        )
      ].id;
    books[key] = { plans, primary, current: primary };
  }
  return {
    term: books[preferred] ? preferred : Object.keys(books)[0] || '',
    books,
    prefs: {
      ...settings,
      palette: theme,
      dark: data.isDarkMode ?? false,
      twelve: data.is12HourMode ?? true,
      square: !!data.isSquareEdges,
      openOnly: !!data.isShowOnlyOpenClasses,
      unscheduled: !!data.isDefaultUnscheduled,
      compact: !!data.isHideClassInfo,
      hideExam: !!data.isHideExamClasses,
      local: !!data.isConvertToLocalTimezone,
    },
  };
}
export function load(): State {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      const value = JSON.parse(saved) as State;
      if (value.books?.[value.term]?.plans?.length && value.prefs) return value;
    }
    const old = localStorage.getItem('data');
    if (old) return migrate(JSON.parse(old), JSON.parse(localStorage.getItem('termData') || '{}')?.term);
  } catch {
    /* The original data key stays intact, including if storage is unavailable. */
  }
  return {
    books: {},
    term: '',
    prefs: { ...settings, dark: window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false },
  };
}
export function sharedEvent(path: string) {
  if (!path.startsWith('/event/') || path.length > 12000) return;
  try {
    const raw = atob(decodeURIComponent(path.slice(7)));
    const e = JSON.parse(raw) as OldEvent;
    const event = oldEvent(e, 'Classic');
    if (
      typeof event.title === 'string' &&
      typeof event.notes === 'string' &&
      typeof event.room === 'string' &&
      Number.isInteger(event.day) &&
      event.day >= 0 &&
      event.day < 7 &&
      event.start >= 0 &&
      event.end <= 1440 &&
      event.start < event.end
    )
      return {
        ...event,
        dates: Array.isArray(e.dates)
          ? e.dates.filter(
              (d) => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && Number.isFinite(Date.parse(d)),
            )
          : [],
      };
  } catch {
    /* Invalid links never change plans. */
  }
}
export function eventLink(e: Personal) {
  const payload = {
    dates: e.dates,
    event: { name: e.title, description: e.notes, location: e.room, color: e.colour },
    time: { day: e.day + 1, start: e.start / 60, end: e.end / 60 },
  };
  const encoded = btoa(
    JSON.stringify(payload).replace(/[\u0080-\uffff]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')),
  );
  return location.origin + '/event/' + encodeURIComponent(encoded);
}
