import { View } from 'react-native';
import { Image } from 'expo-image';

import { colors } from '@shared/theme/tokens';
import { ArrowUp } from '@/components/icons';
import { Text } from '@/components/ui/Text';
import { useAppConfig } from '@/features/intro/useAppConfig';

const LOGO_SIZE = 76;

/**
 * The navy, logo-led top of both update messages — the sheet on Home and the
 * "update required" screen — so the two read as one family.
 *
 * The logo is the one uploaded under Settings > App Intro when there is one,
 * the bundled badge otherwise, the same choice the sign-in screen makes. The
 * gold arrow badge says "update" without words; the pill names the version.
 *
 * The soft rings are decoration only, hidden from screen readers. `framed`
 * draws the navy panel itself, for a white sheet; leave it off on a screen
 * that is already navy.
 */
export function UpdateHero({ pill, framed = true }: { pill: string | null; framed?: boolean }) {
  const logoUrl = useAppConfig().data?.logo_url;

  return (
    <View className={framed ? 'items-center overflow-hidden rounded-xl bg-surface px-4 pb-5 pt-6' : 'items-center'}>
      {framed ? (
        <View
          pointerEvents="none"
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          className="absolute inset-0"
        >
          <View className="absolute -right-10 -top-12 h-40 w-40 rounded-full bg-white/5" />
          <View className="absolute -bottom-16 -left-10 h-44 w-44 rounded-full bg-white/5" />
        </View>
      ) : null}

      <View>
        <View
          className="overflow-hidden rounded-full border-[3px] border-accent bg-card"
          style={{ width: LOGO_SIZE, height: LOGO_SIZE }}
        >
          {/* No `className` on expo-image — NativeWind does not register it. */}
          <Image
            source={logoUrl ? { uri: logoUrl } : require('../../../assets/logo.png')}
            placeholder={require('../../../assets/logo.png')}
            style={{ width: LOGO_SIZE - 6, height: LOGO_SIZE - 6 }}
            contentFit="cover"
            cachePolicy="memory-disk"
            accessibilityIgnoresInvertColors
          />
        </View>

        <View className="absolute -bottom-1 -right-1 h-8 w-8 items-center justify-center rounded-full border-2 border-surface bg-accent">
          <ArrowUp size={16} color={colors['accent-foreground']} strokeWidth={2.75} />
        </View>
      </View>

      {pill ? (
        <View className="mt-4 rounded-full bg-accent px-3 py-1">
          <Text variant="none" className="text-[12px] font-semibold leading-5 text-accent-foreground">
            {pill}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
