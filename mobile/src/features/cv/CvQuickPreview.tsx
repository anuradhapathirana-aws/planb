import { createContext, useContext, useState, type ReactNode } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  Text as RNText,
  View,
  useWindowDimensions,
  type TextStyle,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FileText, X } from '@/components/icons';
import {
  CV_LANGUAGE_LEVEL_LABELS,
  CV_SECTION_HEADINGS,
  cvBullets,
  cvDateRange,
  isEntrySection,
  type CvSectionValues,
  type StudentCvValues,
} from '@shared/schemas/cv';
import { colors, fonts, type FontWeight } from '@shared/theme/tokens';
import { Button } from '@/components/ui/Button';
import { SegmentedToggle } from '@/components/ui/SegmentedToggle';
import { Text } from '@/components/ui/Text';

/*
 * The PDF's page geometry in points at 96 dpi, the same numbers the website's
 * preview copies from `resources/views/cv/standard.blade.php`.
 */
const PAGE_WIDTH = 794; // A4, 210mm
const PAGE_HEIGHT = 1123; // A4, 297mm
const PAGE_MARGIN = 45; // 12mm, top and bottom
const BAND_WIDTH = 257; // the navy band, 68mm
const MAIN_PADDING_LEFT = 34;
const MAIN_PADDING_RIGHT = 42;
const SECTION_GAP = 19;

/** Big enough to read a line without pinching, on any phone. */
const ZOOM_SCALE = 0.8;

/*
 * The PDF's own colours — this is a picture of the file. Navy and gold are the
 * brand tokens the PDF was drawn from; the sidebar's greys are their nearest
 * tokens. The gold headline is gold on white exactly as it prints.
 */
const NAVY = colors.primary;
const GOLD = colors.accent;
const SIDE_MUTED = colors['surface-muted'];
const SIDE_RULE = colors['surface-border'];

type Mode = 'fit' | 'zoom';

const ScaleContext = createContext(1);

/**
 * An instant look at the CV as typed so far — saved or not, online or not.
 *
 * It is drawn on the phone from the form's values in the PDF's layout, so the
 * student sees what they are building as they build it. It is a picture, not
 * the file: lines can wrap a little differently and it shows one continuous
 * page. "Open PDF" is the exact answer, page breaks included, and saves first
 * when there are unsaved changes — the server renders the saved CV.
 *
 * Every word on the CV is English whatever the app's language, which is why the
 * page sets Poppins itself rather than going through `Text` (mobile/CLAUDE.md
 * §4: text whose script is fixed is the one exception).
 */
export function CvQuickPreview({
  values,
  photoUrl,
  pdfBusy,
  onOpenPdf,
  onClose,
}: {
  /** The form's values when the preview was opened, or `null` when it is closed. */
  values: StudentCvValues | null;
  photoUrl: string | null;
  pdfBusy: boolean;
  onOpenPdf: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [mode, setMode] = useState<Mode>('fit');

  const fitScale = (width - 24) / PAGE_WIDTH;
  // On a tablet the whole page is already readable; there is nothing to zoom.
  const canZoom = fitScale < ZOOM_SCALE;
  const scale = canZoom && mode === 'zoom' ? ZOOM_SCALE : fitScale;

  const page = values ? (
    <ScaleContext.Provider value={scale}>
      <CvPage values={values} photoUrl={photoUrl} />
    </ScaleContext.Provider>
  ) : null;

  return (
    <Modal
      visible={values !== null}
      animationType="slide"
      // Android's hardware back closes the preview, not the builder behind it.
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View className="flex-1 bg-muted" style={{ paddingTop: insets.top }}>
        <View className="flex-row items-center gap-2 border-b border-border bg-card py-1 pl-4 pr-2">
          <Text variant="heading" className="flex-1">
            {t('cv.quickPreviewTitle')}
          </Text>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            hitSlop={8}
            onPress={onClose}
            className="h-11 w-11 items-center justify-center rounded-full active:bg-muted"
          >
            <X size={22} color={colors.foreground} />
          </Pressable>
        </View>

        {canZoom ? (
          <View className="bg-card px-4 pb-2.5 pt-1">
            <SegmentedToggle<Mode>
              size="sm"
              value={mode}
              onChange={setMode}
              options={[
                { value: 'fit', label: t('cv.previewFit') },
                { value: 'zoom', label: t('cv.previewZoom') },
              ]}
            />
          </View>
        ) : null}

        <ScrollView
          className="flex-1"
          contentContainerClassName="items-center p-3"
          showsVerticalScrollIndicator={false}
          accessibilityLabel={t('cv.quickPreviewTitle')}
        >
          {mode === 'zoom' && canZoom ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {page}
            </ScrollView>
          ) : (
            page
          )}
        </ScrollView>

        <View
          className="gap-2 border-t border-border bg-card px-4 pt-2.5"
          style={{ paddingBottom: insets.bottom + 10 }}
        >
          <Text variant="caption" className="text-center leading-5">
            {t('cv.quickPreviewNote')}
          </Text>
          <Button
            label={t('cv.openPdf')}
            icon={FileText}
            fullWidth
            loading={pdfBusy}
            onPress={onOpenPdf}
          />
        </View>
      </View>
    </Modal>
  );
}

