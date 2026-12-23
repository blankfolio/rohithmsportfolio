export type SpecialisationCategory =
  | 'GRAPHIC DESIGNER'
  | 'POSTER DESIGNER'
  | 'LOGO DESIGNER'
  | 'BRAND IDENTITY DESIGNER';

export type ProjectCategory =
  | 'GRAPHIC DESIGNS'
  | 'POSTERS DESIGNS'
  | 'LOGO DESIGNS'
  | 'BRAND IDENTITY DESIGNS';

export interface ProjectMediaItem {
  id: string;
  projectId: string;
  imageUrl: string;
  caption: string;
  orderIndex: number;
}

export interface ProjectItem {
  id: string;
  slotNumber: string;
  title: string;
  category: ProjectCategory;
  description: string;
  imageUrl: string;
  additionalImages: string[];
  galleryCount?: number;
  year: string;
  orderIndex?: number;
  createdAtMs?: number;
}

export interface SocialLinkItem {
  id: 'pinterest' | 'threads' | 'whatsapp' | 'instagram';
  label: string;
  icon: string;
  url: string;
  placeholderHint: string;
}

export interface ContactConfig {
  email: string;
  phone: string;
  socialLinks: SocialLinkItem[];
}

const withBase = (path: string): string =>
  `${import.meta.env.BASE_URL}${path.replace(/^\/+/, '')}`;

export const ASSETS = {
  brandLogo: withBase('assets/brand-logo-transparent.png?v=2'),
  introFilm: withBase('assets/aistudio/Logo_Animation_Landscape_16x9__2__a7660c5e.mp4'),
  heroPortrait: withBase('assets/aistudio/ROHITH_cutout_1f802e1f.png'),
  aboutPortrait: withBase('assets/aistudio/rohith_b-w_fc1ae46a.png'),
  canvaIcon: withBase('assets/aistudio/canva-icon_cfbc706b.png'),
  affinityIcon: withBase('assets/aistudio/affinity-studio-icon_8e05f090.png'),
  brushLine: withBase('assets/aistudio/Line_c3d433b2.png'),
  dashedBorder: withBase('assets/aistudio/BORDER_ae617f2d.png'),
  socialPinterest: withBase('assets/aistudio/pinterest_de9774a9.png'),
  socialThreads: withBase('assets/aistudio/threads_4bc26e6f.png'),
  socialWhatsApp: withBase('assets/aistudio/whatsapp_88d5b661.png'),
  socialInstagram: withBase('assets/aistudio/insta_2cdb2ea5.png'),
  tornPaper: withBase('assets/aistudio/pngwing.com__20__76f0da95.png'),
} as const;

export const SPECIALISATIONS: {
  id: SpecialisationCategory;
  label: SpecialisationCategory;
  projectCategory: ProjectCategory;
  rotation: number;
}[] = [
  {
    id: 'GRAPHIC DESIGNER',
    label: 'GRAPHIC DESIGNER',
    projectCategory: 'GRAPHIC DESIGNS',
    rotation: -1.5,
  },
  {
    id: 'POSTER DESIGNER',
    label: 'POSTER DESIGNER',
    projectCategory: 'POSTERS DESIGNS',
    rotation: 2.2,
  },
  {
    id: 'LOGO DESIGNER',
    label: 'LOGO DESIGNER',
    projectCategory: 'LOGO DESIGNS',
    rotation: -2.4,
  },
  {
    id: 'BRAND IDENTITY DESIGNER',
    label: 'BRAND IDENTITY DESIGNER',
    projectCategory: 'BRAND IDENTITY DESIGNS',
    rotation: 1.4,
  },
];

export const PROJECT_CATEGORIES: ProjectCategory[] = [
  'GRAPHIC DESIGNS',
  'POSTERS DESIGNS',
  'LOGO DESIGNS',
  'BRAND IDENTITY DESIGNS',
];

const LEGACY_CATEGORY_MAP: Record<string, ProjectCategory> = {
  'GRAPHIC DESIGNER': 'GRAPHIC DESIGNS',
  'POSTER DESIGNER': 'POSTERS DESIGNS',
  'LOGO DESIGNER': 'LOGO DESIGNS',
  'BRAND IDENTITY DESIGNER': 'BRAND IDENTITY DESIGNS',
  'GRAPHIC DESIGNS': 'GRAPHIC DESIGNS',
  'POSTERS DESIGNS': 'POSTERS DESIGNS',
  'LOGO DESIGNS': 'LOGO DESIGNS',
  'BRAND IDENTITY DESIGNS': 'BRAND IDENTITY DESIGNS',
};

