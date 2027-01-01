// Weekline, 1 January 2027. Redesigned from DevSoc UNSW's Notangles for Sydney Timetable.
import {
  CalendarDays,
  CalendarPlus,
  Check,
  ChevronDown,
  CircleHelp,
  CloudCheck,
  Copy,
  Download,
  FileImage,
  FileText,
  List,
  Moon,
  PanelLeft,
  PanelLeftClose,
  Pencil,
  Plus,
  Redo2,
  RefreshCw,
  Search,
  Settings2,
  SlidersHorizontal,
  Sparkles,
  Star,
  Sun,
  Trash2,
  TriangleAlert,
  Undo2,
  X,
} from 'lucide-react';
import { type DragEvent, useEffect, useRef, useState } from 'react';

import { About } from './About';
import { picture } from './calendar';
import { sharedEvent } from './eventLinks';
import { Actions, AutoForm, blankEvent, CalendarForm, EventForm, Options, Preferences } from './Forms';
import { Grid } from './Grid';
import {
  active,
  type Block,
  blocks,
  choose,
  conflicts,
  days,
  type Focus,
  newBook,
  palettes,
  type Personal,
  pretty,
  range,
  shift,
  termName,
  type Unit,
} from './model';
import { usePwa } from './pwa';
import { Shortcuts } from './Shortcuts';
import { Button, Colours, Icon, Item, Line, Menu, Modal, Tooltips } from './ui';
import { Units } from './Units';
import { usePlanner } from './usePlanner';

type Panel =
  | 'settings'
  | 'shortcuts'
  | 'auto'
  | 'event'
  | 'options'
  | 'clear'
  | 'delete'
  | 'colour'
  | 'rename'
  | 'calendar'
  | 'units'
  | 'clashes'
  | 'invalid'
  | 'context'
  | 'reset';