// ------------------------------------------------------------------- the page

function useUnit(): (points: number) => number {
  const scale = useContext(ScaleContext);
  return (points) => points * scale;
}

/** One piece of the CV's text, at the page's scale. */
function P({
  size,
  weight = 400,
  color = colors.foreground,
  upper = false,
  tracking = 0,
  lineHeight = 1.45,
  style,
  children,
}: {
  size: number;
  weight?: FontWeight;
  color?: string;
  upper?: boolean;
  tracking?: number;
  lineHeight?: number;
  style?: TextStyle;
  children: ReactNode;
}) {
  const u = useUnit();

  return (
    <RNText
      style={[
        {
          fontFamily: fonts.poppins[weight],
          fontSize: u(size),
          lineHeight: u(size * lineHeight),
          letterSpacing: u(tracking),
          color,
          textTransform: upper ? 'uppercase' : 'none',
        },
        style,
      ]}
    >
      {children}
    </RNText>
  );
}

function CvPage({ values, photoUrl }: { values: StudentCvValues; photoUrl: string | null }) {
  const { t } = useTranslation();
  const u = useUnit();

  // The same split the PDF makes: Skills and Languages print in the sidebar.
  const main = values.sections.filter(
    (section) => section.type !== 'skills' && section.type !== 'languages' && section.items.length > 0,
  );
  const skills = values.sections.find((section) => section.type === 'skills' && section.items.length > 0);
  const languages = values.sections.find((section) => section.type === 'languages' && section.items.length > 0);
  const summary = values.summary
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  const name = values.full_name.trim() || t('cv.previewEmptyName');

  return (
    <View
      accessible
      accessibilityLabel={`${t('cv.quickPreviewTitle')}: ${name}`}
      className="flex-row overflow-hidden rounded-md border border-border"
      style={{ width: u(PAGE_WIDTH), minHeight: u(PAGE_HEIGHT), backgroundColor: colors.card }}
    >
      {/* Page one's sidebar, on the navy band. */}
      <View
        style={{
          width: u(BAND_WIDTH),
          backgroundColor: NAVY,
          paddingHorizontal: u(26),
          paddingVertical: u(PAGE_MARGIN),
        }}
      >
        {photoUrl ? (
          <Image
            source={{ uri: photoUrl }}
            accessibilityIgnoresInvertColors
            style={{
              width: u(151),
              height: u(151),
              borderRadius: u(11),
              borderWidth: u(4),
              borderColor: GOLD,
              marginBottom: u(23),
            }}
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
            {skills.items
              .filter((item) => item.name.trim())
              .map((item) => (
                <P key={item.client_key} size={11.5} color={colors.card} style={{ marginBottom: u(5) }}>
                  <P size={11.5} color={GOLD}>
                    ●
                  </P>
                  {`  ${item.name}`}
                </P>
              ))}
          </SideBlock>
        ) : null}

        {languages ? (
          <SideBlock title={CV_SECTION_HEADINGS.languages}>
            {languages.items
              .filter((item) => item.name.trim())
              .map((item) => {
                const level = CV_LANGUAGE_LEVEL_LABELS[item.level === '' ? 'good' : item.level];

                return (
                  <View key={item.client_key} style={{ marginBottom: u(8) }}>
                    <P size={11.5} color={colors.card}>
                      {item.name}
                    </P>
                    <P size={11.5} color={GOLD} tracking={1}>
                      {'●'.repeat(level.dots)}
                      <P size={11.5} color={SIDE_RULE} tracking={1}>
                        {'●'.repeat(4 - level.dots)}
                      </P>
                      <P size={9.5} color={SIDE_MUTED}>
                        {`  ${level.label}`}
                      </P>
                    </P>
                  </View>
                );
              })}
          </SideBlock>
        ) : null}
      </View>

      {/* The main column. */}
      <View
        style={{
          flex: 1,
          paddingLeft: u(MAIN_PADDING_LEFT),
          paddingRight: u(MAIN_PADDING_RIGHT),
          paddingVertical: u(PAGE_MARGIN),
        }}
      >
        <View style={{ paddingBottom: u(23) }}>
          <P size={29} weight={700} color={NAVY} lineHeight={1.2}>
            {name}
          </P>
          {values.headline.trim() ? (
            <P size={14} weight={700} color={GOLD} style={{ marginTop: u(6) }}>
              {values.headline.trim()}
            </P>
          ) : null}
        </View>

        {summary.length > 0 ? (
          <View style={{ paddingBottom: u(SECTION_GAP) }}>
            <Heading title="Profile" />
            {summary.map((line, index) => (
              <P key={index} size={11.5} style={{ marginBottom: index === summary.length - 1 ? 0 : u(6) }}>
                {line}
              </P>
            ))}
          </View>
        ) : null}

        {main.map((section) => (
          <MainSection key={section.client_key} section={section} />
        ))}
      </View>
    </View>
  );
}

