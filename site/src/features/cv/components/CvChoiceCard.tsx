import { useRef, useState } from 'react';
import type { DragEvent, ReactNode } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import { toast } from 'sonner';
import { CheckCircle2, Download, FilePen, FileUp, Loader2, RefreshCw, Trash2, UploadCloud } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { chooseCv, downloadCvFile, removeCvFile, uploadCvFile } from '@/api/cv.api';
import { useSetCv } from '@/features/cv/queries';
import { cn } from '@/lib/utils';
import { formatDate } from '@shared/lib/formatters';
import { getValidationErrors } from '@shared/lib/serverErrors';
import type { StudentCv } from '@shared/types/cv';
import type { StudentCvSource } from '@shared/types/student';

/** Mirrors `UploadProfileCvRequest`: `mimes:pdf`, `max:5120` (KB). */
const PDF_MAX_BYTES = 5 * 1024 * 1024;

/** The tile buttons: 44px tall on a phone (tap target), compact on a laptop. */
const TILE_BUTTON = 'h-10 sm:h-8';

/**
 * A student has **one** CV: the one they build on this page, or a PDF they
 * already have. This card shows both and which one is in use — the one Plan B
 * sends to employers and sees in the admin panel.
 *
 * The newest one saved or uploaded is put in use automatically; "Use this CV"
 * switches back. Neither is ever deleted by switching, so building a CV after
 * uploading one (or the other way round) loses nothing.
 *
 * The PDF saves on its own, apart from the CV form, so an upload never waits
 * on — or throws away — half-typed CV edits.
 */
