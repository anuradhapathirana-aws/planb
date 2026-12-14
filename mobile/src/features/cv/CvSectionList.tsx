import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useFieldArray, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { ChevronsDownUp, ChevronsUpDown, Plus } from '@/components/icons';
import { CV_LIMITS, emptyCvSection, type StudentCvValues } from '@shared/schemas/cv';
import type { CvSectionType } from '@shared/types/cv';
import { colors } from '@shared/theme/tokens';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { cn } from '@/lib/cn';
import { CvSectionCard } from './CvSectionCard';
import { CV_PERSONAL_CARD_KEY, useCvCollapse } from './cvCollapse';
import { CV_CARD_TONES } from './cvSectionColors';
import { CV_SECTION_ICONS } from './cvSectionIcons';

/** The built-in sections a student may add, take away and add back. */
const OPTIONAL_SECTIONS: CvSectionType[] = ['experience', 'skills', 'languages', 'references'];

/**
 * Every section of the CV, in the student's order, plus "Add section". The
 * order is the order the main column prints in; Skills and Languages always
 * print in the sidebar whatever their place here.
 */
export function CvSectionList() {
  const { t } = useTranslation();
  const { control, getValues, formState } = useFormContext<StudentCvValues>();
  const sections = useFieldArray({ control, name: 'sections' });
  const { expand, collapseAll, expandAll } = useCvCollapse();
  const [adding, setAdding] = useState(false);

  const present = new Set(sections.fields.map((field) => field.type));
  const customCount = sections.fields.filter((field) => field.type === 'custom').length;
  const addable = OPTIONAL_SECTIONS.filter((type) => !present.has(type));
  const canAddCustom =
    customCount < CV_LIMITS.customSections && sections.fields.length < CV_LIMITS.sections;
  const listError = formState.errors.sections?.message ?? formState.errors.sections?.root?.message;

  function add(type: CvSectionType) {
    const section = emptyCvSection(type);
    sections.append(section, { shouldFocus: false });
    expand([section.client_key, ...section.items.map((item) => item.client_key)]);
    setAdding(false);
  }

  /** A section with something typed in it asks first; an empty one just goes. */
  function requestRemove(index: number) {
    const section = getValues(`sections.${index}`);
    const hasContent = section.items.length > 0 || section.title.trim() !== '';

    if (!hasContent) {
      sections.remove(index);
      return;
    }

    Alert.alert(t('cv.removeSectionConfirm'), t('cv.removeSectionBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('cv.removeSection'), style: 'destructive', onPress: () => sections.remove(index) },
    ]);
  }

  function allKeys(): string[] {
    return [CV_PERSONAL_CARD_KEY, ...getValues('sections').flatMap((section) => [
      section.client_key,
      ...section.items.map((item) => item.client_key),
    ])];
  }

  return (
    <View className="gap-2.5">
      <View className="-mb-1 flex-row items-center justify-between">
        <Text variant="label" className="ml-1">
          {t('cv.sectionsHeading')}
        </Text>

        <View className="flex-row">
          <Button label={t('cv.expand')} variant="ghost" size="sm" icon={ChevronsUpDown} onPress={expandAll} />
          <Button
            label={t('cv.collapse')}
            variant="ghost"
            size="sm"
            icon={ChevronsDownUp}
            onPress={() => collapseAll(allKeys())}
          />
        </View>
      </View>

      {sections.fields.map((field, index) => (
        <CvSectionCard
          /*
           * Keyed by position too, so a moved section remounts: its rows'
           * `useFieldArray` is bound to `sections.N.items`, and React Hook Form
           * does not follow a field array whose name changes under it. Fold
           * state lives in `cvCollapse`, so a remount loses nothing.
           */
          key={`${field.id}:${index}`}
          index={index}
          count={sections.fields.length}
          onMove={sections.move}
          onRemove={requestRemove}
        />
      ))}

      {listError ? <Text className="text-[13px] leading-5 text-destructive">{listError}</Text> : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('cv.addSection')}
        onPress={() => setAdding(true)}
        className="min-h-[48px] flex-row items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-card active:bg-muted"
      >
        <Plus size={18} color={colors.primary} />
        <Text className="font-semibold text-primary">{t('cv.addSection')}</Text>
      </Pressable>

      <Sheet visible={adding} title={t('cv.addSection')} onClose={() => setAdding(false)}>
        {addable.map((type) => (
          <SectionOption
            key={type}
            type={type}
            title={t(`cv.sections.${type}`)}
            hint={t(`cv.sectionHints.${type}`)}
            onPress={() => add(type)}
          />
        ))}

        <SectionOption
          type="custom"
          title={t('cv.sections.custom')}
          hint={canAddCustom ? t('cv.sectionHints.custom') : t('cv.limitReached')}
          disabled={!canAddCustom}
          onPress={() => add('custom')}
        />

        <View className="h-4" />
      </Sheet>
    </View>
  );
}

function SectionOption({
  type,
  title,
  hint,
  disabled = false,
  onPress,
}: {
  type: CvSectionType;
  title: string;
  hint: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  const Icon = CV_SECTION_ICONS[type];
  const tone = CV_CARD_TONES[type];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${hint}`}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      className={cn(
        'min-h-[60px] flex-row items-center gap-3 border-b border-border py-3 active:bg-muted',
        disabled && 'opacity-50',
      )}
    >
      <View className={cn('h-9 w-9 items-center justify-center rounded-md', tone.chip)}>
        <Icon size={18} color={tone.icon} />
      </View>
      <View className="flex-1">
        <Text className="font-medium">{title}</Text>
        <Text variant="caption">{hint}</Text>
      </View>
    </Pressable>
  );
}
