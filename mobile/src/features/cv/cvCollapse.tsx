import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

interface CvCollapse {
  isCollapsed: (key: string) => boolean;
  toggle: (key: string) => void;
  expand: (keys: string[]) => void;
  collapseAll: (keys: string[]) => void;
  expandAll: () => void;
}

const CvCollapseContext = createContext<CvCollapse | null>(null);

/** The personal-details card, which folds like a section but has no `client_key`. */
export const CV_PERSONAL_CARD_KEY = 'personal';

/**
 * Which section and row cards are folded, keyed by `client_key`. Kept outside
 * the form so a card that remounts — a moved section does — keeps its state.
 */
export function CvCollapseProvider({ initial, children }: { initial: string[]; children: ReactNode }) {
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => new Set(initial));

  const toggle = useCallback((key: string) => {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const expand = useCallback((keys: string[]) => {
    setCollapsed((current) => {
      const next = new Set(current);
      keys.forEach((key) => next.delete(key));
      return next;
    });
  }, []);

  const collapseAll = useCallback((keys: string[]) => setCollapsed(new Set(keys)), []);
  const expandAll = useCallback(() => setCollapsed(new Set()), []);

  const value = useMemo(
    () => ({ isCollapsed: (key: string) => collapsed.has(key), toggle, expand, collapseAll, expandAll }),
    [collapsed, toggle, expand, collapseAll, expandAll],
  );

  return <CvCollapseContext.Provider value={value}>{children}</CvCollapseContext.Provider>;
}

export function useCvCollapse(): CvCollapse {
  const context = useContext(CvCollapseContext);

  if (!context) throw new Error('useCvCollapse must be used inside CvCollapseProvider');

  return context;
}
