import {
  Award,
  Briefcase,
  GraduationCap,
  Languages,
  PenLine,
  Sparkles,
  Users,
  type LucideIcon,
} from '@/components/icons';
import type { CvSectionType } from '@shared/types/cv';

/** One icon per kind of CV section — the same set as the website's builder. */
export const CV_SECTION_ICONS: Record<CvSectionType, LucideIcon> = {
  experience: Briefcase,
  education: GraduationCap,
  qualifications: Award,
  skills: Sparkles,
  languages: Languages,
  references: Users,
  custom: PenLine,
};
