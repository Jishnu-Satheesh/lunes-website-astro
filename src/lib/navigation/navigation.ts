export type NavigationItem =
  | {
      readonly label: string;
      readonly state: 'available';
      readonly href: string;
    }
  | {
      readonly label: string;
      readonly state: 'pending';
      readonly href: null;
      readonly plannedHref: string;
      readonly note: string;
    };

export const HOME_HREF = '/';

export const PRIMARY_NAVIGATION: readonly NavigationItem[] = [
  { label: 'Product', state: 'available', href: '/#product' },
  {
    label: 'How it works',
    state: 'pending',
    href: null,
    plannedHref: '/#workflow',
    note: 'Inactive until the workflow section exists.',
  },
  {
    label: 'Pricing',
    state: 'pending',
    href: null,
    plannedHref: '/pricing',
    note: 'Inactive until the dedicated /pricing page exists.',
  },
  {
    label: 'FAQ',
    state: 'pending',
    href: null,
    plannedHref: '/#faq',
    note: 'Inactive until the FAQ section exists.',
  },
];

export const EXPLORE_CTA = {
  label: 'Explore Lunes',
  state: 'available',
  href: '/#product',
  note: 'Temporary internal review destination: the blank product preview.',
} as const;

export const SECONDARY_HERO_CTA = {
  label: 'See how it works',
  state: 'pending',
  href: null,
  plannedHref: '/#workflow',
  note: 'Inactive until the workflow destination exists.',
} as const;

/** Scroll position that enters the floating header state, in CSS px. */
export const SCROLL_ENTER = 32;

/** Scroll position at or below which the header returns to its initial state, in CSS px. */
export const SCROLL_EXIT = 16;

/** Matches the desktop navigation breakpoint above 1000 CSS px. */
export const DESKTOP_NAV_QUERY = '(min-width: 1001px)';