function onAboutPage() {
  return /^\/about\/?$/.test(location.pathname);
}
function useNarrow(width: number) {
  const query = '(max-width: ' + width + 'px)';
  const [small, set] = useState(() => window.matchMedia?.(query).matches ?? false);
  useEffect(() => {
    const media = window.matchMedia?.(query);
    const update = () => set(!!media?.matches);
    media?.addEventListener('change', update);
    return () => media?.removeEventListener('change', update);
  }, [query]);
  return small;
}
export default function App() {
  const [about, setAbout] = useState(onAboutPage);
  const store = usePlanner();
  const pwa = usePwa();
  const { plan, prefs, book, term, commit, setPrefs, update } = store;
  const phone = useNarrow(660),
    tablet = useNarrow(960);
  const [collapsed, collapse] = useState(false);
  const [mobileWeek, setMobileWeek] = useState(false);
  const daily = phone && !mobileWeek;
  const [day, setDay] = useState(0);
  const [event, setEvent] = useState(() => sharedEvent(location.pathname) || blankEvent(0));
  const [panel, show] = useState<Panel | undefined>(() =>
    location.pathname.startsWith('/event/') ? (event.title ? 'event' : 'invalid') : undefined,
  );
  const [focus, setFocus] = useState<Focus>();
  const [colour, setColour] = useState('');
  const [name, setName] = useState('');
  const [notice, say] = useState('');
  const dragging = useRef<{ focus?: Focus; event?: Personal }>();
  const tabDrag = useRef('');
  const [copied, copyEvent] = useState<Personal>();
  const [context, setContext] = useState<{ day: number; start: number; event?: Personal }>({ day: 0, start: 0 });
  function paste(d: number, start: number, b?: Block) {
    setContext({ day: d, start, event: b?.event });
    open('context');
  }
  function duplicate(e: Personal, d = e.day, start = e.start) {
    const length = e.end - e.start;
    const at = Math.min(start, 1440 - length);
    setEvent({
      ...e,
      id: crypto.randomUUID(),
      day: d,
      start: at,
      end: at + length,
      dates: e.dates.map((date) => shift(date, d - e.day)),
    });
    open('event');
  }
  const [draggingClass, setDraggingClass] = useState(false);
  const selected = plan.units.find((u) => u.code === focus?.code)?.groups.find((g) => g.name === focus?.group);
  const items = blocks(plan, prefs, focus);
  const scheduled = items.filter((b) => !b.preview);
  const clashes = scheduled.flatMap((a, i) => conflicts(a, scheduled.slice(i + 1)).map((b) => ({ a, b })));
  const colourUnit = plan.units.find((u) => u.code === colour);
  const sidebar = !tablet && !collapsed;
  const primary = book.primary === plan.id;
  function close() {
    show(undefined);
    if (location.pathname.startsWith('/event/')) window.history.replaceState(null, '', '/');
  }
  function cancel() {
    setFocus(undefined);
    close();
  }
  function open(p: Panel) {
    setFocus(undefined);
    show(p);
  }
  function create(copy = false) {
    cancel();
    store.create(copy);
  }
  function rename() {
    setName(plan.name);
    open('rename');
  }
  function travel(redo = false) {
    cancel();
    store.travel(redo);
  }
  function add(d = day, start = 720) {
    setEvent(blankEvent(d, start));
    open('event');
  }
  function preview(f: Focus) {
    close();
    if (focus?.code === f.code && focus.group === f.group) {
      setFocus(undefined);
      return;
    }
    setFocus(f);
    const g = plan.units.find((u) => u.code === f.code)?.groups.find((g) => g.name === f.group);
    const first = g?.options.find((o) => o.id !== g.selected && (!prefs.openOnly || o.open));
    if (first) setDay(first.slots[0].day);
    else show('options');
  }
  function pick(id?: string, f = focus) {
    if (!f) return;
    commit(choose(plan, f, id));
    cancel();
  }
  function updateUnits(units: Unit[]) {
    commit({ ...plan, units });
    setFocus(undefined);
  }
  function addUnit(unit: Unit) {
    const colours = palettes[prefs.palette] ?? palettes.Weekline;
    const colour =
      colours.find((c) => !plan.units.some((u) => u.colour === c)) || colours[plan.units.length % colours.length];
    const groups = unit.groups.map((g) => ({
      ...g,
      selected: prefs.unscheduled
        ? undefined
        : (g.options.find((o) => o.open) ?? (!prefs.openOnly ? g.options[0] : undefined))?.id,
    }));
    updateUnits([...plan.units, { ...unit, colour, groups }]);
    const slot = groups.map(active).find(Boolean)?.slots[0];
    if (slot && daily) setDay(slot.day);
    if (tablet) close();
  }
  function startDrag(e: DragEvent, data: { focus?: Focus; event?: Personal }) {
    e.dataTransfer.setData('text/plain', data.focus?.code || 'Event');
    e.dataTransfer.effectAllowed = 'move';
    dragging.current = data;
    if (data.focus) {
      setDraggingClass(true);
      setFocus(data.focus);
    }
  }
  function endDrag() {
    if (dragging.current?.focus) setFocus(undefined);
    dragging.current = undefined;
    setDraggingClass(false);
  }
  function drop(d: number, start: number, b?: Block) {
    const drag = dragging.current;
    if (drag?.event) {
      if (prefs.local) {
        say('Use Sydney time to drag events.');
        endDrag();
        return;
      }
      const ev = drag.event;
      const duration = ev.end - ev.start;
      start = Math.min(start, 1440 - duration);
      commit({
        ...plan,
        events: plan.events.map((e) =>
          e.id === ev.id
            ? { ...e, day: d, start, end: start + duration, dates: e.dates.map((date) => shift(date, d - e.day)) }
            : e,
        ),
      });
    }
    if (drag?.focus) {
      const option = b ?? items.find((x) => x.preview && x.day === d && x.start <= start && x.end > start);
      if (option?.preview) pick(option.option?.id, drag.focus);
      else say('Drop on a dashed class option to move it.');
    }
    endDrag();
  }
  function click(b: Block) {
    if (b.event) {
      setEvent(b.event);
      open('event');
    } else if (b.preview) {
      pick(b.option?.id, b.focus);
    } else if (b.focus) {
      if (focus?.code === b.focus.code && focus.group === b.focus.group) show('options');
      else preview(b.focus);
    }
  }
  function search() {
    if (tablet) open('units');
    else collapse(false);
    setTimeout(() => document.getElementById('search')?.focus(), 50);
  }
  function navigate(toAbout: boolean) {
    close();
    window.history.pushState(null, '', toAbout ? '/about' : '/');
    setAbout(toAbout);
  }
  useEffect(() => {
    function sync() {
      show(undefined);
      setAbout(onAboutPage());
    }
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);
  useEffect(() => {
    document.title = about ? 'About Weekline · USYD timetable planner' : 'Weekline · USYD timetable planner';
    const canonical = document.querySelector<HTMLLinkElement>('link[rel=canonical]');
    if (canonical) canonical.href = new URL(about ? '/about' : '/', canonical.href).href;
    if (about) document.querySelector<HTMLElement>('.about-page h1')?.focus();
  }, [about]);
  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => say(''), 3400);
    return () => clearTimeout(timeout);
  }, [notice]);
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (about || panel || e.isComposing || e.altKey || e.defaultPrevented || document.querySelector('[role=menu]'))
        return;
      if (e.key === 'Escape') {
        setFocus(undefined);
        return;
      }
      if ((e.target as HTMLElement).closest?.('input,select,textarea,[contenteditable]')) return;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (!mod && key === '/') search();
      else if (!mod && key === '?') show('shortcuts');
      else if (mod && key === 'z') travel(e.shiftKey);
      else if (e.ctrlKey && !e.metaKey && !e.shiftKey && key === 'y') travel(true);
      else if (mod && !e.shiftKey && key === 'enter') create();
      else if (mod && key === 'x' && e.shiftKey && !primary) open('delete');
      else return;
      e.preventDefault();
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  });
  const unitPanel = (
    <Units
      key={plan.id}
      term={term}
      offline={store.disconnected || (!term && store.offline)}
      units={plan.units}
      prefs={prefs}
      focus={focus}
      add={addUnit}
      update={updateUnits}
      preview={preview}
      colour={(u) => {
        setColour(u.code);
        open('colour');
      }}
      about={() => navigate(true)}
      shortcuts={() => show('shortcuts')}
      empty={!plan.events.length && !plan.units.length}
      refresh={store.refresh}
      drag={(e, f) => startDrag(e, { focus: f })}
      endDrag={endDrag}
    />
  );
  const tabIndex = book.plans.indexOf(plan);
  function moveTab(from: number, to: number) {
    const plans = [...book.plans];
    plans.splice(to, 0, ...plans.splice(from, 1));
    update({ ...book, plans });
  }
  const planMenu = (
    <Menu
      align="start"
      trigger={
        <Button className="tab selected-tab" aria-label={plan.name + ' menu'}>
          <span>{plan.name}</span>
          <ChevronDown />
        </Button>
      }
    >
      <Item onSelect={rename}>
        <Pencil />
        Rename
      </Item>
      <Item onSelect={() => create(true)}>
        <Copy />
        Duplicate
      </Item>
      {book.plans.length > 1 && (
        <>
          <Item disabled={tabIndex === 0} onSelect={() => moveTab(tabIndex, tabIndex - 1)}>
            Move left
          </Item>
          <Item disabled={tabIndex === book.plans.length - 1} onSelect={() => moveTab(tabIndex, tabIndex + 1)}>
            Move right
          </Item>
        </>
      )}
      <Item disabled={primary} onSelect={() => update({ ...book, primary: plan.id })}>
        <Star />
        {primary ? 'Primary plan' : 'Set as primary'}
      </Item>
      <Line />
      {book.plans.length > 1 && (
        <Item onSelect={() => open('reset')}>
          <Trash2 />
          Clear semester
        </Item>
      )}
      <Item onSelect={() => open('clear')}>
        <RefreshCw />
        Clear plan
      </Item>
      <Item disabled={primary} className="red" onSelect={() => open('delete')}>
        <Trash2 />
        Delete plan
      </Item>
    </Menu>
  );
  const alert = store.status.startsWith('Could') || store.offline;
  const daysShown = days.filter((_, i) => i < 5 || items.some((b) => b.day === i) || day === i);
  return (
    <Tooltips delayDuration={450}>
      {about && (
        <About
          back={() => navigate(false)}
          term={term}
          dark={prefs.dark}
          toggle={() => setPrefs({ ...prefs, dark: !prefs.dark })}
        />
      )}
      <div hidden={about} className={'app ' + (sidebar ? 'with-side' : '')}>
        <header>
          <div className="brand">
            <img src="/mark.svg" width="28" height="28" alt="" />
            <strong>Weekline</strong>
            <span>USYD</span>
            {!tablet && (
              <Icon label={sidebar ? 'Collapse sidebar' : 'Open sidebar'} onClick={() => collapse(!collapsed)}>
                {sidebar ? <PanelLeftClose /> : <PanelLeft />}
              </Icon>
            )}
          </div>
          {tablet && !phone && (
            <Icon label="Search units" onClick={search}>
              <PanelLeft />
            </Icon>
          )}
          <Menu
            align="start"
            trigger={
              <Button className="term">
                <CalendarDays />
                {term
                  ? phone
                    ? 'S' + term[1] + ' ' + term.slice(-4)
                    : termName(term)
                  : store.disconnected
                    ? 'Offline'
                    : store.offline
                      ? 'Unavailable'
                      : 'Loading…'}
                <ChevronDown />
              </Button>
            }
          >
            {store.terms.map((t) => (
              <Item
                key={t}
                onSelect={() => {
                  cancel();
                  store.switchTerm(t);
                }}
              >
                {termName(t)}
                {t === term && <Check />}
              </Item>
            ))}
            <Item onSelect={store.retry}>
              <RefreshCw />
              Check semesters
            </Item>
          </Menu>
          <span className="space" />
          <span className="saved">
            <CloudCheck />
            {store.saved ? 'Saved locally' : 'Not saved'}
          </span>
          <Icon
            label={prefs.dark ? 'Light mode' : 'Dark mode'}
            onClick={() => setPrefs({ ...prefs, dark: !prefs.dark })}
          >
            {prefs.dark ? <Sun /> : <Moon />}
          </Icon>
          <Icon label="Settings" onClick={() => open('settings')}>
            <Settings2 />
          </Icon>
          {!sidebar && !phone && (
            <Icon label="About Weekline" onClick={() => navigate(true)}>
              <CircleHelp />
            </Icon>
          )}
          <Menu
            trigger={
              <Button variant={phone ? 'ghost' : 'outline'} className="export" aria-label="Export">
                <Download />
                {!phone && (
                  <>
                    Export
                    <ChevronDown />
                  </>
                )}
              </Button>
            }
          >
            <Item disabled={!scheduled.length} onSelect={() => open('calendar')}>
              <FileText />
              Calendar (.ics)
            </Item>
            <Item disabled={!scheduled.length} onSelect={() => picture(plan, term, prefs)}>
              <FileImage />
              Timetable image (.png)
            </Item>
            {!scheduled.length && <div className="menu-note">Schedule a class or event first.</div>}
          </Menu>
        </header>
        <div className="workspace">
          {sidebar && (
            <aside
              onDragOver={(e) => {
                if (draggingClass) e.preventDefault();
              }}
              onDrop={(e) => {
                if (dragging.current?.focus) {
                  e.preventDefault();
                  pick(undefined, dragging.current.focus);
                  endDrag();
                }
              }}
            >
              {draggingClass && <div className="unschedule">Drop here to unschedule</div>}
              {unitPanel}
            </aside>
          )}
          <main>
            <div className="toolbar">
              <div className="tabstrip">
                {book.plans.map((t) => (
                  <div
                    key={t.id}
                    className="tab-holder"
                    draggable
                    onDragStart={(e) => {
                      tabDrag.current = t.id;
                      e.dataTransfer.setData('text/plain', t.name);
                    }}
                    onDragEnd={() => (tabDrag.current = '')}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      const from = book.plans.findIndex((p) => p.id === tabDrag.current);
                      if (from < 0) return;
                      moveTab(from, book.plans.indexOf(t));
                    }}
                    ref={(el) => {
                      if (
                        t.id === plan.id &&
                        el &&
                        el.offsetParent &&
                        (el.offsetLeft < el.parentElement!.scrollLeft ||
                          el.offsetLeft + el.offsetWidth > el.parentElement!.clientWidth + el.parentElement!.scrollLeft)
                      )
                        el.scrollIntoView({ inline: 'nearest', block: 'nearest' });
                    }}
                  >
                    {t.id === plan.id ? (
                      planMenu
                    ) : (
                      <Button
                        className="tab"
                        onClick={() => {
                          cancel();
                          update({ ...book, current: t.id });
                        }}
                      >
                        <span>{t.name}</span>
                      </Button>
                    )}
                  </div>
                ))}
              </div>
              <Icon label="Add plan" onClick={() => create()}>
                <Plus />
              </Icon>
              <i className="divider" />
              <Icon label="Undo" disabled={!store.history.past.length} onClick={() => travel()}>
                <Undo2 />
              </Icon>
              <Icon label="Redo" disabled={!store.history.future.length} onClick={() => travel(true)}>
                <Redo2 />
              </Icon>
              <span className="space" />
              {!!clashes.length && (
                <Button className="warning" onClick={() => open('clashes')}>
                  <TriangleAlert />
                  {clashes.length} {clashes.length === 1 ? 'clash' : 'clashes'}
                </Button>
              )}
              {!phone && (
                <>
                  <Menu
                    trigger={
                      <Button aria-label="View options" className="view">
                        <SlidersHorizontal />
                        View
                        <ChevronDown />
                      </Button>
                    }
                  >
                    {(
                      [
                        ['fit', 'Fit visible hours'],
                        ['hideDays', 'Hide empty days'],
                        ['compact', 'Hide details'],
                      ] as const
                    ).map(([k, label]) => (
                      <Item key={k} onSelect={() => setPrefs({ ...prefs, [k]: !prefs[k] })}>
                        {label}
                        {prefs[k] && <Check />}
                      </Item>
                    ))}
                  </Menu>
                  <Button variant="outline" onClick={() => add()}>
                    <Plus />
                    Add event
                  </Button>
                  <Button variant="primary" onClick={() => open('auto')}>
                    <Sparkles />
                    Auto-timetable
                  </Button>
                </>
              )}
            </div>
            {phone && (
              <div className="daybar">
                <div className="day-picker">
                  {daysShown.map((name) => (
                    <button
                      key={name}
                      type="button"
                      aria-pressed={daily && day === days.indexOf(name)}
                      className={items.some((b) => b.day === days.indexOf(name)) ? 'has-item' : ''}
                      onClick={() => {
                        setDay(days.indexOf(name));
                        setMobileWeek(false);
                      }}
                    >
                      {name.slice(0, daysShown.length > 5 ? 2 : 3)}
                    </button>
                  ))}
                </div>
                <Button size="sm" aria-pressed={mobileWeek} onClick={() => setMobileWeek(!mobileWeek)}>
                  Week
                </Button>
              </div>
            )}
            {!sidebar && !plan.events.length && !plan.units.length && (
              <div className="start-row">
                <strong>Build your timetable</strong>
                <Button variant="outline" onClick={search}>
                  <Search />
                  Search units
                </Button>
              </div>
            )}
            {pwa.update && store.saved && !panel && !focus && (
              <div className="notice" role="status">
                An update is ready.{' '}
                <Button size="sm" onClick={pwa.update}>
                  Update and reload
                </Button>
              </div>
            )}
            {(!store.saved || alert) && (
              <div className="notice" role="alert">
                {!store.saved
                  ? 'Local storage unavailable. New changes may not persist.'
                  : store.disconnected
                    ? 'Offline. Saved plans are editable. Live search is unavailable.'
                    : store.offline
                      ? 'Live timetable unavailable. You can still edit saved plans.'
                      : store.status}
                <Button
                  size="sm"
                  onClick={() => {
                    store.retry();
                    store.refresh();
                  }}
                >
                  Retry
                </Button>
              </div>
            )}
            {focus && selected && !draggingClass && (
              <div className="preview-bar">
                <strong>
                  {focus.code} · {pretty(focus.group)}
                </strong>
                <span>Choose a dashed option</span>
                <div className="space" />
                <Button size="sm" onClick={() => show('options')}>
                  <List />
                  Options
                </Button>
                {active(selected) && (
                  <Button size="sm" onClick={() => pick()}>
                    Unschedule
                  </Button>
                )}
                <Icon label="Cancel preview" onClick={cancel}>
                  <X />
                </Icon>
              </div>
            )}
            <Grid
              paste={paste}
              items={items}
              prefs={prefs}
              daily={daily}
              day={day}
              focus={focus}
              onClick={click}
              drag={(e, b) => startDrag(e, { focus: b.focus, event: b.event })}
              drop={drop}
              endDrag={endDrag}
              add={add}
            />
            {phone && (
              <nav>
                <Button onClick={search}>
                  <Search />
                  Units
                </Button>
                <Button onClick={() => add()}>
                  <CalendarPlus />
                  Add event
                </Button>
                <Button variant="primary" onClick={() => open('auto')}>
                  <Sparkles />
                  Auto-timetable
                </Button>
              </nav>
            )}
            {!sidebar && (
              <div className="credit">
                <a href="https://github.com/devsoc-unsw/notangles">
                  This product includes software developed by DevSoc UNSW.
                </a>
              </div>
            )}
          </main>
        </div>
        {notice && (
          <div className="toast" role="status">
            {notice}
          </div>
        )}
        {panel === 'context' && (
          <Modal title={context.event?.title || days[context.day]} close={close}>
            {context.event ? (
              <>
                <Button
                  onClick={() => {
                    setEvent(context.event!);
                    open('event');
                  }}
                >
                  Edit event
                </Button>
                <Button
                  onClick={() => {
                    copyEvent(context.event);
                    close();
                    say('Event copied. Right-click a time to paste.');
                  }}
                >
                  Copy
                </Button>
                <Button onClick={() => duplicate(context.event!)}>Duplicate</Button>
                <Button
                  className="red"
                  onClick={() => {
                    commit({ ...plan, events: plan.events.filter((e) => e.id !== context.event!.id) });
                    close();
                  }}
                >
                  Delete event
                </Button>
              </>
            ) : (
              <Button onClick={() => add(context.day, context.start)}>Add event</Button>
            )}
            {copied && <Button onClick={() => duplicate(copied, context.day, context.start)}>Paste event</Button>}
          </Modal>
        )}
        {panel === 'units' && (
          <Modal title="Units" drawer close={close}>
            {unitPanel}
          </Modal>
        )}
        {panel === 'event' && (
          <EventForm
            key={event.id}
            initial={event}
            duplicate={duplicate}
            plan={plan}
            term={term}
            close={close}
            commit={(p) => {
              commit(p);
              setDay(p.events.find((e) => e.id === event.id)?.day ?? p.events.at(-1)?.day ?? day);
            }}
          />
        )}
        {panel === 'auto' && (
          <AutoForm
            plan={plan}
            prefs={prefs}
            commit={(p) => {
              commit(p);
              say('Timetable updated');
            }}
            close={close}
          />
        )}
        {panel === 'options' && focus && selected && (
          <Options plan={plan} prefs={prefs} focus={focus} close={cancel} pick={pick} />
        )}
        {panel === 'settings' && (
          <Preferences
            install={pwa.install}
            updateApp={store.saved ? pwa.update : undefined}
            about={() => navigate(true)}
            shortcuts={() => show('shortcuts')}
            prefs={prefs}
            change={setPrefs}
            close={close}
          />
        )}
        {panel === 'calendar' && <CalendarForm plan={plan} prefs={prefs} close={close} />}
        {panel === 'colour' && colourUnit && (
          <Modal title={colour + ' colour'} close={close}>
            <Colours
              current={colourUnit.colour}
              set={(c) => {
                updateUnits(plan.units.map((u) => (u === colourUnit ? { ...u, colour: c } : u)));
                close();
              }}
            />
          </Modal>
        )}
        {panel === 'invalid' && (
          <Modal title="Invalid event link" close={close}>
            <p>Check the link and try again.</p>
          </Modal>
        )}
        {panel === 'clashes' && (
          <Modal title="Class clashes" close={close}>
            {clashes.map(({ a, b }) => (
              <div key={a.id + b.id} className="choice">
                <strong>
                  {days[a.day]} ·{' '}
                  {range({ ...a, start: Math.max(a.start, b.start), end: Math.min(a.end, b.end) }, prefs.twelve)}
                </strong>
                {[a, b].map((v) => (
                  <Button key={v.id} onClick={() => click(v)}>
                    {v.title} {v.activity} · {range(v, prefs.twelve)}
                  </Button>
                ))}
              </div>
            ))}
          </Modal>
        )}
        {panel === 'reset' && (
          <Modal title="Clear semester?" close={close}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                update(newBook());
                close();
              }}
            >
              <p>
                Delete all {book.plans.length} plans for {termName(term)}? This cannot be undone.
              </p>
              <Actions danger close={close} label="Clear semester" />
            </form>
          </Modal>
        )}
        {panel === 'rename' && (
          <Modal title="Rename plan" close={close}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                commit({ ...plan, name: name.trim() });
                close();
              }}
            >
              <label>
                Plan name
                <input required value={name} maxLength={30} onChange={(e) => setName(e.target.value)} />
              </label>
              <Actions disabled={!name.trim()} close={close} label="Rename" />
            </form>
          </Modal>
        )}
        {(panel === 'clear' || panel === 'delete') && (
          <Modal title={panel === 'delete' ? 'Delete plan?' : 'Clear plan?'} close={close}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (panel === 'delete') store.remove();
                else commit({ ...plan, units: [], events: [] });
                close();
              }}
            >
              <p>
                {panel === 'delete'
                  ? 'Permanently delete “' + plan.name + '” and its events?'
                  : 'Remove all units and events from “' + plan.name + '”? You can undo this change.'}
              </p>
              <Actions danger close={close} label={panel === 'delete' ? 'Delete plan' : 'Clear plan'} />
            </form>
          </Modal>
        )}
        {panel === 'shortcuts' && <Shortcuts close={close} />}
      </div>
    </Tooltips>
  );
}
