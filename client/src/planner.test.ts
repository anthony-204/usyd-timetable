import { afterEach, describe, expect, it, vi } from 'vitest';

import { bounds, ics, instant } from './calendar';
import { eventLink, sharedEvent } from './eventLinks';
import { blocks, choose, clash, conflicts, emptyPlan, type Plan, position, settings, type Slot } from './model';
import { defaults, solve } from './solver';
import { load, save, storageKey } from './storage';
import { refreshUnit, type Subject, unitsFor } from './sydney';

const common = {
  activity_group_code: 'Tutorial',
  day_of_week: 'Mon',
  start_time: '09:00',
  duration: '60',
  location: 'Hall',
  selectable: 'available',
};
const subject: Subject = {
  semester: 'S1C',
  callista_code: 'TEST1001',
  description: 'A unit',
  subject_code: 'TEST1001-S1C',
  activities: {
    a: { ...common, activity_code: '01-P1', activitiesDays: ['1/3/2027', '8/3/2027'] },
    b: { ...common, activity_code: '01-P2', activitiesDays: ['12/4/2027'], start_time: '09:30' },
    c: { ...common, activity_code: '02', activitiesDays: ['1/3/2027'], start_time: '12:00' },
  },
};
const unit = unitsFor([subject], 'S1C2027')[0];
const focus = { code: unit.code, group: 'Tutorial' };
const plan: Plan = { ...emptyPlan(), units: [unit] };
const [one, two] = unit.groups[0].options;
const picked = choose(plan, focus, one.id);
const event = {
  ...one.slots[0],
  dates: [],
  id: 'study',
  title: 'Test, café; 臺',
  notes: 'two\nlines',
  colour: '#787abc',
};
describe('Sydney Timetable adapter', () => {
  it('filters other semesters and wrong parity years even on exact searches', () => {
    expect(unitsFor([subject], 'S2C2027')).toHaveLength(0);
    expect(unitsFor([subject], 'S1C2025')).toHaveLength(0);
  });
  it('keeps all linked parts in one choice without committing previews', () => {
    expect(one.slots.map((s) => s.dates)).toEqual([['2027-03-01', '2027-03-08'], ['2027-04-12']]);
    expect(blocks(picked, settings)).toHaveLength(2);
    expect(blocks(picked, settings, focus).filter((b) => b.preview)).toHaveLength(1);
    expect(blocks(plan, settings)).toHaveLength(0);
  });
  it('derives dates from the supplied week pattern anchor when necessary', () => {
    const weekly = {
      ...common,
      activity_code: '01',
      day_of_week: 'Wed',
      start_date: '04/01/2027',
      week_pattern: '0101',
    };
    const converted = unitsFor([{ ...subject, activities: { weekly } }], 'S1C2027');
    expect(converted[0].groups[0].options[0].slots[0].dates).toEqual(['2027-01-13', '2027-01-27']);
  });
  it('detects real conflicts without counting separate weeks or touching endpoints', () => {
    const [a, b] = one.slots;
    expect(clash(a, b)).toBe(false);
    expect(clash(a, { ...b, dates: a.dates })).toBe(true);
    expect(clash(a, { ...a, start: a.end, end: 700 })).toBe(false);
    const items = blocks({ ...picked, events: [event, { ...event, id: 'other' }] }, settings);
    expect(conflicts(items[0], items)).toHaveLength(3);
    expect(new Set(position(items).map((r) => r.column)).size).toBe(4);
  });
  it('includes weekend and late events even with empty days hidden', () => {
    const result = bounds(blocks({ ...plan, events: [{ ...event, day: 6, start: 1260, end: 1440 }] }, settings), {
      ...settings,
      hideDays: true,
    });
    expect(result.week).toEqual([6]);
    expect(result.last).toBe(24);
  });
});
describe('solver', () => {
  it('respects custom events and all the linked parts', async () => {
    const busy = { ...event, dates: ['2027-04-12'], start: 600, end: 615 };
    const result = await solve({ ...picked, events: [busy] }, settings, defaults);
    expect(result.units[0].groups[0].selected).toBe(two.id);
  });
  it('returns no partial plan when constraints are impossible', async () => {
    await expect(solve(picked, settings, { ...defaults, days: [4] })).rejects.toThrow(/No timetable/);
    expect(picked.units[0].groups[0].selected).toBe(one.id);
  });
});
describe('Weekline storage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });
  it('saves the current plan, primary plan, classes, events, colours and preferences together', () => {
    const other = emptyPlan('Other');
    const state = {
      term: 'S1C2027',
      books: {
        S1C2027: {
          primary: other.id,
          current: picked.id,
          plans: [other, { ...picked, events: [event], units: [{ ...picked.units[0], colour: '#aabbcc' }] }],
        },
      },
      prefs: { ...settings, dark: true, compact: true },
    };
    expect(save(state)).toBe(true);
    expect(load()).toEqual(state);
    expect(JSON.parse(localStorage.getItem('weekline.v1')!)).toEqual(state);
    expect(refreshUnit(state.books.S1C2027.plans[1].units[0], unit)).toMatchObject({
      colour: '#aabbcc',
      groups: [{ selected: one.id }],
    });
  });
  it('only reads its own key on a fresh visit', () => {
    const get = vi.spyOn(localStorage, 'getItem');
    const fresh = load();
    expect(get.mock.calls).toEqual([[storageKey]]);
    expect(fresh.books[fresh.term].plans[0].units).toEqual([]);
  });
  it('starts safely with unreadable data and reports failed writes', () => {
    localStorage.setItem(storageKey, '{');
    const state = load();
    expect(state.term).toBe('pending');
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw Error('Storage unavailable');
    });
    expect(save(state)).toBe(false);
  });
});
describe('event links', () => {
  it('round trips Unicode and rejects invalid links or times', () => {
    const path = new URL(eventLink(event)).pathname;
    expect(sharedEvent(path)?.title).toBe(event.title);
    expect(sharedEvent('/event/invalid')).toBeUndefined();
    expect(sharedEvent(new URL(eventLink({ ...event, day: 8 })).pathname)).toBeUndefined();
  });
});
describe('exports', () => {
  it('converts each Sydney date across daylight saving boundaries', () => {
    expect(instant('2027-03-08', 540).toISOString()).toBe('2027-03-07T22:00:00.000Z');
    expect(instant('2027-04-12', 540).toISOString()).toBe('2027-04-11T23:00:00.000Z');
  });
  it('uses teaching dates, skips breaks, escapes text and folds long lines', () => {
    const data = ics({ ...picked, events: [{ ...event, room: 'é'.repeat(90) }] }, settings);
    expect(data.match(/BEGIN:VEVENT/g)).toHaveLength(6);
    expect(data).not.toContain('20270314');
    expect(ics({ ...picked, events: [{ ...event, notes: '' }] }, settings)).not.toContain('undefined');
    expect(data).toContain('DTSTART:20270411T233000Z');
    expect(data).toContain('Test\\, café\\; 臺');
    expect(data.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
  });
  it('does not invent dates', () => {
    const missing: Slot = { ...one.slots[0], dates: [] };
    const p = { ...plan, events: [{ ...event, ...missing }] };
    expect(() => ics(p, settings, [])).toThrow('Missing teaching dates');
  });
});
