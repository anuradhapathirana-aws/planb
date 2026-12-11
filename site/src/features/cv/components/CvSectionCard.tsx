import type { ComponentType } from 'react';
import { useFieldArray, useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { ArrowDown, ArrowUp, ChevronDown, Plus, Trash2 } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CvField } from '@/features/cv/components/CvFormParts';
import {
  CvEntryRow,
  CvLanguageRow,
  CvReferenceRow,
  CvSkillRow,
  type CvRowProps,
} from '@/features/cv/components/CvItemFields';
import { useCvCollapse } from '@/features/cv/useCvCollapse';
import { CV_SECTION_ICONS } from '@/features/cv/cvSectionIcons';
import { cn } from '@/lib/utils';
import {
  CV_LIMITS,
  CV_REQUIRED_SECTIONS,
  emptyCvItem,
  isEntrySection,
  type StudentCvValues,
} from '@shared/schemas/cv';
import type { CvSectionType } from '@shared/types/cv';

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
  const { control, register, formState } = useFormContext<StudentCvValues>();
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
  const heading = type === 'custom' ? section.title || t('cv.sections.custom') : t(`cv.sections.${type}`);
  const Row = ROW_COMPONENTS[type];
  const titleId = `cv-${section.client_key}-title`;

  function addItem() {
    const item = emptyCvItem(type);
    items.append(item, { shouldFocus: !isEntrySection(type) && type !== 'references' });
    expand([section.client_key, item.client_key]);
  }

  return (
    <section className={cn('rounded-xl border bg-card', errors && 'border-destructive/60')} aria-labelledby={`${titleId}-h`}>
      <div className="flex items-center gap-1 py-1.5 pr-2 pl-4">
        <button
          type="button"
          onClick={() => toggle(section.client_key)}
          aria-expanded={open}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 text-left focus-visible:outline-none"
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary">
            <Icon className="size-4" aria-hidden="true" />
          </span>
          <span id={`${titleId}-h`} className="truncate text-sm font-semibold text-foreground">
            {heading}
          </span>
          <Badge variant="secondary" className="shrink-0 tabular-nums">
            {items.fields.length}
          </Badge>
          <ChevronDown
            className={cn('size-4 shrink-0 text-muted-foreground transition-transform', !open && '-rotate-90')}
            aria-hidden="true"
          />
        </button>

        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          disabled={index === 0}
          onClick={() => onMove(index, index - 1)}
          aria-label={t('cv.moveUp')}
        >
          <ArrowUp aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          disabled={index === count - 1}
          onClick={() => onMove(index, index + 1)}
          aria-label={t('cv.moveDown')}
        >
          <ArrowDown aria-hidden="true" />
        </Button>
        {required ? null : (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            onClick={() => onRemove(index)}
            aria-label={t('cv.removeSection')}
          >
            <Trash2 aria-hidden="true" />
          </Button>
        )}
      </div>

      {open ? (
        <div className="space-y-3 border-t px-4 pt-3 pb-4">
          {required ? <p className="text-xs text-muted-foreground">{t('cv.requiredSection')}</p> : null}

          {type === 'custom' ? (
            <CvField id={titleId} label={t('cv.customTitle')} required error={errors?.title?.message}>
              <Input
                id={titleId}
                placeholder={t('cv.customTitlePlaceholder')}
                aria-invalid={errors?.title ? true : undefined}
                {...register(`sections.${index}.title`)}
              />
            </CvField>
          ) : null}

          {items.fields.length === 0 ? (
            <p className="rounded-lg border border-dashed px-3 py-4 text-center text-sm text-muted-foreground">
              {t('cv.emptySection')}
            </p>
          ) : (
            <div className="space-y-2">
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
            </div>
          )}

          {errors?.items?.message ? (
            <p className="text-xs text-destructive" role="alert">
              {errors.items.message}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" disabled={items.fields.length >= max} onClick={addItem}>
              <Plus aria-hidden="true" />
              {t(`cv.addItem.${type}`)}
            </Button>
            {items.fields.length >= max ? (
              <span className="text-xs text-muted-foreground">{t('cv.limitReached')}</span>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
