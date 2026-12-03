import { ComponentProps, FC } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn, focusRing } from '@gitroom/frontend/components/ui/utils';

export const buttonVariants = cva(
  cn(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
    focusRing
  ),
  {
    variants: {
      variant: {
        default:
          'bg-primary text-primary-foreground hover:bg-primary/90 active:bg-primary/85',
        secondary:
          'bg-secondary text-secondary-foreground hover:bg-foreground/10 active:bg-foreground/15',
        outline:
          'border border-input bg-card text-foreground shadow-sm hover:bg-accent active:bg-foreground/10',
        ghost: 'text-foreground hover:bg-accent active:bg-foreground/10',
        destructive:
          'bg-destructive text-destructive-foreground hover:bg-destructive/90 active:bg-destructive/85',
        'destructive-ghost':
          'text-destructive hover:bg-destructive/10 active:bg-destructive/15',
        link: 'text-primary-text underline-offset-4 hover:underline',
      },
      size: {
        sm: 'h-8 gap-1.5 px-3 text-[13px]',
        default: 'h-9 px-4',
        lg: 'h-10 px-5',
        icon: 'size-9',
        'icon-sm': 'size-8',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export type ButtonVariantProps = VariantProps<typeof buttonVariants>;

export const Button: FC<ComponentProps<'button'> & ButtonVariantProps> = ({
  className,
  variant,
  size,
  type = 'button',
  ...props
}) => (
  <button
    type={type}
    className={cn(buttonVariants({ variant, size }), className)}
    {...props}
  />
);
