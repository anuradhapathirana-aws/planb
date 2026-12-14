import { Modal, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Download } from '@/components/icons';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { useToast } from '@/components/ui/Toast';
import { openStoreListing } from './useAppUpdate';
import { UpdateHero } from './UpdateHero';

export interface UpdateAvailableSheetProps {
  visible: boolean;
  storeUrl: string;
  latest: string | null;
  installed: string | null;
  /** "Later", a tap on the scrim and Android's back all mean this. */
  onLater: () => void;
}

/**
 * "A new version is ready" — the soft half of the update check, as a bottom
 * sheet that rises over Home (root CLAUDE.md §8: a modal on mobile is a sheet).
 *
 * This build still works, so it asks rather than blocks: every way out of the
 * sheet is "Later", which puts it off for a day (`useUpdatePrompt`). "Update
 * now" opens the store and leaves the sheet in place — a student who comes back
 * without updating still has both choices in front of them.
 *
 * Its own `Modal` rather than `Sheet`: `Sheet` draws a title row with a close
 * button, and here the brand panel is the header.
 */
export function UpdateAvailableSheet({ visible, storeUrl, latest, installed, onLater }: UpdateAvailableSheetProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onLater} statusBarTranslucent>
      <View className="flex-1 justify-end bg-black/50">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('appUpdate.later')}
          className="flex-1"
          onPress={onLater}
        />

        <View
          accessibilityViewIsModal
          className="rounded-t-[16px] bg-card px-4"
          style={{ paddingBottom: insets.bottom + 12 }}
        >
          <View className="items-center py-3">
            <View className="h-1 w-10 rounded-full bg-border" />
          </View>

          <UpdateHero pill={latest ? t('appUpdate.versionPill', { version: latest }) : null} />

          <View className="items-center px-2 pt-4">
            <Text variant="title" accessibilityRole="header" className="text-center">
              {t('appUpdate.availableTitle')}
            </Text>
            <Text variant="caption" className="mt-1.5 text-center leading-5">
              {t('appUpdate.availableBody')}
            </Text>
            {installed ? (
              <Text variant="caption" className="mt-2 text-center leading-5">
                {t('appUpdate.yourVersion', { version: installed })}
              </Text>
            ) : null}
          </View>

          <View className="mt-4 gap-1">
            <Button
              label={t('appUpdate.updateNow')}
              size="lg"
              icon={Download}
              fullWidth
              onPress={() => {
                openStoreListing(storeUrl).catch(() => toast.error(t('appUpdate.storeFailed')));
              }}
            />
            <Button label={t('appUpdate.later')} variant="ghost" fullWidth onPress={onLater} />
          </View>
        </View>
      </View>
    </Modal>
  );
}
