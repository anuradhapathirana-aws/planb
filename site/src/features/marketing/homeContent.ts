import { BriefcaseBusiness, GraduationCap, PlaneTakeoff, Users } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { SiteCtaLink } from '@/features/marketing/siteLinks'

/**
 * The home page's view models, and the content shown when the admin has not
 * supplied any.
 *
 * **The hero, the About band and the team are now admin-managed** (Website
 * Configuration in the admin panel) and arrive from `GET public/site-content`.
 * What stays here for those three is the **fallback**, not a placeholder:
 * `useSiteContent` returns these designed defaults whenever the API sends an
 * empty list, so the company's front page is never blank — which is what lets
 * the site ship before the client has written the copy, and what stops a
 * mistaken "hide all" in the admin panel taking the hero down.
 *
 * **The course carousel is live too** — it comes from `GET public/courses` via
 * `usePublicCourses`, and has no fallback for the reason noted where the old
 * placeholder list used to be. What this file still keeps as the view model is
 * the `ProgrammeCard` interface the card renders.
 *
 * The remaining exports (`successStories`, `testimonials`) are still
 * placeholders and are replaced by a later CMS task.
 *
 * Two rules the content keeps, wherever it comes from:
 *  - **Headings use `**double asterisks**` to mark the gold word** — see
 *    `components/shared/Highlight.tsx` for why the emphasis travels inside the
 *    string rather than in a second column.
 *  - **`icon` is a key into a fixed registry, never a class or component name
 *    built from admin input** (`SEC-5`). For admin-supplied slides that registry
 *    is `heroIcons.ts`; the fallbacks below import their glyphs directly.
 */

export interface HeroSlide {
  id: string
  /** Small chip above the headline. */
  eyebrow: string
  /** `**word**` marks the gold segment. */
  heading: string
  body: string
  /**
   * Already resolved to a destination by `siteLinks.ts` — never a raw path from
   * the API. `isExternal` decides `<a>` versus a router `<Link>`, which matters:
   * handing an absolute URL to `<Link>` makes the router treat it as an in-app
   * path.
   */
  primaryCta: SiteCtaLink | null
  secondaryCta?: SiteCtaLink | null
  /** Admin-uploaded full-screen background. Null uses `HERO_BACKGROUND` in `HeroSlider`. */
  imageUrl: string | null
  /** Not drawn by the full-bleed hero; kept because the API mapping still supplies it. */
  icon: LucideIcon
  /** Per-slide figures. Not drawn by the full-bleed hero, which shows the shared `HeroFigure` strip. */
  stats: { value: string; label: string }[]
}

/** One figure in the strip along the bottom of the hero. */
export interface HeroFigure {
  value: string
  label: string
}

/**
 * The figures strip when the admin has never saved one (Website Configuration
 * > Hero Slider > Figures strip). Shared by every slide.
 *
 * **SAMPLE FIGURES (2026-11-17), not confirmed by the client.** They repeat
 * numbers already shown elsewhere on the site rather than inventing new claims.
 * Once an admin saves the strip, theirs replace these — including an empty
 * strip, which hides it.
 */
export const heroFigures: HeroFigure[] = [
  { value: '500+', label: 'Students guided' },
  { value: '12+', label: 'Professions covered' },
  { value: '40+', label: 'Checklist steps to the UAE' },
  { value: '2', label: 'Languages: English & Sinhala' },
]

/**
 * The designed fallback hero, shown when no admin slide is visible.
 *
 * These are not admin-editable and are not meant to be: they exist so the front
 * page always has something on it. The real slides come from Website
 * Configuration > Hero Slider.
 */
