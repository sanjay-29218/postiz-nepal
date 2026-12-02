import { ComponentProps, FC } from 'react';
import { Popover as BasePopover } from '@base-ui/react/popover';
import { cn, popupSurface } from '@gitroom/frontend/components/ui/utils';

export const Popover = BasePopover.Root;
export const PopoverTrigger = BasePopover.Trigger;
export const PopoverClose = BasePopover.Close;

export const PopoverContent: FC<
  BasePopover.Popup.Props &
    Pick<
      BasePopover.Positioner.Props,
      'side' | 'align' | 'sideOffset' | 'alignOffset'
    >
> = ({
  className,
  side = 'bottom',
  align = 'center',
  sideOffset = 6,
  alignOffset = 0,
  ...props
}) => (
  <BasePopover.Portal>
    <BasePopover.Positioner
      className="z-[1000]"
      side={side}
      align={align}
      sideOffset={sideOffset}
      alignOffset={alignOffset}
    >
      <BasePopover.Popup
        className={cn(popupSurface, 'w-72 p-4', className)}
        {...props}
      />
    </BasePopover.Positioner>
  </BasePopover.Portal>
);

export const PopoverTitle: FC<BasePopover.Title.Props> = ({
  className,
  ...props
}) => (
  <BasePopover.Title
    className={cn('text-sm font-semibold', className)}
    {...props}
  />
);

export const PopoverDescription: FC<BasePopover.Description.Props> = ({
  className,
  ...props
}) => (
  <BasePopover.Description
    className={cn('text-[13px] text-muted-foreground', className)}
    {...props}
  />
);

export const PopoverHeader: FC<ComponentProps<'div'>> = ({
  className,
  ...props
}) => <div className={cn('flex flex-col gap-1', className)} {...props} />;
