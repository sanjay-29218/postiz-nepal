'use client';

import { FC, useMemo, useState } from 'react';
import { Select } from '@gitroom/react/form/select';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@gitroom/frontend/components/ui/dropdown-menu';
import { buttonVariants } from '@gitroom/frontend/components/ui/button';
import { cn } from '@gitroom/frontend/components/ui/utils';
import { isUSCitizen } from '@gitroom/frontend/components/launches/helpers/isuscitizen.utils';
import clsx from 'clsx';
import {
  RepeatIcon,
  DropdownArrowIcon,
} from '@gitroom/frontend/components/ui/icons';
const getList = (t: (key: string, fallback: string) => string) => [
  {
    value: 1,
    label: t('day', 'Day'),
  },
  {
    value: 2,
    label: t('two_days', 'Two Days'),
  },
  {
    value: 3,
    label: t('three_days', 'Three Days'),
  },
  {
    value: 4,
    label: t('four_days', 'Four Days'),
  },
  {
    value: 5,
    label: t('five_days', 'Five Days'),
  },
  {
    value: 6,
    label: t('six_days', 'Six Days'),
  },
  {
    value: 7,
    label: t('week', 'Week'),
  },
  {
    value: 14,
    label: t('two_weeks', 'Two Weeks'),
  },
  {
    value: 30,
    label: t('month', 'Month'),
  },
  {
    value: null,
    label: t('cancel', 'Cancel'),
  },
];
export const RepeatComponent: FC<{
  repeat: number | null;
  onChange: (newVal: number) => void;
  list?: boolean;
}> = (props) => {
  const { repeat } = props;
  const t = useT();
  const list = getList(t);
  const [isOpen, setIsOpen] = useState(false);

  const everyLabel = useMemo(() => {
    if (!repeat) {
      return '';
    }
    return list.find((p) => p.value === repeat)?.label;
  }, [repeat, list]);

  if (props.list) {
    // the radio list starts with "do not repeat", the dropdown ends with cancel
    const options = [
      ...list.filter((p) => !p.value),
      ...list.filter((p) => p.value),
    ];
    return (
      <div className="flex flex-col gap-[8px]">
        {options.map((p) => {
          const selected = p.value ? repeat === p.value : !repeat;
          return (
            <div
              onClick={() => props.onChange(Number(p.value))}
              key={p.label}
              className="min-h-[48px] px-[12px] flex items-center justify-between gap-[12px] cursor-pointer select-none"
            >
              <div className="text-[14px] font-[400]">
                {p.value ? p.label : t('do_not_repeat', 'Do Not Repeat')}
              </div>
              <div
                className={clsx(
                  'w-[24px] h-[24px] rounded-full border-[1.5px] flex justify-center items-center',
                  selected ? 'border-primary' : 'border-foreground/20'
                )}
              >
                {selected && (
                  <div className="w-[12px] h-[12px] rounded-full bg-primary" />
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger
        className={cn(
          buttonVariants({ variant: 'outline', size: 'lg' }),
          'h-[44px] px-4 text-[15px] font-semibold data-[popup-open]:border-ring data-[popup-open]:bg-accent'
        )}
      >
        <RepeatIcon />
        {repeat
          ? `${t('repeat_post_every_label', 'Repeat Post Every')} ${everyLabel}`
          : t('repeat_post_every', 'Repeat Post Every...')}
        <DropdownArrowIcon rotated={isOpen} />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" className="w-[240px]">
        {list.map((p) => (
          <DropdownMenuItem
            onClick={() => props.onChange(Number(p.value))}
            key={p.label}
          >
            {p.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
