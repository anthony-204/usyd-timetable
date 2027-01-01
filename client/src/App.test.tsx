import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

import App from './App';

it('renders the planner and search on the first visit without a dialog', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal(
    'fetch',
    vi.fn(() => new Promise(() => {})),
  );
  const container = document.createElement('div');
  const root = createRoot(container);
  act(() => root.render(<App />));
  expect(container.querySelector('#search')).toBeTruthy();
  expect(container.querySelectorAll('.weekday')).toHaveLength(5);
  expect(container.querySelector('[role=dialog]')).toBeNull();
  act(() => root.unmount());
  vi.unstubAllGlobals();
});
