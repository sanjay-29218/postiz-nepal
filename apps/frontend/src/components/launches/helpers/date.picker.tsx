import { FC, useCallback, useState } from 'react';
import dayjs from 'dayjs';
import { Button } from '@gitroom/react/form/button';
import { isUSCitizen } from './isuscitizen.utils';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import {
  newDayjs,
  toPickerDate,
} from '@gitroom/frontend/components/layout/set.timezone';
import {
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  DropdownArrowIcon,
} from '@gitroom/frontend/components/ui/icons';
import { Calendar } from '@gitroom/frontend/components/ui/calendar';
import {
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverTrigger,
} from '@gitroom/frontend/components/ui/popover';
import { Separator } from '@gitroom/frontend/components/ui/separator';
import {
  Tabs,
  TabsList,
  TabsTrigger,
} from '@gitroom/frontend/components/ui/tabs';
import { buttonVariants } from '@gitroom/frontend/components/ui/button';
import { cn, fieldControl } from '@gitroom/frontend/components/ui/utils';

// one part of the time in the mobile sheet, typed or stepped with the arrows
const TimeField: FC<{
  value: number;
  min: number;
  max: number;
  pad?: boolean;
  className?: string;
  onChange: (value: number) => void;
}> = ({ value, min, max, pad, className, onChange }) => {
  const [text, setText] = useState<string | null>(null);
  const format = (num: number) =>
    pad ? String(num).padStart(2, '0') : String(num);
  const step = (delta: number) => () => {
    const range = max - min + 1;
    onChange(((value - min + delta + range) % range) + min);
  };

  return (
    <div className="flex flex-col items-center gap-1 text-muted-foreground">
      <Button
        variant="ghost"
        size="icon-sm"
        className="size-6"
        tabIndex={-1}
        onClick={step(1)}
      >
        <DropdownArrowIcon rotated={true} />
      </Button>
      <input
        value={text ?? format(value)}
        placeholder={format(value)}
        inputMode="numeric"
        maxLength={2}
        onFocus={() => setText('')}
        onChange={(e) => setText(e.target.value.replace(/\D/g, ''))}
        onBlur={() => {
          const num = parseInt(text || '', 10);
          if (!isNaN(num)) {
            onChange(Math.min(max, Math.max(min, num)));
          }
          setText(null);
        }}
        className={cn(
          fieldControl,
          'h-9 w-14 text-center tabular-nums',
          className
        )}
      />
      <Button
        variant="ghost"
        size="icon-sm"
        className="size-6"
        tabIndex={-1}
        onClick={step(-1)}
      >
        <DropdownArrowIcon />
      </Button>
    </div>
  );
};

// the hour, the minute and am / pm, in the desktop popover and the sheet
const TimeFields: FC<{
  date: dayjs.Dayjs;
  onChange: (hour: number, minute: number) => void;
  fieldClassName?: string;
}> = ({ date, onChange, fieldClassName }) => {
  const twelveHours = isUSCitizen();
  const pm = date.hour() >= 12;
  return (
    <div className="flex min-w-0 items-center gap-3">
      <div className="flex min-w-0 items-center gap-1 rtl:flex-row-reverse">
        {twelveHours ? (
          <TimeField
            value={date.hour() % 12 || 12}
            min={1}
            max={12}
            className={fieldClassName}
            onChange={(hour) =>
              onChange((hour % 12) + (pm ? 12 : 0), date.minute())
            }
          />
        ) : (
          <TimeField
            value={date.hour()}
            min={0}
            max={23}
            pad={true}
            className={fieldClassName}
            onChange={(hour) => onChange(hour, date.minute())}
          />
        )}
        <div className="text-sm font-semibold">:</div>
        <TimeField
          value={date.minute()}
          min={0}
          max={59}
          pad={true}
          className={fieldClassName}
          onChange={(minute) => onChange(date.hour(), minute)}
        />
      </div>
      {twelveHours && (
        <Tabs
          value={pm ? 'pm' : 'am'}
          onValueChange={(value) =>
            onChange(
              (date.hour() % 12) + (value === 'pm' ? 12 : 0),
              date.minute()
            )
          }
        >
          <TabsList>
            <TabsTrigger value="am">am</TabsTrigger>
            <TabsTrigger value="pm">pm</TabsTrigger>
          </TabsList>
        </Tabs>
      )}
    </div>
  );
};

