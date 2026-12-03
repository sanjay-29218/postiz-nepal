import {
  FC,
  ReactElement,
  ReactNode,
  useCallback,
  useRef,
  useState,
} from 'react';
import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip';
import { cn } from '@gitroom/frontend/components/ui/utils';

export const TooltipProvider = BaseTooltip.Provider;
export const Tooltip = BaseTooltip.Root;
export const TooltipTrigger = BaseTooltip.Trigger;

export const TooltipContent: FC<
  BaseTooltip.Popup.Props &
    Pick<BaseTooltip.Positioner.Props, 'side' | 'align' | 'sideOffset'>
> = ({
  className,
  side = 'top',
  align = 'center',
  sideOffset = 6,
  ...props
}) => (
  <BaseTooltip.Portal>
    <BaseTooltip.Positioner
      className="z-[1000]"
      side={side}
      align={align}
      sideOffset={sideOffset}
    >
      <BaseTooltip.Popup
        className={cn(
          'max-w-[280px] whitespace-pre-line rounded-md bg-foreground px-2.5 py-1.5 text-xs text-background shadow-popover transition-opacity duration-150 motion-reduce:transition-none data-[starting-style]:opacity-0 data-[ending-style]:opacity-0',
          className
        )}
        {...props}
      />
    </BaseTooltip.Positioner>
  </BaseTooltip.Portal>
);

// shows `content` on hover and focus of its only child, the child element is
// the trigger itself (refs are merged), so no wrapper element is added.
// openOnTap also opens it on a click or a tap, for touch screens, when the
// tooltip is the only way to read its text; a press outside or Escape closes it
export const WithTooltip: FC<{
  content?: ReactNode;
  side?: BaseTooltip.Positioner.Props['side'];
  className?: string;
  openOnTap?: boolean;
  children: ReactElement;
}> = ({ content, side, className, openOnTap, children }) => {
  const [open, setOpen] = useState(false);
  // opened by a click or a tap, then only a press outside or Escape closes it:
  // a touch also ends with a pointer leave and a focus change
  const openedByTap = useRef(false);

  const onOpenChange = useCallback(
    (next: boolean, details: BaseTooltip.Root.ChangeEventDetails) => {
      if (
        openOnTap &&
        !next &&
        (details.reason === 'trigger-press' ||
          (openedByTap.current &&
            details.reason !== 'outside-press' &&
            details.reason !== 'escape-key'))
      ) {
        details.cancel();
        return;
      }
      if (!next) {
        openedByTap.current = false;
      }
      setOpen(next);
    },
    [openOnTap]
  );

  const openByTap = useCallback(() => {
    openedByTap.current = true;
    setOpen(true);
  }, []);

  if (!content) {
    return children;
  }

  return (
    <Tooltip open={open} onOpenChange={onOpenChange}>
      <TooltipTrigger
        delay={300}
        closeDelay={0}
        render={children}
        {...(openOnTap ? { onClick: openByTap } : {})}
      />
      <TooltipContent side={side} className={className}>
        {content}
      </TooltipContent>
    </Tooltip>
  );
};
