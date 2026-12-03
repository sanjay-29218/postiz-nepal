'use client';

import React, { FC, ReactNode, useState } from 'react';
import clsx from 'clsx';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@gitroom/frontend/components/ui/popover';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import {
  ChevronLeftIcon,
  DropdownArrowIcon,
} from '@gitroom/frontend/components/ui/icons';

export interface MobileTopBarAction {
  label: string;
  variant: 'primary' | 'secondary' | 'tertiary';
  onClick: () => void;
}

const actionColors = {
  primary: 'bg-primary text-primary-foreground',
  secondary: 'bg-ai text-white',
  tertiary: 'bg-secondary text-secondary-foreground',
};

// the composer header on phones, a single action is triggered directly,
// more than one opens a menu
export const MobileTopBar: FC<{
  onBack: () => void;
  actions: MobileTopBarAction[];
  disabled: boolean;
  loading: boolean;
  children: ReactNode;
}> = ({ onBack, actions, disabled, loading, children }) => {
  const t = useT();
  const [open, setOpen] = useState(false);
  const single = actions.length === 1;
  const buttonClassName =
    'relative min-w-[92px] h-[34px] rounded-md flex justify-center items-center gap-[8px] text-[13px] font-[600] bg-primary text-primary-foreground disabled:bg-secondary disabled:text-muted-foreground disabled:cursor-not-allowed';
  const spinner = (
    <div className="absolute left-[50%] top-[50%] -translate-y-[50%] -translate-x-[50%]">
      <div className="animate-spin h-[20px] w-[20px] border-4 border-current border-t-transparent rounded-full" />
    </div>
  );

  return (
    <div className="hidden mobile:flex sticky top-0 z-[450] h-[60px] items-center gap-[8px] px-[16px] bg-card border-b border-border select-none">
      <div
        onClick={onBack}
        className="w-[24px] h-[24px] flex justify-center items-center cursor-pointer text-muted-foreground"
      >
        <ChevronLeftIcon strokeWidth={1.5} className="rtl:rotate-180" />
      </div>
      <div className="flex-1 min-w-0 flex">{children}</div>
      {single ? (
        <button
          type="button"
          disabled={disabled}
          onClick={() => actions[0].onClick()}
          className={clsx(buttonClassName, 'px-[16px]')}
        >
          {loading && spinner}
          <div className={clsx(loading && 'invisible')}>{actions[0].label}</div>
        </button>
      ) : (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger
            disabled={disabled}
            className={clsx(buttonClassName, 'ps-[24px] pe-[12px]')}
          >
            {loading && spinner}
            <div className={clsx(loading && 'invisible')}>
              {t('post', 'Post')}
            </div>
            <DropdownArrowIcon
              size={16}
              rotated={open}
              className={clsx(loading && 'invisible')}
            />
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="flex w-[228px] flex-col gap-[12px] p-[12px]"
          >
            {actions.map((action, index) => (
              <button
                key={index}
                onClick={() => {
                  setOpen(false);
                  action.onClick();
                }}
                className={clsx(
                  'h-[34px] rounded-md text-[13px] font-[600]',
                  actionColors[action.variant]
                )}
              >
                {action.label}
              </button>
            ))}
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
};
