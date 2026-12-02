'use client';

import {
  DetailedHTMLProps,
  FC,
  forwardRef,
  SelectHTMLAttributes,
  useId,
  useMemo,
} from 'react';
import { clsx } from 'clsx';
import { useFormContext } from 'react-hook-form';
import { RegisterOptions } from 'react-hook-form';
import { TranslatedLabel } from '../translation/translated-label';
import { NativeSelect } from '@gitroom/frontend/components/ui/native-select';
import { Label } from '@gitroom/frontend/components/ui/label';

export const Select: FC<
  DetailedHTMLProps<
    SelectHTMLAttributes<HTMLSelectElement>,
    HTMLSelectElement
  > & {
    error?: any;
    extraForm?: RegisterOptions<any>;
    disableForm?: boolean;
    label: string;
    name: string;
    hideErrors?: boolean;
    translationKey?: string;
    translationParams?: Record<string, string | number>;
  }
> = forwardRef((props, ref) => {
  const {
    label,
    className,
    hideErrors,
    disableForm,
    error,
    extraForm,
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
  return (
    <div className={clsx('flex flex-col', label ? 'gap-2' : '')}>
      {!!label && (
        <Label htmlFor={id}>
          <TranslatedLabel
            label={label}
            translationKey={translationKey}
            translationParams={translationParams}
          />
        </Label>
      )}
      <NativeSelect
        id={id}
        ref={ref}
        aria-invalid={!!err || undefined}
        {...(disableForm ? {} : form.register(props.name, extraForm))}
        className={className}
        {...rest}
      />
      {!hideErrors && (
        <div className="min-h-[18px] text-[13px] leading-[18px] text-destructive">
          {err || <>&nbsp;</>}
        </div>
      )}
    </div>
  );
});
