import { Controller, useFormContext, type FieldPath } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import type { StudentCvValues } from '@shared/schemas/cv';
import { Input, type InputProps } from '@/components/ui/Input';
import { MonthField } from '@/components/ui/MonthField';

type CvPath = FieldPath<StudentCvValues>;

/**
 * A text input bound to one string in the CV form. Errors come from the shared
 * Zod schema — the same rules the website checks — and show once the field is
 * left (`mode: 'onBlur'`), never while typing.
 */
export function CvTextField({
  name,
  ...props
}: { name: CvPath } & Omit<InputProps, 'value' | 'onChangeText' | 'onBlur' | 'error'>) {
  const { control } = useFormContext<StudentCvValues>();

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Input
          {...props}
          value={typeof field.value === 'string' ? field.value : ''}
          onChangeText={field.onChange}
          onBlur={field.onBlur}
          error={fieldState.error?.message}
        />
      )}
    />
  );
}

/** A `YYYY-MM` month, as a CV entry's start or end. */
export function CvMonthField({ name, label }: { name: CvPath; label: string }) {
  const { t } = useTranslation();
  const { control } = useFormContext<StudentCvValues>();

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <MonthField
          label={label}
          placeholder={t('cv.monthPlaceholder')}
          value={typeof field.value === 'string' ? field.value : ''}
          onChange={field.onChange}
          onBlur={field.onBlur}
          error={fieldState.error?.message}
        />
      )}
    />
  );
}
