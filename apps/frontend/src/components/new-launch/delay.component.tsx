'use client';

import React, { FC, useCallback, useEffect, useState } from 'react';
import {
  DelayIcon,
  DropdownArrowIcon,
} from '@gitroom/frontend/components/ui/icons';
import clsx from 'clsx';
import { useLaunchStore } from '@gitroom/frontend/components/new-launch/store';
import { useShallow } from 'zustand/react/shallow';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@gitroom/frontend/components/ui/popover';
import { cn, focusRing } from '@gitroom/frontend/components/ui/utils';
import { buttonVariants } from '@gitroom/frontend/components/ui/button';
import { WithTooltip } from '@gitroom/frontend/components/ui/tooltip';

const delayOptions = [
  { value: 1, label: '1m' },
  { value: 2, label: '2m' },
  { value: 5, label: '5m' },
  { value: 10, label: '10m' },
  { value: 15, label: '15m' },
  { value: 30, label: '30m' },
  { value: 60, label: '1h' },
  { value: 120, label: '2h' },
];

export const DelayComponent: FC<{
  currentIndex: number;
  currentDelay: number;
}> = ({ currentIndex, currentDelay }) => {
  const t = useT();
  const [isOpen, setIsOpen] = useState(false);
  const [customValue, setCustomValue] = useState('');

  const isCustomDelay =
    currentDelay > 0 && !delayOptions.some((opt) => opt.value === currentDelay);

  useEffect(() => {
    if (isOpen && isCustomDelay) {
      setCustomValue(String(currentDelay));
    } else if (isOpen && !isCustomDelay) {
      setCustomValue('');
    }
  }, [isOpen, isCustomDelay, currentDelay]);

  const { current, setInternalDelay, setGlobalDelay } = useLaunchStore(
    useShallow((state) => ({
      current: state.current,
      setGlobalDelay: state.setGlobalDelay,
      setInternalDelay: state.setInternalDelay,
    }))
  );

  const setDelay = useCallback(
    (index: number) => (minutes: number) => {
      if (current !== 'global') {
        return setInternalDelay(current, index, minutes);
      }

      return setGlobalDelay(index, minutes);
    },
    [currentIndex, current]
  );

  const handleSelectDelay = useCallback(
    (minutes: number) => {
      setDelay(currentIndex)(minutes);
      setIsOpen(false);
    },
    [currentIndex, setDelay]
  );

  const getCurrentDelayLabel = () => {
    if (!currentDelay) return null;
    const option = delayOptions.find((opt) => opt.value === currentDelay);
    return option?.label || `${currentDelay} min`;
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <WithTooltip
        content={
          !currentDelay
            ? t('delay_comment', 'Delay comment')
            : `${t(
                'delay_comment_by',
                'Comment delayed by'
              )} ${getCurrentDelayLabel()}`
        }
      >
        <PopoverTrigger
          className={clsx(
            'cursor-pointer flex items-center gap-[4px] rounded-full',
            focusRing,
            currentDelay > 0 && 'bg-ai text-white'
          )}
        >
          <DelayIcon />
        </PopoverTrigger>
      </WithTooltip>
      <PopoverContent align="end" className="flex w-[200px] flex-col p-2">
        <div className="grid grid-cols-4 gap-[4px]">
          {delayOptions.map((option) => (
            <div
              onClick={() => handleSelectDelay(option.value)}
              key={option.value}
              className={clsx(
                'h-[32px] flex items-center justify-center rounded-[4px] cursor-pointer hover:bg-accent text-[13px] tabular-nums',
                currentDelay === option.value &&
                  'bg-primary text-primary-foreground hover:bg-primary'
              )}
            >
              {option.label}
            </div>
          ))}
        </div>
        <div className="border-t border-border mt-[8px] pt-[8px]">
          <div className="flex gap-[4px]">
            <input
              type="number"
              min="1"
              value={customValue}
              onChange={(e) => setCustomValue(e.target.value)}
              onClick={(e) => e.stopPropagation()}
              placeholder="Custom min"
              className={clsx(
                'flex-1 w-full h-[32px] px-[8px] rounded-md bg-card border text-[13px] outline-none focus:border-ring focus-visible:ring-2 focus-visible:ring-ring',
                isCustomDelay ? 'border-primary' : 'border-input'
              )}
            />
            <button
              onClick={(e) => {
                e.stopPropagation();
                const value = parseInt(customValue, 10);
                if (value > 0) {
                  handleSelectDelay(value);
                  setCustomValue('');
                }
              }}
              className={cn(
                buttonVariants({ size: 'sm' }),
                'h-[32px] px-[10px] text-[12px]'
              )}
            >
              Set
            </button>
          </div>
        </div>
        {currentDelay > 0 && (
          <button
            type="button"
            onClick={() => handleSelectDelay(0)}
            className={cn(
              buttonVariants({ variant: 'destructive-ghost', size: 'sm' }),
              'mt-[8px] w-full'
            )}
          >
            Remove delay
          </button>
        )}
      </PopoverContent>
    </Popover>
  );
};
