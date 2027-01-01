import {
  type Block,
  blocks,
  days,
  type Plan,
  position,
  range,
  type Settings,
  shift,
  shortRoom,
  teachingMondays,
  termName,
  time,
} from './model';

const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Australia/Sydney',
  hourCycle: 'h23',
  hour: '2-digit',
  minute: '2-digit',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});
export function instant(date: string, minute: number) {
  const target = Date.parse(date + 'T00:00:00Z') + minute * 60000;
  let utc = target;
  for (let i = 0; i < 2; i++) {
    const fields = Object.fromEntries(clock.formatToParts(utc).map((p) => [p.type, Number(p.value)]));
    const local = Date.UTC(fields.year, fields.month - 1, fields.day, fields.hour, fields.minute);
    utc += target - local;
  }
  return new Date(utc);
}
function stamp(d: Date) {
  return d
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d+Z/, 'Z');
}
function escape(s: string) {
  return s
    .replace(/\\/g, '\\\\')
    .replace(/\r\n?|\n/g, '\\n')
    .replace(/([,;])/g, '\\$1');
}
function fold(s: string) {
  const encoder = new TextEncoder();
  let out = '',
    width = 0;
  for (const char of s) {
    const n = encoder.encode(char).length;
    if (width + n > 75) {
      out += '\r\n ';
      width = 1;
    }
    out += char;
    width += n;
  }
  return out;
}
export function ics(plan: Plan, prefs: Settings, customWeeks = teachingMondays(plan)) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Weekline//USYD timetable//EN',
    'CALSCALE:GREGORIAN',
    'X-WR-TIMEZONE:Australia/Sydney',
  ];
  const now = stamp(new Date());
  for (const b of blocks(plan, prefs)) {
    const dates = b.event && !b.dates.length ? customWeeks.map((d) => shift(d, b.day)) : b.dates;
    if (!dates.length)
      throw Error('Missing teaching dates. Refresh class times or select event dates before exporting.');
    for (const date of dates) {
      lines.push(
        'BEGIN:VEVENT',
        'UID:' + encodeURIComponent(b.id) + '-' + date + '@weekline',
        'DTSTAMP:' + now,
        'DTSTART:' + stamp(instant(date, b.start)),
        'DTEND:' + stamp(instant(date, b.end)),
        'SUMMARY:' + escape([b.title, b.activity].filter(Boolean).join(' ')),
        'LOCATION:' + escape(b.room),
        'DESCRIPTION:' + escape(b.event ? b.event.notes : 'Class ' + b.option?.section),
        'END:VEVENT',
      );
    }
  }
  return [...lines, 'END:VCALENDAR', ''].map(fold).join('\r\n');
}
export function save(blob: Blob, file: string) {
  const link = document.createElement('a');
  link.download = 'usyd-timetable.' + file;
  link.href = URL.createObjectURL(blob);
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
export function picture(plan: Plan, term: string, prefs: Settings) {
  const items = blocks(plan, prefs);
  const { first, last, week } = bounds(items, prefs);
  const canvas = document.createElement('canvas');
  const w = 285,
    h = 96;
  canvas.width = 105 + week.length * w;
  canvas.height = 180 + (last - first) * h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const text = (s: string, x: number, y: number, size = 16, bold = false, max = canvas.width) => {
    ctx.font = (bold ? '650 ' : '450 ') + size + 'px "Inter Variable", sans-serif';
    ctx.fillStyle = '#1a273b';
    let label = s;
    while (label.length > 0 && ctx.measureText(label).width > max) label = label.slice(0, -1);
    ctx.fillText(label === s ? s : label.slice(0, -1) + '…', x, y);
  };
  text(plan.name + '   /   ' + termName(term), 28, 48, 25, true);
  text('Sydney time', canvas.width - 145, 48);
  ctx.strokeStyle = '#dce0e9';
  for (let i = first; i <= last; i++) {
    const y = 120 + h * (i - first);
    text(time(i * 60, prefs.twelve, true), 16, y + 5);
    ctx.strokeRect(87, y, w * week.length, 0);
  }
  week.forEach((day, i) => {
    const x = 87 + w * i;
    text(days[day], x + 15, 100, 18, true);
    ctx.strokeRect(x, 120, w, h * (last - first));
    for (const { item: b, count, column } of position(items.filter((b) => b.day === day))) {
      const width = w / count - 6,
        left = x + (column * w) / count + 3,
        y = 123 + h * (b.start / 60 - first),
        height = (h * (b.end - b.start)) / 60 - 6;
      ctx.save();
      ctx.beginPath();
      ctx.rect(left, y, width, height);
      ctx.clip();
      ctx.fillStyle = b.colour;
      ctx.globalAlpha = 0.14;
      ctx.fillRect(left, y, width, height);
      ctx.globalAlpha = 1;
      ctx.fillRect(left, y, 4, height);
      text([b.title, b.activity].join(' '), left + 11, y + 23, 16, true, width - 17);
      text(range(b, prefs.twelve), left + 11, y + 46, 15, false, width - 16);
      text(shortRoom(b.room), left + 11, y + 69, 14, false, width - 16);
      ctx.restore();
    }
  });
  canvas.toBlob((blob) => {
    if (blob) save(blob, 'png');
  });
}
export function bounds(items: Block[], prefs: Settings) {
  const first = Math.floor(Math.min(...items.map((b) => b.start), prefs.fit && items.length ? 540 : 480) / 60);
  const last = Math.ceil(Math.max(...items.map((b) => b.end), prefs.fit && items.length ? 1020 : 1080) / 60);
  const week = days
    .map((_, i) => i)
    .filter((i) => (i < 5 && (!prefs.hideDays || !items.length)) || items.some((b) => b.day === i));
  return { first, last, week };
}
export function localView(items: Block[]) {
  return items.flatMap((b) => {
    const date = b.dates[0] || new Date().toISOString().slice(0, 10);
    const d = instant(date, b.start);
    const day =
      (b.day + Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.parse(date)) / 86400000) + 7) %
      7;
    const start = d.getHours() * 60 + d.getMinutes();
    const end = start + b.end - b.start;
    const block = { ...b, day, start, end: Math.min(1440, end) };
    return end <= 1440 ? [block] : [block, { ...b, id: b.id + '-next', day: (day + 1) % 7, start: 0, end: end - 1440 }];
  });
}