function MainSection({ section }: { section: CvSectionValues }) {
  const u = useUnit();
  const title = section.type === 'custom' ? section.title : CV_SECTION_HEADINGS[section.type];
  const gap = section.type === 'references' ? 11 : 13;

  return (
    <View style={{ paddingBottom: u(SECTION_GAP) }}>
      <Heading title={title} />
      {section.items.map((item, index) => (
        <View key={item.client_key} style={{ marginBottom: index === section.items.length - 1 ? 0 : u(gap) }}>
          {section.type === 'references' ? (
            <ReferenceBlock item={item} />
          ) : isEntrySection(section.type) ? (
            <EntryBlock item={item} />
          ) : null}
        </View>
      ))}
    </View>
  );
}

type Item = CvSectionValues['items'][number];

function Heading({ title }: { title: string }) {
  const u = useUnit();

  return (
    <View style={{ borderBottomWidth: u(2), borderBottomColor: GOLD, paddingBottom: u(5), marginBottom: u(10) }}>
      <P size={12.5} weight={700} color={NAVY} upper tracking={1.6}>
        {title}
      </P>
    </View>
  );
}

function EntryBlock({ item }: { item: Item }) {
  const u = useUnit();
  const dates = cvDateRange(item.start, item.end, item.is_current);
  const place = [item.organisation, item.location]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(', ');
  const bullets = cvBullets(item.details);

  return (
    <View>
      <View className="flex-row items-start" style={{ gap: u(12) }}>
        <View className="flex-1">
          <P size={12.3} weight={700}>
            {item.title}
          </P>
        </View>
        {dates ? (
          <P size={10.4} color={colors['muted-foreground']}>
            {dates}
          </P>
        ) : null}
      </View>

      {place ? (
        <P size={11.5} color={colors['muted-foreground']}>
          {place}
        </P>
      ) : null}

      {bullets.length > 0 ? (
        <View style={{ marginTop: u(5), gap: u(2) }}>
          {bullets.map((bullet, index) => (
            <View key={index} className="flex-row">
              <View style={{ width: u(16) }}>
                <P size={11.5}>•</P>
              </View>
              <View className="flex-1">
                <P size={11.5}>{bullet}</P>
              </View>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function ReferenceBlock({ item }: { item: Item }) {
  const role = [item.position, item.organisation]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(', ');
  const contact = [item.phone, item.email]
    .map((part) => part.trim())
    .filter(Boolean)
    .join('  |  ');

  return (
    <View>
      <P size={11.5} weight={700}>
        {item.name}
      </P>
      {role ? (
        <P size={11.5} color={colors['muted-foreground']}>
          {role}
        </P>
      ) : null}
      {contact ? (
        <P size={11.5} color={colors['muted-foreground']}>
          {contact}
        </P>
      ) : null}
    </View>
  );
}

function SideBlock({ title, children }: { title: string; children: ReactNode }) {
  const u = useUnit();

  return (
    <View style={{ marginBottom: u(23) }}>
      <View
        style={{ borderBottomWidth: 1, borderBottomColor: SIDE_RULE, paddingBottom: u(5), marginBottom: u(9) }}
      >
        <P size={11} weight={700} color={GOLD} upper tracking={1.6}>
          {title}
        </P>
      </View>
      {children}
    </View>
  );
}

function SideValue({ label, value }: { label: string; value: string }) {
  const u = useUnit();

  if (!value.trim()) return null;

  return (
    <View style={{ marginBottom: u(8) }}>
      <P size={9.3} color={SIDE_MUTED} upper tracking={0.8}>
        {label}
      </P>
      <P size={11.5} color={colors.card}>
        {value}
      </P>
    </View>
  );
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** "12 April 1999", in English like the PDF whatever the app's language. */
function formatBirthDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return '';

  const [, year, month, day] = match;
  return `${Number(day)} ${MONTH_NAMES[Number(month) - 1] ?? ''} ${year}`;
}
