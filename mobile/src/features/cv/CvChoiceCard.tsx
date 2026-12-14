import type { ReactNode } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import {
  CheckCircle2,
  CloudUpload,
  Eye,
  FilePen,
  FileUp,
  RefreshCw,
  Trash2,
  type LucideIcon,
} from '@/components/icons';
import { formatDate } from '@shared/lib/formatters';
import type { StudentCv } from '@shared/types/cv';
import type { StudentCvSource } from '@shared/types/student';
import { colors } from '@shared/theme/tokens';
import { chooseCv, fetchCvUploadLink, removeCvFile, uploadCvFile } from '@/api/cv.api';
import { errorMessage } from '@/api/client';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/cn';
import { getDocumentPicker } from '@/lib/documentPicker';
import { openExternalUrl } from '@/lib/webBrowser';
import { setCvData } from './useCv';

/** Mirrors `UploadProfileCvRequest`: `mimes:pdf`, `max:5120` (KB). */
const PDF_MAX_BYTES = 5 * 1024 * 1024;

/**
 * A student has **one** CV: the one they build on this screen, or a PDF they
 * already have. This card shows both and which one is in use — the one Plan B
 * sends to employers and sees in the admin panel.
 *
 * The newest one saved or uploaded is put in use automatically; "Use this CV"
 * switches back. Switching never deletes the other one.
 *
 * The PDF saves on its own, apart from the CV form, so an upload never waits
 * on — or throws away — half-typed CV edits.
 */
