import { FC } from 'react';
import { Toast } from '@base-ui/react/toast';
import { cn } from '@gitroom/frontend/components/ui/utils';
import { buttonVariants } from '@gitroom/frontend/components/ui/button';
import { CloseIcon } from '@gitroom/frontend/components/ui/icons';

export const ToastProvider = Toast.Provider;
export const ToastPortal = Toast.Portal;
export const createToastManager = Toast.createToastManager;
export const useToastManager = Toast.useToastManager;

// top center, nothing flips in RTL
export const ToastViewport: FC<Toast.Viewport.Props> = ({
  className,
  ...props
}) => (
  <Toast.Viewport
    className={cn(
      'fixed left-1/2 top-[32px] z-[1100] flex w-[360px] max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-col gap-2 outline-none',
      className
    )}
    {...props}
  />
);

export const ToastRoot: FC<Toast.Root.Props> = ({ className, ...props }) => (
  <Toast.Root
    swipeDirection="up"
    className={cn(
      'flex min-h-12 w-full items-center gap-3 rounded-lg border border-border bg-popover px-4 py-3 text-sm text-popover-foreground shadow-popover transition-[opacity,transform] duration-200 motion-reduce:transition-none data-[limited]:hidden data-[starting-style]:-translate-y-2 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0',
      className
    )}
    {...props}
  />
);

export const ToastDescription: FC<Toast.Description.Props> = ({
  className,
  ...props
}) => <Toast.Description className={cn('flex-1', className)} {...props} />;

export const ToastClose: FC<Toast.Close.Props> = ({ className, ...props }) => (
  <Toast.Close
    className={cn(
      buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
      'text-muted-foreground hover:text-foreground',
      className
    )}
    {...props}
  >
    <CloseIcon />
  </Toast.Close>
);