export function CvChoiceCard({ cv }: { cv: StudentCv }) {
  const { t } = useTranslation();
  const setCv = useSetCv();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const onError = (error: unknown) => {
    const errors = getValidationErrors(error);
    const serverMessage = errors?.cv?.[0] ?? errors?.source?.[0];
    const status = axios.isAxiosError(error) ? (error.response?.status ?? 0) : 0;

    if (serverMessage) toast.error(serverMessage);
    // 419/429/5xx are toasted by the API client already.
    else if (status !== 419 && status !== 429 && status < 500) toast.error(t('common.genericError'));
  };

  const upload = useMutation({
    mutationFn: uploadCvFile,
    onSuccess: (next) => {
      setCv(() => next);
      toast.success(t('cv.uploadDone'));
    },
    onError,
  });

  const remove = useMutation({
    mutationFn: removeCvFile,
    onSuccess: (next) => {
      setCv(() => next);
      toast.success(t('cv.uploadRemoved'));
    },
    onError,
  });

  const choose = useMutation({
    mutationFn: (source: StudentCvSource) => chooseCv(source),
    onSuccess: (next) => {
      setCv(() => next);
      toast.success(t('cv.chosen'));
    },
    onError,
  });

  const download = useMutation({ mutationFn: downloadCvFile, onError });

  const busy = upload.isPending || remove.isPending || choose.isPending;

  function attach(file: File | undefined) {
    if (!file || busy) return;

    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      toast.error(t('cv.uploadWrongType'));
      return;
    }

    if (file.size > PDF_MAX_BYTES) {
      toast.error(t('cv.uploadTooLarge'));
      return;
    }

    upload.mutate(file);
  }

  const pick = () => inputRef.current?.click();

  const dropHandlers = {
    onDragOver: (event: DragEvent<HTMLElement>) => {
      event.preventDefault();
      setDragging(true);
    },
    onDragLeave: () => setDragging(false),
    onDrop: (event: DragEvent<HTMLElement>) => {
      event.preventDefault();
      setDragging(false);
      attach(event.dataTransfer.files[0]);
    },
  };

  const file = cv.upload;

  return (
    <section className="space-y-2.5 rounded-lg border bg-card p-3" aria-labelledby="cv-choice-title">
      <div>
        <h2 id="cv-choice-title" className="text-sm font-semibold text-foreground">
          {t('cv.choiceTitle')}
        </h2>
        <p className="text-xs text-muted-foreground">{t('cv.choiceBody')}</p>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <ChoiceTile
          icon={<FilePen className="size-4" aria-hidden="true" />}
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
              type="button"
              size="sm"
              variant="outline"
              className={TILE_BUTTON}
              disabled={busy}
              onClick={() => choose.mutate('built')}
            >
              {choose.isPending && choose.variables === 'built' ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <CheckCircle2 aria-hidden="true" />
              )}
              {t('cv.useThis')}
            </Button>
          ) : null}
        </ChoiceTile>

        {file.has_file ? (
          <ChoiceTile
            icon={<FileUp className="size-4" aria-hidden="true" />}
            title={t('cv.uploadTitle')}
            active={cv.active === 'uploaded'}
            detail={file.file_name ?? t('cv.uploadTitle')}
            note={file.uploaded_at ? t('cv.uploadedOn', { date: formatDate(file.uploaded_at) }) : null}
            dropProps={dropHandlers}
            dragging={dragging}
          >
            {cv.active !== 'uploaded' ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className={TILE_BUTTON}
                disabled={busy}
                onClick={() => choose.mutate('uploaded')}
              >
                {choose.isPending && choose.variables === 'uploaded' ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCircle2 aria-hidden="true" />
                )}
                {t('cv.useThis')}
              </Button>
            ) : null}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className={TILE_BUTTON}
              disabled={download.isPending}
              onClick={() => download.mutate()}
              aria-label={t('cv.uploadDownload')}
            >
              {download.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Download aria-hidden="true" />}
              <span className="max-sm:sr-only">{t('cv.uploadDownload')}</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className={TILE_BUTTON}
              disabled={busy}
              onClick={pick}
              aria-label={t('cv.uploadReplace')}
            >
              {upload.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <RefreshCw aria-hidden="true" />}
              <span className="max-sm:sr-only">{t('cv.uploadReplace')}</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className={cn(TILE_BUTTON, 'text-destructive hover:text-destructive')}
              disabled={busy}
              onClick={() => setConfirmRemove(true)}
              aria-label={t('cv.uploadRemove')}
            >
              {remove.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Trash2 aria-hidden="true" />}
              <span className="max-sm:sr-only">{t('cv.uploadRemove')}</span>
            </Button>
          </ChoiceTile>
        ) : (
          <button
            type="button"
            {...dropHandlers}
            onClick={pick}
            disabled={busy}
            className={cn(
              'flex min-h-24 flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed border-input px-3 py-3 text-center transition-colors',
              'hover:border-primary/60 hover:bg-primary-soft focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none',
              dragging && 'border-primary bg-primary-soft',
            )}
          >
            {upload.isPending ? (
              <Loader2 className="size-5 animate-spin text-primary" aria-hidden="true" />
            ) : (
              <UploadCloud className="size-5 text-primary" aria-hidden="true" />
            )}
            <span className="text-sm font-medium text-foreground">{t('cv.uploadPrompt')}</span>
            <span className="text-xs text-muted-foreground">{t('cv.uploadTypes')}</span>
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(event) => {
          attach(event.target.files?.[0]);
          // Picking the same file again after a refusal must fire `change` again.
          event.target.value = '';
        }}
      />

      <ConfirmDialog
        open={confirmRemove}
        title={t('cv.uploadRemoveConfirm')}
        body={cv.is_saved ? t('cv.uploadRemoveKeepsBuilt') : t('cv.uploadRemoveLeavesNone')}
        confirmLabel={t('cv.uploadRemove')}
        destructive
        onCancel={() => setConfirmRemove(false)}
        onConfirm={() => {
          setConfirmRemove(false);
          remove.mutate();
        }}
      />
    </section>
  );
}

function ChoiceTile({
  icon,
  title,
  active,
  detail,
  note,
  children,
  dropProps,
  dragging = false,
}: {
  icon: ReactNode;
  title: string;
  active: boolean;
  detail: string;
  note: string | null;
  children?: ReactNode;
  dropProps?: Record<string, (event: DragEvent<HTMLElement>) => void>;
  dragging?: boolean;
}) {
  const { t } = useTranslation();

  return (
    <div
      {...dropProps}
      className={cn(
        'flex flex-col gap-2 rounded-md border p-3 transition-colors',
        active ? 'border-primary bg-primary-soft' : 'bg-background',
        dragging && 'ring-2 ring-primary ring-offset-1',
      )}
    >
      <div className="flex items-start gap-2">
        <span
          className={cn(
            'mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md',
            active ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground',
          )}
        >
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-foreground">
            {title}
            {active ? (
              <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-foreground">
                {t('cv.inUse')}
              </span>
            ) : null}
          </p>
          <p className="truncate text-xs text-muted-foreground" title={detail}>
            {detail}
          </p>
          {note ? <p className="text-xs text-muted-foreground">{note}</p> : null}
        </div>
      </div>
      {children ? <div className="flex flex-wrap items-center gap-1">{children}</div> : null}
    </div>
  );
}
