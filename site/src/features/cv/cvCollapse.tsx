import { useCallback, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import { CvCollapseContext, type CvCollapse } from '@/features/cv/useCvCollapse';

/** Holds the folded-card state for the CV editor — see `useCvCollapse`. */
export function CvCollapseProvider({ initial, children }: { initial: string[]; children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(() => new Set(initial));

  const toggle = useCallback((key: string) => {
    setCollapsed((current) => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  }, []);

  const expand = useCallback((keys: string[]) => {
    setCollapsed((current) => {
      if (!keys.some((key) => current.has(key))) return current;
      const next = new Set(current);
      keys.forEach((key) => next.delete(key));
      return next;
    });
  }, []);

  const value = useMemo<CvCollapse>(
    () => ({
      isCollapsed: (key) => collapsed.has(key),
      toggle,
      expand,
      collapseAll: (keys) => setCollapsed(new Set(keys)),
      expandAll: () => setCollapsed(new Set()),
    }),
    [collapsed, toggle, expand],
  );

  return <CvCollapseContext.Provider value={value}>{children}</CvCollapseContext.Provider>;
}
