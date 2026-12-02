'use client';

import {
  DetailedHTMLProps,
  FC,
  InputHTMLAttributes,
  ReactNode,
  useEffect,
  useId,
  useMemo,
} from 'react';
import { clsx } from 'clsx';
import { useFormContext } from 'react-hook-form';
import { TranslatedLabel } from '../translation/translated-label';
import { cn } from '@gitroom/frontend/components/ui/utils';
import { Label } from '@gitroom/frontend/components/ui/label';

export const Input: FC<
  DetailedHTMLProps<InputHTMLAttributes<HTMLInputElement>, HTMLInputElement> & {
    removeError?: boolean;
    error?: any;
    disableForm?: boolean;
    customUpdate?: () => void;
    label: string;
    name: string;
    icon?: ReactNode;
    translationKey?: string;
    translationParams?: Record<string, string | number>;
  }
> = (props) => {
  const {
    label,
    icon,
    removeError,
    customUpdate,
    className,
    disableForm,
    error,
    translationKey,
    translationParams,
    ...rest
  } = props;
  const generatedId = useId();
  const id = rest.id || generatedId;
  const form = useFormContext();
  const err = useMemo(() => {
    if (error) return error;
    if (!form || !form.formState.errors[props?.name!]) return;
    return form?.formState?.errors?.[props?.name!]?.message! as string;
  }, [form?.formState?.errors?.[props?.name!]?.message, error]);
  const watch = customUpdate ? form?.watch(props.name) : null;
  useEffect(() => {
    if (customUpdate) {
      customUpdate();
    }
  }, [watch]);
  return (
    <div className="flex flex-col gap-2">
      {!!label && (
        <Label htmlFor={id}>
          <TranslatedLabel
            label={label}
            translationKey={translationKey}
            translationParams={translationParams}
          />
        </Label>
      )}
      <div
        className={cn(
          'flex h-9 items-center rounded-md border border-input bg-card text-foreground shadow-sm transition-[color,box-shadow,border-color] focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25 has-[:disabled]:opacity-50',
          !!err &&
            'border-destructive ring-2 ring-destructive/20 focus-within:border-destructive focus-within:ring-destructive/20',
          className
        )}
      >
        {icon && <div className="ps-3 text-muted-foreground">{icon}</div>}
        <input
          id={id}
          aria-invalid={!!err || undefined}
          className={clsx(
            'h-full min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed',
            icon ? 'ps-2 pe-3' : 'px-3'
          )}
          {...(disableForm ? {} : form.register(props.name))}
          {...rest}
        />
      </div>
      {!removeError && (
        <div className="min-h-[18px] text-[13px] leading-[18px] text-destructive">
          {err || <>&nbsp;</>}
        </div>
      )}
    </div>
  );
};
