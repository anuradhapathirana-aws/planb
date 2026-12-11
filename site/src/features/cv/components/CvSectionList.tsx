import { useState } from 'react';
import { useFieldArray, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { ChevronsDownUp, ChevronsUpDown, Plus } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { CvSectionCard } from '@/features/cv/components/CvSectionCard';
import { CV_SECTION_ICONS } from '@/features/cv/cvSectionIcons';
import { useCvCollapse } from '@/features/cv/useCvCollapse';
import { CV_LIMITS, emptyCvSection, type StudentCvValues } from '@shared/schemas/cv';
import type { CvSectionType } from '@shared/types/cv';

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
  const [pendingRemove, setPendingRemove] = useState<number | null>(null);

  const present = new Set(sections.fields.map((field) => field.type));
  const customCount = sections.fields.filter((field) => field.type === 'custom').length;
  const addable = OPTIONAL_SECTIONS.filter((type) => !present.has(type));
  const canAddCustom = customCount < CV_LIMITS.customSections && sections.fields.length < CV_LIMITS.sections;
  const listError = formState.errors.sections?.message ?? formState.errors.sections?.root?.message;

  function add(type: CvSectionType) {
    const section = emptyCvSection(type);
    sections.append(section, { shouldFocus: false });
    expand([section.client_key, ...section.items.map((item) => item.client_key)]);
  }

  /** A section with something typed in it asks first; an empty one just goes. */
  function requestRemove(index: number) {
    const section = getValues(`sections.${index}`);
    const hasContent = section.items.length > 0 || section.title.trim() !== '';

    if (hasContent) setPendingRemove(index);
    else sections.remove(index);
  }

  function allKeys(): string[] {
    return getValues('sections').flatMap((section) => [
      section.client_key,
      ...section.items.map((item) => item.client_key),
    ]);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t('cv.sectionsHeading')}</h2>
        <div className="flex gap-1">
          <Button type="button" variant="ghost" size="sm" onClick={expandAll}>
            <ChevronsUpDown aria-hidden="true" />
            {t('cv.expand')}
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => collapseAll(allKeys())}>
            <ChevronsDownUp aria-hidden="true" />
            {t('cv.collapse')}
          </Button>
        </div>
      </div>

      {sections.fields.map((field, index) => (
        <CvSectionCard
          /*
           * Keyed by position too, so a moved section remounts: its rows'
           * `useFieldArray` is bound to `sections.N.items`, and React Hook Form
           * does not follow a field array whose name changes under it. Fold
           * state lives in `useCvCollapse`, so a remount loses nothing.
           */
          key={`${field.id}:${index}`}
          index={index}
          count={sections.fields.length}
          onMove={sections.move}
          onRemove={requestRemove}
        />
      ))}

      {listError ? (
        <p className="text-sm text-destructive" role="alert">
          {listError}
        </p>
      ) : null}

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="outline" className="h-11 w-full border-dashed">
            <Plus aria-hidden="true" />
            {t('cv.addSection')}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="center" className="w-(--radix-dropdown-menu-trigger-width) max-w-sm">
          {addable.map((type) => {
            const Icon = CV_SECTION_ICONS[type];
            return (
              <DropdownMenuItem key={type} onSelect={() => add(type)} className="min-h-11">
                <Icon className="size-4" aria-hidden="true" />
                <span className="flex flex-col">
                  <span className="font-medium">{t(`cv.sections.${type}`)}</span>
                  <span className="text-xs text-muted-foreground">{t(`cv.sectionHints.${type}`)}</span>
                </span>
              </DropdownMenuItem>
            );
          })}
          {addable.length > 0 ? <DropdownMenuSeparator /> : null}
          <DropdownMenuItem disabled={!canAddCustom} onSelect={() => add('custom')} className="min-h-11">
            <CV_SECTION_ICONS.custom className="size-4" aria-hidden="true" />
            <span className="flex flex-col">
              <span className="font-medium">{t('cv.sections.custom')}</span>
              <span className="text-xs text-muted-foreground">
                {canAddCustom ? t('cv.sectionHints.custom') : t('cv.limitReached')}
              </span>
            </span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <ConfirmDialog
        open={pendingRemove !== null}
        title={t('cv.removeSectionConfirm')}
        body={t('cv.removeSectionBody')}
        confirmLabel={t('cv.removeSection')}
        destructive
        onCancel={() => setPendingRemove(null)}
        onConfirm={() => {
          if (pendingRemove !== null) sections.remove(pendingRemove);
          setPendingRemove(null);
        }}
      />
    </div>
  );
}
