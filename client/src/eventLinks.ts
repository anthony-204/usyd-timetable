import { palette, type Personal } from './model';

interface EventLink {
  time: { day: number; start: number; end: number };
  dates: string[];
  event: { name: string; description: string; location: string; color: string };
}

export function sharedEvent(path: string) {
  if (!path.startsWith('/event/') || path.length > 12000) return;
  try {
    const raw = atob(decodeURIComponent(path.slice(7)));
    const e = JSON.parse(raw) as EventLink;
    const event = {
      id: crypto.randomUUID(),
      day: e.time.day - 1,
      start: Math.round(e.time.start * 60),
      end: Math.round(e.time.end * 60),
      title: e.event.name,
      notes: e.event.description || '',
      room: e.event.location || '',
      colour: /^#[a-f0-9]{6}$/i.test(e.event.color) ? e.event.color : palette[0],
    };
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
  const payload: EventLink = {
    dates: e.dates,
    event: { name: e.title, description: e.notes, location: e.room, color: e.colour },
    time: { day: e.day + 1, start: e.start / 60, end: e.end / 60 },
  };
  const encoded = btoa(
    JSON.stringify(payload).replace(/[\u0080-\uffff]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')),
  );
  return location.origin + '/event/' + encodeURIComponent(encoded);
}
