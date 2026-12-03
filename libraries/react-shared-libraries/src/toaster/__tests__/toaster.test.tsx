// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { FC } from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import i18next from '@gitroom/react/translation/i18next';
import { Toaster, useToaster } from '@gitroom/react/toaster/toaster';

let toaster: ReturnType<typeof useToaster>;
const Capture: FC = () => {
  toaster = useToaster();
  return null;
};

// the toast list suspends until the translations are loaded (they load
// async), so wait for them or the first toast renders after the assertion
beforeAll(async () => {
  if (!i18next.isInitialized) {
    await new Promise((resolve) => i18next.on('initialized', resolve));
  }
  await i18next.loadNamespaces(i18next.options.defaultNS as string);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Toaster', () => {
  it('shows a success toast with a close button', () => {
    render(
      <>
        <Toaster />
        <Capture />
      </>
    );
    act(() => toaster.show('Saved'));
    expect(screen.getByText('Saved')).toBeTruthy();
    expect(screen.getByLabelText('Close')).toBeTruthy();
    expect(document.querySelector('.text-success')).toBeTruthy();
  });

  it('shows the warning icon for a warning', () => {
    render(
      <>
        <Toaster />
        <Capture />
      </>
    );
    act(() => toaster.show('Careful', 'warning'));
    expect(screen.getByText('Careful')).toBeTruthy();
    expect(document.querySelector('.text-warning')).toBeTruthy();
  });

  it('replaces the toast on screen with the new one', async () => {
    render(
      <>
        <Toaster />
        <Capture />
      </>
    );
    act(() => toaster.show('First'));
    act(() => toaster.show('Second'));
    expect(screen.getByText('Second')).toBeTruthy();
    await vi.waitFor(() => expect(screen.queryByText('First')).toBeNull());
  });

  it('hides the toast after 4.2 seconds', async () => {
    vi.useFakeTimers();
    render(
      <>
        <Toaster />
        <Capture />
      </>
    );
    act(() => toaster.show('Bye'));
    expect(screen.getByText('Bye')).toBeTruthy();
    await act(async () => {
      vi.advanceTimersByTime(4000);
    });
    expect(screen.queryByText('Bye')).toBeTruthy();
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    vi.useRealTimers();
    await vi.waitFor(() => expect(screen.queryByText('Bye')).toBeNull());
  });
});
