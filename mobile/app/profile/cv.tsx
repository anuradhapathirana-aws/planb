import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { FormProvider, useForm, type FieldErrors } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { router, useNavigation } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Check, ChevronLeft, Eye, Info, User, WifiOff } from '@/components/icons';
import { formatDate } from '@shared/lib/formatters';
import { applyServerValidationErrors, getValidationErrors } from '@shared/lib/serverErrors';
import {
  keepCvClientKeys,
  studentCvSchema,
  toCvPayload,
  toCvValues,
  type StudentCvValues,
} from '@shared/schemas/cv';
import type { StudentCv } from '@shared/types/cv';
import { colors } from '@shared/theme/tokens';
import { fetchCvPdfLink, saveCv } from '@/api/cv.api';
import { errorMessage } from '@/api/client';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { useToast } from '@/components/ui/Toast';
import { CvCardHeader } from '@/features/cv/CvCardHeader';
import { CvChoiceCard } from '@/features/cv/CvChoiceCard';
import { CvPersonalFields, CvPhotoRow } from '@/features/cv/CvPersonalFields';
import { CvQuickPreview } from '@/features/cv/CvQuickPreview';
import { CvSectionList } from '@/features/cv/CvSectionList';
import { CV_PERSONAL_CARD_KEY, CvCollapseProvider, useCvCollapse } from '@/features/cv/cvCollapse';
import { setCvData, useCv } from '@/features/cv/useCv';
import { cn } from '@/lib/cn';
import { openExternalUrl } from '@/lib/webBrowser';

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
 * CV Builder — one CV per student in the one layout everybody shares, the same
 * one the website builds. Free to every student.
 *
 * A phone is too narrow to show the form and the website's live page preview
 * side by side, so "Preview" opens a full-screen picture of the CV drawn from
 * the form as it stands — instant, unsaved edits included (`CvQuickPreview`).
 * Its "Open PDF" opens the real PDF from the server: exactly what the student
 * gets, page breaks included. That saves first when anything changed, because
 * the server renders the saved CV.
 */
export default function CvScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const cv = useCv();

  if (cv.data) return <CvBuilder cv={cv.data} />;

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <Header title={t('cv.title')} onBack={() => router.back()} />

      {cv.isError ? (
        <EmptyState
          icon={WifiOff}
          tone="danger"
          title={t('cv.loadFailedTitle')}
          body={t('checklist.loadFailedBody')}
          actionLabel={t('common.retry')}
          onAction={() => void cv.refetch()}
        />
      ) : (
        <View className="gap-3 px-4 pt-2">
          <Skeleton className="h-40 w-full rounded-lg" />
          <Skeleton className="h-56 w-full rounded-lg" />
          <Skeleton className="h-14 w-full rounded-lg" />
          <Skeleton className="h-14 w-full rounded-lg" />
        </View>
      )}
    </View>
  );
}

function CvBuilder({ cv }: { cv: StudentCv }) {
  /*
   * Read once. The form owns the values from here on; a later copy of the CV
   * from the server only replaces them after a save, never underneath an edit.
   */
  const [initial] = useState(() => toCvValues(cv));

  /*
   * Rows that already say what they are start folded; empty ones start open.
   * Personal details are already filled once the CV has been saved, so that
   * card starts folded too — the sections are what a returning student edits.
   */
  const initiallyCollapsed = useMemo(
    () => [
      ...(cv.is_saved ? [CV_PERSONAL_CARD_KEY] : []),
      ...initial.sections.flatMap((section) =>
        section.items
          .filter((item) => item.title !== '' || item.name !== '')
          .map((item) => item.client_key),
      ),
    ],
    [initial, cv.is_saved],
  );

  return (
    <CvCollapseProvider initial={initiallyCollapsed}>
      <CvBuilderForm cv={cv} initial={initial} />
    </CvCollapseProvider>
  );
}

