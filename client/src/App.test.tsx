import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterAll, afterEach, beforeEach, expect, it, vi } from 'vitest';

import App from './App';
import { load, save } from './storage';

let container: HTMLElement;
let root: Root;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal(
    'fetch',
    vi.fn(() => new Promise(() => {})),
  );
  localStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  history.replaceState(null, '', '/');
  vi.useRealTimers();
});
afterAll(() => {
  vi.unstubAllGlobals();
});
function render() {
  act(() => root.render(<App />));
}
function press(key: string, target: EventTarget = window, options: KeyboardEventInit = {}) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options });
  act(() => {
    target.dispatchEvent(event);
  });
  return event;
}
it('opens directly into the empty week and focuses search from the hint', () => {
  render();
  expect(container.querySelectorAll('.weekday')).toHaveLength(5);
  expect(document.querySelector('[role=dialog]')).toBeNull();
  expect(container.querySelector('.empty')?.textContent).toContain('Build your timetable');
  act(() => container.querySelector<HTMLButtonElement>('.empty button')!.click());
  expect(document.activeElement).toBe(container.querySelector('#search'));
});
it('keeps plan selection and preferences across About and browser navigation', () => {
  render();
  press('Enter', window, { ctrlKey: true });
  act(() => container.querySelector<HTMLButtonElement>('[aria-label="Dark mode"]')!.click());
  const before = load();
  expect(before.books.pending.plans.length).toBe(2);
  act(() => container.querySelector<HTMLButtonElement>('.side-bottom button')!.click());
  expect(location.pathname).toBe('/about');
  expect(container.querySelector('h1')?.textContent).toBe('About Weekline');
  expect(press('/').defaultPrevented).toBe(false);
  act(() => {
    history.replaceState(null, '', '/');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  expect(container.querySelector('.about-page')).toBeNull();
  expect(load()).toEqual(before);
});
it('supports a direct About visit and a return to the planner', () => {
  history.replaceState(null, '', '/about');
  render();
  expect(container.querySelector('.app')?.hasAttribute('hidden')).toBe(true);
  act(() => container.querySelector<HTMLButtonElement>('.about-page .outline')!.click());
  expect(location.pathname).toBe('/');
  expect(container.querySelector('.app')?.hasAttribute('hidden')).toBe(false);
});
it('leaves typing and browser commands alone and opens accessible shortcuts', () => {
  vi.useFakeTimers();
  render();
  const input = container.querySelector<HTMLInputElement>('#search')!;
  expect(press('?', input).defaultPrevented).toBe(false);
  expect(press('d', window, { ctrlKey: true }).defaultPrevented).toBe(false);
  expect(press('?', window).defaultPrevented).toBe(true);
  expect(document.querySelector('[role=dialog]')?.textContent).toContain('Keyboard shortcuts');
  act(() => document.querySelector<HTMLButtonElement>('[aria-label="Close"]')!.click());
  press('/');
  act(() => {
    vi.advanceTimersByTime(100);
  });
  expect(document.activeElement).toBe(input);
});
it('restores an event-only timetable when offline without suggesting a fresh start', async () => {
  const s = load();
  const p = s.books.pending.plans[0];
  p.events.push({
    id: 'e',
    title: 'Revision',
    notes: '',
    room: '',
    colour: '#123456',
    day: 0,
    start: 600,
    end: 660,
    dates: [],
  });
  save(s);
  vi.mocked(fetch).mockRejectedValue(new Error('Offline'));
  await act(async () => {
    root.render(<App />);
  });
  expect(container.querySelector('.empty')).toBeNull();
  expect(container.querySelector('.block')?.textContent).toContain('Revision');
  expect(container.querySelector('[role=alert]')).toBeTruthy();
  expect(container.querySelector('[role=alert]')?.textContent).toContain('Live timetable unavailable');
  expect(load()).toEqual(s);
});
