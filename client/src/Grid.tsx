import { Clock3, MapPin, TriangleAlert } from 'lucide-react';
import { type CSSProperties, type DragEvent, useEffect, useRef } from 'react';

import { bounds, localView } from './calendar';
import { type Block, conflicts, days, type Focus, position, range, type Settings, shortRoom, time } from './model';
import { Tip } from './ui';

type Props = {
  items: Block[];
  prefs: Settings;
  day: number;
  daily: boolean;
  focus?: Focus;
  onClick: (b: Block) => void;
  drag: (e: DragEvent, b: Block) => void;
  drop: (day: number, start: number, b?: Block) => void;
  endDrag: () => void;
  add: (d: number, start: number) => void;
  paste: (d: number, start: number, b?: Block) => void;
};
export function Grid({ items, prefs, day, daily, focus, onClick, drag, drop, endDrag, add, paste }: Props) {
  const displayed = prefs.local ? localView(items) : items;
  const { first, last, week } = bounds(displayed, prefs);
  const columns = daily ? [day] : week;
  const scroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focus) scroll.current?.querySelector('.preview')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [focus, day]);
  const hours = Array.from({ length: last - first }, (_, i) => first + i);
  const placements = days.map((_, d) => position(displayed.filter((b) => b.day === d)));
  const minWidth = (d: number) => Math.max(142, ...placements[d].map((x) => x.count * 94));
  const layout = {
    minWidth: 'calc(var(--gutter) + ' + columns.reduce((n, d) => n + minWidth(d), 0) + 'px)',
    gridTemplateColumns: 'var(--gutter) ' + columns.map((d) => 'minmax(' + minWidth(d) + 'px, 1fr)').join(' '),
    '--hours': hours.length,
  } as CSSProperties;
  return (
    <div className={'scroll ' + (prefs.square ? 'square' : '')} ref={scroll} aria-label="Timetable">
      <div className="week" style={layout}>
        <div className="corner">
          <Clock3 />
          {prefs.local ? 'Local' : 'SYD'}
        </div>
        {columns.map((d) => (
          <div key={d} className="weekday">
            {days[d]}
          </div>
        ))}
        <div className="times">
          {[...hours, last].map((h) => (
            <span key={h} style={{ top: ((h - first) / hours.length) * 100 + '%' }}>
              {time(h * 60, prefs.twelve, true)}
            </span>
          ))}
        </div>
        {columns.map((d) => {
          const placed = placements[d];
          function y(e: { currentTarget: HTMLElement; clientY: number }) {
            const rect = e.currentTarget.getBoundingClientRect();
            return Math.max(
              0,
              Math.min(1425, Math.floor((((e.clientY - rect.top) / rect.height) * hours.length + first) * 4) * 15),
            );
          }
          return (
            <div
              className="day"
              key={d}
              data-day={d}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                drop(d, y(e));
              }}
              onContextMenu={(e) => {
                if (!prefs.local) {
                  e.preventDefault();
                  paste(d, y(e));
                }
              }}
              onDoubleClick={(e) => {
                if (e.target === e.currentTarget && !prefs.local) add(d, y(e));
              }}
            >
              {hours.map((h) => (
                <div className="rule" key={h} />
              ))}
              {placed.map(({ item: b, column, count }) => {
                const original = items.find((x) => x.id === b.id || x.id + '-next' === b.id) || b;
                const hits = conflicts(original, items);
                const title = b.title + (b.activity ? ' · ' + b.activity : '');
                const info = (
                  <>
                    <strong>
                      {title}
                      {b.option && ' ' + b.option.section}
                    </strong>
                    <div>
                      {days[d]} · {range(b, prefs.twelve)}
                    </div>
                    {b.room && <div>{b.room}</div>}
                    {b.event?.notes && <div>{b.event.notes}</div>}
                    {!!b.dates.length && (
                      <div>
                        {b.dates.length} teaching {b.dates.length === 1 ? 'date' : 'dates'}
                      </div>
                    )}
                    {hits.map((h) => (
                      <div key={h.id}>
                        Clash with {h.title} {h.activity}
                      </div>
                    ))}
                  </>
                );
                const style = {
                  '--accent': b.colour,
                  top: 'calc(' + ((b.start / 60 - first) / hours.length) * 100 + '% + 2px)',
                  height: 'calc(' + ((b.end - b.start) / 60 / hours.length) * 100 + '% - 4px)',
                  left: 'calc(' + (column * 100) / count + '% + 3px)',
                  width: 'calc(' + 100 / count + '% - 6px)',
                } as CSSProperties;
                return (
                  <Tip info={info} key={b.id}>
                    <button
                      className={[
                        'block',
                        b.preview ? 'preview' : '',
                        hits.length ? 'collision' : '',
                        prefs.compact ? 'compact' : '',
                        focus && b.focus?.code === focus.code && b.focus.group === focus.group && !b.preview
                          ? 'current'
                          : '',
                      ].join(' ')}
                      style={style}
                      aria-label={
                        (b.preview ? 'Choose ' : '') +
                        title +
                        ' ' +
                        days[d] +
                        ' ' +
                        range(b, prefs.twelve) +
                        (hits.length ? ' Clash' : '')
                      }
                      onContextMenu={(e) => {
                        if (original.event) {
                          e.preventDefault();
                          e.stopPropagation();
                          paste(d, original.start, original);
                        }
                      }}
                      onClick={() => onClick(original)}
                      draggable={!b.preview}
                      onDragStart={(e) => drag(e, original)}
                      onDragEnd={endDrag}
                      onDragEnter={(e) => {
                        if (b.preview) e.currentTarget.dataset.drop = 'true';
                      }}
                      onDragLeave={(e) => {
                        if (!e.currentTarget.contains(e.relatedTarget as Node | null))
                          delete e.currentTarget.dataset.drop;
                      }}
                      onDrop={(e) => {
                        delete e.currentTarget.dataset.drop;
                        if (b.preview) {
                          e.preventDefault();
                          e.stopPropagation();
                          drop(d, b.start, original);
                        }
                      }}
                    >
                      <div className="block-content">
                        <div className="block-heading">
                          <strong>{b.title}</strong>
                          {b.activity && <span>{b.activity}</span>}
                        </div>
                        <div className="block-time">{range(b, prefs.twelve)}</div>
                        {b.room && (
                          <div className="room">
                            <MapPin />
                            <span>{shortRoom(b.room)}</span>
                          </div>
                        )}
                        {b.preview && <div className="option">Option {b.option?.section}</div>}
                        {!!hits.length && (
                          <b className="clash">
                            <TriangleAlert />
                            Clash
                          </b>
                        )}
                      </div>
                    </button>
                  </Tip>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
