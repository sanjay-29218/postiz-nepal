import { ComponentProps, FC } from 'react';
import { Menu } from '@base-ui/react/menu';
import { cn, popupSurface } from '@gitroom/frontend/components/ui/utils';
import {
  CheckmarkIcon,
  ChevronRightIcon,
} from '@gitroom/frontend/components/ui/icons';

const menuItem =
  'relative flex h-8 w-full cursor-default select-none items-center gap-2 rounded-md px-2 text-[13px] outline-none data-[highlighted]:bg-accent data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0';

// not modal, like the menus before: the page keeps scrolling and the first
// press outside both closes the menu and reaches what it lands on
export const DropdownMenu: FC<Menu.Root.Props> = ({
  modal = false,
  ...props
}) => <Menu.Root modal={modal} {...props} />;
export const DropdownMenuTrigger = Menu.Trigger;
export const DropdownMenuGroup = Menu.Group;
export const DropdownMenuSub = Menu.SubmenuRoot;

export const DropdownMenuContent: FC<
  Menu.Popup.Props &
    Pick<Menu.Positioner.Props, 'side' | 'align' | 'sideOffset' | 'alignOffset'>
> = ({
  className,
  side = 'bottom',
  align = 'start',
  sideOffset = 6,
  alignOffset = 0,
  ...props
}) => (
  <Menu.Portal>
    <Menu.Positioner
      className="z-[1000]"
      side={side}
      align={align}
      sideOffset={sideOffset}
      alignOffset={alignOffset}
    >
      <Menu.Popup
        className={cn(
          popupSurface,
          'max-h-[var(--available-height)] min-w-[180px] overflow-y-auto p-1',
          className
        )}
        {...props}
      />
    </Menu.Positioner>
  </Menu.Portal>
);

export const DropdownMenuItem: FC<
  Menu.Item.Props & { variant?: 'default' | 'destructive' }
> = ({ className, variant = 'default', ...props }) => (
  <Menu.Item
    className={cn(
      menuItem,
      variant === 'destructive' &&
        'text-destructive data-[highlighted]:bg-destructive/10',
      className
    )}
    {...props}
  />
);

export const DropdownMenuCheckboxItem: FC<Menu.CheckboxItem.Props> = ({
  className,
  children,
  ...props
}) => (
  <Menu.CheckboxItem className={cn(menuItem, className)} {...props}>
    <span className="flex size-4 items-center justify-center">
      <Menu.CheckboxItemIndicator>
        <CheckmarkIcon className="size-2.5 text-primary-text" />
      </Menu.CheckboxItemIndicator>
    </span>
    {children}
  </Menu.CheckboxItem>
);

export const DropdownMenuLabel: FC<ComponentProps<'div'>> = ({
  className,
  ...props
}) => (
  <div
    className={cn(
      'px-2 py-1.5 text-xs font-medium text-muted-foreground',
      className
    )}
    {...props}
  />
);

export const DropdownMenuSeparator: FC<ComponentProps<'div'>> = ({
  className,
  ...props
}) => (
  <div
    role="separator"
    className={cn('-mx-1 my-1 h-px bg-border', className)}
    {...props}
  />
);

export const DropdownMenuShortcut: FC<ComponentProps<'span'>> = ({
  className,
  ...props
}) => (
  <span
    className={cn('ms-auto text-xs text-muted-foreground', className)}
    {...props}
  />
);

export const DropdownMenuSubTrigger: FC<Menu.SubmenuTrigger.Props> = ({
  className,
  children,
  ...props
}) => (
  <Menu.SubmenuTrigger
    className={cn(menuItem, 'data-[popup-open]:bg-accent', className)}
    {...props}
  >
    {children}
    <ChevronRightIcon className="ms-auto size-4 rtl:rotate-180" />
  </Menu.SubmenuTrigger>
);
