import { Alert } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import type { StudentProfile } from '@shared/types/studentAuth';
import { errorMessage } from '@/api/client';
import { deleteProfilePhoto, uploadProfilePhoto } from '@/api/profile.api';
import { useToast } from '@/components/ui/Toast';
import { getImagePicker, isImagePickerAvailable, type ImagePickerOptions } from '@/lib/imagePicker';
import { queryClient } from '@/lib/queryClient';
import { useAuthStore } from '@/stores/authStore';

/**
 * Changing the profile photo — from Edit profile, and from the CV Builder,
 * whose photo IS the profile photo (one face everywhere, decided with the
 * client). It saves on its own, apart from either form.
 *
 * `onChanged` lets a screen update its own copy, e.g. the CV's `photo_url`.
 */
export function useProfilePhoto(onChanged?: (student: StudentProfile) => void) {
  const { t } = useTranslation();
  const toast = useToast();
  const setStudent = useAuthStore((state) => state.setStudent);

  /*
   * A dev client built before `expo-image-picker` was added carries no native
   * module for it (see src/lib/imagePicker.ts). The screen explains itself
   * rather than pretending the control works.
   */
  const canPick = isImagePickerAvailable();

  const mutation = useMutation({
    mutationFn: (uri: string | null) => (uri ? uploadProfilePhoto(uri) : deleteProfilePhoto()),
    onSuccess: (updated, uri) => {
      setStudent(updated);
      queryClient.setQueryData(['auth', 'me'], updated);
      onChanged?.(updated);

      toast.success(uri ? t('profile.photoUpdated') : t('profile.photoRemoved'));
    },
    onError: (error) => toast.error(errorMessage(error, t('common.genericError'))),
  });

  async function pick(fromCamera: boolean) {
    const imagePicker = getImagePicker();

    if (!imagePicker) {
      toast.error(t('profile.photoUnavailable'));
      return;
    }

    const permission = fromCamera
      ? await imagePicker.requestCameraPermissionsAsync()
      : await imagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      toast.error(t('profile.photoPermission'));
      return;
    }

    const options: ImagePickerOptions = {
      mediaTypes: ['images'],
      allowsEditing: true,
      // Square, because the avatar is a circle everywhere it appears.
      aspect: [1, 1],
      /*
       * The backend re-encodes to 600x600 regardless, so uploading a 12MP
       * original would only be slow and expensive on a Sri Lankan mobile
       * connection.
       */
      quality: 0.8,
    };

    const result = fromCamera
      ? await imagePicker.launchCameraAsync(options)
      : await imagePicker.launchImageLibraryAsync(options);

    const asset = result.canceled ? null : result.assets[0];

    if (asset) mutation.mutate(asset.uri);
  }

  /** Camera, library, or (when there is one) remove — the OS action sheet. */
  function chooseSource(hasPhoto: boolean) {
    Alert.alert(t('profile.changePhotoAction'), undefined, [
      { text: t('profile.takePhoto'), onPress: () => void pick(true) },
      { text: t('profile.choosePhoto'), onPress: () => void pick(false) },
      ...(hasPhoto
        ? [{ text: t('profile.removePhoto'), style: 'destructive' as const, onPress: confirmRemove }]
        : []),
      { text: t('common.cancel'), style: 'cancel' as const },
    ]);
  }

  function confirmRemove() {
    Alert.alert(t('profile.removePhotoConfirm'), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('profile.removePhoto'),
        style: 'destructive',
        onPress: () => mutation.mutate(null),
      },
    ]);
  }

  return { canPick, pending: mutation.isPending, chooseSource, confirmRemove };
}
