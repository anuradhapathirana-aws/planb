import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { FormProvider, useForm, useFormContext, useWatch, type FieldErrors } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import { useBlocker } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import { toast } from 'sonner';
import { Camera, Check, Download, Info, Loader2, UserRound, WifiOff } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EmptyState } from '@/components/shared/EmptyState';
import { downloadCvPdf, saveCv } from '@/api/cv.api';
import { CvChoiceCard } from '@/features/cv/components/CvChoiceCard';
import { CvFormSection } from '@/features/cv/components/CvFormParts';
import { CvPersonalFields } from '@/features/cv/components/CvPersonalFields';
import { CvPhotoField } from '@/features/cv/components/CvPhotoField';
import { CvPreview } from '@/features/cv/components/CvPreview';
import { CvSectionList } from '@/features/cv/components/CvSectionList';
import { CvCollapseProvider } from '@/features/cv/cvCollapse';
import { useCvCollapse } from '@/features/cv/useCvCollapse';
import { useCv, useCvLayout, useSetCv } from '@/features/cv/queries';
import { useMediaQuery } from '@/lib/useMediaQuery';
import { useSessionStore } from '@/stores/sessionStore';
import { formatDate } from '@shared/lib/formatters';
import { applyServerValidationErrors, getValidationErrors } from '@shared/lib/serverErrors';
import { studentCvSchema, toCvPayload, toCvValues, type StudentCvValues } from '@shared/schemas/cv';
import type { StudentCv } from '@shared/types/cv';

/** Top-level fields a 422 may name; anything else is shown as a toast. */
const FIELDS = [
  'full_name',
  'headline',
  'email',
  'phone',
  'address',
  'nationality',
  'date_of_birth',
  'summary',
  'sections',
] as const;

/**
 * CV Builder — `/app/cv`. Free to every student; one CV each in the one layout
 * everybody shares.
 *
 * Laptop: the editor on the left, a live preview of the page on the right that
 * stays in view. Phone: the same two as Edit / Preview tabs, because a preview
 * squeezed under a form on a phone is unreadable.
 *
 * Nothing is stored until Save. Download saves first if anything changed, so
 * the PDF — which the server builds from the saved CV — always matches what is
 * on screen.
 */
export function CvBuilderPage() {
  const { t } = useTranslation();
  const cv = useCv();

  return (
    <>
      <Helmet>
        <title>{t('site.course.metaTitle', { name: t('cv.title') })}</title>
        <meta name="robots" content="noindex" />
      </Helmet>

      {cv.data ? (
        <CvBuilder cv={cv.data} />
      ) : cv.isError ? (
        <EmptyState
          icon={WifiOff}
          title={t('cv.loadFailedTitle')}
          body={t('checklist.loadFailedBody')}
          className="bg-card"
          action={
            <Button variant="outline" size="sm" onClick={() => void cv.refetch()}>
              {t('common.retry')}
            </Button>
          }
        />
      ) : (
        <CvBuilderSkeleton />
      )}
    </>
  );
}

function CvBuilder({ cv }: { cv: StudentCv }) {
  /*
   * Read once. The form owns the values from here on; a later copy of the CV
   * from the server only replaces them after a save, never underneath an edit.
   */
  const [initial] = useState(() => toCvValues(cv));

  /* Rows that already say what they are start folded; empty ones start open. */
  const initiallyCollapsed = useMemo(
    () =>
      initial.sections.flatMap((section) =>
        section.items.filter((item) => item.title !== '' || item.name !== '').map((item) => item.client_key),
      ),
    [initial],
  );

  return (
    <CvCollapseProvider initial={initiallyCollapsed}>
      <CvBuilderForm cv={cv} initial={initial} />
    </CvCollapseProvider>
  );
}

