import type { ComponentType } from 'react';
import { View } from 'react-native';
import { useFieldArray, useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { ArrowDown, ArrowUp, Plus, Trash2 } from '@/components/icons';
import { CV_LIMITS, CV_REQUIRED_SECTIONS, emptyCvItem, type StudentCvValues } from '@shared/schemas/cv';
import type { CvSectionType } from '@shared/types/cv';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { cn } from '@/lib/cn';
import { CvCardHeader } from './CvCardHeader';
import { CvTextField } from './CvFields';
import {
  CvEntryRow,
  CvLanguageRow,
  CvReferenceRow,
  CvSkillRow,
  IconAction,
  type CvRowProps,
} from './CvItemRows';
import { useCvCollapse } from './cvCollapse';
import { CV_SECTION_ICONS } from './cvSectionIcons';

const ROW_COMPONENTS: Record<CvSectionType, ComponentType<CvRowProps>> = {
  experience: CvEntryRow,
  education: CvEntryRow,
  qualifications: CvEntryRow,
  custom: CvEntryRow,
  references: CvReferenceRow,
  skills: CvSkillRow,
  languages: CvLanguageRow,
};

/**
 * One CV section: a collapsible card with its rows inside. Education and
 * Qualifications are on every CV, so they can be emptied but not removed — an
 * empty section simply does not print.
 *
 * On a phone the header carries only what the section is, on its own colour;
 * adding a row, moving and removing the section share one line at the foot of
 * the open card, as 44px buttons.
 */
export function CvSectionCard({
  index,
  count,
  onMove,
  onRemove,
}: {
  index: number;
  count: number;
  onMove: (from: number, to: number) => void;
  onRemove: (index: number) => void;
}) {
  const { t } = useTranslation();
  const { control, formState } = useFormContext<StudentCvValues>();
  const { isCollapsed, toggle, expand } = useCvCollapse();
  const section = useWatch({ control, name: `sections.${index}` });
  const items = useFieldArray({ control, name: `sections.${index}.items` });

  // For the one render between a removal and this card unmounting.
  if (!section) return null;

  const type = section.type;
  const Icon = CV_SECTION_ICONS[type];
  const errors = formState.errors.sections?.[index];
  const open = !isCollapsed(section.client_key);
  const required = CV_REQUIRED_SECTIONS.includes(type);
  const max = type === 'skills' ? CV_LIMITS.skills : CV_LIMITS.items;
  const heading =
    type === 'custom' ? section.title || t('cv.sections.custom') : t(`cv.sections.${type}`);
  const Row = ROW_COMPONENTS[type];

  function addItem() {
    const item = emptyCvItem(type);
    items.append(item, { shouldFocus: false });
    expand([section?.client_key ?? '', item.client_key]);
  }

  return (
    <View
      className={cn(
        'overflow-hidden rounded-lg border bg-card',
        errors ? 'border-destructive' : 'border-border',
      )}
    >
      <CvCardHeader
        kind={type}
        icon={Icon}
        title={heading}
        count={items.fields.length}
        open={open}
        onPress={() => toggle(section.client_key)}
      />

      {open ? (
        <View className="gap-2.5 border-t border-border p-2.5">
          {type === 'custom' ? (
            <CvTextField
              name={`sections.${index}.title`}
              label={t('cv.customTitle')}
              placeholder={t('cv.customTitlePlaceholder')}
              required
            />
          ) : null}

          {items.fields.length === 0 ? (
            <View className="rounded-lg border border-dashed border-border px-3 py-2.5">
              <Text variant="caption" className="text-center">
                {required ? `${t('cv.requiredSection')}. ` : ''}
                {t('cv.emptySection')}
              </Text>
            </View>
          ) : (
            <View className="gap-2">
              {items.fields.map((field, itemIndex) => (
                <Row
                  key={field.id}
                  sectionIndex={index}
                  index={itemIndex}
                  count={items.fields.length}
                  type={type}
                  onMove={items.move}
                  onRemove={items.remove}
                />
              ))}
            </View>
          )}

          {errors?.items?.message ? (
            <Text className="text-[13px] leading-5 text-destructive">{errors.items.message}</Text>
          ) : null}

          {items.fields.length >= max ? (
            <Text variant="caption" className="text-center">
              {t('cv.limitReached')}
            </Text>
          ) : null}

          {/* Add a row, then the section's own controls, on one line. */}
          <View className="flex-row items-center gap-1">
            <View className="flex-1">
              <Button
                label={t(`cv.addItem.${type}`)}
                variant="secondary"
                size="sm"
                icon={Plus}
                disabled={items.fields.length >= max}
                onPress={addItem}
              />
            </View>
            <IconAction
              icon={ArrowUp}
              label={t('cv.moveSectionUp')}
              disabled={index === 0}
              onPress={() => onMove(index, index - 1)}
            />
            <IconAction
              icon={ArrowDown}
              label={t('cv.moveSectionDown')}
              disabled={index === count - 1}
              onPress={() => onMove(index, index + 1)}
            />
            {required ? null : (
              <IconAction icon={Trash2} label={t('cv.removeSection')} danger onPress={() => onRemove(index)} />
            )}
          </View>
        </View>
      ) : null}
    </View>
  );
}