export const heroSlides: HeroSlide[] = [
  {
    id: 'study',
    eyebrow: 'Study in the UAE',
    heading: 'Your route to a **UAE degree**, mapped out',
    body: 'Courses, documents and timelines in one place — built for Sri Lankan students, in English and Sinhala.',
    primaryCta: { label: 'Browse courses', to: '/courses', isExternal: false },
    secondaryCta: { label: 'How it works', to: '/#about', isExternal: false },
    imageUrl: null,
    icon: GraduationCap,
    stats: [
      { value: '500+', label: 'Students' },
      { value: '2', label: 'Languages' },
    ],
  },
  {
    id: 'work',
    eyebrow: 'Work in the UAE',
    heading: 'Get **job-ready** before you land',
    body: 'Interview preparation, CV writing and profession-specific guidance from people who have placed students in the Emirates.',
    // Not `/services` — services are a signed-in feature now and the public
    // site no longer promotes them (see siteNav.ts).
    primaryCta: { label: 'Browse courses', to: '/courses', isExternal: false },
    // Not `/#success-stories` — that section is hidden for now (see HomePage).
    secondaryCta: { label: 'What students say', to: '/#testimonials', isExternal: false },
    imageUrl: null,
    icon: BriefcaseBusiness,
    stats: [
      { value: '12+', label: 'Professions' },
      { value: '1:1', label: 'Guidance' },
    ],
  },
  {
    id: 'arrive',
    eyebrow: 'Arrive prepared',
    heading: 'Every step **before and after** you fly',
    body: 'A checklist that covers visas, medicals, housing and your Emirates ID — tick it off from your phone as you go.',
    primaryCta: { label: 'Start free', to: '/courses', isExternal: false },
    secondaryCta: { label: 'Talk to us', to: '/#contact', isExternal: false },
    imageUrl: null,
    icon: PlaneTakeoff,
    stats: [
      { value: '40+', label: 'Checklist steps' },
      { value: '2', label: 'Phases' },
    ],
  },
]

/**
 * A course tile, as `ProgrammeCard` renders it.
 *
 * The view model, not the API shape: `usePublicCourses` maps
 * `PublicCourseSummary` onto this, which is where the category icon key becomes
 * a component and the price flag becomes `null` for free. The card never sees
 * the raw payload, so `PUB-3`'s catalogue reuses it verbatim.
 */
export interface ProgrammeCard {
  id: number
  /** The course id today; a real slug once `API-4` is settled with the client. */
  slug: string
  name: string
  /**
   * Plain text, flattened from the admin's rich text server-side. Deliberately
   * not HTML — a public card that renders text needs no sanitiser.
   */
  excerpt: string
  categoryName: string
  icon: LucideIcon
  thumbnailUrl: string | null
  /*
   * No `highlights` field: the three ticked topic titles the card used to draw
   * were removed at the client's request (2026-09-25). The API still sends
   * `topic_names` — `PUB-4`'s course detail page needs them — but nothing maps
   * them onto the tile, so the tile does not carry them.
   */
  lessonsCount: number
  /** 0 when no lesson has a duration yet — the card hides the chip then. */
  durationSeconds: number
  /** Null means free. Integer minor units, per root CLAUDE.md §4.11. */
  priceCents: number | null
  currency: string
  /**
   * False when the course is sold only inside its category's bundle. The card
   * says so rather than printing a price nobody can pay on its own.
   */
  soldIndividually: boolean
}

/*
 * There is deliberately NO fallback course list.
 *
 * The four placeholder programmes that used to live here were removed when the
 * carousel became live (2026-09-25). A hero headline is decoration and a generic
 * one is harmless; an invented course is a product Plan B does not sell, with a
 * price on it. `ProgrammesSection` has a designed "no courses published yet"
 * state, which is the honest answer when the catalogue is empty or unreachable.
 */

/**
 * A success story. One is shown for now; the shape is an array-ready record so
 * `CMS-4` can add more without the section being rewritten.
 *
 * **`CMS-1`'s `success_stories` table needs three columns beyond what was
 * originally proposed** — `video_url`, `video_duration_label` and a poster via
 * Media Library — plus `*_si` siblings for `headline`, `quote` and `body`.
 * Update the proposed migration before it runs.
 */
export interface SuccessStory {
  id: number
  /** The student's own words. The emotional centre of the section. */
  quote: string
  studentName: string
  studentPhotoUrl: string | null
  /** What they do and where — "Registered Nurse · Dubai". */
  role: string
  year: string
  body: string
  /**
   * The YouTube link exactly as the admin pasted it. It is parsed and
   * **validated** by `lib/youtube.ts` before it reaches an iframe — never
   * interpolate this value into markup directly.
   */
  videoUrl: string | null
  /** Admin-uploaded poster. Null falls back to YouTube's own thumbnail. */
  videoPosterUrl: string | null
  videoDurationLabel: string | null
  /** Two or three concrete outcomes. A specific result persuades; praise does not. */
  results: string[]
}

