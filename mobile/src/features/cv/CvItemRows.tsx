import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Controller, useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Trash2, type LucideIcon } from '@/components/icons';
import { CV_LIMITS, cvDateRange, type StudentCvValues } from '@shared/schemas/cv';
import { CV_LANGUAGE_LEVELS, type CvLanguageLevel, type CvSectionType } from '@shared/types/cv';
import { colors } from '@shared/theme/tokens';
import { Checkbox } from '@/components/ui/Checkbox';
import { SegmentedToggle } from '@/components/ui/SegmentedToggle';
import { Text } from '@/components/ui/Text';
import { cn } from '@/lib/cn';
import { CvMonthField, CvTextField } from './CvFields';
import { useCvCollapse } from './cvCollapse';

/** Position and the row operations a section hands each of its rows. */
export interface CvRowProps {
  sectionIndex: number;
  index: number;
  count: number;
  type: CvSectionType;
  onMove: (from: number, to: number) => void;
  onRemove: (index: number) => void;
}

/** What the title and organisation inputs are called in each kind of section. */
const ENTRY_LABELS: Record<string, { title: string; organisation: string }> = {
  experience: { title: 'jobTitle', organisation: 'employer' },
  education: { title: 'course', organisation: 'school' },
  qualifications: { title: 'qualification', organisation: 'issuer' },
  custom: { title: 'itemTitle', organisation: 'itemSubtitle' },
};

/**
 * A dated row — a job, a school, a certificate, a line of a custom section —
 * as a collapsible card. Folded, it shows what it is and when, which is enough
 * to reorder a long list without opening every card.
 */
export function CvEntryRow(props: CvRowProps) {
  const { t } = useTranslation();
  const { sectionIndex: s, index: i, type } = props;
  const { control, formState, setValue } = useFormContext<StudentCvValues>();
  const path = `sections.${s}.items.${i}` as const;
  const item = useWatch({ control, name: path });

  // For the one render between a removal and this row unmounting.
  if (!item) return null;

  const labels = ENTRY_LABELS[type] ?? (ENTRY_LABELS.custom as { title: string; organisation: string });
  const dates = cvDateRange(item.start, item.end, item.is_current);

  return (
    <RowCard
      {...props}
      itemKey={item.client_key}
      summary={item.title || t('cv.untitled')}
      meta={[item.organisation, dates].filter(Boolean).join(' · ')}
      hasError={Boolean(formState.errors.sections?.[s]?.items?.[i])}
    >
      <CvTextField
        name={`${path}.title`}
        label={t(`cv.field.${labels.title}`)}
        placeholder={t(`cv.field.${labels.title}Placeholder`)}
        required
        autoCapitalize="sentences"
      />

      <CvTextField
        name={`${path}.organisation`}
        label={t(`cv.field.${labels.organisation}`)}
        placeholder={t(`cv.field.${labels.organisation}Placeholder`)}
        autoCapitalize="words"
      />

      {type !== 'custom' ? (
        <CvTextField
          name={`${path}.location`}
          label={t('cv.field.location')}
          placeholder={t('cv.field.locationPlaceholder')}
          autoCapitalize="words"
        />
      ) : null}

      <View className="flex-row gap-3">
        <CvMonthField name={`${path}.start`} label={t('cv.field.start')} />

        {item.is_current ? (
          <View className="flex-1">
            <Text variant="label" className="mb-1.5 text-foreground">
              {t('cv.field.end')}
            </Text>
            <View className="min-h-[52px] justify-center rounded-lg border border-border bg-muted px-3 py-3">
              <Text className="text-muted-foreground">{t('cv.field.present')}</Text>
            </View>
          </View>
        ) : (
          <CvMonthField name={`${path}.end`} label={t('cv.field.end')} />
        )}
      </View>

      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: item.is_current }}
        accessibilityLabel={t('cv.field.current')}
        onPress={() =>
          setValue(`${path}.is_current`, !item.is_current, { shouldDirty: true, shouldValidate: true })
        }
        className="-my-1 flex-row items-center gap-1"
      >
        <Checkbox
          checked={item.is_current}
          accessibilityLabel={t('cv.field.current')}
          onChange={(checked) =>
            setValue(`${path}.is_current`, checked, { shouldDirty: true, shouldValidate: true })
          }
        />
        <Text>{t('cv.field.current')}</Text>
      </Pressable>

      <CvTextField
        name={`${path}.details`}
        label={t('cv.field.details')}
        placeholder={t('cv.field.detailsPlaceholder')}
        hint={t('cv.field.detailsHint')}
        multiline
        maxLength={CV_LIMITS.details}
      />
    </RowCard>
  );
}

