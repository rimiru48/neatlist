export type CategoryId =
  | 'home-cleaning'
  | 'meal-prep'
  | 'travel-packing'
  | 'life-organization';

export interface CategoryMeta {
  id: CategoryId;
  name: string;
  shortName: string;
  description: string;
  accent: string;
  accentDark: string;
  accentSoft: string;
  boardName: string;
  rssPath: string;
  leadKeyword: string;
}

const rawSiteUrl =
  (typeof process !== 'undefined' && process.env.SITE_URL) ||
  import.meta.env.SITE ||
  'https://neatlist.rioota48.workers.dev';

const normalizedSiteUrl = rawSiteUrl.replace(/\/+$/, '');
const siteHostname = (() => {
  try {
    return new URL(normalizedSiteUrl).hostname;
  } catch {
    return 'neatlist.rioota48.workers.dev';
  }
})();

export const SITE = {
  name: 'NeatList',
  tagline: 'Practical Checklists, Schedules & Printable Guides for Everyday Life',
  description:
    'Free interactive and printable checklists, weekly cleaning schedules, meal prep blueprints, packing lists, and home organization guides built for busy households.',
  url: normalizedSiteUrl,
  domain: siteHostname,
  locale: 'en-US',
  author: 'NeatList Editorial Team',
  contactEmail:
    import.meta.env.PUBLIC_CONTACT_EMAIL ||
    (typeof process !== 'undefined' && process.env.PUBLIC_CONTACT_EMAIL) ||
    `hello@${siteHostname}`,
  ga4Id: import.meta.env.PUBLIC_GA4_ID || '',
  adsenseId: import.meta.env.PUBLIC_ADSENSE_ID || '',
  pinterestVerify: import.meta.env.PUBLIC_PINTEREST_VERIFY || '',
  amazonTag: import.meta.env.PUBLIC_AMAZON_TAG || '',
  social: {
    pinterest: 'https://www.pinterest.com/',
  },
} as const;

export const CATEGORIES: readonly CategoryMeta[] = [
  {
    id: 'home-cleaning',
    name: 'Home & Cleaning',
    shortName: 'Cleaning',
    description:
      'Realistic room-by-room cleaning routines, seasonal deep-clean schedules, and reset checklists that keep your home calm without burning out your weekend.',
    accent: '#2F5D4E',
    accentDark: '#23463B',
    accentSoft: '#E6F0EC',
    boardName: 'Cleaning Schedules & Home Reset Checklists',
    rssPath: '/rss/home-cleaning.xml',
    leadKeyword: 'cleaning schedule printable',
  },
  {
    id: 'meal-prep',
    name: 'Meal Prep & Kitchen',
    shortName: 'Meal Prep',
    description:
      'Step-by-step Sunday prep plans, pantry restock checklists, grocery templates, and fridge reset routines for stress-free weeknight dinners.',
    accent: '#B35331',
    accentDark: '#8F3F23',
    accentSoft: '#F8EAE4',
    boardName: 'Meal Prep Checklists & Kitchen Routines',
    rssPath: '/rss/meal-prep.xml',
    leadKeyword: 'meal prep checklist printable',
  },
  {
    id: 'travel-packing',
    name: 'Travel & Packing',
    shortName: 'Travel',
    description:
      'Carry-on packing guides, family trip lists, seasonal getaway checklists, and pre-departure home prep sheets so you never leave essentials behind.',
    accent: '#2B4C6A',
    accentDark: '#203951',
    accentSoft: '#E6EEF5',
    boardName: 'Packing Lists & Travel Checklists',
    rssPath: '/rss/travel-packing.xml',
    leadKeyword: 'packing list printable',
  },
  {
    id: 'life-organization',
    name: 'Life & Moving',
    shortName: 'Organization',
    description:
      'First apartment checklists, moving timelines, paperwork binders, and everyday reset guides designed to turn overwhelming transitions into clear next steps.',
    accent: '#545D3A',
    accentDark: '#3E452A',
    accentSoft: '#ECF0E3',
    boardName: 'Moving & Life Organization Checklists',
    rssPath: '/rss/life-organization.xml',
    leadKeyword: 'moving checklist printable',
  },
] as const;

export const CATEGORY_MAP: Record<CategoryId, CategoryMeta> = Object.fromEntries(
  CATEGORIES.map((category) => [category.id, category]),
) as Record<CategoryId, CategoryMeta>;

export function getCategoryMeta(id: CategoryId): CategoryMeta {
  return CATEGORY_MAP[id];
}

export function buildAmazonSearchUrl(query: string): string {
  const params = new URLSearchParams({ k: query });
  if (SITE.amazonTag) {
    params.set('tag', SITE.amazonTag);
  }
  return `https://www.amazon.com/s?${params.toString()}`;
}