export const successStories: SuccessStory[] = [
  {
    id: 1,
    quote:
      'I thought the paperwork alone would stop me. Plan B gave me a checklist, and I just worked down it one line at a time.',
    studentName: 'Nimali Perera',
    studentPhotoUrl: null,
    role: 'Registered Nurse · Dubai',
    year: '2026',
    body: 'Nimali finished the UAE Migration Essentials course in Sinhala while working night shifts in Kandy. Six weeks after submitting her documents she had her visa, and she started at a private hospital in Dubai the following month.',
    // Placeholder link — replaced by the client's real upload at CMS-4.
    videoUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
    videoPosterUrl: null,
    videoDurationLabel: '2:41',
    results: [
      'Visa approved in 6 weeks',
      'Studied in Sinhala',
      'Hired before arrival',
    ],
  },
]

/**
 * One face on the testimonial wall.
 *
 * `x` and `y` place the card in the desktop canopy. They are **authored values,
 * transcribed from the client's reference image — not computed and not
 * random**: a formula gives a mechanical-looking curve, and `Math.random()`
 * would reshuffle the wall on every render and produce a different picture
 * during the prerender pass than in the browser (`FND-5`). Hand-placing them is
 * also what lets the arrangement be nudged to match a design without touching
 * any code.
 *
 * **Both `x` and `y` are percentages of the field's WIDTH**, not of its height.
 * That is what keeps the arrangement proportional: the field's height is fixed
 * at `TESTIMONIAL_FIELD_ASPECT` of its width, so a card 7.4% of the width from
 * the top stays 7.4% of the width from the top at every viewport size. The
 * component converts `y` into the height-relative percentage CSS `top` actually
 * wants. Measuring both against one axis is also the only way to transcribe a
 * reference image without the proportions drifting.
 *
 * **Every card is upright and the same size** (client instruction, 2026-09-25),
 * so there is no `rotate` or `scale` here. Position is the only thing that
 * varies. Do not reintroduce a tilt "for character" — the reference is a clean
 * wall of uniform cards and the rotation was explicitly rejected.
 */
export interface Testimonial {
  id: number
  name: string
  role: string
  quote: string
  photoUrl: string | null
  /** Left edge, % of field width. */
  x: number
  /** Top edge, % of field **width** — see above. */
  y: number
}

/** Field height as a fraction of its width. Sized to clear the lowest card. */
export const TESTIMONIAL_FIELD_ASPECT = 0.345

/**
 * Card width, % of field width. Cards are 4:5 portrait.
 *
 * Column centres sit ~10.85% apart, so this leaves a gap of under 1% — about
 * 12px at a 1280px window. The cards are meant to read as one dense wall, and
 * that tight packing is the difference between a crowd and a row of thumbnails.
 */
export const TESTIMONIAL_CARD_WIDTH = 9.9

/*
 * The canopy, transcribed from the client's reference image (2026-09-25).
 *
 * NINE COLUMNS, ~10.85% apart. The outer two columns on each side hold a
 * STACKED PAIR; the five middle columns hold one card each at ALTERNATING
 * heights — low, high, low, high, low — which is what gives the band its rhythm
 * rather than a smooth arc.
 *
 * Cards are uniform: same width, same 4:5 ratio, no rotation, no scaling. The
 * only thing that varies is position. The wall is packed tight on purpose — the
 * gap is under 1% of the field width — so it reads as a crowd.
 *
 * **Photos.** `student-01.jpg`–`student-08.jpg` are real student portraits
 * supplied by the client (2026-12-12) and sit on cards 1–8. Cards 9–13 still
 * cycle the three stock sample photos (`01.jpg`–`03.jpg`) until the rest of the
 * portraits arrive — swap each `photoUrl` as they come, and delete the samples
 * once none is referenced. Static assets on purpose: the wall briefly read its
 * photographs out of the live team data, which would have shown Plan B's own
 * employees as migrated students beside quotes they never gave.
 *
 * **Names and quotes are DRAFT copy** written to sit with the photos. Each one
 * must be replaced with that student's real name and approved words before
 * launch — a made-up quote under a real face misleads visitors and puts words in
 * the student's mouth. `CMS-4` moves all of this onto a testimonial record.
 *
 * Copies at 320×400, which is comfortably above the ~120px a card renders at.
 */