function CvBuilderForm({ cv, initial }: { cv: StudentCv; initial: StudentCvValues }) {
  const { t } = useTranslation();
  const setCv = useSetCv();
  const { expand } = useCvCollapse();
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const [tab, setTab] = useState<'edit' | 'preview'>('edit');

  const form = useForm<StudentCvValues>({
    resolver: zodResolver(studentCvSchema),
    mode: 'onBlur',
    reValidateMode: 'onBlur',
    defaultValues: initial,
  });

  const { isDirty } = form.formState;

  /** Opens every card that is hiding an error, so a failed save never looks like nothing happened. */
  function revealErrors(errors: FieldErrors<StudentCvValues>) {
    const sections = form.getValues('sections');
    const keys: string[] = [];

    errors.sections?.forEach?.((sectionError, s) => {
      const section = sections[s];
      if (!sectionError || !section) return;
      keys.push(section.client_key);
      sectionError.items?.forEach?.((itemError, i) => {
        const item = section.items[i];
        if (itemError && item) keys.push(item.client_key);
      });
    });

    expand(keys);
    if (!isDesktop) setTab('edit');
  }

  /** The same, from a 422's dotted keys (`sections.2.items.0.title`). */
  function revealServerErrors(error: unknown) {
    const sections = form.getValues('sections');
    const keys = Object.keys(getValidationErrors(error) ?? {}).flatMap((field) => {
      const [root, s, , i] = field.split('.');
      const section = root === 'sections' && s !== undefined ? sections[Number(s)] : undefined;
      if (!section) return [];
      const item = i !== undefined ? section.items[Number(i)] : undefined;
      return item ? [section.client_key, item.client_key] : [section.client_key];
    });

    expand(keys);
    if (!isDesktop) setTab('edit');
  }

  const save = useMutation({
    mutationFn: (formValues: StudentCvValues) => saveCv(toCvPayload(formValues)),
    onSuccess: (saved) => {
      setCv(() => saved);
      // The server's cleaned copy, keeping this form's row keys so open cards stay open.
      form.reset(keepClientKeys(toCvValues(saved), form.getValues()));
      toast.success(t('cv.saved'));
    },
    onError: (error) => {
      const { applied, unmatched } = applyServerValidationErrors(error, form.setError, FIELDS, { nested: true });
      const status = axios.isAxiosError(error) ? (error.response?.status ?? 0) : 0;

      revealServerErrors(error);

      if (unmatched[0]) toast.error(unmatched[0]);
      // 419/429/5xx are toasted by the API client already.
      else if (applied === 0 && status !== 419 && status !== 429 && status < 500) {
        toast.error(t('common.genericError'));
      }
    },
  });

  const download = useMutation({
    mutationFn: downloadCvPdf,
    onError: (error) => {
      const status = axios.isAxiosError(error) ? (error.response?.status ?? 0) : 0;
      if (status !== 419 && status !== 429 && status < 500) toast.error(t('cv.downloadFailed'));
    },
  });

  const submit = form.handleSubmit((formValues) => save.mutate(formValues), revealErrors);

  /** Save first when the PDF would otherwise be out of date, then download. */
  async function saveAndDownload() {
    if (cv.is_saved && !isDirty) {
      download.mutate();
      return;
    }

    await form.handleSubmit(async (formValues) => {
      try {
        await save.mutateAsync(formValues);
      } catch {
        return; // `onError` has already told the student why.
      }
      download.mutate();
    }, revealErrors)();
  }

  /*
   * Leaving with unsaved edits: inside the app, ask; closing the tab, the
   * browser asks. Never once the session is gone (sign-out clears it first).
   */
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isDirty &&
      !save.isPending &&
      useSessionStore.getState().student !== null &&
      currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (!isDirty) return;

    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);

    return () => window.removeEventListener('beforeunload', warn);
  }, [isDirty]);

  const busy = save.isPending || download.isPending;

  const status = isDirty
    ? t('cv.unsavedChanges')
    : cv.is_saved && cv.updated_at
      ? t('cv.lastSaved', { date: formatDate(cv.updated_at) })
      : null;

  const actions = (
    <>
      <Button type="button" variant="outline" className="max-lg:flex-1" disabled={busy} onClick={() => void saveAndDownload()}>
        {download.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Download aria-hidden="true" />}
        {t('cv.download')}
      </Button>
      <Button type="submit" className="max-lg:flex-1" disabled={busy || (cv.is_saved && !isDirty)}>
        {save.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Check aria-hidden="true" />}
        {t('cv.save')}
      </Button>
    </>
  );

  const editor = (
    <div className="space-y-4">
      <CvFormSection icon={Camera} title={t('cv.sectionPhoto')}>
        <CvPhotoField photoUrl={cv.photo_url} />
      </CvFormSection>

      <CvFormSection icon={UserRound} title={t('cv.sectionPersonal')}>
        <CvPersonalFields />
      </CvFormSection>

      <CvSectionList />

      {/* In the flow under the last section on a phone, like the profile form. */}
      <div className="flex flex-wrap items-center gap-2 lg:hidden">
        {status ? <p className="w-full text-xs text-muted-foreground">{status}</p> : null}
        {actions}
      </div>
    </div>
  );

  const preview = (
    <div className="space-y-2">
      <CvLivePreview photoUrl={cv.photo_url} />
      <p className="text-center text-xs text-muted-foreground">{t('cv.previewNote')}</p>
    </div>
  );

  return (
    <FormProvider {...form}>
      <form onSubmit={(event) => void submit(event)} noValidate className="space-y-4">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl font-semibold text-foreground md:text-2xl">{t('cv.title')}</h1>
            <p className="text-sm text-muted-foreground">{t('cv.subtitle')}</p>
          </div>
          <div className="hidden items-center gap-2 lg:flex">
            {status ? <span className="mr-1 text-xs text-muted-foreground">{status}</span> : null}
            {actions}
          </div>
        </header>

        {/* One CV per student: the one built below, or a PDF they already have. */}
        <CvChoiceCard cv={cv} />

        <div className="flex gap-2.5 rounded-lg border border-primary/15 bg-primary-soft px-3 py-2.5 text-sm text-foreground">
          <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          <p>
            {t('cv.englishNotice')}
            {cv.is_saved ? null : <span className="block text-muted-foreground">{t('cv.notSavedYet')}</span>}
          </p>
        </div>

        {isDesktop ? (
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start gap-5">
            {editor}
            <div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto rounded-lg">{preview}</div>
          </div>
        ) : (
          <Tabs value={tab} onValueChange={(next) => setTab(next as 'edit' | 'preview')}>
            <TabsList className="w-full">
              <TabsTrigger value="edit">{t('cv.tabEdit')}</TabsTrigger>
              <TabsTrigger value="preview">{t('cv.tabPreview')}</TabsTrigger>
            </TabsList>
            {/* forceMount: the form keeps its inputs registered while Preview is open. */}
            <TabsContent value="edit" forceMount className="data-[state=inactive]:hidden">
              {editor}
            </TabsContent>
            <TabsContent value="preview" className="space-y-3">
              {preview}
              <div className="flex gap-2">{actions}</div>
            </TabsContent>
          </Tabs>
        )}

        <ConfirmDialog
          open={blocker.state === 'blocked'}
          title={t('profile.unsavedTitle')}
          body={t('profile.unsavedBody')}
          confirmLabel={t('profile.discard')}
          cancelLabel={t('profile.keepEditing')}
          destructive
          onCancel={() => blocker.reset?.()}
          onConfirm={() => blocker.proceed?.()}
        />
      </form>
    </FormProvider>
  );
}

