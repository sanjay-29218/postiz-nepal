// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { WithTooltip } from '@gitroom/frontend/components/ui/tooltip';

afterEach(cleanup);

describe('WithTooltip', () => {
  it('renders the child alone when there is no content', () => {
    render(
      <WithTooltip content={undefined}>
        <button>info</button>
      </WithTooltip>
    );
    expect(screen.getByText('info').tagName).toBe('BUTTON');
    fireEvent.click(screen.getByText('info'));
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('opens on a tap with openOnTap and closes on a press outside', async () => {
    render(
      <>
        <WithTooltip openOnTap content="The publish error">
          <div>!</div>
        </WithTooltip>
        <div>outside</div>
      </>
    );
    act(() => {
      fireEvent.pointerDown(screen.getByText('!'));
      fireEvent.mouseDown(screen.getByText('!'));
      fireEvent.click(screen.getByText('!'));
    });
    expect(await screen.findByText('The publish error')).toBeTruthy();

    act(() => {
      fireEvent.pointerDown(screen.getByText('outside'));
      fireEvent.mouseDown(screen.getByText('outside'));
      fireEvent.click(screen.getByText('outside'));
    });
    await vi.waitFor(() =>
      expect(screen.queryByText('The publish error')).toBeNull()
    );
  });

  it('does not open on a click without openOnTap', () => {
    render(
      <WithTooltip content="Duplicate Post">
        <button>copy</button>
      </WithTooltip>
    );
    act(() => {
      fireEvent.click(screen.getByText('copy'));
    });
    expect(screen.queryByText('Duplicate Post')).toBeNull();
  });
});
