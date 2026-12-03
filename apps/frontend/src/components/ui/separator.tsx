import { FC } from 'react';
import { Separator as BaseSeparator } from '@base-ui/react/separator';
import { cn } from '@gitroom/frontend/components/ui/utils';

export const Separator: FC<BaseSeparator.Props> = ({
  className,
  orientation = 'horizontal',
  ...props
}) => (
  <BaseSeparator
    orientation={orientation}
    className={cn(
      'shrink-0 bg-border',
      orientation === 'horizontal' ? 'h-px w-full' : 'h-full w-px',
      className
    )}
    {...props}
  />
);