// the calendar and the time, in the desktop popover or in the mobile sheet
export const DatePickerPanel: FC<{
  date: dayjs.Dayjs;
  onChange: (day: dayjs.Dayjs) => void;
  sheet?: boolean;
}> = (props) => {
  const { date, onChange, sheet } = props;
  const t = useT();
  const [month, setMonth] = useState(toPickerDate(date));

  // the pickers give machine-local dates, so their wall clock is read with
  // plain dayjs and then placed in the user's timezone
  const changeDate = useCallback(
    (day: Date) => {
      onChange(
        newDayjs(
          dayjs(day).format('YYYY-MM-DD') + ' ' + date.format('HH:mm:ss')
        )
      );
    },
    [date]
  );

  const changeTime = useCallback(
    (hour: number, minute: number) => {
      onChange(
        newDayjs(
          date.format('YYYY-MM-DD') +
            ' ' +
            [hour, minute, 0].map((p) => String(p).padStart(2, '0')).join(':')
        )
      );
    },
    [date]
  );

  const today = toPickerDate(newDayjs());

  if (sheet) {
    return (
      <div className="flex flex-col">
        <div className="mb-3 flex items-center gap-4">
          <div className="w-[55px] text-[15px] font-semibold">
            {t('date', 'Date')}
          </div>
          <div className="flex h-[52px] flex-1 items-center rounded-lg border border-input bg-card px-4 text-sm">
            {date.format('ddd, D MMMM')}
          </div>
        </div>
        <div className="mb-6 rounded-lg bg-muted px-4 py-3">
          <div className="mb-3 flex items-center gap-2">
            <div className="flex-1 text-[15px] font-semibold">
              {dayjs(month).format('MMMM, YYYY')}
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t('previous', 'Previous')}
              className="text-muted-foreground"
              onClick={() =>
                setMonth(dayjs(month).subtract(1, 'month').toDate())
              }
            >
              <ChevronLeftIcon
                size={20}
                strokeWidth={1.8}
                className="rtl:rotate-180"
              />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t('next', 'Next')}
              className="text-muted-foreground"
              onClick={() => setMonth(dayjs(month).add(1, 'month').toDate())}
            >
              <ChevronRightIcon
                size={20}
                strokeWidth={1.8}
                className="rtl:rotate-180"
              />
            </Button>
          </div>
          <Calendar
            withHeader={false}
            month={month}
            onMonthChange={setMonth}
            today={today}
            value={toPickerDate(date)}
            onChange={changeDate}
          />
        </div>
        <div className="flex items-center gap-4">
          <div className="w-[55px] text-[15px] font-semibold">
            {t('time', 'Time')}
          </div>
          <TimeFields
            date={date}
            onChange={changeTime}
            fieldClassName="h-[52px] w-[74px]"
          />
        </div>
      </div>
    );
  }

  return (
    <>
      <Calendar
        month={month}
        onMonthChange={setMonth}
        today={today}
        value={toPickerDate(date)}
        onChange={changeDate}
      />
      <Separator className="my-3" />
      <div className="flex items-center gap-2">
        <div className="w-12 text-sm font-medium">{t('time', 'Time')}</div>
        <TimeFields date={date} onChange={changeTime} />
      </div>
    </>
  );
};

export const DatePicker: FC<{
  date: dayjs.Dayjs;
  onChange: (day: dayjs.Dayjs) => void;
  // opens a picker somewhere else instead of the popover
  onOpen?: () => void;
}> = (props) => {
  const { date, onChange, onOpen } = props;
  const t = useT();

  const label = (
    <>
      <CalendarIcon />
      <span className="mobile:hidden">
        {date.format(isUSCitizen() ? 'MM/DD/YYYY hh:mm A' : 'DD/MM/YYYY HH:mm')}
      </span>
      <span className="hidden truncate mobile:block">
        {date.format(isUSCitizen() ? 'MMM D, h:mm A' : 'D MMM, HH:mm')}
      </span>
      <DropdownArrowIcon className="text-muted-foreground" />
    </>
  );

  const triggerClassName = cn(
    buttonVariants({ variant: 'outline', size: 'lg' }),
    'ms-[7px] min-w-0 flex-1 tabular-nums data-[popup-open]:bg-accent mobile:ms-0 mobile:h-[34px] mobile:px-3 mobile:text-[13px]'
  );

  if (onOpen) {
    return (
      <button type="button" className={triggerClassName} onClick={onOpen}>
        {label}
      </button>
    );
  }

  return (
    <Popover>
      <PopoverTrigger className={triggerClassName}>{label}</PopoverTrigger>
      <PopoverContent side="top" sideOffset={8} className="w-[304px] p-3">
        <DatePickerPanel date={date} onChange={onChange} />
        <div className="flex justify-end pt-3">
          <PopoverClose className={buttonVariants({ size: 'sm' })}>
            {t('close', 'Close')}
          </PopoverClose>
        </div>
      </PopoverContent>
    </Popover>
  );
};
