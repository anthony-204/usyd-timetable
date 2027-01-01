import { describe, expect, it } from 'vitest';

import { bounds, ics, instant } from './calendar';
import { blocks, choose, clash, conflicts, emptyPlan, type Plan, position, settings, type Slot } from './model';
import { defaults, solve } from './solver';
import { eventLink, load, migrate, sharedEvent, storageKey } from './storage';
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
describe('legacy and saved data', () => {
  it('preserves multiple plans, primary, selected section, settings, colours and events', () => {
    const period = { time: { day: 1, start: 9.5, end: 10 }, locations: ['Hall'] };
    const c = { classNo: one.id + '-P1', section: '01-P1', periods: [period], status: 'Open' };
    const t = {
      id: 'one',
      isPrimary: false,
      name: 'Plan A',
      assignedColors: { TEST1001: '#aabbcc' },
      selectedCourses: [{ code: unit.code, name: unit.name, activities: { Tutorial: [c] } }],
      selectedClasses: { TEST1001: { Tutorial: c } },
      createdEvents: {
        event: { ...period, event: { name: 'Study', location: 'Cafe', description: '', color: 'default-2' } },
      },
    };
    const old = { isDarkMode: true, timetables: { S1C2027: [t, { ...t, id: 'two', isPrimary: true }] } };
    const data = migrate(old);
    const book = data.books.S1C2027;
    expect(book.current).toBe('two');
    expect(book.plans).toHaveLength(2);
    expect(data.prefs.dark).toBe(true);
    expect(book.plans[0].events[0].start).toBe(570);
    expect(refreshUnit(book.plans[0].units[0], unit)).toMatchObject({
      colour: '#aabbcc',
      groups: [{ selected: one.id }],
    });
    localStorage.setItem('data', JSON.stringify(old));
    localStorage.setItem(storageKey, JSON.stringify(data));
    expect(load()).toEqual(data);
    expect(JSON.parse(localStorage.getItem('data')!)).toEqual(old);
    localStorage.clear();
  });
  it('accepts old event paths, Unicode links and rejects invalid dates or times', () => {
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
