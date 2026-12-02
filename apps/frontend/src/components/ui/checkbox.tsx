import { FC } from 'react';
import { Checkbox as BaseCheckbox } from '@base-ui/react/checkbox';
import { cn, focusRing } from '@gitroom/frontend/components/ui/utils';
import {
  CheckmarkIcon,
  MinusIcon,
} from '@gitroom/frontend/components/ui/icons';

export const Checkbox: FC<BaseCheckbox.Root.Props> = ({
  className,
  ...props
}) => (
  <BaseCheckbox.Root
    className={cn(
      'peer inline-flex size-4 shrink-0 items-center justify-center rounded-[4px] border border-input bg-card shadow-sm transition-colors hover:border-foreground/30 data-[checked]:border-primary data-[checked]:bg-primary data-[checked]:text-primary-foreground data-[indeterminate]:border-primary data-[indeterminate]:bg-primary data-[indeterminate]:text-primary-foreground aria-[invalid=true]:border-destructive data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50',
      focusRing,
      className
    )}
    {...props}
  >
    <BaseCheckbox.Indicator
      className="flex items-center justify-center text-current"
      render={(indicatorProps, state) => (
        <span {...indicatorProps}>
          {state.indeterminate ? (
            <MinusIcon className="size-3.5" />
          ) : (
            <CheckmarkIcon className="size-2.5" />
          )}
        </span>
      )}
    />
  </BaseCheckbox.Root>
);