/** A referee, as a collapsible card like an entry row. */
export function CvReferenceRow(props: CvRowProps) {
  const { t } = useTranslation();
  const { sectionIndex: s, index: i } = props;
  const { control, formState } = useFormContext<StudentCvValues>();
  const path = `sections.${s}.items.${i}` as const;
  const item = useWatch({ control, name: path });

  if (!item) return null;

  return (
    <RowCard
      {...props}
      itemKey={item.client_key}
      summary={item.name || t('cv.untitled')}
      meta={[item.position, item.organisation].filter(Boolean).join(' · ')}
      hasError={Boolean(formState.errors.sections?.[s]?.items?.[i])}
    >
      <CvTextField
        name={`${path}.name`}
        label={t('cv.field.refName')}
        placeholder={t('cv.field.refNamePlaceholder')}
        required
        autoCapitalize="words"
      />
      <CvTextField
        name={`${path}.position`}
        label={t('cv.field.refPosition')}
        placeholder={t('cv.field.refPositionPlaceholder')}
      />
      <CvTextField
        name={`${path}.organisation`}
        label={t('cv.field.refCompany')}
        placeholder={t('cv.field.refCompanyPlaceholder')}
        autoCapitalize="words"
      />
      <CvTextField
        name={`${path}.phone`}
        label={t('cv.field.refPhone')}
        placeholder={t('cv.phonePlaceholder')}
        keyboardType="phone-pad"
      />
      <CvTextField
        name={`${path}.email`}
        label={t('cv.field.refEmail')}
        placeholder={t('cv.emailPlaceholder')}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
      />
    </RowCard>
  );
}

/** One skill: a single input on its own line, with remove. */
export function CvSkillRow({ sectionIndex: s, index: i, onRemove }: CvRowProps) {
  const { t } = useTranslation();

  return (
    <View className="flex-row items-start gap-1">
      <View className="flex-1">
        <CvTextField
          name={`sections.${s}.items.${i}.name`}
          label={t('cv.field.skill')}
          placeholder={t('cv.field.skillPlaceholder')}
          hideLabel
        />
      </View>
      <IconAction icon={Trash2} label={t('cv.remove')} danger onPress={() => onRemove(i)} />
    </View>
  );
}

/** One language and how well it is spoken: four levels, all in view. */
export function CvLanguageRow({ sectionIndex: s, index: i, onRemove }: CvRowProps) {
  const { t } = useTranslation();
  const { control } = useFormContext<StudentCvValues>();

  return (
    <View className="gap-2 rounded-lg border border-border p-2.5">
      <View className="flex-row items-start gap-1">
        <View className="flex-1">
          <CvTextField
            name={`sections.${s}.items.${i}.name`}
            label={t('cv.field.language')}
            placeholder={t('cv.field.languagePlaceholder')}
            hideLabel
            autoCapitalize="words"
          />
        </View>
        <IconAction icon={Trash2} label={t('cv.remove')} danger onPress={() => onRemove(i)} />
      </View>

      <Controller
        control={control}
        name={`sections.${s}.items.${i}.level`}
        render={({ field, fieldState }) => (
          <SegmentedToggle<CvLanguageLevel>
            size="sm"
            value={field.value === '' ? null : field.value}
            onChange={field.onChange}
            error={fieldState.error?.message}
            options={CV_LANGUAGE_LEVELS.map((level) => ({ value: level, label: t(`cv.levels.${level}`) }))}
          />
        )}
      />
    </View>
  );
}

/** A 44px icon-only button: up, down, remove. */
export function IconAction({
  icon: Icon,
  label,
  onPress,
  disabled = false,
  danger = false,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={4}
      onPress={onPress}
      className={cn(
        'h-11 w-11 items-center justify-center rounded-full',
        danger ? 'active:bg-destructive-soft' : 'active:bg-muted',
        disabled && 'opacity-30',
      )}
    >
      <Icon size={18} color={danger ? colors.destructive : colors['muted-foreground']} />
    </Pressable>
  );
}

/**
 * The collapsible frame shared by entry and referee rows: summary line, up and
 * down, remove, and the fields underneath when open. A row with an error is
 * outlined so it can be found while folded.
 */
function RowCard({
  index,
  count,
  itemKey,
  summary,
  meta,
  hasError,
  onMove,
  onRemove,
  children,
}: CvRowProps & { itemKey: string; summary: string; meta: string; hasError: boolean; children: ReactNode }) {
  const { t } = useTranslation();
  const { isCollapsed, toggle } = useCvCollapse();
  const open = !isCollapsed(itemKey);
  const Chevron = open ? ChevronDown : ChevronRight;

  return (
    <View className={cn('rounded-lg border bg-card', hasError ? 'border-destructive' : 'border-border')}>
      <View className="flex-row items-center py-0.5 pl-2 pr-0.5">
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel={meta ? `${summary}. ${meta}` : summary}
          onPress={() => toggle(itemKey)}
          className="min-h-[48px] flex-1 flex-row items-center gap-2 py-1.5"
        >
          <Chevron size={16} color={colors['muted-foreground']} />
          <View className="flex-1">
            <Text numberOfLines={1} className="text-[14px] font-medium leading-5">
              {summary}
            </Text>
            {meta ? (
              <Text variant="caption" numberOfLines={1}>
                {meta}
              </Text>
            ) : null}
          </View>
        </Pressable>

        <IconAction
          icon={ArrowUp}
          label={t('cv.moveUp')}
          disabled={index === 0}
          onPress={() => onMove(index, index - 1)}
        />
        <IconAction
          icon={ArrowDown}
          label={t('cv.moveDown')}
          disabled={index === count - 1}
          onPress={() => onMove(index, index + 1)}
        />
        <IconAction icon={Trash2} label={t('cv.remove')} danger onPress={() => onRemove(index)} />
      </View>

      {open ? <View className="gap-3 border-t border-border px-2.5 pb-3 pt-2.5">{children}</View> : null}
    </View>
  );
}
