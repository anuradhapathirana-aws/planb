import { z } from 'zod';

import { newClientKey } from '../lib/clientKey';
import {
  CV_LANGUAGE_LEVELS,
  CV_SECTION_TYPES,
  type CvEntryItem,
  type CvLanguageItem,
  type CvReferenceItem,
  type CvSection,
  type CvSectionType,
  type CvSkillItem,
  type StudentCv,
  type StudentCvPayload,
} from '../types/cv';

/**
 * The CV Builder form. Mirrors `SaveStudentCvRequest`; the backend stays the
 * enforcement point (root CLAUDE.md §7.3) — this only shows the problem before
 * Save.
 *
 * **One item shape for every section.** React Hook Form's field arrays do not
 * cope with a union of row shapes, so a form row carries every field any
 * section could want, all as strings, and `toCvPayload` sends each section only
 * the keys its type takes (the server refuses unknown keys). Rules that depend
 * on the section type live in the section's `superRefine`.
 */

/** Mirrors the limits on `SaveStudentCvRequest`. */
export const CV_LIMITS = {
  sections: 12,
  customSections: 5,
  items: 15,
  skills: 30,
  summary: 1000,
  details: 1500,
} as const;

/** Every CV has these two; a student can empty them but not remove them. */
export const CV_REQUIRED_SECTIONS: readonly CvSectionType[] = ['education', 'qualifications'];

/** Dated rows with a title, a place and bullet-point lines. */
export const CV_ENTRY_SECTIONS: readonly CvSectionType[] = ['experience', 'education', 'qualifications', 'custom'];

/** Drawn in the navy sidebar under the photo, not in the main column. */
export const CV_SIDEBAR_SECTIONS: readonly CvSectionType[] = ['skills', 'languages'];

export function isEntrySection(type: CvSectionType): boolean {
  return CV_ENTRY_SECTIONS.includes(type);
}

