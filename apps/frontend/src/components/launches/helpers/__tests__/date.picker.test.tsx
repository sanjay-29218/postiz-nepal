// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import dayjs from 'dayjs';
import {
  DatePicker,
  DatePickerPanel,
} from '@gitroom/frontend/components/launches/helpers/date.picker';
import {
  newDayjs,
  setUserTimezone,
} from '@gitroom/frontend/components/layout/set.timezone';

// the machine runs UTC, the user is in Kathmandu, with a 24 hours clock
process.env.TZ = 'UTC';

beforeEach(() => {
  localStorage.setItem('isUS', 'GLOBAL');
  setUserTimezone('Asia/Kathmandu');
});

afterEach(() => {
  cleanup();
  setUserTimezone(null);
  localStorage.removeItem('isUS');
});

const date = () => newDayjs('2026-12-02 10:30:00');

describe('DatePickerPanel', () => {
  it('starts the week on Monday', () => {
    render(<DatePickerPanel date={date()} onChange={() => {}} />);
    expect(screen.getByText('December 2026')).toBeTruthy();
    expect(screen.getAllByText(/^(Mo|Tu|We|Th|Fr|Sa|Su)$/)[0].textContent).toBe(
      'Mo'
    );
  });

  it('picking a day keeps the time in the user timezone', () => {
    const onChange = vi.fn();
    render(<DatePickerPanel date={date()} onChange={onChange} />);
    fireEvent.click(screen.getByLabelText('15 December 2026'));
    const picked: dayjs.Dayjs = onChange.mock.calls[0][0];
    expect(picked.format('YYYY-MM-DD HH:mm')).toBe('2026-12-15 10:30');
    // 10:30 in Kathmandu is 04:45 UTC
    expect(picked.utc().format('HH:mm')).toBe('04:45');
  });

  it('changing the time keeps the date', () => {
    const onChange = vi.fn();
    render(<DatePickerPanel date={date()} onChange={onChange} />);
    const minute = screen.getByDisplayValue('30');
    fireEvent.focus(minute);
    fireEvent.change(minute, { target: { value: '45' } });
    fireEvent.blur(minute);
    expect(onChange.mock.calls[0][0].format('YYYY-MM-DD HH:mm')).toBe(
      '2026-12-02 10:45'
    );
  });

  it('marks the selected day and moves between days with the arrows', () => {
    render(<DatePickerPanel date={date()} onChange={() => {}} />);
    const selected = screen.getByLabelText('2 December 2026');
    expect(selected.getAttribute('aria-pressed')).toBe('true');
    expect(selected.getAttribute('tabindex')).toBe('0');
    selected.focus();
    fireEvent.keyDown(selected, { key: 'ArrowRight' });
    expect(document.activeElement?.getAttribute('aria-label')).toBe(
      '3 December 2026'
    );
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    expect(document.activeElement?.getAttribute('aria-label')).toBe(
      '10 December 2026'
    );
  });
});

describe('DatePicker', () => {
  it('keeps the picked date when the popover is closed', async () => {
    let current = date();
    const onChange = vi.fn((value: dayjs.Dayjs) => {
      current = value;
    });
    const { rerender } = render(
      <DatePicker date={current} onChange={onChange} />
    );
    fireEvent.click(screen.getByRole('button'));
    fireEvent.click(await screen.findByLabelText('20 December 2026'));
    rerender(<DatePicker date={current} onChange={onChange} />);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(current.format('YYYY-MM-DD HH:mm')).toBe('2026-12-20 10:30');
    expect(screen.getAllByText(/20\/12\/2026 10:30/).length).toBeGreaterThan(0);
  });

  it('calls onOpen instead of opening the popover', () => {
    const onOpen = vi.fn();
    render(<DatePicker date={date()} onChange={() => {}} onOpen={onOpen} />);
    fireEvent.click(screen.getByRole('button'));
    expect(onOpen).toHaveBeenCalled();
    expect(screen.queryByText('December 2026')).toBeNull();
  });
});