export const testimonials: Testimonial[] = [
  // col 1, upper
  {
    id: 1,
    name: 'Sachini Madushani',
    role: 'Front Office Associate · Dubai',
    photoUrl: '/images/testimonials/student-01.jpg',
    x: 1.0,
    y: 7.4,
    quote:
      'I practised the interview questions every night for two weeks. On the day, the hotel asked almost the same things, and I answered without fear.',
  },
  // col 1, lower
  {
    id: 2,
    name: 'Dilini Hansika',
    role: 'Accounts Assistant · Sharjah',
    photoUrl: '/images/testimonials/student-02.jpg',
    x: 1.2,
    y: 20.8,
    quote:
      'The document checklist told me which certificates needed attesting and in what order. I did not miss a single step, and my visa came through the first time.',
  },
  // col 2, upper
  {
    id: 3,
    name: 'Nuwan Prasanna',
    role: 'Sales Executive · Dubai',
    photoUrl: '/images/testimonials/student-03.jpg',
    x: 11.85,
    y: 3.5,
    quote:
      'My old CV was three pages of everything. Plan B helped me cut it to one clean page, and I started getting calls back within a month.',
  },
  // col 2, lower
  {
    id: 4,
    name: 'Tharushi Nethmini',
    role: 'Retail Supervisor · Abu Dhabi',
    photoUrl: '/images/testimonials/student-04.jpg',
    x: 12.25,
    y: 16.7,
    quote:
      'I watched the lessons in Sinhala first and then again in English. By the end I could follow both, and that gave me real confidence.',
  },
  // col 3  — low
  {
    id: 5,
    name: 'Kavindya Rathnayake',
    role: 'Administrative Assistant · Dubai',
    photoUrl: '/images/testimonials/student-05.jpg',
    x: 22.7,
    y: 8.4,
    quote:
      'Nobody in my family had worked abroad, so I had no one to ask. Plan B explained every step so simply that I never felt lost.',
  },
  // col 4  — high
  {
    id: 6,
    name: 'Isuru Lakshan',
    role: 'Customer Service Agent · Dubai',
    photoUrl: '/images/testimonials/student-06.jpg',
    x: 33.55,
    y: 3.1,
    quote:
      'The workplace English and UAE culture lessons helped more than I expected. My first week at work felt normal instead of scary.',
  },
  // col 5  — low
  {
    id: 7,
    name: 'Sewwandi Perera',
    role: 'Receptionist · Ajman',
    photoUrl: '/images/testimonials/student-07.jpg',
    x: 44.4,
    y: 6.8,
    quote:
      'I studied on my phone during my bus ride to work. Being able to pause and go back to any lesson meant I never fell behind.',
  },
  // col 6  — high
  {
    id: 8,
    name: 'Chathurika Jayasinghe',
    role: 'Office Coordinator · Dubai',
    photoUrl: '/images/testimonials/student-08.jpg',
    x: 55.25,
    y: 2.7,
    quote:
      'After many years at home with my children, I was nervous to start again. The team believed in me, and now I am working in Dubai.',
  },
  // col 7  — low
  {
    id: 9,
    name: 'Ruwan Bandara',
    role: 'Warehouse Supervisor · Jebel Ali',
    photoUrl: '/images/testimonials/01.jpg',
    x: 66.1,
    y: 7.7,
    quote:
      'My first application was rejected because of one missing paper. The checklist showed me exactly what I had missed, and the second try worked.',
  },
  // col 8, upper
  {
    id: 10,
    name: 'Kasun Wijeratne',
    role: 'IT Support Technician · Sharjah',
    photoUrl: '/images/testimonials/02.jpg',
    x: 76.95,
    y: 2.5,
    quote:
      'The course quizzes showed me where I was weak before the real interview did. That alone was worth it.',
  },
  // col 8, lower
  {
    id: 11,
    name: 'Nadeesha Kumari',
    role: 'Nursing Assistant · Abu Dhabi',
    photoUrl: '/images/testimonials/03.jpg',
    x: 76.65,
    y: 16.3,
    quote:
      'The after-arrival checklist got me through my Emirates ID, bank account and first flat without having to ask anyone for help.',
  },
  // col 9, upper
  {
    id: 12,
    name: 'Chamara Dissanayake',
    role: 'Heavy Vehicle Driver · Dubai',
    photoUrl: '/images/testimonials/01.jpg',
    x: 87.8,
    y: 7.2,
    quote:
      'I am not good with computers, but I did the whole course on my phone. If I can do it, anyone can.',
  },
  // col 9, lower
  {
    id: 13,
    name: 'Sahan Weerasinghe',
    role: 'Commis Chef · Ras Al Khaimah',
    photoUrl: '/images/testimonials/02.jpg',
    x: 88.0,
    y: 20.4,
    quote:
      'I knew the real costs and the right visa type before I spent a single rupee. No agent ever told me that honestly.',
  },
]

