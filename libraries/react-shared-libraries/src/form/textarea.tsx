'use client';

import {
  DetailedHTMLProps,
  FC,
  InputHTMLAttributes,
  useId,
  useMemo,
} from 'react';
import clsx from 'clsx';
import { useFormContext } from 'react-hook-form';
import { TranslatedLabel } from '../translation/translated-label';
import { Textarea as UiTextarea } from '@gitroom/frontend/components/ui/textarea';
import { Label } from '@gitroom/frontend/components/ui/label';
import { cn } from '@gitroom/frontend/components/ui/utils';

export const Textarea: FC<
  DetailedHTMLProps<
    InputHTMLAttributes<HTMLTextAreaElement>,
    HTMLTextAreaElement
  > & {
    error?: any;
    disableForm?: boolean;
    label: string;
    name: string;
    translationKey?: string;
    translationParams?: Record<string, string | number>;
  }
> = (props) => {
  const {
    label,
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
  return (
    <div
      className={clsx('flex flex-col gap-2', props.disabled && 'opacity-50')}
    >
      <Label htmlFor={id}>
        <TranslatedLabel
          label={label}
          translationKey={translationKey}
          translationParams={translationParams}
        />
      </Label>
      <UiTextarea
        id={id}
        aria-invalid={!!err || undefined}
        {...(disableForm ? {} : form.register(props.name))}
        className={cn('min-h-[150px]', className)}
        {...rest}
      />
      <div className="min-h-[18px] text-[13px] leading-[18px] text-destructive">
        {err || <>&nbsp;</>}
      </div>
    </div>
  );
};