/**
 * Editable Project Slots
 * Replace `imageUrl`, `title`, `category`, and `description` with your final project artwork and copy.
 * No project names, clients, awards, or substitute artwork have been invented.
 */
export const INITIAL_PROJECTS: ProjectItem[] = [
  {
    id: 'project-01',
    slotNumber: '01',
    title: 'Project 01',
    category: 'POSTERS DESIGNS',
    description: '',
    imageUrl: '',
    additionalImages: [],
    year: '',
  },
  {
    id: 'project-02',
    slotNumber: '02',
    title: 'Project 02',
    category: 'GRAPHIC DESIGNS',
    description: '',
    imageUrl: '',
    additionalImages: [],
    year: '',
  },
  {
    id: 'project-03',
    slotNumber: '03',
    title: 'Project 03',
    category: 'BRAND IDENTITY DESIGNS',
    description: '',
    imageUrl: '',
    additionalImages: [],
    year: '',
  },
  {
    id: 'project-04',
    slotNumber: '04',
    title: 'Project 04',
    category: 'POSTERS DESIGNS',
    description: '',
    imageUrl: '',
    additionalImages: [],
    year: '',
  },
  {
    id: 'project-05',
    slotNumber: '05',
    title: 'Project 05',
    category: 'LOGO DESIGNS',
    description: '',
    imageUrl: '',
    additionalImages: [],
    year: '',
  },
  {
    id: 'project-06',
    slotNumber: '06',
    title: 'Project 06',
    category: 'GRAPHIC DESIGNS',
    description: '',
    imageUrl: '',
    additionalImages: [],
    year: '',
  },
  {
    id: 'project-07',
    slotNumber: '07',
    title: 'Project 07',
    category: 'BRAND IDENTITY DESIGNS',
    description: '',
    imageUrl: '',
    additionalImages: [],
    year: '',
  },
];

/**
 * Editable Contact & Social Links
 * Supply your real email address and social profile URLs below (or configure them in the UI).
 */
export const INITIAL_CONTACT: ContactConfig = {
  email: '',
  phone: '',
  socialLinks: [
    {
      id: 'pinterest',
      label: 'Pinterest',
      icon: ASSETS.socialPinterest,
      url: '',
      placeholderHint: 'https://pinterest.com/...',
    },
    {
      id: 'threads',
      label: 'Threads',
      icon: ASSETS.socialThreads,
      url: '',
      placeholderHint: 'https://threads.net/@...',
    },
    {
      id: 'whatsapp',
      label: 'WhatsApp',
      icon: ASSETS.socialWhatsApp,
      url: '',
      placeholderHint: 'https://wa.me/...',
    },
    {
      id: 'instagram',
      label: 'Instagram',
      icon: ASSETS.socialInstagram,
      url: '',
      placeholderHint: 'https://instagram.com/...',
    },
  ],
};

const PROJECTS_STORAGE_KEY = 'rohith_folio_projects_v1';
const CONTACT_STORAGE_KEY = 'rohith_folio_contact_v1';

export function loadStoredProjects(): ProjectItem[] {
  try {
    const raw = localStorage.getItem(PROJECTS_STORAGE_KEY);
    if (!raw) return INITIAL_PROJECTS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return INITIAL_PROJECTS;
    return parsed.map((item) => ({
      ...item,
      category: LEGACY_CATEGORY_MAP[item.category] || 'POSTERS DESIGNS',
    }));
  } catch {
    return INITIAL_PROJECTS;
  }
}

export function saveStoredProjects(projects: ProjectItem[]): void {
  try {
    localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(projects));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadStoredContact(): ContactConfig {
  try {
    const raw = localStorage.getItem(CONTACT_STORAGE_KEY);
    if (!raw) return INITIAL_CONTACT;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.socialLinks)) {
      return {
        email: typeof parsed.email === 'string' ? parsed.email : '',
        phone: typeof parsed.phone === 'string' ? parsed.phone : '',
        socialLinks: INITIAL_CONTACT.socialLinks.map((base) => {
          const match = parsed.socialLinks.find((s: SocialLinkItem) => s.id === base.id);
          return match ? { ...base, url: match.url || '' } : base;
        }),
      };
    }
    return INITIAL_CONTACT;
  } catch {
    return INITIAL_CONTACT;
  }
}

export function saveStoredContact(config: ContactConfig): void {
  try {
    localStorage.setItem(CONTACT_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors cleanly
  }
}
