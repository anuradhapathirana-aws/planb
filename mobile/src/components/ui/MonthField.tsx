import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Calendar } from '@/components/icons';
import { useTranslation } from 'react-i18next';

import { colors } from '@shared/theme/tokens';
import { cn } from '@/lib/cn';
import { useLocale } from '@/lib/useLanguage';
import { Button } from './Button';
import { PICKER_ITEM_HEIGHT, PICKER_VISIBLE_ITEMS, PickerColumn } from './PickerColumn';
import { Sheet } from './Sheet';
import { Text } from './Text';

export interface MonthFieldProps {
  label: string;
  placeholder: string;
  /** `YYYY-MM`, or '' when unset. */
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  error?: string;
  /** Years to offer after this one — an expected graduation is in the future. */
  yearsAhead?: number;
}

const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;
const EARLIEST_YEAR = 1960;

function range(from: number, to: number): number[] {
  return Array.from({ length: to - from + 1 }, (_, index) => from + index);
}

/**
 * A month and a year — a job's or a course's dates on a CV. The app's answer to
 * the website's `<input type="month">`, built like `DateField` from our own
 * columns rather than an OS picker. Optional, so the sheet can clear it too.
 */
export function MonthField({
  label,
  placeholder,
  value,
  onChange,
  onBlur,
  error,
  yearsAhead = 6,
}: MonthFieldProps) {
  const { t } = useTranslation();
  const locale = useLocale();
  const [open, setOpen] = useState(false);

  const match = MONTH.exec(value);
  const now = new Date();
  const [draft, setDraft] = useState({ year: now.getFullYear(), month: now.getMonth() });

  // Newest first: a student is far likelier to want last year than 1961.
  const years = useMemo(
    () => range(EARLIEST_YEAR, new Date().getFullYear() + yearsAhead).reverse(),
    [yearsAhead],
  );

  const monthNames = useMemo(
    () =>
      range(0, 11).map((month) =>
        new Date(2000, month, 1).toLocaleDateString(locale, { month: 'short' }),
      ),
    [locale],
  );

  const shown = match ? `${monthNames[Number(match[2]) - 1]} ${match[1]}` : null;

  function openSheet() {
    setDraft(
      match
        ? { year: Number(match[1]), month: Number(match[2]) - 1 }
        : { year: now.getFullYear(), month: now.getMonth() },
    );
    setOpen(true);
  }

  /** Closing the sheet is when the field is "left", which is when RHF validates. */
  function close(next?: string) {
    if (next !== undefined) onChange(next);
    setOpen(false);
    onBlur?.();
  }

  return (
    <View className="flex-1">
      <Text variant="label" className="mb-1.5 text-foreground">
        {label}
      </Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}. ${shown ?? placeholder}`}
        onPress={openSheet}
        className={cn(
          'min-h-[52px] w-full flex-row items-center gap-2 rounded-lg border bg-card px-3 py-3 active:bg-muted',
          error ? 'border-destructive' : 'border-border',
        )}
      >
        <Calendar size={16} color={error ? colors.destructive : colors['muted-foreground']} />
        <Text
          numberOfLines={1}
          className={cn('flex-1', shown ? 'text-foreground' : 'text-muted-foreground')}
        >
          {shown ?? placeholder}
        </Text>
      </Pressable>

      {error ? (
        <Text className="mt-1.5 text-[13px] leading-5 text-destructive">{error}</Text>
      ) : null}

      <Sheet visible={open} title={label} onClose={() => close()} scroll={false}>
        <View
          className="flex-row gap-2"
          style={{ height: PICKER_ITEM_HEIGHT * PICKER_VISIBLE_ITEMS }}
        >
          <PickerColumn
            label={t('profile.month')}
            flex={2}
            items={monthNames.map((name, month) => ({
              key: month,
              text: name,
              selected: month === draft.month,
              disabled: false,
            }))}
            onSelect={(month) => setDraft({ ...draft, month })}
          />

          <PickerColumn
            label={t('profile.year')}
            items={years.map((year) => ({
              key: year,
              text: String(year),
              selected: year === draft.year,
              disabled: false,
            }))}
            onSelect={(year) => setDraft({ ...draft, year })}
          />
        </View>

        <View className="mt-4 flex-row gap-2">
          {value !== '' ? (
            <Button
              label={t('cv.clearDate')}
              variant="outline"
              size="lg"
              className="flex-1"
              onPress={() => close('')}
            />
          ) : null}
          <Button
            label={t('common.done')}
            size="lg"
            className="flex-1"
            onPress={() => close(`${draft.year}-${String(draft.month + 1).padStart(2, '0')}`)}
          />
        </View>

        <View className="h-2" />
      </Sheet>
    </View>
  );
}
