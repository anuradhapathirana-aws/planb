import type { ReactNode } from 'react';
import { Controller, useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { ArrowDown, ArrowUp, ChevronDown, Trash2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { CvField } from '@/features/cv/components/CvFormParts';
import { useCvCollapse } from '@/features/cv/useCvCollapse';
import { cn } from '@/lib/utils';
import { CV_LIMITS, cvDateRange, type StudentCvValues } from '@shared/schemas/cv';
import { CV_LANGUAGE_LEVELS, type CvSectionType } from '@shared/types/cv';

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
  const { register, control, formState } = useFormContext<StudentCvValues>();
  const path = `sections.${s}.items.${i}` as const;
  const item = useWatch({ control, name: path });

  // For the one render between a removal and this row unmounting.
  if (!item) return null;

  const errors = formState.errors.sections?.[s]?.items?.[i];
  const labels = ENTRY_LABELS[type] ?? ENTRY_LABELS.custom!;
  const id = (field: string) => `cv-${item.client_key}-${field}`;

  const dates = cvDateRange(item.start, item.end, item.is_current);

  return (
    <RowCard
      {...props}
      itemKey={item.client_key}
      summary={item.title || t('cv.untitled')}
      meta={[item.organisation, dates].filter(Boolean).join(' · ')}
      hasError={Boolean(errors)}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <CvField id={id('title')} label={t(`cv.field.${labels.title}`)} required error={errors?.title?.message}>
          <Input
            id={id('title')}
            placeholder={t(`cv.field.${labels.title}Placeholder`)}
            aria-invalid={errors?.title ? true : undefined}
            {...register(`${path}.title`)}
          />
        </CvField>

        <CvField id={id('organisation')} label={t(`cv.field.${labels.organisation}`)} error={errors?.organisation?.message}>
          <Input
            id={id('organisation')}
            placeholder={t(`cv.field.${labels.organisation}Placeholder`)}
            aria-invalid={errors?.organisation ? true : undefined}
            {...register(`${path}.organisation`)}
          />
        </CvField>

        {type !== 'custom' ? (
          <CvField id={id('location')} label={t('cv.field.location')} error={errors?.location?.message} className="space-y-1.5 sm:col-span-2">
            <Input
              id={id('location')}
              placeholder={t('cv.field.locationPlaceholder')}
              aria-invalid={errors?.location ? true : undefined}
              {...register(`${path}.location`)}
            />
          </CvField>
        ) : null}

        <CvField id={id('start')} label={t('cv.field.start')} error={errors?.start?.message}>
          {/* Safari has no month picker and shows a text box, hence the placeholder. */}
          <Input
            id={id('start')}
            type="month"
            placeholder="2024-01"
            aria-invalid={errors?.start ? true : undefined}
            {...register(`${path}.start`)}
          />
        </CvField>

        <CvField id={id('end')} label={t('cv.field.end')} error={errors?.end?.message}>
          {item.is_current ? (
            <p className="flex h-10 items-center rounded-md border bg-muted px-3 text-sm text-muted-foreground">
              {t('cv.field.present')}
            </p>
          ) : (
            <Input
              id={id('end')}
              type="month"
              placeholder="2024-12"
              aria-invalid={errors?.end ? true : undefined}
              {...register(`${path}.end`)}
            />
          )}
        </CvField>

        <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm sm:col-span-2">
          <input type="checkbox" className="size-4 accent-primary" {...register(`${path}.is_current`)} />
          {t('cv.field.current')}
        </label>

        <CvField
          id={id('details')}
          label={t('cv.field.details')}
          error={errors?.details?.message}
          hint={t('cv.field.detailsHint')}
          className="space-y-1.5 sm:col-span-2"
        >
          <Textarea
            id={id('details')}
            rows={3}
            maxLength={CV_LIMITS.details}
            placeholder={t('cv.field.detailsPlaceholder')}
            aria-invalid={errors?.details ? true : undefined}
            {...register(`${path}.details`)}
          />
        </CvField>
      </div>
    </RowCard>
  );
}

/** A referee, as a collapsible card like an entry row. */
export function CvReferenceRow(props: CvRowProps) {
  const { t } = useTranslation();
  const { sectionIndex: s, index: i } = props;
  const { register, control, formState } = useFormContext<StudentCvValues>();
  const path = `sections.${s}.items.${i}` as const;
  const item = useWatch({ control, name: path });

  if (!item) return null;

  const errors = formState.errors.sections?.[s]?.items?.[i];
  const id = (field: string) => `cv-${item.client_key}-${field}`;

  return (
    <RowCard
      {...props}
      itemKey={item.client_key}
      summary={item.name || t('cv.untitled')}
      meta={[item.position, item.organisation].filter(Boolean).join(' · ')}
      hasError={Boolean(errors)}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <CvField id={id('name')} label={t('cv.field.refName')} required error={errors?.name?.message}>
          <Input
            id={id('name')}
            placeholder={t('cv.field.refNamePlaceholder')}
            aria-invalid={errors?.name ? true : undefined}
            {...register(`${path}.name`)}
          />
        </CvField>
        <CvField id={id('position')} label={t('cv.field.refPosition')} error={errors?.position?.message}>
          <Input
            id={id('position')}
            placeholder={t('cv.field.refPositionPlaceholder')}
            aria-invalid={errors?.position ? true : undefined}
            {...register(`${path}.position`)}
          />
        </CvField>
        <CvField
          id={id('organisation')}
          label={t('cv.field.refCompany')}
          error={errors?.organisation?.message}
          className="space-y-1.5 sm:col-span-2"
        >
          <Input
            id={id('organisation')}
            placeholder={t('cv.field.refCompanyPlaceholder')}
            aria-invalid={errors?.organisation ? true : undefined}
            {...register(`${path}.organisation`)}
          />
        </CvField>
        <CvField id={id('phone')} label={t('cv.field.refPhone')} error={errors?.phone?.message}>
          <Input
            id={id('phone')}
            type="tel"
            placeholder={t('cv.phonePlaceholder')}
            aria-invalid={errors?.phone ? true : undefined}
            {...register(`${path}.phone`)}
          />
        </CvField>
        <CvField id={id('email')} label={t('cv.field.refEmail')} error={errors?.email?.message}>
          <Input
            id={id('email')}
            type="email"
            placeholder={t('cv.emailPlaceholder')}
            aria-invalid={errors?.email ? true : undefined}
            {...register(`${path}.email`)}
          />
        </CvField>
      </div>
    </RowCard>
  );
}

/** One skill: a single input on its own line, with remove. */
export function CvSkillRow({ sectionIndex: s, index: i, onRemove }: CvRowProps) {
  const { t } = useTranslation();
  const { register, formState } = useFormContext<StudentCvValues>();
  const error = formState.errors.sections?.[s]?.items?.[i]?.name?.message;
  const id = `cv-s${s}-skill-${i}`;

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2">
        <label htmlFor={id} className="sr-only">
          {t('cv.field.skill')}
        </label>
        <Input
          id={id}
          placeholder={t('cv.field.skillPlaceholder')}
          aria-invalid={error ? true : undefined}
          {...register(`sections.${s}.items.${i}.name`)}
        />
        <RemoveButton onClick={() => onRemove(i)} />
      </div>
      {error ? (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** One language and how well it is spoken. Four levels, so a Select. */
export function CvLanguageRow({ sectionIndex: s, index: i, onRemove }: CvRowProps) {
  const { t } = useTranslation();
  const { register, control, formState } = useFormContext<StudentCvValues>();
  const errors = formState.errors.sections?.[s]?.items?.[i];
  const id = `cv-s${s}-language-${i}`;

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2">
        <label htmlFor={id} className="sr-only">
          {t('cv.field.language')}
        </label>
        <Input
          id={id}
          className="min-w-0 flex-1"
          placeholder={t('cv.field.languagePlaceholder')}
          aria-invalid={errors?.name ? true : undefined}
          {...register(`sections.${s}.items.${i}.name`)}
        />
        <Controller
          control={control}
          name={`sections.${s}.items.${i}.level`}
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger
                className="w-32 shrink-0"
                aria-label={t('cv.field.level')}
                aria-invalid={errors?.level ? true : undefined}
              >
                <SelectValue placeholder={t('cv.field.level')} />
              </SelectTrigger>
              <SelectContent>
                {CV_LANGUAGE_LEVELS.map((level) => (
                  <SelectItem key={level} value={level}>
                    {t(`cv.levels.${level}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
        <RemoveButton onClick={() => onRemove(i)} />
      </div>
      {errors?.name?.message || errors?.level?.message ? (
        <p className="text-xs text-destructive" role="alert">
          {errors?.name?.message ?? errors?.level?.message}
        </p>
      ) : null}
    </div>
  );
}

function RemoveButton({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation();

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
      onClick={onClick}
      aria-label={t('cv.remove')}
    >
      <Trash2 aria-hidden="true" />
    </Button>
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

  return (
    <div className={cn('rounded-lg border bg-background', hasError && 'border-destructive/60')}>
      <div className="flex items-center gap-1 py-1 pr-1 pl-3">
        <button
          type="button"
          onClick={() => toggle(itemKey)}
          aria-expanded={open}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left focus-visible:outline-none"
        >
          <ChevronDown
            className={cn('size-4 shrink-0 text-muted-foreground transition-transform', !open && '-rotate-90')}
            aria-hidden="true"
          />
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium text-foreground">{summary}</span>
            {meta ? <span className="block truncate text-xs text-muted-foreground">{meta}</span> : null}
          </span>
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
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
          onClick={() => onRemove(index)}
          aria-label={t('cv.remove')}
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </div>

      {open ? <div className="border-t px-3 pt-3 pb-4">{children}</div> : null}
    </div>
  );
}
