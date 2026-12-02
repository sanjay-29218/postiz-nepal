'use client';

import { uniqBy } from 'lodash';
import React, { FC, useCallback, useMemo, useRef, useState } from 'react';
import { Integrations } from '@gitroom/frontend/components/launches/calendar.context';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import clsx from 'clsx';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@gitroom/frontend/components/ui/dropdown-menu';
import { buttonVariants } from '@gitroom/frontend/components/ui/button';
import { cn } from '@gitroom/frontend/components/ui/utils';
import { useToaster } from '@gitroom/react/toaster/toaster';
import { useLaunchStore } from '@gitroom/frontend/components/new-launch/store';
import { useShallow } from 'zustand/react/shallow';
import {
  UserIcon,
  DropdownArrowIcon,
} from '@gitroom/frontend/components/ui/icons';
import { WithTooltip } from '@gitroom/frontend/components/ui/tooltip';

export const SelectCustomer: FC<{
  onChange: (value: string) => void;
  integrations: Integrations[];
  customer?: string;
  list?: boolean;
}> = (props) => {
  const { onChange, integrations, customer: currentCustomer, list } = props;
  const { setCurrent } = useLaunchStore(
    useShallow((state) => ({
      setCurrent: state.setCurrent,
    }))
  );
  const toaster = useToaster();
  const t = useT();
  const [customer, setCustomer] = useState(currentCustomer || '');
  const [open, setOpen] = useState(false);

  const totalCustomers = useMemo(() => {
    return uniqBy(integrations, (i) => i?.customer?.id).length;
  }, [integrations]);

  const selectCustomer = useCallback(
    (id: string) => () => {
      toaster.show(
        t('customer_socials_selected', 'Customer socials selected'),
        'success'
      );
      setCustomer(id);
      onChange(id);
      setOpen(false);
      setCurrent('global');
    },
    [onChange]
  );

  if (totalCustomers <= 1) {
    return null;
  }

  const customers = uniqBy(integrations, (u) => u?.customer?.name).filter(
    (f) => f.customer?.name
  );

  if (list) {
    return (
      <div className="flex flex-col gap-[8px] pb-[16px]">
        <div className="text-[14px] font-[600] text-muted-foreground">
          {t('customers', 'Customers')}
        </div>
        {customers.map((p) => {
          const selected = customer === p.customer?.id;
          return (
            <div
              onClick={selectCustomer(p.customer?.id)}
              key={p.customer?.id}
              className="min-h-[48px] flex items-center justify-between gap-[12px] cursor-pointer select-none"
            >
              <div className="text-[14px] font-[600] truncate">
                {p.customer?.name}
              </div>
              <div
                className={clsx(
                  'w-[24px] h-[24px] min-w-[24px] rounded-full border-[1.5px] flex justify-center items-center',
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
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <WithTooltip content={t('select_customer_tooltip', 'Select Customer')}>
        <DropdownMenuTrigger
          className={cn(
            buttonVariants({ variant: 'outline' }),
            'h-[42px] gap-2 ps-4 pe-3 data-[popup-open]:border-ring'
          )}
        >
          <UserIcon />
          <DropdownArrowIcon rotated={open} />
        </DropdownMenuTrigger>
      </WithTooltip>
      <DropdownMenuContent className="min-w-[250px] max-h-[320px]">
        <DropdownMenuLabel>{t('customers', 'Customers')}</DropdownMenuLabel>
        {customers.map((p) => (
          <DropdownMenuItem
            onClick={selectCustomer(p.customer?.id)}
            key={p.customer?.id}
          >
            <span className="truncate">{p.customer?.name}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