/** Mirrors the server's Sinhala/Tamil check: the PDF font has no glyphs for them. */
const NON_LATIN_SCRIPT = /[஀-௿඀-෿]/;
export const CV_ENGLISH_ONLY_MESSAGE = 'Write your CV in English. Sinhala and Tamil letters cannot be printed on it.';

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function text(max: number) {
  return z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters.`)
    .refine((value) => !NON_LATIN_SCRIPT.test(value), CV_ENGLISH_ONLY_MESSAGE);
}

const emailText = z
  .string()
  .trim()
  .max(255)
  .refine((value) => value === '' || EMAIL.test(value), 'Enter a valid email address.');

const monthText = z
  .string()
  .trim()
  .refine((value) => value === '' || MONTH.test(value), 'Choose a month and year.');

export const cvItemSchema = z.object({
  client_key: z.string(),
  title: text(150),
  organisation: text(150),
  location: text(100),
  start: monthText,
  end: monthText,
  is_current: z.boolean(),
  details: text(CV_LIMITS.details),
  name: text(120),
  level: z.enum(CV_LANGUAGE_LEVELS).or(z.literal('')),
  position: text(120),
  phone: text(40),
  email: emailText,
});

export type CvItemValues = z.infer<typeof cvItemSchema>;

export const cvSectionSchema = z
  .object({
    client_key: z.string(),
    type: z.enum(CV_SECTION_TYPES),
    title: text(60),
    items: z.array(cvItemSchema),
  })
  .superRefine((section, ctx) => {
    if (section.type === 'custom' && section.title === '') {
      ctx.addIssue({ code: 'custom', path: ['title'], message: 'Give this section a title.' });
    }

    const max = section.type === 'skills' ? CV_LIMITS.skills : CV_LIMITS.items;
    if (section.items.length > max) {
      ctx.addIssue({ code: 'custom', path: ['items'], message: `You can add up to ${max} lines here.` });
    }

    section.items.forEach((item, index) => {
      const at = (field: keyof CvItemValues, message: string) =>
        ctx.addIssue({ code: 'custom', path: ['items', index, field], message });

      if (isEntrySection(section.type)) {
        if (item.title === '') at('title', 'Fill in the title, or remove this line.');
        if (!item.is_current && item.start !== '' && item.end !== '' && item.end < item.start) {
          at('end', 'The end date is before the start date.');
        }
        return;
      }

      if (item.name === '') at('name', 'Fill in the name, or remove this line.');
      if (section.type === 'languages' && item.level === '') at('level', 'Choose a level.');
    });
  });

export type CvSectionValues = z.infer<typeof cvSectionSchema>;

export const studentCvSchema = z
  .object({
    full_name: text(255).refine((value) => value !== '', 'Enter your full name.'),
    headline: text(120),
    email: emailText,
    phone: text(40),
    address: text(255),
    nationality: text(80),
    date_of_birth: z.string().trim(),
    summary: text(CV_LIMITS.summary),
    sections: z.array(cvSectionSchema).max(CV_LIMITS.sections),
  })
  .superRefine((cv, ctx) => {
    const custom = cv.sections.filter((section) => section.type === 'custom').length;
    if (custom > CV_LIMITS.customSections) {
      ctx.addIssue({
        code: 'custom',
        path: ['sections'],
        message: `You can add up to ${CV_LIMITS.customSections} sections of your own.`,
      });
    }
  });

export type StudentCvValues = z.infer<typeof studentCvSchema>;

// ----------------------------------------------------------------- conversion

export function emptyCvItem(type: CvSectionType): CvItemValues {
  return {
    client_key: newClientKey(),
    title: '',
    organisation: '',
    location: '',
    start: '',
    end: '',
    is_current: false,
    details: '',
    name: '',
    level: type === 'languages' ? 'good' : '',
    position: '',
    phone: '',
    email: '',
  };
}

export function emptyCvSection(type: CvSectionType, title = ''): CvSectionValues {
  return { client_key: newClientKey(), type, title, items: [emptyCvItem(type)] };
}

/** Server → form: every optional value becomes '' so each input is controlled. */
export function toCvValues(cv: StudentCv): StudentCvValues {
  const s = (value: string | null | undefined) => value ?? '';

  return {
    full_name: s(cv.full_name),
    headline: s(cv.headline),
    email: s(cv.email),
    phone: s(cv.phone),
    address: s(cv.address),
    nationality: s(cv.nationality),
    date_of_birth: s(cv.date_of_birth).slice(0, 10),
    summary: s(cv.summary),
    sections: cv.sections.map((section) => ({
      client_key: newClientKey(),
      type: section.type,
      title: s(section.title),
      items: (section.items as Array<Partial<CvEntryItem & CvSkillItem & CvLanguageItem & CvReferenceItem>>).map(
        (item) => ({
          client_key: newClientKey(),
          title: s(item.title),
          organisation: s(item.organisation),
          location: s(item.location),
          start: s(item.start),
          end: s(item.end),
          is_current: item.is_current ?? false,
          details: s(item.details),
          name: s(item.name),
          level: item.level ?? '',
          position: s(item.position),
          phone: s(item.phone),
          email: s(item.email),
        }),
      ),
    })),
  };
}

/**
 * After a save: the server's cleaned copy, keeping the form's row keys. The CV
 * comes back in the order and shape it was sent, so each row can take the key
 * of the row it came from — fold state and React keys then survive a save
 * instead of every card snapping open.
 */
export function keepCvClientKeys(next: StudentCvValues, previous: StudentCvValues): StudentCvValues {
  return {
    ...next,
    sections: next.sections.map((section, s) => {
      const before = previous.sections[s];
      if (!before || before.type !== section.type) return section;

      return {
        ...section,
        client_key: before.client_key,
        items: section.items.map((item, i) => ({ ...item, client_key: before.items[i]?.client_key ?? item.client_key })),
      };
    }),
  };
}

/** Form → server: trimmed, blanks as null, and only the keys each type takes. */
export function toCvPayload(values: StudentCvValues): StudentCvPayload {
  const blank = (value: string) => (value.trim() === '' ? null : value.trim());

  return {
    full_name: values.full_name.trim(),
    headline: blank(values.headline),
    email: blank(values.email),
    phone: blank(values.phone),
    address: blank(values.address),
    nationality: blank(values.nationality),
    date_of_birth: blank(values.date_of_birth),
    summary: blank(values.summary),
    sections: values.sections.map((section): CvSection => {
      switch (section.type) {
        case 'skills':
          return { type: 'skills', title: null, items: section.items.map((item) => ({ name: item.name.trim() })) };
        case 'languages':
          return {
            type: 'languages',
            title: null,
            items: section.items.map((item) => ({
              name: item.name.trim(),
              level: item.level === '' ? 'good' : item.level,
            })),
          };
        case 'references':
          return {
            type: 'references',
            title: null,
            items: section.items.map((item) => ({
              name: item.name.trim(),
              position: blank(item.position),
              organisation: blank(item.organisation),
              phone: blank(item.phone),
              email: blank(item.email),
            })),
          };
        default: {
          const items = section.items.map(
            (item): CvEntryItem => ({
              title: item.title.trim(),
              organisation: blank(item.organisation),
              location: blank(item.location),
              start: blank(item.start),
              end: item.is_current ? null : blank(item.end),
              is_current: item.is_current,
              details: blank(item.details),
            }),
          );

          return section.type === 'custom'
            ? { type: 'custom', title: section.title.trim(), items }
            : { type: section.type, title: null, items };
        }
      }
    }),
  };
}

// --------------------------------------------------------------- presentation

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * "Mar 2021 – Present". Always English, like everything else on the CV —
 * mirrors `CvPdfService::dateRange` so the preview and the PDF agree.
 */
export function cvDateRange(start: string, end: string, isCurrent: boolean): string | null {
  const month = (value: string) => {
    if (!MONTH.test(value)) return null;
    const [year, mm] = value.split('-');
    return `${MONTHS[Number(mm) - 1]} ${year}`;
  };

  const from = month(start);
  const to = isCurrent ? 'Present' : month(end);

  if (from && to) return `${from} – ${to}`;
  return from ?? to;
}

/** One bullet per typed line, minus a "-", "*" or "•" typed out of habit. */
export function cvBullets(details: string): string[] {
  return details
    .split('\n')
    .map((line) => line.trim().replace(/^[-*•]+\s*/, '').trim())
    .filter((line) => line !== '');
}

/** The English heading the CV prints. Mirrors `CvSectionType::heading()`. */
export const CV_SECTION_HEADINGS: Record<Exclude<CvSectionType, 'custom'>, string> = {
  experience: 'Work Experience',
  education: 'Education',
  qualifications: 'Qualifications',
  skills: 'Skills',
  languages: 'Languages',
  references: 'References',
};

export const CV_LANGUAGE_LEVEL_LABELS: Record<(typeof CV_LANGUAGE_LEVELS)[number], { label: string; dots: number }> = {
  basic: { label: 'Basic', dots: 1 },
  good: { label: 'Good', dots: 2 },
  fluent: { label: 'Fluent', dots: 3 },
  native: { label: 'Native', dots: 4 },
};
