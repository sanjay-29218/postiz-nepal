'use client';

import React, { FC, useCallback, useMemo, useState } from 'react';
import clsx from 'clsx';
import { uniqBy } from 'lodash';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@gitroom/frontend/components/ui/dropdown-menu';
import { buttonVariants } from '@gitroom/frontend/components/ui/button';
import { cn } from '@gitroom/frontend/components/ui/utils';
import { useCalendar } from '@gitroom/frontend/components/launches/calendar.context';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import { FilterIcon } from '@gitroom/frontend/components/ui/icons';
import { Check } from '@gitroom/frontend/components/launches/tags.component';
import { IntegrationListRow } from '@gitroom/frontend/components/new-launch/picks.socials.component';
import { WithTooltip } from '@gitroom/frontend/components/ui/tooltip';

export const SelectChannels: FC<{
  list?: boolean;
}> = ({ list }) => {
  const { integrations, customer, selectedChannels, setSelectedChannels } =
    useCalendar();
  const t = useT();
  const [open, setOpen] = useState(false);

  const channels = useMemo(
    () => integrations.filter((i) => !customer || i.customer?.id === customer),
    [integrations, customer]
  );

  const selectedIds = selectedChannels ?? channels.map((c) => c.id);
  const allSelected = channels.every((c) => selectedIds.includes(c.id));

  const toggleAll = useCallback(() => {
    setSelectedChannels(allSelected ? [] : null);
  }, [allSelected]);

  const toggle = useCallback(
    (id: string) => () => {
      const next = selectedIds.includes(id)
        ? selectedIds.filter((s) => s !== id)
        : [...selectedIds, id];
      setSelectedChannels(next.length === channels.length ? null : next);
    },
    [selectedIds, channels]
  );

  if (channels.length <= 1) {
    return null;
  }

  if (list) {
    // the customers are listed above the channels when there are any
    const hasCustomers =
      uniqBy(integrations, (i) => i?.customer?.id).length > 1;
    return (
      <div className="flex flex-col gap-[4px]">
        {hasCustomers && (
          <div className="text-[14px] font-[600] text-muted-foreground">
            {t('channels', 'Channels')}
          </div>
        )}
        <div
          onClick={toggleAll}
          className="flex items-center gap-[12px] py-[8px] cursor-pointer select-none"
        >
          <div className="flex-1 text-[14px] font-[600]">
            {t('select_all', 'Select all')}
          </div>
          <Check onChange={() => {}} value={allSelected} />
        </div>
        {channels.map((p) => (
          <IntegrationListRow
            key={p.id}
            integration={p}
            selected={selectedIds.includes(p.id)}
            onClick={toggle(p.id)}
          />
        ))}
      </div>
    );
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <WithTooltip content={t('select_channels_tooltip', 'Select Channels')}>
        <DropdownMenuTrigger
          className={cn(
            buttonVariants({ variant: 'outline', size: 'icon' }),
            'relative h-[42px] w-[42px]',
            (open || !allSelected) && 'border-ring'
          )}
        >
          <FilterIcon />
          {!allSelected && (
            <span className="absolute -top-0.5 -end-0.5 size-2 rounded-full bg-primary ring-2 ring-card" />
          )}
        </DropdownMenuTrigger>
      </WithTooltip>
      <DropdownMenuContent className="min-w-[250px] max-h-[320px]">
        <DropdownMenuCheckboxItem
          checked={allSelected}
          onCheckedChange={toggleAll}
          className="font-medium"
        >
          {t('select_all', 'Select all')}
        </DropdownMenuCheckboxItem>
        <DropdownMenuSeparator />
        {channels.map((p) => (
          <DropdownMenuCheckboxItem
            key={p.id}
            checked={selectedIds.includes(p.id)}
            onCheckedChange={toggle(p.id)}
          >
            <img
              className="size-5 rounded-full"
              src={p.picture || '/no-picture.jpg'}
              alt=""
            />
            <span className="truncate">{p.name}</span>
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