function CvBuilderForm({ cv, initial }: { cv: StudentCv; initial: StudentCvValues }) {
  const { t } = useTranslation();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { expand, isCollapsed, toggle } = useCvCollapse();
  /* The form's values when the preview was opened; `null` while it is closed. */
  const [previewValues, setPreviewValues] = useState<StudentCvValues | null>(null);

  const form = useForm<StudentCvValues>({
    resolver: zodResolver(studentCvSchema),
    mode: 'onBlur',
    reValidateMode: 'onBlur',
    defaultValues: initial,
  });

  const { isDirty } = form.formState;

  /** Opens every card hiding an error, so a failed save never looks like nothing happened. */
  function revealErrors(errors: FieldErrors<StudentCvValues>) {
    const sections = form.getValues('sections');
    const keys: string[] = FIELDS.some((field) => field !== 'sections' && errors[field])
      ? [CV_PERSONAL_CARD_KEY]
      : [];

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
    toast.error(t('cv.fixErrors'));
  }

  /** The same, from a 422's dotted keys (`sections.2.items.0.title`). */
  function revealServerErrors(error: unknown) {
    const sections = form.getValues('sections');
    const keys = Object.keys(getValidationErrors(error) ?? {}).flatMap((field) => {
      const [root, s, , i] = field.split('.');
      if (root !== 'sections') return [CV_PERSONAL_CARD_KEY];
      const section = root === 'sections' && s !== undefined ? sections[Number(s)] : undefined;
      if (!section) return [];
      const item = i !== undefined ? section.items[Number(i)] : undefined;
      return item ? [section.client_key, item.client_key] : [section.client_key];
    });

    expand(keys);
  }

  const save = useMutation({
    mutationFn: (values: StudentCvValues) => saveCv(toCvPayload(values)),
    onSuccess: (saved) => {
      setCvData(() => saved);
      // The server's cleaned copy, keeping this form's row keys so open cards stay open.
      form.reset(keepCvClientKeys(toCvValues(saved), form.getValues()));
      toast.success(t('cv.saved'));
    },
    onError: (error) => {
      const { applied, unmatched } = applyServerValidationErrors(error, form.setError, FIELDS, {
        nested: true,
      });

      revealServerErrors(error);

      if (unmatched[0]) toast.error(unmatched[0]);
      else if (applied > 0) toast.error(t('cv.fixErrors'));
      else toast.error(errorMessage(error, t('common.genericError')));
    },
  });

  /** A signed link to the saved CV's PDF, opened in an in-app browser tab. */
  const preview = useMutation({
    mutationFn: async () => openExternalUrl((await fetchCvPdfLink()).url),
    onError: (error) => toast.error(errorMessage(error, t('cv.downloadFailed'))),
  });

  /**
   * Save first when the PDF would otherwise be out of date, then open it. Asked
   * from the quick preview, which stays open while this works and closes only
   * when the form has something to show — an error to fix.
   */
  function saveAndOpenPdf() {
    if (cv.is_saved && !isDirty) {
      preview.mutate();
      return;
    }

    void form.handleSubmit(
      async (values) => {
        try {
          await save.mutateAsync(values);
        } catch {
          setPreviewValues(null);
          return; // `onError` has already told the student why.
        }
        preview.mutate();
      },
      (errors) => {
        setPreviewValues(null);
        revealErrors(errors);
      },
    )();
  }

  const submit = () => void form.handleSubmit((values) => save.mutate(values), revealErrors)();

  /*
   * Leaving with unsaved edits asks first — the back button, the swipe and
   * Android's hardware back all fire `beforeRemove`. Read through a ref so the
   * listener is added once and still sees the current state.
   */
  const guard = useRef({ isDirty, saving: save.isPending });
  guard.current = { isDirty, saving: save.isPending };

  useEffect(
    () =>
      navigation.addListener('beforeRemove', (event) => {
        if (!guard.current.isDirty || guard.current.saving) return;

        event.preventDefault();
        Alert.alert(t('profile.unsavedTitle'), t('profile.unsavedBody'), [
          { text: t('profile.keepEditing'), style: 'cancel' },
          {
            text: t('profile.discard'),
            style: 'destructive',
            onPress: () => navigation.dispatch(event.data.action),
          },
        ]);
      }),
    [navigation, t],
  );

  const busy = save.isPending || preview.isPending;
  const personalOpen = !isCollapsed(CV_PERSONAL_CARD_KEY);
  const personalHasError = FIELDS.some(
    (field) => field !== 'sections' && form.formState.errors[field] !== undefined,
  );

  const status = isDirty
    ? t('cv.unsavedChanges')
    : cv.is_saved && cv.updated_at
      ? t('cv.lastSaved', { date: formatDate(cv.updated_at) })
      : null;

  return (
    <FormProvider {...form}>
      <KeyboardAvoidingView
        className="flex-1 bg-background"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ paddingTop: insets.top }}
      >
        <Header title={t('cv.title')} onBack={() => router.back()} />

        <ScrollView
          contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}
          contentContainerClassName="px-4 pt-1 gap-3"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* One CV per student: the one built below, or a PDF they already have. */}
          <CvChoiceCard cv={cv} />

          <View className="flex-row items-start gap-2 rounded-lg border border-primary/15 bg-primary-soft px-3 py-2">
            <Info size={15} color={colors.primary} />
            <View className="flex-1">
              <Text className="text-[13px] leading-5">{t('cv.englishNotice')}</Text>
              {cv.is_saved ? null : (
                <Text variant="caption" className="leading-5">
                  {t('cv.notSavedYet')}
                </Text>
              )}
            </View>
          </View>

          {/* Photo and personal details: one card, folding like the sections below. */}
          <View
            className={cn(
              'overflow-hidden rounded-lg border bg-card',
              personalHasError ? 'border-destructive' : 'border-border',
            )}
          >
            <CvCardHeader
              kind="personal"
              icon={User}
              title={t('cv.sectionPersonal')}
              open={personalOpen}
              onPress={() => toggle(CV_PERSONAL_CARD_KEY)}
            />
            {personalOpen ? (
              <View className="gap-3 border-t border-border p-2.5">
                <CvPhotoRow photoUrl={cv.photo_url} name={form.getValues('full_name')} />
                <CvPersonalFields />
              </View>
            ) : null}
          </View>

          <CvSectionList />
        </ScrollView>

        {/* Pinned: a long form must never hide its own Save button. */}
        <View
          className="absolute bottom-0 left-0 right-0 border-t border-border bg-card px-4 pt-2"
          style={{ paddingBottom: insets.bottom + 10 }}
        >
          {status ? (
            <Text variant="caption" className="mb-1 text-center">
              {status}
            </Text>
          ) : null}

          <View className="flex-row gap-2.5">
            <View className="flex-1">
              <Button
                label={t('cv.quickPreview')}
                variant="outline"
                icon={Eye}
                fullWidth
                disabled={busy}
                onPress={() => setPreviewValues(form.getValues())}
              />
            </View>
            <View className="flex-1">
              <Button
                label={t('cv.save')}
                icon={Check}
                fullWidth
                loading={save.isPending && previewValues === null}
                disabled={busy || (cv.is_saved && !isDirty)}
                onPress={submit}
              />
            </View>
          </View>
        </View>

        <CvQuickPreview
          values={previewValues}
          photoUrl={cv.photo_url}
          pdfBusy={busy}
          onOpenPdf={saveAndOpenPdf}
          onClose={() => setPreviewValues(null)}
        />
      </KeyboardAvoidingView>
    </FormProvider>
  );
}

function Header({ title, onBack }: { title: string; onBack: () => void }) {
  const { t } = useTranslation();

  return (
    <View className="flex-row items-center gap-1 px-4 py-1.5">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.back')}
        hitSlop={12}
        onPress={onBack}
        className="-ml-2 h-11 w-11 items-center justify-center rounded-full active:bg-muted"
      >
        <ChevronLeft size={24} color={colors.foreground} />
      </Pressable>

      <Text variant="title">{title}</Text>
    </View>
  );
}
