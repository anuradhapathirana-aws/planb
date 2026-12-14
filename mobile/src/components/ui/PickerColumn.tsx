import { useEffect, useRef } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { cn } from '@/lib/cn';
import { Text } from './Text';

/** Doubles as the row height, so every item clears the 44px touch minimum. */
export const PICKER_ITEM_HEIGHT = 44;
export const PICKER_VISIBLE_ITEMS = 5;

export interface PickerColumnItem {
  key: number;
  text: string;
  selected: boolean;
  disabled: boolean;
}

/**
 * One scrolling column of a date picker — the day, month or year in
 * `DateField`, the month or year in `MonthField`. Every value is one tap away;
 * there is no OS picker (see `DateField` for why).
 */
export function PickerColumn({
  label,
  items,
  onSelect,
  flex = 1,
}: {
  label: string;
  items: PickerColumnItem[];
  onSelect: (key: number) => void;
  flex?: number;
}) {
  const ref = useRef<ScrollView>(null);
  const selectedIndex = items.findIndex((item) => item.selected);

  /*
   * Bring the current value into view when the sheet opens. Without this a 1994
   * birth date sits sixty rows below the fold and the column looks like nothing
   * is selected at all.
   */
  useEffect(() => {
    if (selectedIndex < 0) return;

    const offset = Math.max(
      0,
      (selectedIndex - Math.floor(PICKER_VISIBLE_ITEMS / 2)) * PICKER_ITEM_HEIGHT,
    );

    // One tick's delay: the ScrollView has no measured content on first render.
    const timer = setTimeout(() => ref.current?.scrollTo({ y: offset, animated: false }), 0);

    return () => clearTimeout(timer);
  }, [selectedIndex]);

  return (
    <View style={{ flex }}>
      <Text variant="caption" className="mb-1 text-center">
        {label}
      </Text>

      <ScrollView
        ref={ref}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        className="rounded-lg border border-border bg-muted"
      >
        {items.map((item) => (
          <Pressable
            key={item.key}
            accessibilityRole="radio"
            accessibilityLabel={item.text}
            accessibilityState={{ selected: item.selected, disabled: item.disabled }}
            disabled={item.disabled}
            onPress={() => onSelect(item.key)}
            // minHeight, never height — Sinhala glyphs clip in a fixed box.
            style={{ minHeight: PICKER_ITEM_HEIGHT }}
            className={cn(
              'items-center justify-center px-1 py-2',
              item.selected && 'bg-primary',
              item.disabled && 'opacity-30',
            )}
          >
            <Text
              numberOfLines={1}
              className={cn(
                'text-[15px]',
                item.selected ? 'font-semibold text-primary-foreground' : 'text-foreground',
              )}
            >
              {item.text}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}
