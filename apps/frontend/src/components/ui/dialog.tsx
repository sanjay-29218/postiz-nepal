import { ComponentProps, FC } from 'react';
import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { cn } from '@gitroom/frontend/components/ui/utils';
import { Button } from '@gitroom/frontend/components/ui/button';
import { CloseIcon } from '@gitroom/frontend/components/ui/icons';

export const dialogOverlay =
  'fixed inset-0 bg-black/60 transition-opacity duration-150 motion-reduce:transition-none data-[starting-style]:opacity-0 data-[ending-style]:opacity-0';

export const dialogPopup =
  'relative flex w-full flex-col gap-4 rounded-xl border border-border bg-card p-6 text-card-foreground shadow-dialog outline-none transition-[opacity,transform] duration-150 motion-reduce:transition-none data-[starting-style]:scale-[0.98] data-[starting-style]:opacity-0 data-[ending-style]:scale-[0.98] data-[ending-style]:opacity-0 mobile:rounded-none mobile:p-4';

export const dialogTitle = 'text-lg font-semibold leading-[26px]';

export const dialogDescription = 'text-sm text-muted-foreground';

export const Dialog = BaseDialog.Root;
export const DialogTrigger = BaseDialog.Trigger;
export const DialogPortal = BaseDialog.Portal;
export const DialogClose = BaseDialog.Close;

export const DialogOverlay: FC<BaseDialog.Backdrop.Props> = ({
  className,
  ...props
}) => (
  <BaseDialog.Backdrop className={cn(dialogOverlay, className)} {...props} />
);

export const DialogViewport = BaseDialog.Viewport;

export const DialogPopup: FC<BaseDialog.Popup.Props> = ({
  className,
  ...props
}) => <BaseDialog.Popup className={cn(dialogPopup, className)} {...props} />;

export const DialogHeader: FC<ComponentProps<'div'>> = ({
  className,
  ...props
}) => (
  <div
    className={cn('flex flex-col gap-1.5 text-start', className)}
    {...props}
  />
);

export const DialogFooter: FC<ComponentProps<'div'>> = ({
  className,
  ...props
}) => (
  <div
    className={cn(
      'flex justify-end gap-2 pt-2 mobile:flex-col-reverse mobile:[&>button]:w-full',
      className
    )}
    {...props}
  />
);

export const DialogTitle: FC<BaseDialog.Title.Props> = ({
  className,
  ...props
}) => <BaseDialog.Title className={cn(dialogTitle, className)} {...props} />;

export const DialogDescription: FC<BaseDialog.Description.Props> = ({
  className,
  ...props
}) => (
  <BaseDialog.Description
    className={cn(dialogDescription, className)}
    {...props}
  />
);

// the X in the corner, top-left in RTL
export const DialogCloseButton: FC<ComponentProps<'button'>> = ({
  className,
  ...props
}) => (
  <Button
    variant="ghost"
    size="icon-sm"
    className={cn(
      'absolute end-4 top-4 text-muted-foreground hover:text-foreground mobile:end-3 mobile:top-3',
      className
    )}
    {...props}
  >
    <CloseIcon />
  </Button>
);