export function CvChoiceCard({ cv }: { cv: StudentCv }) {
  const { t } = useTranslation();
  const toast = useToast();

  const onError = (error: unknown) => toast.error(errorMessage(error, t('common.genericError')));

  const upload = useMutation({
    mutationFn: uploadCvFile,
    onSuccess: (next) => {
      setCvData(() => next);
      toast.success(t('cv.uploadDone'));
    },
    onError,
  });

  const remove = useMutation({
    mutationFn: removeCvFile,
    onSuccess: (next) => {
      setCvData(() => next);
      toast.success(t('cv.uploadRemoved'));
    },
    onError,
  });

  const choose = useMutation({
    mutationFn: (source: StudentCvSource) => chooseCv(source),
    onSuccess: (next) => {
      setCvData(() => next);
      toast.success(t('cv.chosen'));
    },
    onError,
  });

  const view = useMutation({
    mutationFn: async () => openExternalUrl((await fetchCvUploadLink()).url),
    onError: (error) => toast.error(errorMessage(error, t('cv.downloadFailed'))),
  });

  const busy = upload.isPending || remove.isPending || choose.isPending;

  async function pick() {
    const picker = getDocumentPicker();

    if (!picker) {
      toast.error(t('cv.uploadUnavailable'));
      return;
    }

    const result = await picker.getDocumentAsync({
      type: 'application/pdf',
      // The upload reads the file later, so it needs a copy the app can reach.
      copyToCacheDirectory: true,
      multiple: false,
    });

    const asset = result.canceled ? null : result.assets[0];
    if (!asset) return;

    const name = asset.name ?? 'CV.pdf';

    // Some file providers report no MIME type, so the name counts too.
    if (asset.mimeType !== 'application/pdf' && !name.toLowerCase().endsWith('.pdf')) {
      toast.error(t('cv.uploadWrongType'));
      return;
    }

    if (asset.size !== undefined && asset.size > PDF_MAX_BYTES) {
      toast.error(t('cv.uploadTooLarge'));
      return;
    }

    upload.mutate({ uri: asset.uri, name });
  }

  function confirmRemove() {
    Alert.alert(
      t('cv.uploadRemoveConfirm'),
      cv.is_saved ? t('cv.uploadRemoveKeepsBuilt') : t('cv.uploadRemoveLeavesNone'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('cv.uploadRemove'), style: 'destructive', onPress: () => remove.mutate() },
      ],
    );
  }

  const file = cv.upload;

  return (
    <Card className="gap-2.5 p-3">
      <View>
        <Text variant="heading">{t('cv.choiceTitle')}</Text>
        <Text variant="caption" className="mt-0.5 leading-5">
          {t('cv.choiceBody')}
        </Text>
      </View>

      <ChoiceTile
        icon={FilePen}
        title={t('cv.builtTitle')}
        active={cv.active === 'built'}
        detail={
          cv.is_saved && cv.updated_at
            ? t('cv.lastSaved', { date: formatDate(cv.updated_at) })
            : t('cv.builtNotSaved')
        }
        note={cv.active === 'uploaded' ? t('cv.builtSaveHint') : null}
      >
        {cv.active !== 'built' && cv.is_saved ? (
          <Button
            label={t('cv.useThis')}
            variant="outline"
            size="sm"
            icon={CheckCircle2}
            loading={choose.isPending && choose.variables === 'built'}
            disabled={busy}
            onPress={() => choose.mutate('built')}
          />
        ) : null}
      </ChoiceTile>

      {file.has_file ? (
        <ChoiceTile
          icon={FileUp}
          title={t('cv.uploadTitle')}
          active={cv.active === 'uploaded'}
          detail={file.file_name ?? t('cv.uploadTitle')}
          note={file.uploaded_at ? t('cv.uploadedOn', { date: formatDate(file.uploaded_at) }) : null}
        >
          {cv.active !== 'uploaded' ? (
            <Button
              label={t('cv.useThis')}
              variant="outline"
              size="sm"
              icon={CheckCircle2}
              loading={choose.isPending && choose.variables === 'uploaded'}
              disabled={busy}
              onPress={() => choose.mutate('uploaded')}
            />
          ) : null}
          <Button
            label={t('cv.uploadView')}
            variant="ghost"
            size="sm"
            icon={Eye}
            loading={view.isPending}
            onPress={() => view.mutate()}
          />
          <Button
            label={t('cv.uploadReplace')}
            variant="ghost"
            size="sm"
            icon={RefreshCw}
            loading={upload.isPending}
            disabled={busy}
            onPress={() => void pick()}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('cv.uploadRemove')}
            disabled={busy}
            hitSlop={4}
            onPress={confirmRemove}
            className={cn(
              'h-11 w-11 items-center justify-center rounded-full active:bg-destructive-soft',
              busy && 'opacity-50',
            )}
          >
            <Trash2 size={18} color={colors.destructive} />
          </Pressable>
        </ChoiceTile>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t('cv.uploadPrompt')}. ${t('cv.uploadTypesApp')}`}
          disabled={busy}
          onPress={() => void pick()}
          className="min-h-[56px] flex-row items-center gap-3 rounded-lg border-2 border-dashed border-border px-3 py-2 active:bg-primary-soft"
        >
          <CloudUpload size={22} color={colors.primary} />
          <View className="flex-1">
            <Text className="text-[14px] font-medium leading-5">
              {upload.isPending ? t('common.loading') : t('cv.uploadPrompt')}
            </Text>
            <Text variant="caption">{t('cv.uploadTypesApp')}</Text>
          </View>
        </Pressable>
      )}
    </Card>
  );
}

function ChoiceTile({
  icon: Icon,
  title,
  active,
  detail,
  note,
  children,
}: {
  icon: LucideIcon;
  title: string;
  active: boolean;
  detail: string;
  note: string | null;
  children?: ReactNode;
}) {
  const { t } = useTranslation();

  return (
    <View
      className={cn(
        'gap-1.5 rounded-lg border px-3 py-2.5',
        active ? 'border-primary bg-primary-soft' : 'border-border bg-card',
      )}
    >
      <View className="flex-row items-start gap-3">
        <View
          className={cn(
            'h-9 w-9 items-center justify-center rounded-md',
            active ? 'bg-primary' : 'bg-muted',
          )}
        >
          <Icon size={18} color={active ? colors['primary-foreground'] : colors['muted-foreground']} />
        </View>

        <View className="flex-1">
          <View className="flex-row flex-wrap items-center gap-2">
            <Text className="font-semibold">{title}</Text>
            {active ? (
              <View className="rounded-full bg-primary px-2 py-0.5">
                <Text className="text-[11px] font-semibold text-primary-foreground">
                  {t('cv.inUse')}
                </Text>
              </View>
            ) : null}
          </View>
          <Text variant="caption" numberOfLines={1}>
            {detail}
          </Text>
          {note ? <Text variant="caption">{note}</Text> : null}
        </View>
      </View>

      {children ? <View className="flex-row flex-wrap items-center gap-1">{children}</View> : null}
    </View>
  );
}
