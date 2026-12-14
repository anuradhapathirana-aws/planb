import type { CvSectionType } from '@shared/types/cv';
import { colors } from '@shared/theme/tokens';

/** Every card in the builder: the CV's sections plus the personal-details card above them. */
export type CvCardKind = CvSectionType | 'personal';

export interface CvCardTone {
  /** The header band behind the title. */
  band: string;
  /** The icon chip. */
  chip: string;
  /** The icon inside the chip. */
  icon: string;
}

/*
 * One colour per kind of section, so a student scrolling a long form can tell
 * where Education stops and Work experience starts without reading the titles.
 * The colours are the shared category tokens; the title text stays `foreground`
 * on every band, because the category foregrounds sit just under 4.5:1 on their
 * own tints. Languages uses the brand gold as a fill only — gold fails AA as
 * text (mobile/CLAUDE.md §4) — with the dark accent foreground on top.
 *
 * Class strings are written out whole: NativeWind only generates classes it can
 * find as literals in the source.
 */
export const CV_CARD_TONES: Record<CvCardKind, CvCardTone> = {
  personal: { band: 'bg-primary-soft', chip: 'bg-primary', icon: colors['primary-foreground'] },
  education: { band: 'bg-category-1', chip: 'bg-category-1-foreground', icon: colors.card },
  experience: { band: 'bg-category-2', chip: 'bg-category-2-foreground', icon: colors.card },
  qualifications: { band: 'bg-category-3', chip: 'bg-category-3-foreground', icon: colors.card },
  skills: { band: 'bg-category-4', chip: 'bg-category-4-foreground', icon: colors.card },
  languages: { band: 'bg-accent-soft', chip: 'bg-accent', icon: colors['accent-foreground'] },
  references: { band: 'bg-primary-soft', chip: 'bg-primary-tint', icon: colors['primary-foreground'] },
  custom: { band: 'bg-muted', chip: 'bg-muted-foreground', icon: colors.card },
};
