import { Pressable, View } from 'react-native';

import { ChevronDown, ChevronRight, type LucideIcon } from '@/components/icons';
import { colors } from '@shared/theme/tokens';
import { Text } from '@/components/ui/Text';
import { cn } from '@/lib/cn';
import { CV_CARD_TONES, type CvCardKind } from './cvSectionColors';

/**
 * The coloured, tappable band at the top of every builder card. The colour
 * says which section it is at a glance; the chevron says it folds.
 *
 * `count` is how many rows the section holds; leave it out for a card that has
 * no rows (personal details).
 */
export function CvCardHeader({
  kind,
  icon: Icon,
  title,
  count,
  open,
  onPress,
}: {
  kind: CvCardKind;
  icon: LucideIcon;
  title: string;
  count?: number;
  open: boolean;
  onPress: () => void;
}) {
  const tone = CV_CARD_TONES[kind];
  const Chevron = open ? ChevronDown : ChevronRight;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      accessibilityLabel={count === undefined ? title : `${title}, ${count}`}
      onPress={onPress}
      className={cn('min-h-[52px] flex-row items-center gap-2.5 px-2.5 py-1.5 active:opacity-80', tone.band)}
    >
      <View className={cn('h-8 w-8 items-center justify-center rounded-md', tone.chip)}>
        <Icon size={16} color={tone.icon} />
      </View>

      <Text numberOfLines={1} className="flex-1 text-[15px] font-semibold leading-6 text-foreground">
        {title}
      </Text>

      {count === undefined ? null : (
        <View className="min-w-[24px] items-center rounded-full bg-card px-2 py-0.5">
          <Text className="text-[12px] font-semibold tabular-nums text-foreground">{count}</Text>
        </View>
      )}

      <Chevron size={18} color={colors.foreground} />
    </Pressable>
  );
}
