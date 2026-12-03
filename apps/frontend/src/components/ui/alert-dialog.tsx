import { FC } from 'react';
import { AlertDialog as BaseAlertDialog } from '@base-ui/react/alert-dialog';
import { cn } from '@gitroom/frontend/components/ui/utils';
import {
  dialogDescription,
  dialogOverlay,
  dialogPopup,
  dialogTitle,
} from '@gitroom/frontend/components/ui/dialog';

// the dialog look, on a root that a click outside never dismisses
export const AlertDialog = BaseAlertDialog.Root;
export const AlertDialogTrigger = BaseAlertDialog.Trigger;
export const AlertDialogPortal = BaseAlertDialog.Portal;
export const AlertDialogViewport = BaseAlertDialog.Viewport;
export const AlertDialogClose = BaseAlertDialog.Close;

export const AlertDialogOverlay: FC<BaseAlertDialog.Backdrop.Props> = ({
  className,
  ...props
}) => (
  <BaseAlertDialog.Backdrop
    className={cn(dialogOverlay, className)}
    {...props}
  />
);

export const AlertDialogPopup: FC<BaseAlertDialog.Popup.Props> = ({
  className,
  ...props
}) => (
  <BaseAlertDialog.Popup
    className={cn(dialogPopup, 'max-w-[420px]', className)}
    {...props}
  />
);

export const AlertDialogTitle: FC<BaseAlertDialog.Title.Props> = ({
  className,
  ...props
}) => (
  <BaseAlertDialog.Title className={cn(dialogTitle, className)} {...props} />
);

export const AlertDialogDescription: FC<BaseAlertDialog.Description.Props> = ({
  className,
  ...props
}) => (
  <BaseAlertDialog.Description
    className={cn(dialogDescription, className)}
    {...props}
  />
);
