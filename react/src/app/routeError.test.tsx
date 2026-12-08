import { render, screen } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { appRouteObjects, createAppRouter } from './App';

/**
 * REV-02 H-B1 (LAI 12; LAI 08's criteria): a route that throws shows the app's own child-safe
 * page, never React Router's developer screen, and nothing from the error reaches the page.
 */

const SECRET = 'Kaboom: chunk /assets/LocationWorldPage-1a2b.js failed at line 42';

function Thrower(): never {
  throw new Error(SECRET);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('a route error (REV-02 H-B1)', () => {
  it("shows the app's error page with no message, stack or developer screen", async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const router = createMemoryRouter(appRouteObjects(<Thrower />), {
      initialEntries: ['/island/child-1/explore/bolts-workshop'],
    });
    render(<RouterProvider router={router} />);
    expect(
      await screen.findByRole('heading', { name: 'Something went wrong' }),
    ).toBeInTheDocument();
    const text = document.body.textContent ?? '';
    expect(text).not.toContain('Kaboom');
    expect(text).not.toContain(SECRET);
    expect(text).not.toMatch(/Unexpected Application Error|at Thrower|\.tsx|stack/i);
    expect(document.querySelector('pre')).toBeNull();
  });

  it('its way out is a plain link to the start of the app, not the browser Back', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    render(<RouterProvider router={createMemoryRouter(appRouteObjects(<Thrower />))} />);
    const out = await screen.findByRole('link', { name: 'Go to the start' });
    expect(out).toHaveAttribute('href', '/');
    expect(out).not.toHaveAttribute('onclick');
  });

  it('the real app router has the error element on its catch-all route', () => {
    const router = createAppRouter();
    expect(router.routes).toHaveLength(1);
    expect(router.routes[0]?.path).toBe('*');
    expect(router.routes[0]?.errorElement).toBeTruthy();
    router.dispose();
  });
});
