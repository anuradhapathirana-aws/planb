import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Download } from '@/components/icons';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { useToast } from '@/components/ui/Toast';
import { UpdateHero } from '@/features/update/UpdateHero';
import { openStoreListing, useAppUpdate } from '@/features/update/useAppUpdate';
import { useStatusBarStyle } from '@/lib/useStatusBarStyle';

/**
 * "Update required" — the app is older than the minimum the server accepts.
 *
 * A dead end on purpose: the store button is the only way forward. The launch
 * gate reaches this with `replace`, so there is nothing behind it for Android's
 * back button to return to, and back simply leaves the app.
 *
 * Shown only when the server raised `MOBILE_*_MIN_VERSION` above this build
 * (backend config/mobile_app.php). Navy, like the other pre-sign-in screens,
 * with the same logo-led hero as the "new version" sheet on Home.
 */
export default function UpdateRequiredScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { storeUrl, installed, minimum, latest } = useAppUpdate();

  useStatusBarStyle('light');

  // The store has the latest build, so that is the number worth naming.
  const target = latest ?? minimum;

  return (
    <View
      className="flex-1 overflow-hidden bg-surface px-6"
      style={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 20 }}
    >
      {/* Decoration only. */}
      <View
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        className="absolute inset-0"
      >
        <View className="absolute -right-24 -top-20 h-72 w-72 rounded-full bg-white/5" />
        <View className="absolute -bottom-28 -left-24 h-80 w-80 rounded-full bg-white/5" />
      </View>

      <View className="flex-1 justify-center">
        <UpdateHero framed={false} pill={t('appUpdate.requiredPill')} />

        <Text
          variant="none"
          accessibilityRole="header"
          className="mt-5 text-center text-[24px] font-bold leading-9 text-white"
        >
          {t('appUpdate.requiredTitle')}
        </Text>
        <Text variant="none" className="mt-2 text-center text-[15px] font-normal leading-6 text-surface-muted">
          {t('appUpdate.requiredBody')}
        </Text>

        {installed && target ? (
          <View className="mt-6 flex-row rounded-lg border border-surface-border bg-white/5">
            <VersionCell label={t('appUpdate.yourVersionLabel')} value={installed} />
            <View className="w-px bg-surface-border" />
            <VersionCell label={t('appUpdate.latestVersionLabel')} value={target} highlight />
          </View>
        ) : null}
      </View>

      {storeUrl ? (
        <Button
          label={t('appUpdate.updateNow')}
          variant="accent"
          size="lg"
          icon={Download}
          fullWidth
          onPress={() => {
            openStoreListing(storeUrl).catch(() => toast.error(t('appUpdate.storeFailed')));
          }}
        />
      ) : null}
    </View>
  );
}

function VersionCell({ label, value, highlight = false }: { label: string; value: string; highlight?: boolean }) {
  return (
    <View className="flex-1 items-center px-3 py-3">
      <Text variant="none" className="text-[11px] font-semibold uppercase leading-5 tracking-widest text-surface-muted">
        {label}
      </Text>
      {/* Gold on this navy is about 6:1, well inside AA. */}
      <Text
        variant="none"
        className={
          highlight
            ? 'text-[17px] font-bold leading-7 text-accent'
            : 'text-[17px] font-bold leading-7 text-white'
        }
      >
        {value}
      </Text>
    </View>
  );
}
