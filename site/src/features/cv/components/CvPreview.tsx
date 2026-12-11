import { useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import {
  CV_LANGUAGE_LEVEL_LABELS,
  CV_SECTION_HEADINGS,
  cvBullets,
  cvDateRange,
  isEntrySection,
  type CvSectionValues,
  type StudentCvValues,
} from '@shared/schemas/cv';

/*
 * The PDF's page geometry in CSS pixels (96 dpi), copied from
 * `resources/views/cv/standard.blade.php` — change one, change the other.
 */
const PAGE_WIDTH = 794; // A4, 210mm
const PAGE_HEIGHT = 1123; // A4, 297mm
const PAGE_MARGIN = 45; // `@page { margin: 12mm 0 }`, top and bottom of every page
const CONTENT_HEIGHT = PAGE_HEIGHT - 2 * PAGE_MARGIN;
const BAND_WIDTH = 257; // the navy band, 68mm
const MAIN_LEFT = BAND_WIDTH + 34; // `.main` margin-left + 9mm padding
const MAIN_WIDTH = PAGE_WIDTH - MAIN_LEFT - 42; // minus 11mm right padding

/* The PDF's own colours, not the site theme's: this is a picture of the file. */
const NAVY = '#14224b';
const GOLD = '#c79a3a';

/*
 * The PDF's own font, served by the site (`index.css`), so lines — and
 * therefore page breaks — wrap here exactly where they wrap in the PDF.
 */
const TEXT_STYLE: CSSProperties = {
  fontFamily: '"CV DejaVu Sans", Verdana, sans-serif',
  fontSize: 11.5,
  lineHeight: 1.45,
};

/**
 * A live picture of the CV, redrawn as the student types, **page by page as the
 * PDF will print it**. A CV that runs to two pages shows two pages here.
 *
 * **Where the pages break is the server's answer** (`breaks`, from
 * `POST /student/cv/layout`): the server lays the CV out with the very renderer
 * that makes the download and names the block each later page starts with. A
 * browser's own layout never agrees with dompdf's to the pixel, so it is not
 * trusted to decide — it only draws. Every page has the same top and bottom
 * margin and the navy band; the sidebar prints on page one only; a block (a
 * job, a school, a referee, a profile paragraph — with its section heading when
 * it is the first) never splits.
 *
 * Until the server has answered — the first moment, or while a half-typed field
 * keeps the CV from validating — the preview estimates the breaks itself with
 * the same rules, in the PDF's own font.
 *
 * Everything is the CV's own text rendered as text, so there is no markup to
 * sanitise. Headings are English on purpose: the CV is written in English.
 */
export function CvPreview({
  values,
  photoUrl,
  breaks,
}: {
  values: StudentCvValues;
  photoUrl: string | null;
  /** The `data-block` key each page after the first begins with, or `null` to estimate. */
  breaks: string[] | null;
}) {
  const { t } = useTranslation();
  const frameRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  const [pages, setPages] = useState<Array<{ start: number; end: number }>>([{ start: 0, end: CONTENT_HEIGHT }]);

  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;

    const resize = () => setScale(frame.clientWidth / PAGE_WIDTH);
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(frame);

    return () => observer.disconnect();
  }, []);

  /*
   * Re-paginate whenever the CV or the server's breaks change, and whenever the
   * measured column changes size without either — a web font finishing loading
   * rewraps every line.
   */
  useLayoutEffect(() => {
    const measure = measureRef.current;
    if (!measure) return;

    const update = () => {
      const next = (breaks && pagesFromBreaks(measure, breaks)) ?? paginate(measure);
      setPages((current) => (samePages(current, next) ? current : next));
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(measure);

    return () => observer.disconnect();
  }, [values, breaks]);

  // Each keeps its place in the CV: that index is half of its blocks' keys.
  const main = values.sections
    .map((section, index) => ({ section, index }))
    .filter(({ section }) => section.type !== 'skills' && section.type !== 'languages' && section.items.length > 0);
  const skills = values.sections.find((section) => section.type === 'skills' && section.items.length > 0);
  const languages = values.sections.find((section) => section.type === 'languages' && section.items.length > 0);
  const summary = values.summary.split('\n').map((line) => line.trim()).filter(Boolean);

  const content = (
    <MainContent
      name={values.full_name.trim() || t('cv.previewEmptyName')}
      headline={values.headline.trim()}
      summary={summary}
      sections={main}
    />
  );

  return (
    <div ref={frameRef} className="relative w-full space-y-3" role="img" aria-label={t('cv.tabPreview')}>
      {pages.map((page, index) => (
        <div key={index} className="space-y-1">
          <div
            className="relative overflow-hidden rounded-lg border bg-white shadow-sm"
            style={{ height: PAGE_HEIGHT * scale }}
          >
            <div
              className="absolute top-0 left-0 origin-top-left overflow-hidden bg-white text-slate-800"
              style={{ ...TEXT_STYLE, width: PAGE_WIDTH, height: PAGE_HEIGHT, transform: `scale(${scale})` }}
            >
              <div className="absolute inset-y-0 left-0" style={{ width: BAND_WIDTH, background: NAVY }} />

              {index === 0 ? (
                <Sidebar values={values} photoUrl={photoUrl} skills={skills} languages={languages} />
              ) : null}

              <div
                className="absolute overflow-hidden"
                style={{ top: PAGE_MARGIN, left: MAIN_LEFT, width: MAIN_WIDTH, height: page.end - page.start }}
              >
                <div style={{ transform: `translateY(${-page.start}px)` }}>{content}</div>
              </div>
            </div>
          </div>
          {pages.length > 1 ? (
            <p className="text-center text-xs text-muted-foreground">
              {t('cv.pageOf', { page: index + 1, count: pages.length })}
            </p>
          ) : null}
        </div>
      ))}

      {/* The main column at full size, unseen, so its blocks can be measured. */}
      <div
        ref={measureRef}
        aria-hidden="true"
        className="pointer-events-none invisible absolute top-0 left-0"
        style={{ ...TEXT_STYLE, width: MAIN_WIDTH }}
      >
        {content}
      </div>
    </div>
  );
}

