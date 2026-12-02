import { ComponentProps, FC } from 'react';
import { cn } from '@gitroom/frontend/components/ui/utils';

export const Card: FC<ComponentProps<'div'>> = ({ className, ...props }) => (
  <div
    className={cn(
      'rounded-lg border border-border bg-card text-card-foreground',
      className
    )}
    {...props}
  />
);

export const CardHeader: FC<ComponentProps<'div'>> = ({
  className,
  ...props
}) => <div className={cn('flex flex-col gap-1.5 p-6', className)} {...props} />;

export const CardTitle: FC<ComponentProps<'div'>> = ({
  className,
  ...props
}) => <div className={cn('text-base font-semibold', className)} {...props} />;

export const CardDescription: FC<ComponentProps<'div'>> = ({
  className,
  ...props
}) => (
  <div className={cn('text-sm text-muted-foreground', className)} {...props} />
);

export const CardContent: FC<ComponentProps<'div'>> = ({
  className,
  ...props
}) => <div className={cn('px-6 pb-6', className)} {...props} />;

export const CardFooter: FC<ComponentProps<'div'>> = ({
  className,
  ...props
}) => (
  <div
    className={cn('flex items-center gap-2 px-6 pb-6', className)}
    {...props}
  />
);
