/**
 * Every route in this app, in one place.
 *
 * Public pages sit at the root; the student portal lives under `/app`. There is
 * no `/login` route — sign-in is a dialog from the header, so a visitor keeps
 * their place on the page (docs/WEBSITE_AND_PORTAL_GUIDE.md §4). Sign-UP is a
 * page: it is a real form a new visitor may arrive at from a link or an ad.
 */
export const paths = {
  home: '/',
  register: '/register',
  courses: '/courses',
  courseDetail: (slug: string | number) => `/courses/${slug}`,
  bundles: '/bundles',
  bundleDetail: (slug: string | number) => `/bundles/${slug}`,
  services: '/services',
  checkout: (orderId: number | string) => `/checkout/${orderId}`,
  paymentReturn: (status: string) => `/payment/${status}`,
  privacy: '/privacy',
  terms: '/terms',

  /** In-page anchors on the home page. Must match the section registry's ids. */
  section: (id: string) => `/#${id}`,

  app: {
    root: '/app',
    home: '/app',
    courses: '/app/courses',
    /** All Courses — the portal's own catalogue. `category` opens it filtered. */
    browse: (categoryId?: number) =>
      categoryId === undefined ? '/app/browse' : `/app/browse?category=${categoryId}`,
    courseDetail: (id: number | string) => `/app/courses/${id}`,
    /** A category inside the portal — its courses, and its bundle when sold as one. */
    category: (id: number | string) => `/app/categories/${id}`,
    /**
     * `course` rides along so the player can show the lesson's title, the rest
     * of the course and a "Next lesson" button from the course the student just
     * came from. The page validates it and copes without it.
     */
    lesson: (id: number | string, courseId?: number | string) =>
      courseId === undefined ? `/app/lessons/${id}` : `/app/lessons/${id}?course=${courseId}`,
    paper: (courseId: number | string) => `/app/courses/${courseId}/paper`,
    paperResult: (attemptId: number | string) => `/app/paper-attempts/${attemptId}`,
    services: '/app/services',
    /** All Services — what the student has not bought yet. */
    browseServices: '/app/services/browse',
    serviceDetail: (id: number | string) => `/app/services/${id}`,
    checklist: '/app/checklist',
    /** The AED/LKR converter, opened from Home's rate card. */
    currency: '/app/tools/currency',
    orders: '/app/orders',
    wishlist: '/app/wishlist',
    profile: '/app/profile',
    /** The CV Builder. Reached from Profile and the account menu, not a tab. */
    cv: '/app/cv',
  },
} as const;