/** The "Join 500+ students" band — the About Us section, redesigned. */
export interface CommunityContent {
  eyebrow: string
  /** `**word**` marks the gold segment. */
  heading: string
  body: string
  /**
   * A video, not a photograph (client instruction, 2026-09-25). Same
   * click-to-load treatment as everywhere else on the site — see
   * `components/shared/YouTubeFacade.tsx` for why an embed is never rendered
   * until someone asks for it.
   *
   * **A raw admin value.** It is parsed by `youTubeVideoId()` before it reaches
   * an iframe and is never interpolated into markup directly.
   */
  videoUrl: string | null
  videoPosterUrl: string | null
  videoDurationLabel: string | null
  /** Drawn in the fallback panel when no video link is set. */
  icon: LucideIcon
  floatingLabel: string
}

/**
 * The designed fallback About band, shown until an admin fills this in under
 * Website Configuration > About Video. Not a placeholder — see this file's
 * header.
 */
export const community: CommunityContent = {
  eyebrow: 'Community & trust',
  heading: 'Join **500+ Sri Lankans** building a life in the UAE',
  body: 'Plan B International has guided students and professionals from Colombo to Dubai, Abu Dhabi and Sharjah since day one. We do not just sell a course — we stay with you until you have landed.',
  // No fallback video: a link here would put a stranger's video on Plan B's
  // front page whenever the admin field is empty. With none, the section draws
  // its designed panel instead, which is the correct empty state.
  videoUrl: null,
  videoPosterUrl: null,
  videoDurationLabel: null,
  icon: Users,
  floatingLabel: 'Enrolment open now',
  // The four numbered proof points that used to live here were removed with
  // their cards at the client's request (2026-09-25).
}

/**
 * A person on The Team carousel.
 *
 * Backed by the `team_members` table and managed under Website Configuration >
 * The Team. `role` arrives already in the visitor's language — the server picks
 * the column, this client never does. There is no `name_si` because a person's
 * name is not translated.
 */
export interface TeamMember {
  id: number;
  name: string;
  /** Job title. Set in the visitor's language by the server, like every other title. */
  role: string;
  photoUrl: string | null;
  /**
   * Profile links, each null when the admin has not given one. Already
   * restricted to http/https server-side, which is what makes them safe to put
   * in an `href` — never render one that has not been through that check.
   */
  facebookUrl: string | null;
  linkedinUrl: string | null;
}

/*
 * There are deliberately NO fallback team members.
 *
 * The nine stand-ins that used to live here were removed when the team became
 * admin-managed: a section headed "The Team" listing invented staff is a
 * different kind of placeholder from a generic hero headline — it is a claim
 * about real people. `TeamSection` already has a designed empty state
 * (`site.team.empty*`), so an empty table shows "coming soon" rather than a
 * fabricated roster or a hole in the page.
 *
 * For reference when the real team is added: the carousel shows five and a half
 * cards across on a laptop, so it looks best with six or more. The admin panel
 * says so too.
 */
