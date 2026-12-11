/**
 * The CV Builder's API contract — mirrors `StudentCvResource` and
 * `SaveStudentCvRequest` on the backend.
 *
 * One CV per student and one layout for everybody. The personal details are the
 * CV's own copy (filled from the profile the first time), and `sections` is an
 * ordered list whose item shape depends on the section's `type`.
 */

import type { StudentCvSource, StudentDocument } from './student';

export const CV_SECTION_TYPES = [
  'experience',
  'education',
  'qualifications',
  'skills',
  'languages',
  'references',
  'custom',
] as const;

export type CvSectionType = (typeof CV_SECTION_TYPES)[number];

export const CV_LANGUAGE_LEVELS = ['basic', 'good', 'fluent', 'native'] as const;

export type CvLanguageLevel = (typeof CV_LANGUAGE_LEVELS)[number];

/** A dated row: a job, a school, a certificate, a line in a custom section. */
export interface CvEntryItem {
  title: string;
  organisation?: string | null;
  location?: string | null;
  /** `YYYY-MM`, as `<input type="month">` gives it. */
  start?: string | null;
  end?: string | null;
  is_current?: boolean;
  /** One bullet point per line. */
  details?: string | null;
}

export interface CvSkillItem {
  name: string;
}

export interface CvLanguageItem {
  name: string;
  level: CvLanguageLevel;
}

export interface CvReferenceItem {
  name: string;
  position?: string | null;
  organisation?: string | null;
  phone?: string | null;
  email?: string | null;
}

export type CvSection =
  | { type: 'experience' | 'education' | 'qualifications'; title: null; items: CvEntryItem[] }
  | { type: 'custom'; title: string; items: CvEntryItem[] }
  | { type: 'skills'; title: null; items: CvSkillItem[] }
  | { type: 'languages'; title: null; items: CvLanguageItem[] }
  | { type: 'references'; title: null; items: CvReferenceItem[] };

export interface StudentCv {
  /** False for the draft built from the profile — nothing is stored until Save. */
  is_saved: boolean;
  full_name: string | null;
  headline: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  nationality: string | null;
  /** `YYYY-MM-DD`. */
  date_of_birth: string | null;
  summary: string | null;
  sections: CvSection[];
  /** The profile photo's signed link: the CV uses that photo. */
  photo_url: string | null;
  updated_at: string | null;
  /**
   * A student has one CV: this built one or an uploaded PDF. Which one is
   * theirs — the one staff see — or null when they have neither yet.
   */
  active: StudentCvSource | null;
  /** The uploaded PDF, kept even while the built CV is the active one. */
  upload: StudentDocument;
}

export type StudentCvPayload = Omit<
  StudentCv,
  'is_saved' | 'photo_url' | 'updated_at' | 'full_name' | 'active' | 'upload'
> & {
  full_name: string;
};

/**
 * Mirrors `CvLayoutResource`: where the PDF's pages break, worked out by the
 * server's own PDF renderer. Each break is the key of the block a page after
 * the first begins with — `header`, `summary-{line}`, or `{section}-{item}`
 * counting from 0 in the order the CV holds them.
 */
export interface CvLayout {
  pages: number;
  breaks: string[];
}
