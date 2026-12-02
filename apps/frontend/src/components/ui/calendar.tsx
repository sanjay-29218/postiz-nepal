'use client';

import { FC, KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import dayjs from 'dayjs';
import { cn, focusRing } from '@gitroom/frontend/components/ui/utils';
import { Button } from '@gitroom/frontend/components/ui/button';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
} from '@gitroom/frontend/components/ui/icons';
import { useT } from '@gitroom/react/translation/get.transation.service.client';

// a month grid on machine-local dates, the week starts on Monday
export const Calendar: FC<{
  value: Date;
  onChange: (day: Date) => void;
  month: Date;
  onMonthChange: (month: Date) => void;
  today: Date;
  withHeader?: boolean;
  className?: string;
}> = ({
  value,
  onChange,
  month,
  onMonthChange,
  today,
  withHeader = true,
  className,
}) => {
  const t = useT();
  const grid = useRef<HTMLDivElement>(null);
  const [focused, setFocused] = useState(() => dayjs(value));
  const [moveFocus, setMoveFocus] = useState(false);

  const days = useMemo(() => {
    const start = dayjs(month).startOf('month');
    const offset = (start.day() + 6) % 7;
    const weeks = Math.ceil((offset + start.daysInMonth()) / 7);
    const first = start.subtract(offset, 'day');
    return Array.from({ length: weeks * 7 }, (_, index) =>
      first.add(index, 'day')
    );
  }, [month]);

  // the day that takes the tab stop, kept inside the shown month
  const tabStop = dayjs(focused).isSame(month, 'month')
    ? focused
    : dayjs(value).isSame(month, 'month')
    ? dayjs(value)
    : dayjs(month).startOf('month');

  useEffect(() => {
    if (!moveFocus) {
      return;
    }
    grid.current?.querySelector<HTMLButtonElement>('[tabindex="0"]')?.focus();
    setMoveFocus(false);
  }, [moveFocus, focused]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const rtl = getComputedStyle(event.currentTarget).direction === 'rtl';
    const moves: Record<string, number> = {
      ArrowLeft: rtl ? 1 : -1,
      ArrowRight: rtl ? -1 : 1,
      ArrowUp: -7,
      ArrowDown: 7,
    };
    if (!(event.key in moves)) {
      return;
    }
    event.preventDefault();
    const next = tabStop.add(moves[event.key], 'day');
    if (!next.isSame(month, 'month')) {
      onMonthChange(next.startOf('month').toDate());
    }
    setFocused(next);
    setMoveFocus(true);
  };

  return (
    <div className={cn('flex flex-col', className)}>
      {withHeader && (
        <div className="mb-2 flex h-8 items-center justify-between">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t('previous', 'Previous')}
            onClick={() =>
              onMonthChange(dayjs(month).subtract(1, 'month').toDate())
            }
          >
            <ChevronLeftIcon className="rtl:rotate-180" />
          </Button>
          <div className="text-sm font-semibold">
            {dayjs(month).format('MMMM YYYY')}
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t('next', 'Next')}
            onClick={() => onMonthChange(dayjs(month).add(1, 'month').toDate())}
          >
            <ChevronRightIcon className="rtl:rotate-180" />
          </Button>
        </div>
      )}
      <div className="grid grid-cols-7">
        {days.slice(0, 7).map((day) => (
          <div
            key={day.day()}
            className="flex h-8 items-center justify-center text-xs font-medium text-muted-foreground"
          >
            {day.format('dd')}
          </div>
        ))}
      </div>
      <div
        ref={grid}
        onKeyDown={onKeyDown}
        className="grid grid-cols-7 justify-items-center gap-y-1"
      >
        {days.map((day) => {
          const selected = day.isSame(value, 'day');
          const isToday = day.isSame(today, 'day');
          const outside = !day.isSame(month, 'month');
          return (
            <button
              key={day.valueOf()}
              type="button"
              aria-pressed={selected}
              aria-current={isToday ? 'date' : undefined}
              aria-label={day.format('D MMMM YYYY')}
              tabIndex={day.isSame(tabStop, 'day') ? 0 : -1}
              onClick={() => {
                setFocused(day);
                if (outside) {
                  onMonthChange(day.startOf('month').toDate());
                }
                onChange(day.toDate());
              }}
              className={cn(
                'relative size-9 rounded-md text-[13px] tabular-nums transition-colors hover:bg-accent',
                focusRing,
                outside && 'text-muted-foreground/50',
                isToday && 'font-semibold text-primary-text',
                selected &&
                  'bg-primary text-primary-foreground hover:bg-primary/90'
              )}
            >
              {day.date()}
              {isToday && (
                <span
                  className={cn(
                    'absolute bottom-1 start-1/2 size-1 -translate-x-1/2 rounded-full rtl:translate-x-1/2',
                    selected ? 'bg-primary-foreground' : 'bg-primary-text'
                  )}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
