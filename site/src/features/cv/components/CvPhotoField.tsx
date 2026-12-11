import { useRef, useState } from 'react';
import type { DragEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import { toast } from 'sonner';
import { Camera, Loader2, Trash2, UploadCloud } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { deleteProfilePhoto, uploadProfilePhoto } from '@/api/profile.api';
import { useSetProfile } from '@/features/profile/queries';
import { useSetCv } from '@/features/cv/queries';
import { cn } from '@/lib/utils';
import { getValidationErrors } from '@shared/lib/serverErrors';

/** Mirrors `UploadProfilePhotoRequest`: `mimes:jpeg,jpg,png`, `max:2048` (KB). */
const PHOTO_TYPES = ['image/jpeg', 'image/png'];
const PHOTO_MAX_BYTES = 2048 * 1024;

/**
 * The CV's photo, which IS the profile photo (decided with the client): one
 * face everywhere, and changing it here changes the profile too. So it saves on
 * its own through the profile endpoint, apart from the CV form — a new photo
 * never waits on, or discards, half-typed CV edits.
 *
 * A dropzone, per the sectioned-form standard: click or drop a file; once there
 * is a photo it fills the box with change/remove buttons over it.
 */
export function CvPhotoField({ photoUrl }: { photoUrl: string | null }) {
  const { t } = useTranslation();
  const setProfile = useSetProfile();
  const setCv = useSetCv();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const photo = useMutation({
    mutationFn: (file: File | null) => (file ? uploadProfilePhoto(file) : deleteProfilePhoto()),
    onSuccess: (student, file) => {
      setProfile(student);
      setCv((cv) => ({ ...cv, photo_url: student.profile_photo_url }));
      toast.success(file ? t('profile.photoUpdated') : t('profile.photoRemoved'));
    },
    onError: (error) => {
      const serverMessage = getValidationErrors(error)?.photo?.[0];
      const status = axios.isAxiosError(error) ? (error.response?.status ?? 0) : 0;

      if (serverMessage) toast.error(serverMessage);
      // 419/429/5xx are toasted by the API client already.
      else if (status !== 419 && status !== 429 && status < 500) toast.error(t('common.genericError'));
    },
  });

  function attach(file: File | undefined) {
    if (!file) return;

    if (!PHOTO_TYPES.includes(file.type)) {
      toast.error(t('site.portal.profile.photoWrongType'));
      return;
    }

    if (file.size > PHOTO_MAX_BYTES) {
      toast.error(t('site.portal.profile.photoTooLarge'));
      return;
    }

    photo.mutate(file);
  }

  function onDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    setDragging(false);
    if (!photo.isPending) attach(event.dataTransfer.files[0]);
  }

  const dropHandlers = {
    onDragOver: (event: DragEvent<HTMLElement>) => {
      event.preventDefault();
      setDragging(true);
    },
    onDragLeave: () => setDragging(false),
    onDrop,
  };

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      {photoUrl ? (
        <div
          {...dropHandlers}
          className={cn(
            'relative size-32 shrink-0 overflow-hidden rounded-lg border bg-muted',
            dragging && 'ring-2 ring-primary ring-offset-2',
          )}
        >
          <img src={photoUrl} alt={t('cv.sectionPhoto')} className="size-full object-cover" />
          <div className="absolute inset-x-1.5 bottom-1.5 flex justify-end gap-1">
            <Button
              type="button"
              size="icon-sm"
              variant="secondary"
              className="bg-background/90"
              disabled={photo.isPending}
              onClick={() => inputRef.current?.click()}
              aria-label={t('cv.changePhoto')}
            >
              {photo.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Camera aria-hidden="true" />}
            </Button>
            <Button
              type="button"
              size="icon-sm"
              variant="secondary"
              className="bg-background/90 text-destructive hover:text-destructive"
              disabled={photo.isPending}
              onClick={() => setConfirmRemove(true)}
              aria-label={t('profile.removePhoto')}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          {...dropHandlers}
          onClick={() => inputRef.current?.click()}
          disabled={photo.isPending}
          className={cn(
            'flex h-32 w-full shrink-0 flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-input px-3 text-center transition-colors sm:w-48',
            'hover:border-primary/60 hover:bg-primary-soft focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none',
            dragging && 'border-primary bg-primary-soft',
          )}
        >
          {photo.isPending ? (
            <Loader2 className="size-6 animate-spin text-primary" aria-hidden="true" />
          ) : (
            <UploadCloud className="size-6 text-primary" aria-hidden="true" />
          )}
          <span className="text-sm font-medium text-foreground">{t('cv.photoUpload')}</span>
          <span className="text-xs text-muted-foreground">{t('cv.photoTypes')}</span>
        </button>
      )}

      <p className="text-xs text-muted-foreground sm:max-w-56">{t('cv.photoShared')}</p>

      <input
        ref={inputRef}
        type="file"
        accept={PHOTO_TYPES.join(',')}
        className="hidden"
        onChange={(event) => {
          attach(event.target.files?.[0]);
          // Picking the same file again after a refusal must fire `change` again.
          event.target.value = '';
        }}
      />

      <ConfirmDialog
        open={confirmRemove}
        title={t('profile.removePhotoConfirm')}
        confirmLabel={t('profile.removePhoto')}
        destructive
        onCancel={() => setConfirmRemove(false)}
        onConfirm={() => {
          setConfirmRemove(false);
          photo.mutate(null);
        }}
      />
    </div>
  );
}