/**
 * The pages the server's breaks make: each later page starts at the top of the
 * block it names. `null` when a key isn't on screen — the answer was for a CV
 * that has since changed shape — so the estimate stands in until the next one.
 */
function pagesFromBreaks(container: HTMLElement, breaks: string[]): Array<{ start: number; end: number }> | null {
  const starts = [0];

  for (const key of breaks) {
    const block = container.querySelector<HTMLElement>(`[data-block="${CSS.escape(key)}"]`);
    if (!block || block.offsetTop <= starts[starts.length - 1]!) return null;
    starts.push(block.offsetTop);
  }

  const total = container.scrollHeight;

  return starts.map((start, index) => ({
    start,
    end: Math.min(starts[index + 1] ?? total, start + CONTENT_HEIGHT),
  }));
}

/**
 * The estimate, used until the server answers. Greedy, like dompdf: fill
 * a page; a block that would cross its foot starts the next page instead; a
 * block taller than a whole page is cut where it must be.
 */
function paginate(container: HTMLElement): Array<{ start: number; end: number }> {
  const total = container.scrollHeight;
  const blocks = Array.from(container.querySelectorAll<HTMLElement>('[data-keep]')).map((element) => ({
    top: element.offsetTop,
    bottom: element.offsetTop + element.offsetHeight,
  }));

  const starts = [0];
  let start = 0;

  for (const block of blocks) {
    if (block.top >= start + CONTENT_HEIGHT || (block.bottom > start + CONTENT_HEIGHT && block.top > start)) {
      start = block.top;
      starts.push(start);
    }

    while (block.bottom > start + CONTENT_HEIGHT) {
      start += CONTENT_HEIGHT;
      starts.push(start);
    }
  }

  return starts.map((pageStart, index) => ({
    start: pageStart,
    end: Math.min(starts[index + 1] ?? total, pageStart + CONTENT_HEIGHT),
  }));
}

