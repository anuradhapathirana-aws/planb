import { createContext, useContext } from 'react';

/**
 * Which section and row cards are folded shut, keyed by `client_key` so a card
 * stays folded when it is moved (root CLAUDE.md §8, "Rich Text & Nested
 * Repeaters"). Held above the form so "Expand all" can reach every card and a
 * failed save can open the cards hiding an error. Provided by
 * `CvCollapseProvider`.
 */
export interface CvCollapse {
  isCollapsed: (key: string) => boolean;
  toggle: (key: string) => void;
  expand: (keys: string[]) => void;
  collapseAll: (keys: string[]) => void;
  expandAll: () => void;
}

export const CvCollapseContext = createContext<CvCollapse | null>(null);

export function useCvCollapse(): CvCollapse {
  const context = useContext(CvCollapseContext);
  if (!context) throw new Error('useCvCollapse must be used inside CvCollapseProvider');
  return context;
}
