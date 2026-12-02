import { ComponentProps, FC } from 'react';
import { cn } from '@gitroom/frontend/components/ui/utils';

export const Skeleton: FC<ComponentProps<'div'>> = ({
  className,
  ...props
}) => (
  <div
    className={cn('animate-pulse rounded-md bg-foreground/10', className)}
    {...props}
  />
);