function samePages(a: Array<{ start: number; end: number }>, b: Array<{ start: number; end: number }>): boolean {
  return a.length === b.length && a.every((page, index) => page.start === b[index]?.start && page.end === b[index]?.end);
}

type Item = CvSectionValues['items'][number];

/** The section's bottom margin, `.section { margin-bottom: 5mm }`. */
const SECTION_GAP = 19;

/**
 * The space under a block, as padding rather than margin. dompdf charges a
 * block's bottom margin — and, for a section's last block, the section's too —
 * when it decides whether the block fits on the page, and it adds the two
 * where a browser would collapse them into one. Margins here would collapse
 * out of the measured height and let a block "fit" that the PDF moves on to
 * the next page; padding is counted the way dompdf counts.
 */
function trailing(gap: number, index: number, count: number): number {
  return index === count - 1 ? gap + SECTION_GAP : gap;
}

/**
 * The main column. Each `data-keep` block is what the PDF will not split: the
 * name, a paragraph of the profile, one entry — and a section's heading rides
 * inside its first entry, exactly as the template prints it.
 */
function MainContent({
  name,
  headline,
  summary,
  sections,
}: {
  name: string;
  headline: string;
  summary: string[];
  sections: Array<{ section: CvSectionValues; index: number }>;
}) {
  return (
    <div>
      <div data-keep data-block="header" style={{ paddingBottom: 23 }}>
        <p className="text-[29px] leading-[1.1] font-bold break-words" style={{ color: NAVY }}>
          {name}
        </p>
        {headline ? (
          <p className="mt-[6px] text-[14px] font-bold" style={{ color: GOLD }}>
            {headline}
          </p>
        ) : null}
      </div>

      {summary.length > 0 ? (
        <div>
          {summary.map((line, index) => (
            <div
              key={index}
              data-keep
              data-block={`summary-${index}`}
              style={{ paddingBottom: trailing(6, index, summary.length) }}
            >
              {index === 0 ? <Heading title="Profile" /> : null}
              <p className="break-words">{line}</p>
            </div>
          ))}
        </div>
      ) : null}

      {sections.map(({ section, index: sectionIndex }) => {
        const title = section.type === 'custom' ? section.title : CV_SECTION_HEADINGS[section.type];

        return (
          <div key={section.client_key}>
            {section.items.map((item, index) => (
              <div
                key={item.client_key}
                data-keep
                data-block={`${sectionIndex}-${index}`}
                style={{ paddingBottom: trailing(section.type === 'references' ? 11 : 13, index, section.items.length) }}
              >
                {index === 0 ? <Heading title={title} /> : null}
                {section.type === 'references' ? (
                  <ReferenceBlock item={item} />
                ) : isEntrySection(section.type) ? (
                  <EntryBlock item={item} />
                ) : null}
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

/** Page one's sidebar. Like the PDF's, it is placed once and does not flow on. */
function Sidebar({
  values,
  photoUrl,
  skills,
  languages,
}: {
  values: StudentCvValues;
  photoUrl: string | null;
  skills: CvSectionValues | undefined;
  languages: CvSectionValues | undefined;
}) {
  return (
    <aside className="absolute left-0 px-[26px] text-white" style={{ top: PAGE_MARGIN, width: BAND_WIDTH }}>
      {photoUrl ? (
        <img
          src={photoUrl}
          alt=""
          className="mb-[23px] size-[151px] rounded-[11px] object-cover"
          style={{ border: `4px solid ${GOLD}` }}
        />
      ) : null}

      <SideBlock title="Contact">
        <SideValue label="Phone" value={values.phone} />
        <SideValue label="Email" value={values.email} />
        <SideValue label="Address" value={values.address} />
      </SideBlock>

      {values.date_of_birth || values.nationality ? (
        <SideBlock title="Personal">
          <SideValue label="Date of birth" value={formatBirthDate(values.date_of_birth)} />
          <SideValue label="Nationality" value={values.nationality} />
        </SideBlock>
      ) : null}

      {skills ? (
        <SideBlock title={CV_SECTION_HEADINGS.skills}>
          {skills.items.filter((item) => item.name.trim()).map((item) => (
            <p key={item.client_key} className="mb-[5px] break-words">
              <span style={{ color: GOLD }}>●</span>&nbsp; {item.name}
            </p>
          ))}
        </SideBlock>
      ) : null}

      {languages ? (
        <SideBlock title={CV_SECTION_HEADINGS.languages}>
          {languages.items.filter((item) => item.name.trim()).map((item) => {
            const level = CV_LANGUAGE_LEVEL_LABELS[item.level === '' ? 'good' : item.level];
            return (
              <div key={item.client_key} className="mb-[8px]">
                <p className="break-words">{item.name}</p>
                <p className="flex items-center gap-[6px]">
                  <span className="tracking-[1px]">
                    <span style={{ color: GOLD }}>{'●'.repeat(level.dots)}</span>
                    <span style={{ color: '#3b4a75' }}>{'●'.repeat(4 - level.dots)}</span>
                  </span>
                  <span className="text-[9.5px] text-[#aab4d0]">{level.label}</span>
                </p>
              </div>
            );
          })}
        </SideBlock>
      ) : null}
    </aside>
  );
}

function formatBirthDate(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return '';
  const date = new Date(`${value}T00:00:00`);
  // English like the PDF ("12 April 1999"), whatever the interface language.
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

function SideBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mb-[23px]">
      <p
        className="mb-[9px] border-b border-[#3b4a75] pb-[5px] text-[11px] font-bold tracking-[1.6px] uppercase"
        style={{ color: GOLD }}
      >
        {title}
      </p>
      {children}
    </div>
  );
}

function SideValue({ label, value }: { label: string; value: string }) {
  if (!value.trim()) return null;

  return (
    <div className="mb-[8px]">
      <p className="text-[9.3px] tracking-[0.8px] text-[#aab4d0] uppercase">{label}</p>
      <p className="break-words">{value}</p>
    </div>
  );
}

function Heading({ title }: { title: string }) {
  return (
    <p
      className="mb-[10px] pb-[5px] text-[12.5px] font-bold tracking-[1.6px] uppercase"
      style={{ color: NAVY, borderBottom: `2px solid ${GOLD}` }}
    >
      {title}
    </p>
  );
}

function EntryBlock({ item }: { item: Item }) {
  const dates = cvDateRange(item.start, item.end, item.is_current);
  const place = [item.organisation, item.location].map((part) => part.trim()).filter(Boolean).join(', ');
  const bullets = cvBullets(item.details);

  return (
    <div>
      <div className="flex items-start gap-3">
        <p className="min-w-0 flex-1 text-[12.3px] font-bold break-words text-slate-900">{item.title}</p>
        {dates ? <p className="shrink-0 text-[10.4px] text-slate-500">{dates}</p> : null}
      </div>
      {place ? <p className="break-words text-slate-600 italic">{place}</p> : null}
      {bullets.length > 0 ? (
        <ul className="mt-[5px] list-disc space-y-[2px] pl-[16px]">
          {bullets.map((bullet, index) => (
            <li key={index} className="break-words">
              {bullet}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function ReferenceBlock({ item }: { item: Item }) {
  const role = [item.position, item.organisation].map((part) => part.trim()).filter(Boolean).join(', ');
  const contact = [item.phone, item.email].map((part) => part.trim()).filter(Boolean).join('  |  ');

  return (
    <div>
      <p className="font-bold break-words text-slate-900">{item.name}</p>
      {role ? <p className="break-words text-slate-600">{role}</p> : null}
      {contact ? <p className="break-words text-slate-600">{contact}</p> : null}
    </div>
  );
}
