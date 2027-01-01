import { Check, Copy, Info, Keyboard, Link, Trash2 } from 'lucide-react';
import { type ReactNode, useState } from 'react';

import { ics, save } from './calendar';
import { eventLink } from './eventLinks';
import {
  active,
  blocks,
  conflicts,
  dateLabel,
  days,
  type Focus,
  hhmm,
  minutes,
  palette,
  palettes,
  type Personal,
  type Plan,
  pretty,
  range,
  type Settings,
  shift,
  teachingMondays,
} from './model';
import { defaults, solve } from './solver';
import { search, unitsFor } from './sydney';
import { Button, Colours, Icon, Modal, Toggle } from './ui';

export function Actions({
  close,
  label,
  children,
  disabled = false,
  danger = false,
}: {
  close: () => void;
  label: string;
  children?: ReactNode;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <div className="actions">
      {children}
      <span className="space" />
      <Button onClick={close}>Cancel</Button>
      <Button disabled={disabled} type="submit" variant={danger ? 'danger' : 'primary'}>
        {label}
      </Button>
    </div>
  );
}
function DayPicker({
  selected,
  set,
  single = false,
}: {
  selected: number[];
  set: (arr: number[]) => void;
  single?: boolean;
}) {
  return (
    <div className="day-picker">
      {days.map((name, i) => (
        <button
          type="button"
          key={name}
          aria-label={name}
          aria-pressed={selected.includes(i)}
          onClick={() => set(single ? [i] : selected.includes(i) ? selected.filter((d) => d !== i) : [...selected, i])}
        >
          {name.slice(0, 2)}
        </button>
      ))}
    </div>
  );
}
type EditProps = { plan: Plan; close: () => void; commit: (plan: Plan) => void };
export function EventForm({
  plan,
  term,
  initial,
  close,
  commit,
  duplicate,
}: { term: string; initial: Personal; duplicate: (e: Personal) => void } & EditProps) {
  const [event, update] = useState(initial);
  const edit = plan.events.some((e) => e.id === event.id);
  const [selected, setDays] = useState([event.day]);
  const [message, setMessage] = useState('');
  const [mode, setMode] = useState('Personal');
  const [query, setQuery] = useState('');
  const [options, setOptions] = useState<Personal[][]>([]);
  const [option, setOption] = useState(0);
  const [once, setOnce] = useState(initial.dates.length === 1 ? initial.dates[0] : '');
  const tutoring = mode === 'Tutoring';
  const patch = (p: Partial<Personal>) => update({ ...event, ...p });

  function changeDays(d: number[]) {
    setDays(d);
    if (once && d.length) setOnce(shift(once, d[0] - selected[0]));
  }
  async function find() {
    setMessage('Looking up classes…');
    try {
      const subjects = await search(Number(term.slice(-4)), query.trim());
      const units = unitsFor(subjects, term);
      const list = units
        .filter((u) => u.code === query.trim().toUpperCase())
        .flatMap((u) =>
          u.groups
            .filter((g) => !/lecture|exam/i.test(g.name))
            .flatMap((g) =>
              g.options.map((o) =>
                o.slots.map((s) => ({
                  ...s,
                  title: u.code + ' ' + pretty(g.name),
                  notes: o.section,
                  id: crypto.randomUUID(),
                  colour: event.colour,
                })),
              ),
            ),
        );
      setOptions(list);
      setOption(0);
      setMessage(list.length ? '' : 'No tutoring groups found for this unit.');
    } catch {
      setMessage('Could not load classes. Try again.');
    }
  }
  function submit() {
    const events = tutoring
      ? options[option].map((e) => ({ ...e, colour: event.colour }))
      : selected.map((day, i) => ({
          ...event,
          title: event.title.trim(),
          day,
          id: i ? crypto.randomUUID() : event.id,
          dates: once ? [once] : event.dates.length > 1 ? event.dates.map((date) => shift(date, day - event.day)) : [],
        }));
    commit({ ...plan, events: [...plan.events.filter((e) => e.id !== event.id), ...events] });
    close();
  }
  return (
    <Modal title={edit ? 'Edit event' : 'Add event'} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {!edit && (
          <div className="segmented">
            {['Personal', 'Tutoring'].map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => {
                  setMode(m);
                  setMessage('');
                }}
              >
                {m}
              </button>
            ))}
          </div>
        )}
        {tutoring ? (
          <>
            <label>
              Unit code
              <div className="row">
                <input
                  value={query}
                  placeholder="e.g. ELEC3204"
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setOptions([]);
                  }}
                />
                <Button variant="outline" onClick={find}>
                  Find classes
                </Button>
              </div>
            </label>
            {!!options.length && (
              <label>
                Class
                <select value={option} onChange={(e) => setOption(+e.target.value)}>
                  {options.map(([o], i) => (
                    <option value={i} key={o.id}>
                      {o.title} {o.notes} · {days[o.day]} {range(o)}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </>
        ) : (
          <>
            <label>
              Event name
              <input
                required
                maxLength={100}
                placeholder="Study group"
                value={event.title}
                onChange={(e) => patch({ title: e.target.value })}
              />
            </label>
            <div className="field">
              Sydney time
              <DayPicker selected={selected} single={edit || !!once} set={changeDays} />
            </div>
            <div className="pair">
              <label>
                Starts
                <input
                  required
                  type="time"
                  value={hhmm(event.start)}
                  onChange={(e) => patch({ start: minutes(e.target.value) })}
                />
              </label>
              <label>
                Ends
                <input
                  required
                  type="time"
                  value={hhmm(event.end)}
                  onChange={(e) => patch({ end: minutes(e.target.value) || 1440 })}
                />
              </label>
            </div>
            {event.start >= event.end && <p role="alert">Choose an end time after the start.</p>}
            <label>
              Repeat
              <select
                value={once ? 'once' : 'weekly'}
                onChange={(e) => {
                  if (e.target.value === 'once') {
                    const monday = teachingMondays(plan)[0] || new Date().toISOString().slice(0, 10);
                    const date = shift(monday, selected[0] || 0);
                    setOnce(date);
                    setDays([(new Date(date).getUTCDay() + 6) % 7]);
                  } else {
                    setOnce('');
                    patch({ dates: [] });
                  }
                }}
              >
                <option value="weekly">
                  {event.dates.length > 1 ? 'On class dates' : 'Weekly during teaching weeks'}
                </option>
                <option value="once">Once</option>
              </select>
            </label>
            {once && (
              <label>
                Date
                <input
                  type="date"
                  required
                  value={once}
                  onChange={(e) => {
                    if (e.target.value) {
                      setOnce(e.target.value);
                      setDays([(new Date(e.target.value).getUTCDay() + 6) % 7]);
                    }
                  }}
                />
              </label>
            )}
            <label>
              Location
              <input
                maxLength={240}
                value={event.room}
                placeholder="Optional"
                onChange={(e) => patch({ room: e.target.value })}
              />
            </label>
            <label>
              Notes
              <input
                maxLength={500}
                value={event.notes}
                placeholder="Optional"
                onChange={(e) => patch({ notes: e.target.value })}
              />
            </label>
          </>
        )}
        <Colours current={event.colour} set={(c) => patch({ colour: c })} />
        {message && <p role="status">{message}</p>}
        <Actions
          label={edit ? 'Save changes' : 'Add event'}
          close={close}
          disabled={tutoring ? !options.length : !event.title.trim() || !selected.length || event.start >= event.end}
        >
          {edit && (
            <>
              <Icon
                label="Delete event"
                className="red"
                onClick={() => {
                  commit({ ...plan, events: plan.events.filter((e) => e.id !== event.id) });
                  close();
                }}
              >
                <Trash2 />
              </Icon>
              <Icon label="Duplicate event" onClick={() => duplicate(event)}>
                <Copy />
              </Icon>
              <Icon
                label="Copy event link"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(
                      eventLink({
                        ...event,
                        day: selected[0],
                        dates: once ? [once] : event.dates.map((date) => shift(date, selected[0] - event.day)),
                      }),
                    );
                    setMessage('Event link copied. Anyone with the link can see its details.');
                  } catch {
                    setMessage('Clipboard unavailable.');
                  }
                }}
              >
                <Link />
              </Icon>
            </>
          )}
        </Actions>
      </form>
    </Modal>
  );
}
export function AutoForm({ plan, prefs, close, commit }: { prefs: Settings } & EditProps) {
  const [rules, set] = useState(defaults);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <Modal
      title="Auto-timetable"
      close={() => {
        if (!busy) close();
      }}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            commit(await solve(plan, prefs, rules));
            close();
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <p>Choose class times around your events. All times are in Sydney time.</p>
        <div className="field">
          Available days
          <DayPicker selected={rules.days} set={(days) => set({ ...rules, days })} />
        </div>
        <div className="pair">
          <label>
            Earliest start
            <input
              type="time"
              required
              value={hhmm(rules.start)}
              onChange={(e) => set({ ...rules, start: minutes(e.target.value) })}
            />
          </label>
          <label>
            Latest finish
            <input
              type="time"
              required
              value={hhmm(rules.end)}
              onChange={(e) => set({ ...rules, end: minutes(e.target.value) || 1440 })}
            />
          </label>
        </div>
        <div className="pair">
          <label>
            Maximum days
            <select value={rules.max} onChange={(e) => set({ ...rules, max: +e.target.value })}>
              {days.map((_, i) => (
                <option key={i}>{i + 1}</option>
              ))}
            </select>
          </label>
          <label>
            Minimum break
            <select value={rules.gap} onChange={(e) => set({ ...rules, gap: +e.target.value })}>
              {[0, 15, 30, 45, 60, 90, 120, 180, 240, 300].map((n) => (
                <option key={n} value={n}>
                  {n ? n + ' min' : 'None'}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Delivery where available
          <select value={rules.mode} onChange={(e) => set({ ...rules, mode: e.target.value })}>
            <option>Any</option>
            <option>In person</option>
            <option>Online</option>
          </select>
        </label>
        <Toggle label="Schedule lectures" value={rules.lectures} set={(lectures) => set({ ...rules, lectures })} />
        <Toggle label="Keep selected classes fixed" value={rules.keep} set={(keep) => set({ ...rules, keep })} />
        {error && <p role="alert">{error}</p>}
        <Actions
          label={busy ? 'Finding times…' : 'Generate timetable'}
          close={close}
          disabled={busy || !rules.days.length || rules.start >= rules.end}
        />
      </form>
    </Modal>
  );
}
const toggles: Partial<Record<keyof Settings, string>> = {
  dark: 'Dark mode',
  twelve: '12-hour time',
  openOnly: 'Show only open options',
  unscheduled: 'Leave new units unscheduled',
  square: 'Square class corners',
  compact: 'Hide class details',
  hideExam: 'Hide exam groups',
  local: 'Show grid in local time',
  hideDays: 'Hide empty days',
  fit: 'Fit visible hours',
};
export function Preferences({
  install,
  updateApp,
  about,
  shortcuts,
  prefs,
  change,
  close,
}: {
  prefs: Settings;
  change: (p: Settings) => void;
  about: () => void;
  install?: () => void;
  updateApp?: () => void;
  shortcuts: () => void;
  close: () => void;
}) {
  return (
    <Modal title="Settings" close={close}>
      {Object.entries(toggles).map(([k, label]) => (
        <Toggle
          key={k}
          label={label}
          value={!!prefs[k as keyof Settings]}
          set={(value) => change({ ...prefs, [k]: value })}
        />
      ))}
      {prefs.local && (
        <p>
          Grid times use the first occurrence of each class. Other times and exports use Sydney time. Daylight saving
          may shift later dates.
        </p>
      )}
      <label>
        Unit palette
        <select value={prefs.palette} onChange={(e) => change({ ...prefs, palette: e.target.value })}>
          {Object.keys(palettes).map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </label>
      <p>New units use this palette. Change individual colours in the unit menu.</p>
      <div className="settings-links">
        {install && (
          <Button variant="outline" onClick={install}>
            Install Weekline
          </Button>
        )}
        {updateApp && (
          <Button variant="outline" onClick={updateApp}>
            Update and reload
          </Button>
        )}
        <Button onClick={shortcuts}>
          <Keyboard />
          Keyboard shortcuts
        </Button>
        <Button onClick={about}>
          <Info />
          About Weekline
        </Button>
      </div>
    </Modal>
  );
}
export function Options({
  plan,
  prefs,
  focus,
  close,
  pick,
}: {
  plan: Plan;
  prefs: Settings;
  focus: Focus;
  close: () => void;
  pick: (id?: string) => void;
}) {
  const group = plan.units.find((u) => u.code === focus.code)!.groups.find((g) => g.name === focus.group)!;
  const choices = group.options.filter((o) => o.open || !prefs.openOnly || o.id === group.selected);
  const all = blocks(plan, prefs, focus);
  return (
    <Modal title={focus.code + ' · ' + pretty(focus.group)} close={close}>
      <p>Select an option to place all linked sessions.</p>
      {!choices.length && (
        <p>
          {group.options.length
            ? 'No open classes. Change your open class filter in Settings.'
            : 'Class times are yet to be announced.'}
        </p>
      )}
      {choices.map((o) => (
        <button key={o.id} className="choice" aria-pressed={o.id === group.selected} onClick={() => pick(o.id)}>
          <strong>
            Class {o.section} {!o.open && ' · Closed or full'}
            {o.id === group.selected && <Check />}
          </strong>
          {o.slots.map((s, i) => (
            <div key={i}>
              {days[s.day]} · {range(s, prefs.twelve)}
              <br />
              {s.room}
              <small>{s.dates.map(dateLabel).join(', ') || 'Teaching dates unavailable'}</small>
            </div>
          ))}
          {all
            .filter((b) => b.option === o)
            .flatMap((b) =>
              conflicts(b, all).map((h) => (
                <small key={b.id + h.id} className="red">
                  Clash with {h.title} {h.activity}
                </small>
              )),
            )}
        </button>
      ))}
      {active(group) && (
        <Button className="red" onClick={() => pick()}>
          Unschedule
        </Button>
      )}
    </Modal>
  );
}
export function CalendarForm({ plan, prefs, close }: { plan: Plan; prefs: Settings; close: () => void }) {
  const [error, setError] = useState('');
  const weeks = teachingMondays(plan);
  const [start, setStart] = useState('');
  const [count, setCount] = useState(1);
  const custom = !weeks.length && plan.events.some((e) => !e.dates.length);
  return (
    <Modal title="Export calendar" close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          try {
            const dates = custom
              ? Array.from({ length: count }, (_, i) => shift(start, i * 7 - ((new Date(start).getUTCDay() + 6) % 7)))
              : weeks;
            save(new Blob([ics(plan, prefs, dates)], { type: 'text/calendar;charset=utf-8' }), 'ics');
            close();
          } catch (e) {
            setError((e as Error).message);
          }
        }}
      >
        <p>
          Classes use their published dates and Sydney time, including daylight saving. Only scheduled, visible
          activities are exported.
        </p>
        {!!plan.events.length && !!weeks.length && (
          <p>
            Weekly events follow the {weeks.length} teaching weeks found in your units, from {dateLabel(weeks[0])} to{' '}
            {dateLabel(shift(weeks.at(-1)!, 6))}.
          </p>
        )}
        {custom && (
          <>
            <label>
              First week for weekly events
              <input type="date" required value={start} onChange={(e) => setStart(e.target.value)} />
            </label>
            <label>
              Number of weeks
              <input
                type="number"
                min="1"
                max="52"
                required
                value={count}
                onChange={(e) => setCount(+e.target.value)}
              />
            </label>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <Actions close={close} label="Download .ics" />
      </form>
    </Modal>
  );
}
export function blankEvent(day: number, start = 720): Personal {
  return {
    id: crypto.randomUUID(),
    day,
    start,
    end: Math.min(start + 60, 1440),
    title: '',
    room: '',
    notes: '',
    dates: [],
    colour: palette[4],
  };
}
