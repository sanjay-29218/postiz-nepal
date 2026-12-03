import { ComponentProps, FC } from 'react';
import { cn, fieldControl } from '@gitroom/frontend/components/ui/utils';
import { DropdownArrowIcon } from '@gitroom/frontend/components/ui/icons';

// a styled native <select>, phones keep their own picker
export const NativeSelect: FC<
  ComponentProps<'select'> & { wrapperClassName?: string }
> = ({ className, wrapperClassName, ...props }) => (
  <div className={cn('relative w-full', wrapperClassName)}>
    <select
      className={cn(
        'flex h-9 cursor-pointer appearance-none ps-3 pe-9 py-1 [&>option]:bg-popover [&>option]:text-popover-foreground',
        fieldControl,
        className
      )}
      {...props}
    />
    <DropdownArrowIcon
      aria-hidden="true"
      className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
    />
  </div>
);
