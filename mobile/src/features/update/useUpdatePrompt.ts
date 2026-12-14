import { useCallback, useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';

import { useAppUpdate } from './useAppUpdate';

/**
 * "Later" on the update sheet: which version was put off, and until when.
 *
 * SecureStore rather than AsyncStorage for the same reason as the language
 * (`lib/i18n.ts`): not because this is a secret, but because AsyncStorage is
 * reserved for the query cache and the offline queue (mobile/CLAUDE.md §2).
 */
const SNOOZE_KEY = 'planb.update.snooze';
const SNOOZE_MS = 24 * 60 * 60 * 1000;

interface Snooze {
  version: string;
  until: number;
}

async function readSnooze(): Promise<Snooze | null> {
  try {
    const raw = await SecureStore.getItemAsync(SNOOZE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<Snooze>;
    return typeof parsed.version === 'string' && typeof parsed.until === 'number'
      ? { version: parsed.version, until: parsed.until }
      : null;
  } catch {
    // A keystore in a bad state: show the sheet, the safe reading for a nudge.
    return null;
  }
}

async function writeSnooze(version: string): Promise<void> {
  try {
    await SecureStore.setItemAsync(SNOOZE_KEY, JSON.stringify({ version, until: Date.now() + SNOOZE_MS }));
  } catch {
    // Not worth an error: the sheet just comes back on the next launch.
  }
}

/**
 * Whether to show the "new version available" sheet, and its two answers.
 *
 * Shown when the store has a newer build, unless the student chose "Later" for
 * that same version in the last 24 hours. A newer release than the one put off
 * shows again straight away. "Later" also holds for the rest of this app
 * session, even if writing it to the device failed.
 */
export function useUpdatePrompt() {
  const update = useAppUpdate();
  const latest = update.status === 'available' ? update.latest : null;
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!latest || dismissed) {
      setVisible(false);
      return;
    }

    let active = true;

    void readSnooze().then((snooze) => {
      const snoozed = snooze !== null && snooze.version === latest && snooze.until > Date.now();
      if (active) setVisible(!snoozed);
    });

    return () => {
      active = false;
    };
  }, [latest, dismissed]);

  const later = useCallback(() => {
    setDismissed(true);
    if (latest) void writeSnooze(latest);
  }, [latest]);

  return { visible, update, later };
}
