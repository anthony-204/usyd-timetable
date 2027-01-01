import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Circle,
  CircleCheck,
  Ellipsis,
  HelpCircle,
  LoaderCircle,
  Palette,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { type DragEvent, useEffect, useState } from 'react';

import { active, days, type Focus, pretty, type Settings, time, type Unit, visibleGroups } from './model';
import { search, unitsFor } from './sydney';
import { Button, Icon, Item, Menu } from './ui';

export function SearchUnits({ term, units, add }: { term: string; units: Unit[]; add: (u: Unit) => void }) {
  const [query, setQuery] = useState('');
  const [data, setData] = useState<Unit[]>([]);
  const [status, setStatus] = useState('');
  const [retry, setRetry] = useState(0);
  const [index, setIndex] = useState(0);
  const q = query.trim();
  useEffect(() => {
    if (q.length < 2 || !term) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await search(Number(term.slice(-4)), q, controller.signal);
        if (controller.signal.aborted) return;
        const matches = unitsFor(response, term).sort(
          (a, b) => Number(b.code.startsWith(q.toUpperCase())) - Number(a.code.startsWith(q.toUpperCase())),
        );
        setData(matches);
        setStatus(matches.length ? 'results' : 'empty');
      } catch {
        if (!controller.signal.aborted) setStatus('error');
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, q, retry]);
  function change(value: string) {
    setQuery(value);
    if (value.trim() === q) return;
    setStatus('loading');
    setIndex(0);
    setData([]);
  }
  function pick(u: Unit) {
    if (!units.some((x) => x.code === u.code)) {
      add(u);
      change('');
    }
  }
  const show = q.length >= 2;
  return (
    <div className="search-wrap">
      <div className="search">
        <Search />
        <input
          type="text"
          maxLength={120}
          placeholder="Search units"
          aria-label="Search units"
          id="search"
          autoComplete="off"
          value={query}
          onChange={(e) => change(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && query) {
              change('');
              e.stopPropagation();
            }
            if (e.key === 'Enter' && data[index]) pick(data[index]);
            if (['ArrowDown', 'ArrowUp'].includes(e.key) && data.length) {
              e.preventDefault();
              const next = (index + (e.key === 'ArrowDown' ? 1 : -1) + data.length) % data.length;
              setIndex(next);
              document.getElementById('result' + next)?.scrollIntoView({ block: 'nearest' });
            }
          }}
        />
        {query ? (
          <Icon label="Clear search" onClick={() => change('')}>
            <X />
          </Icon>
        ) : (
          <kbd>/</kbd>
        )}
      </div>
      {show && (
        <div className="results" aria-live="polite">
          {(!term || status === 'loading') && (
            <p className="row">
              <LoaderCircle className="spin" />
              {term ? 'Searching…' : 'Waiting for semester data'}
            </p>
          )}
          {status === 'error' && (
            <p>
              Search unavailable.{' '}
              <Button
                onClick={() => {
                  setStatus('loading');
                  setRetry(retry + 1);
                }}
              >
                Retry
              </Button>
            </p>
          )}
          {status === 'empty' && <p>No units found for this semester. Try a different code or name.</p>}
          {data.map((u, i) => {
            const added = units.some((x) => x.code === u.code);
            return (
              <button
                type="button"
                id={'result' + i}
                key={u.code}
                className={i === index ? 'highlight' : ''}
                disabled={added}
                onMouseEnter={() => setIndex(i)}
                onClick={() => pick(u)}
              >
                <span>
                  <strong>{u.code}</strong>
                  {u.name}
                </span>
                {added ? <Check /> : <span className="add">+</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
function Empty() {
  return (
    <div className="empty">
      <svg width="104" height="80" viewBox="0 0 104 80" fill="none" aria-hidden="true">
        <g stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round">
          <path d="M18 47 49 31q3-2 7 0l30 16q4 2 0 5L55 69q-3 2-7 0L18 53q-5-3 0-6Z" fill="var(--base)" />
          <path d="M18 37 49 21q3-2 7 0l30 16q4 2 0 5L55 59q-3 2-7 0L18 43q-5-3 0-6Z" fill="var(--hint)" />
          <path d="M18 27 49 11q3-2 7 0l30 16q4 2 0 5L55 49q-3 2-7 0L18 33q-5-3 0-6Z" fill="var(--base)" />
          <path d="m27 23 36 20m-26-25 36 20m-26-25 36 20M27 38l35-19M39 44l35-19" opacity=".45" />
          <path d="m30 27 9-5 6 3-9 5zm15 8 18-10 6 3-18 10z" fill="var(--action)" stroke="var(--action)" />
          <path d="M12 11v8m-4-4h8m70 42v9m-4.5-4.5h9M86 7v6m-3-3h6" strokeLinecap="round" />
        </g>
      </svg>
      <strong>Add your first unit</strong>
      <p>Search by unit code or name to start building your timetable.</p>
    </div>
  );
}
type Props = {
  term: string;
  units: Unit[];
  prefs: Settings;
  focus?: Focus;
  add: (u: Unit) => void;
  update: (units: Unit[]) => void;
  preview: (f: Focus) => void;
  colour: (u: Unit) => void;
  help: () => void;
  refresh: () => void;
  drag: (e: DragEvent, f: Focus) => void;
  endDrag: () => void;
};
export function Units({
  term,
  units,
  prefs,
  focus,
  add,
  update,
  preview,
  colour,
  help,
  refresh,
  drag,
  endDrag,
}: Props) {
  const [closed, setClosed] = useState<string[]>([]);
  const remaining = units.flatMap((u) => visibleGroups(u, prefs)).filter((g) => !active(g)).length;
  return (
    <>
      <SearchUnits term={term} units={units} add={add} />
      <div className="unit-label">
        <BookOpen /> My units <span>{units.length}</span>
        {!!remaining && <small>{remaining} to choose</small>}
      </div>
      <div className="unit-list">
        {!units.length && <Empty />}
        {units.map((u) => {
          const groups = visibleGroups(u, prefs);
          const expanded = !closed.includes(u.code);
          const left = groups.filter((g) => !active(g)).length;
          return (
            <section className="unit" key={u.code}>
              <div className="unit-top">
                <button
                  className="unit-name"
                  aria-expanded={expanded}
                  onClick={() => setClosed(expanded ? [...closed, u.code] : closed.filter((c) => c !== u.code))}
                >
                  <i className="dot" style={{ background: u.colour }} />
                  <strong>{u.code}</strong>
                  {!expanded && left > 0 && <small>{left} left</small>}
                  {expanded ? <ChevronDown /> : <ChevronRight />}
                </button>
                <Menu
                  trigger={
                    <Button size="icon" aria-label={u.code + ' options'}>
                      <Ellipsis />
                    </Button>
                  }
                >
                  <Item onSelect={() => colour(u)}>
                    <Palette />
                    Unit colour
                  </Item>
                  <Item onSelect={refresh}>
                    <RefreshCw />
                    Refresh class times
                  </Item>
                  <Item className="red" onSelect={() => update(units.filter((x) => x.code !== u.code))}>
                    <Trash2 />
                    Remove unit
                  </Item>
                </Menu>
              </div>
              <div className="unit-description">{u.name}</div>
              {expanded && (
                <div className="groups">
                  {groups.map((g) => {
                    const chosen = active(g),
                      slot = chosen?.slots[0];
                    const selected = focus?.code === u.code && focus.group === g.name;
                    const f = { code: u.code, group: g.name };
                    return (
                      <button
                        key={g.name}
                        aria-label={u.code + ' ' + pretty(g.name)}
                        aria-pressed={selected}
                        className={'group ' + (slot ? '' : 'pending')}
                        draggable
                        onDragStart={(e) => drag(e, f)}
                        onDragEnd={endDrag}
                        onClick={() => preview(f)}
                      >
                        {slot ? <CircleCheck style={{ color: u.colour }} /> : <Circle />}
                        <span>{pretty(g.name)}</span>
                        <small>
                          {slot
                            ? days[slot.day].slice(0, 3) +
                              ' ' +
                              time(slot.start, prefs.twelve, true) +
                              (chosen.slots.length > 1 ? ' +' + (chosen.slots.length - 1) : '')
                            : g.options.length
                              ? 'Choose'
                              : 'TBA'}
                        </small>
                      </button>
                    );
                  })}
                  {!groups.length && <small>No visible activities</small>}
                </div>
              )}
            </section>
          );
        })}
      </div>
      <div className="side-bottom">
        <Button onClick={help}>
          <HelpCircle />
          Help & feedback
        </Button>
        <a href="https://github.com/devsoc-unsw/notangles" target="_blank" rel="noreferrer">
          This product includes software developed by DevSoc UNSW.
        </a>
      </div>
    </>
  );
}
