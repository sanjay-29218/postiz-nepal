import { FC, ReactElement, ReactNode } from 'react';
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
// the trigger itself (refs are merged), so no wrapper element is added
export const WithTooltip: FC<{
  content?: ReactNode;
  side?: BaseTooltip.Positioner.Props['side'];
  className?: string;
  children: ReactElement;
}> = ({ content, side, className, children }) => {
  if (!content) {
    return children;
  }

  return (
    <Tooltip>
      <TooltipTrigger delay={300} closeDelay={0} render={children} />
      <TooltipContent side={side} className={className}>
        {content}
      </TooltipContent>
    </Tooltip>
  );
};
