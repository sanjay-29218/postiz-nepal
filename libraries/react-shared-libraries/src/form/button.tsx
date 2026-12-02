'use client';

import { ButtonHTMLAttributes, DetailedHTMLProps, FC } from 'react';
import { clsx } from 'clsx';
import {
  Button as UiButton,
  ButtonVariantProps,
} from '@gitroom/frontend/components/ui/button';

export const Button: FC<
  DetailedHTMLProps<
    ButtonHTMLAttributes<HTMLButtonElement>,
    HTMLButtonElement
  > & {
    secondary?: boolean;
    loading?: boolean;
    innerClassName?: string;
    variant?: ButtonVariantProps['variant'];
    size?: ButtonVariantProps['size'];
  }
> = ({
  children,
  loading,
  innerClassName,
  secondary,
  variant,
  size,
  disabled,
  ...props
}) => {
  return (
    <UiButton
      {...props}
      variant={variant || (secondary ? 'secondary' : 'default')}
      size={size}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={clsx('relative cursor-pointer', props.className)}
    >
      {loading && (
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
        </span>
      )}
      <span
        className={clsx(
          innerClassName,
          'flex flex-1 items-center justify-center gap-2',
          loading && 'invisible'
        )}
      >
        {children}
      </span>
    </UiButton>
  );
};
