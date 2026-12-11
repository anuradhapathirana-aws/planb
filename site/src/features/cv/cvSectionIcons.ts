import { Award, BriefcaseBusiness, GraduationCap, Languages, PenLine, Sparkles, Users } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

import type { CvSectionType } from '@shared/types/cv';

/** One icon per kind of CV section, used on its card and in "Add section". */
export const CV_SECTION_ICONS: Record<CvSectionType, LucideIcon> = {
  experience: BriefcaseBusiness,
  education: GraduationCap,
  qualifications: Award,
  skills: Sparkles,
  languages: Languages,
  references: Users,
  custom: PenLine,
};