const WATCHED = [
  'full_name',
  'headline',
  'email',
  'phone',
  'address',
  'nationality',
  'date_of_birth',
  'summary',
  'sections',
] as const;

/**
 * Subscribes to the form on its own, so a keystroke redraws the preview and
 * not the whole page. Deferred: on a slow phone typing stays smooth and the
 * picture catches up a moment later.
 */
function CvLivePreview({ photoUrl }: { photoUrl: string | null }) {
  const { control } = useFormContext<StudentCvValues>();
  const [full_name, headline, email, phone, address, nationality, date_of_birth, summary, sections] = useWatch({
    control,
    name: WATCHED,
  });

  const values = useDeferredValue<StudentCvValues>({
    full_name,
    headline,
    email,
    phone,
    address,
    nationality,
    date_of_birth,
    summary,
    sections,
  });

  const layout = useCvLayout(values);

  return <CvPreview values={values} photoUrl={photoUrl} breaks={layout?.breaks ?? null} />;
}

/**
 * The saved CV comes back in the same order and shape that was sent, so its
 * rows can take the keys of the rows they came from — collapse state and React
 * keys then survive a save instead of every card snapping open.
 */
function keepClientKeys(next: StudentCvValues, previous: StudentCvValues): StudentCvValues {
  return {
    ...next,
    sections: next.sections.map((section, s) => {
      const before = previous.sections[s];
      if (!before || before.type !== section.type) return section;

      return {
        ...section,
        client_key: before.client_key,
        items: section.items.map((item, i) => ({ ...item, client_key: before.items[i]?.client_key ?? item.client_key })),
      };
    }),
  };
}

function CvBuilderSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <Skeleton className="h-12 w-64" />
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-4">
          <Skeleton className="h-40 w-full rounded-xl" />
          <Skeleton className="h-72 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
        <Skeleton className="hidden aspect-210/297 w-full rounded-lg lg:block" />
      </div>
    </div>
  );
}
