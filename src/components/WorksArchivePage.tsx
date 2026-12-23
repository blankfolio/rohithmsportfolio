import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  ArrowUpRight,
  Bookmark,
  FolderPlus,
  ImagePlus,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Search,
  Upload,
  X,
} from 'lucide-react';
import {
  ProjectItem,
  ProjectMediaItem,
  PROJECT_CATEGORIES,
  ProjectCategory,
} from '../data/portfolioData';
import { fetchProjectGalleryItems } from '../services/portfolioFirestore';
import {
  getAllMemoryCachedGalleries,
  loadAllCachedGalleryItems,
} from '../services/projectPreviewCache';
import { dedupeProjects } from '../utils/dedupeProjects';
import { getProjectDisplayHeading, isCollectionProject } from '../utils/collections';

interface WorksArchivePageProps {
  projects: ProjectItem[];
  initialFilter: ProjectCategory | 'ALL';
  isOwner: boolean;
  isLoadingProjects?: boolean;
  galleryRefreshToken?: number;
  onBackHome: () => void;
  onSelectProject: (projectId: string, visualIndex?: number) => void;
  onAddProject: () => void;
  onOpenUploadWork?: (initialCollectionId?: string | null) => void;
  onOpenCreateCollection?: () => void;
  onOpenEditCollection?: (collection: ProjectItem) => void;
}

type BrowseMode = 'images' | 'collections' | 'index';
type SortMode = 'curated' | 'newest' | 'year' | 'title';

interface VisualItem {
  src: string;
  caption: string;
}

interface FlattenedImageEntry {
  key: string;
  project: ProjectItem;
  visualIndex: number;
  src: string;
  title: string;
  collectionName: string;
  year: string;
  category: ProjectCategory;
  orderIndex: number;
  createdAtMs: number;
  isInCollection: boolean;
}

interface BoardEntry {
  project: ProjectItem;
  title: string;
  visuals: VisualItem[];
  totalCount: number;
  isCollection: boolean;
}

function parseYearNumeric(yearStr: string): number {
  const match = yearStr.match(/\b(19|20)\d{2}\b/);
  return match ? Number(match[0]) : 0;
}

function BoardCollage({ visuals, title }: { visuals: VisualItem[]; title: string }) {
  if (visuals.length === 0) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[var(--bg-surface-soft)] text-[var(--ink-muted)]">
        <ImagePlus className="h-6 w-6" aria-hidden="true" />
        <span className="text-xs font-medium">Empty collection</span>
      </div>
    );
  }

  if (visuals.length === 1) {
    return (
      <img
        src={visuals[0].src}
        alt={title}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
      />
    );
  }

  if (visuals.length === 2) {
    return (
      <div className="grid h-full w-full grid-cols-2 gap-[2px] bg-[var(--bg-page)]">
        {visuals.slice(0, 2).map((v, i) => (
          <img
            key={i}
            src={v.src}
            alt={`${title} ${i + 1}`}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
          />
        ))}
      </div>
    );
  }

  if (visuals.length === 3) {
    return (
      <div className="grid h-full w-full grid-cols-3 grid-rows-2 gap-[2px] bg-[var(--bg-page)]">
        <img
          src={visuals[0].src}
          alt={`${title} 1`}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="col-span-2 row-span-2 h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
        />
        <img
          src={visuals[1].src}
          alt={`${title} 2`}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
        />
        <img
          src={visuals[2].src}
          alt={`${title} 3`}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  return (
    <div className="grid h-full w-full grid-cols-2 grid-rows-2 gap-[2px] bg-[var(--bg-page)]">
      {visuals.slice(0, 4).map((v, i) => (
        <img
          key={i}
          src={v.src}
          alt={`${title} ${i + 1}`}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
        />
      ))}
    </div>
  );
}

const SHORT_CATEGORY_LABEL: Record<ProjectCategory, string> = {
  'GRAPHIC DESIGNS': 'Graphic Design',
  'POSTERS DESIGNS': 'Posters',
  'LOGO DESIGNS': 'Logos',
  'BRAND IDENTITY DESIGNS': 'Brand Identity',
};

export function WorksArchivePage({
  projects,
  initialFilter,
  isOwner,
  isLoadingProjects = false,
  galleryRefreshToken = 0,
  onBackHome,
  onSelectProject,
  onAddProject,
  onOpenUploadWork,
  onOpenCreateCollection,
  onOpenEditCollection,
}: WorksArchivePageProps) {
  const [filter, setFilter] = useState<ProjectCategory | 'ALL'>(initialFilter);
  const [browseMode, setBrowseMode] = useState<BrowseMode>('images');
  const [sortMode, setSortMode] = useState<SortMode>('curated');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeBoardId, setActiveBoardId] = useState<string | null>(null);
  const [galleryItemsByProject, setGalleryItemsByProject] = useState<
    Record<string, ProjectMediaItem[]>
  >(() => getAllMemoryCachedGalleries());

  useEffect(() => {
    setFilter(initialFilter);
  }, [initialFilter]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && activeBoardId) {
        setActiveBoardId(null);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [activeBoardId]);

  useEffect(() => {
    let cancelled = false;

    const mem = getAllMemoryCachedGalleries();
    if (Object.keys(mem).length > 0) {
      setGalleryItemsByProject((prev) => ({ ...prev, ...mem }));
    }

    void loadAllCachedGalleryItems().then((cached) => {
      if (!cancelled && Object.keys(cached).length > 0) {
        setGalleryItemsByProject((prev) => ({ ...cached, ...prev }));
      }
    });

    const loadMissing = () => {
      const missingOrStale = projects.filter((p) => {
        const isCol =
          p.id.startsWith('col_') ||
          p.id.startsWith('evt_') ||
          p.id.startsWith('dir_');
        if (!isCol && (p.galleryCount || 0) <= 0) return false;
        const existing = mem[p.id];
        return !existing || existing.length < (p.galleryCount || 0);
      });

      missingOrStale.forEach((proj) => {
        void fetchProjectGalleryItems(proj.id, isOwner)
          .then((items) => {
            if (cancelled) return;
            setGalleryItemsByProject((prev) => ({ ...prev, [proj.id]: items }));
          })
          .catch(() => {
            // Ignore transient fetch errors; retries on online event
          });
      });
    };

    loadMissing();
    window.addEventListener('online', loadMissing);

    return () => {
      cancelled = true;
      window.removeEventListener('online', loadMissing);
    };
  }, [projects, isOwner, galleryRefreshToken]);

  const allUniqueProjects = useMemo(() => dedupeProjects(projects), [projects]);

  const visualsByProjectId = useMemo(() => {
    const map = new Map<string, VisualItem[]>();
    for (const proj of allUniqueProjects) {
      const galleryItems = galleryItemsByProject[proj.id] || [];
      const captionByUrl = new Map<string, string>();
      for (const item of galleryItems) {
        if (item.imageUrl && item.caption?.trim()) {
          captionByUrl.set(item.imageUrl, item.caption.trim());
        }
      }

      const seen = new Set<string>();
      const visuals: VisualItem[] = [];
      const pushVisual = (src: string, caption = '') => {
        const key = src.trim();
        if (!key || seen.has(key)) return;
        seen.add(key);
        visuals.push({ src, caption: caption.trim() });
      };

      if (proj.imageUrl) {
        pushVisual(proj.imageUrl, captionByUrl.get(proj.imageUrl) || '');
      }
      for (const legacySrc of proj.additionalImages || []) {
        pushVisual(legacySrc, captionByUrl.get(legacySrc) || '');
      }
      for (const item of galleryItems) {
        pushVisual(item.imageUrl, item.caption || '');
      }

      map.set(proj.id, visuals);
    }
    return map;
  }, [allUniqueProjects, galleryItemsByProject]);

  const filteredProjects = useMemo(
    () =>
      filter === 'ALL'
        ? allUniqueProjects
        : allUniqueProjects.filter((p) => p.category === filter),
    [allUniqueProjects, filter]
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const flattenedImages = useMemo<FlattenedImageEntry[]>(() => {
    const out: FlattenedImageEntry[] = [];
    const seenGlobal = new Set<string>();

    for (const proj of filteredProjects) {
      const heading = getProjectDisplayHeading(proj);
      const visuals = visualsByProjectId.get(proj.id) || [];
      const isInCol = isCollectionProject(proj, visuals.length);

      if (visuals.length === 0) {
        continue;
      }

      visuals.forEach((v, visualIndex) => {
        const imgKey = v.src.trim();
        if (!imgKey || seenGlobal.has(imgKey)) return;
        seenGlobal.add(imgKey);

        const hasDistinctCaption =
          Boolean(v.caption) && v.caption.toLowerCase() !== heading.toLowerCase();
        const title = hasDistinctCaption ? v.caption : heading;
        const collectionName = isInCol ? heading : '';

        if (normalizedQuery) {
          const haystack = `${title} ${collectionName} ${proj.category} ${SHORT_CATEGORY_LABEL[proj.category]} ${proj.year || ''} ${proj.description || ''}`.toLowerCase();
          if (!haystack.includes(normalizedQuery)) return;
        }

        out.push({
          key: `${proj.id}-v-${visualIndex}`,
          project: proj,
          visualIndex,
          src: v.src,
          title,
          collectionName,
          year: proj.year?.trim() || '',
          category: proj.category,
          orderIndex: proj.orderIndex ?? 9999,
          createdAtMs: proj.createdAtMs ?? 0,
          isInCollection: isInCol,
        });
      });
    }

    if (sortMode === 'newest') {
      out.sort((a, b) => b.createdAtMs - a.createdAtMs || b.orderIndex - a.orderIndex);
    } else if (sortMode === 'year') {
      out.sort(
        (a, b) =>
          parseYearNumeric(b.year) - parseYearNumeric(a.year) ||
          b.createdAtMs - a.createdAtMs ||
          a.orderIndex - b.orderIndex
      );
    } else if (sortMode === 'title') {
      out.sort((a, b) => a.title.localeCompare(b.title));
    } else {
      out.sort(
        (a, b) =>
          a.orderIndex - b.orderIndex ||
          a.createdAtMs - b.createdAtMs ||
          a.visualIndex - b.visualIndex
      );
    }

    return out;
  }, [filteredProjects, visualsByProjectId, normalizedQuery, sortMode]);

  const { collectionBoards, standaloneEntries } = useMemo(() => {
    const boards: BoardEntry[] = [];
    const standalone: BoardEntry[] = [];

    for (const proj of filteredProjects) {
      const visuals = visualsByProjectId.get(proj.id) || [];
      const isCol = isCollectionProject(proj, visuals.length);
      const heading = getProjectDisplayHeading(proj);

      if (normalizedQuery) {
        const captions = visuals.map((v) => v.caption).join(' ');
        const haystack = `${heading} ${proj.category} ${SHORT_CATEGORY_LABEL[proj.category]} ${proj.year || ''} ${proj.description || ''} ${captions}`.toLowerCase();
        if (!haystack.includes(normalizedQuery)) continue;
      }

      const entry: BoardEntry = {
        project: proj,
        title: heading,
        visuals,
        totalCount: Math.max(visuals.length, proj.galleryCount || 0),
        isCollection: isCol,
      };
      if (isCol) {
        boards.push(entry);
      } else if (visuals.length > 0 || isOwner) {
        standalone.push(entry);
      }
    }

    const sorter = (a: BoardEntry, b: BoardEntry) => {
      if (sortMode === 'newest') {
        return (
          (b.project.createdAtMs ?? 0) - (a.project.createdAtMs ?? 0) ||
          (b.project.orderIndex ?? 0) - (a.project.orderIndex ?? 0)
        );
      }
      if (sortMode === 'year') {
        return (
          parseYearNumeric(b.project.year || '') - parseYearNumeric(a.project.year || '') ||
          (b.project.createdAtMs ?? 0) - (a.project.createdAtMs ?? 0)
        );
      }
      if (sortMode === 'title') {
        return a.title.localeCompare(b.title);
      }
      return (
        (a.project.orderIndex ?? 9999) - (b.project.orderIndex ?? 9999) ||
        (a.project.createdAtMs ?? 0) - (b.project.createdAtMs ?? 0)
      );
    };

    boards.sort(sorter);
    standalone.sort(sorter);

    return { collectionBoards: boards, standaloneEntries: standalone };
  }, [filteredProjects, visualsByProjectId, normalizedQuery, sortMode, isOwner]);

  const activeBoard = useMemo(
    () =>
      activeBoardId
        ? collectionBoards.find((b) => b.project.id === activeBoardId) || null
        : null,
    [collectionBoards, activeBoardId]
  );

  // Total archive counts for the quiet editorial summary
  const summaryStats = useMemo(() => {
    let totalImages = 0;
    let totalCollections = 0;
    let totalStandalone = 0;
    const seen = new Set<string>();

    for (const proj of allUniqueProjects) {
      const visuals = visualsByProjectId.get(proj.id) || [];
      const isCol = isCollectionProject(proj, visuals.length);
      if (isCol) totalCollections += 1;
      else if (visuals.length > 0) totalStandalone += 1;
      for (const v of visuals) {
        const key = v.src.trim();
        if (key && !seen.has(key)) {
          seen.add(key);
          totalImages += 1;
        }
      }
    }
    return { totalImages, totalCollections, totalStandalone };
  }, [allUniqueProjects, visualsByProjectId]);

  const hasActiveFilters = filter !== 'ALL' || normalizedQuery.length > 0;

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      aria-label="Complete portfolio archive"
      className="relative z-10 min-h-[calc(100vh-140px)] w-full pb-20 pt-6 sm:pt-10"
    >
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
        {/* Top Back Navigation & Owner Actions */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          {activeBoard ? (
            <button
              type="button"
              onClick={() => setActiveBoardId(null)}
              className="group inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-[var(--ink-primary)] transition-colors duration-200 hover:text-[#DC2626] whitespace-nowrap"
            >
              <ArrowLeft
                className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5"
                aria-hidden="true"
              />
              <span>All Collections</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onBackHome}
              className="group inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-[var(--ink-primary)] transition-colors duration-200 hover:text-[#DC2626] whitespace-nowrap"
            >
              <ArrowLeft
                className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5"
                aria-hidden="true"
              />
              <span>Back to Portfolio</span>
            </button>
          )}

          {isOwner && (
            <div className="flex flex-wrap items-center gap-2.5">
              {activeBoard && onOpenEditCollection && (
                <button
                  type="button"
                  onClick={() => onOpenEditCollection(activeBoard.project)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-ink)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-bold text-[var(--ink-primary)] transition-colors duration-200 hover:border-[#DC2626] hover:bg-[#DC2626] hover:text-white whitespace-nowrap"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Edit Collection</span>
                </button>
              )}

              {!activeBoard && onOpenCreateCollection && (
                <button
                  type="button"
                  onClick={onOpenCreateCollection}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-ink)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-bold text-[var(--ink-primary)] transition-colors duration-200 hover:border-[#DC2626] hover:bg-[#DC2626] hover:text-white whitespace-nowrap"
                >
                  <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>New Collection</span>
                </button>
              )}

              {onOpenUploadWork && (
                <button
                  type="button"
                  onClick={() => onOpenUploadWork(activeBoard ? activeBoard.project.id : null)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--ink-primary)] px-4 py-2 text-xs font-bold text-[var(--bg-surface)] transition-colors duration-200 hover:bg-[#DC2626] hover:text-white whitespace-nowrap"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{activeBoard ? 'Upload New' : 'Upload Work'}</span>
                </button>
              )}

              {!activeBoard && (
                <button
                  type="button"
                  onClick={onAddProject}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-bold text-[var(--ink-secondary)] transition-colors duration-200 hover:border-[var(--border-ink)] hover:text-[var(--ink-primary)] whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>New Slot</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Editorial Page Title Band */}
        <div className="mt-8 border-b-[1.5px] border-[var(--border-ink)] pb-8 sm:mt-10 sm:pb-10">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
            <div className="max-w-3xl">
              <h1 className="text-4xl sm:text-5xl lg:text-[64px] font-black leading-[0.98] tracking-tight text-[var(--ink-primary)] text-balance">
                {activeBoard ? activeBoard.title : 'Selected Works Archive'}
              </h1>
              <p className="mt-3 max-w-2xl text-sm sm:text-base leading-relaxed text-[var(--ink-secondary)]">
                {activeBoard
                  ? activeBoard.project.description?.trim() ||
                    `Curated collection under ${SHORT_CATEGORY_LABEL[activeBoard.project.category]}.`
                  : 'A complete, ordered index of posters, brand identities, logos, and graphic design work.'}
              </p>
            </div>

            {/* Quiet unboxed summary metadata (zero pills) */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm font-medium text-[var(--ink-secondary)] tabular-nums shrink-0">
              {activeBoard ? (
                <>
                  <span className="font-bold text-[var(--ink-primary)]">
                    {activeBoard.visuals.length} {activeBoard.visuals.length === 1 ? 'Work' : 'Works'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{SHORT_CATEGORY_LABEL[activeBoard.project.category]}</span>
                  {activeBoard.project.year?.trim() && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{activeBoard.project.year.trim()}</span>
                    </>
                  )}
                </>
              ) : (
                <>
                  <span className="font-bold text-[var(--ink-primary)]">
                    {summaryStats.totalImages} {summaryStats.totalImages === 1 ? 'Work' : 'Works'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {summaryStats.totalCollections}{' '}
                    {summaryStats.totalCollections === 1 ? 'Collection' : 'Collections'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{summaryStats.totalStandalone} Standalone</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Clean Control Toolbar (Filter Tabs, Search, Sort, Layout Switch) */}
        {!activeBoard && (
          <div className="flex flex-col gap-4 border-b border-[var(--border-hairline)] py-5 lg:flex-row lg:items-center lg:justify-between">
            {/* Category Filter Tabs */}
            <div
              role="tablist"
              aria-label="Filter works by discipline"
              className="flex min-w-0 items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0 no-scrollbar"
            >
              <button
                type="button"
                role="tab"
                aria-selected={filter === 'ALL'}
                onClick={() => setFilter('ALL')}
                className={`px-3.5 py-2 text-xs font-bold whitespace-nowrap shrink-0 rounded-lg transition-colors duration-150 ${
                  filter === 'ALL'
                    ? 'bg-[var(--ink-primary)] text-[var(--bg-surface)]'
                    : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]'
                }`}
              >
                All
              </button>
              {PROJECT_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={filter === cat}
                  onClick={() => setFilter(cat)}
                  className={`px-3.5 py-2 text-xs font-bold whitespace-nowrap shrink-0 rounded-lg transition-colors duration-150 ${
                    filter === cat
                      ? 'bg-[var(--ink-primary)] text-[var(--bg-surface)]'
                      : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {SHORT_CATEGORY_LABEL[cat]}
                </button>
              ))}
            </div>

            {/* Search, Sort & View Mode Switch */}
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              {/* Search */}
              <div className="relative flex min-w-[180px] flex-1 sm:w-[210px] sm:flex-initial items-center">
                <Search
                  className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[var(--ink-muted)]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search works..."
                  aria-label="Search archive works"
                  className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] pl-8.5 pr-7 text-xs font-medium text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--border-ink)] focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2 inline-flex h-5 w-5 items-center justify-center rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              {/* Sort */}
              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                aria-label="Sort works"
                className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-bold text-[var(--ink-primary)] focus:border-[var(--border-ink)] focus:outline-none"
              >
                <option value="curated">Curated Order</option>
                <option value="newest">Newest First</option>
                <option value="year">Year (Latest)</option>
                <option value="title">Title (A–Z)</option>
              </select>

              {/* View Mode Switch */}
              <div
                role="group"
                aria-label="Archive view layout"
                className="inline-flex h-9 shrink-0 items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5"
              >
                <button
                  type="button"
                  onClick={() => setBrowseMode('images')}
                  aria-label="Grid view"
                  title="Grid view"
                  className={`inline-flex h-full items-center gap-1.5 rounded-md px-2.5 text-xs font-bold whitespace-nowrap transition-colors duration-150 ${
                    browseMode === 'images'
                      ? 'bg-[var(--ink-primary)] text-[var(--bg-surface)]'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Grid</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBrowseMode('collections')}
                  aria-label="Collections view"
                  title="Collections view"
                  className={`inline-flex h-full items-center gap-1.5 rounded-md px-2.5 text-xs font-bold whitespace-nowrap transition-colors duration-150 ${
                    browseMode === 'collections'
                      ? 'bg-[var(--ink-primary)] text-[var(--bg-surface)]'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Collections</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBrowseMode('index')}
                  aria-label="Ordered index list view"
                  title="Index list view"
                  className={`inline-flex h-full items-center gap-1.5 rounded-md px-2.5 text-xs font-bold whitespace-nowrap transition-colors duration-150 ${
                    browseMode === 'index'
                      ? 'bg-[var(--ink-primary)] text-[var(--bg-surface)]'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <List className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Index</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Archive Body */}
        <div className="pt-8 sm:pt-10">
          {isLoadingProjects && projects.length === 0 ? (
            <div
              aria-label="Loading archive"
              className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
            >
              {Array.from({ length: 8 }).map((_, idx) => (
                <div key={idx} className="flex flex-col gap-3">
                  <div className="aspect-[4/5] w-full animate-pulse rounded-2xl bg-[var(--bg-surface-soft)]" />
                  <div className="h-4 w-2/3 animate-pulse rounded bg-[var(--bg-surface-soft)]" />
                  <div className="h-3 w-1/2 animate-pulse rounded bg-[var(--bg-surface-soft)]" />
                </div>
              ))}
            </div>
          ) : (
            <AnimatePresence mode="wait">
              {activeBoard ? (
                <motion.div
                  key={`board-${activeBoard.project.id}`}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                >
                  {activeBoard.visuals.length === 0 ? (
                    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-16 text-center">
                      <ImagePlus className="h-7 w-7 text-[var(--ink-muted)]" aria-hidden="true" />
                      <p className="text-base font-bold text-[var(--ink-primary)]">
                        This collection is empty
                      </p>
                      <p className="max-w-sm text-xs sm:text-sm text-[var(--ink-secondary)]">
                        {isOwner
                          ? 'Add works you uploaded earlier or upload new images straight into this collection.'
                          : 'No images have been added to this collection yet.'}
                      </p>
                      {isOwner && (
                        <div className="mt-2 flex flex-wrap items-center justify-center gap-2.5">
                          {onOpenEditCollection && (
                            <button
                              type="button"
                              onClick={() => onOpenEditCollection(activeBoard.project)}
                              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-ink)] bg-[var(--bg-page)] px-4 py-2 text-xs font-bold text-[var(--ink-primary)] transition-colors hover:border-[#DC2626] hover:bg-[#DC2626] hover:text-white"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Add Earlier Works</span>
                            </button>
                          )}
                          {onOpenUploadWork && (
                            <button
                              type="button"
                              onClick={() => onOpenUploadWork(activeBoard.project.id)}
                              className="inline-flex items-center gap-1.5 rounded-full bg-[#DC2626] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#b91c1c]"
                            >
                              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Upload New Images</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                      {activeBoard.visuals.map((v, visualIndex) => {
                        const imgTitle =
                          v.caption && v.caption.toLowerCase() !== activeBoard.title.toLowerCase()
                            ? v.caption
                            : activeBoard.title;
                        return (
                          <button
                            key={`${activeBoard.project.id}-board-${visualIndex}`}
                            type="button"
                            onClick={() => onSelectProject(activeBoard.project.id, visualIndex)}
                            className="group flex flex-col text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#DC2626] rounded-2xl"
                          >
                            <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                              <img
                                src={v.src}
                                alt={imgTitle}
                                loading="lazy"
                                decoding="async"
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                              />
                            </div>
                            <div className="mt-3 flex items-start justify-between gap-2 px-0.5">
                              <div className="min-w-0">
                                <h3 className="text-sm font-bold tracking-tight text-[var(--ink-primary)] truncate group-hover:text-[#DC2626] transition-colors duration-150">
                                  <span className="mr-2 font-normal text-[var(--ink-muted)] tabular-nums">
                                    {String(visualIndex + 1).padStart(2, '0')}
                                  </span>
                                  {imgTitle}
                                </h3>
                                <p className="mt-0.5 text-xs text-[var(--ink-muted)] truncate">
                                  {SHORT_CATEGORY_LABEL[activeBoard.project.category]}
                                  {activeBoard.project.year?.trim()
                                    ? ` · ${activeBoard.project.year.trim()}`
                                    : ''}
                                </p>
                              </div>
                              <ArrowUpRight
                                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ink-muted)] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#DC2626]"
                                aria-hidden="true"
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </motion.div>
              ) : browseMode === 'images' ? (
                <motion.div
                  key={`images-${filter}-${sortMode}`}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                >
                  {flattenedImages.length === 0 ? (
                    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-16 text-center">
                      <p className="text-base font-bold text-[var(--ink-primary)]">
                        No works match your selection.
                      </p>
                      <p className="text-xs sm:text-sm text-[var(--ink-secondary)]">
                        {hasActiveFilters
                          ? 'Try clearing your search or choosing a different category.'
                          : isOwner
                            ? 'Upload your first piece to build your archive.'
                            : 'New design works will appear here soon.'}
                      </p>
                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={() => {
                            setFilter('ALL');
                            setSearchQuery('');
                          }}
                          className="mt-1 text-xs font-bold text-[var(--ink-primary)] underline underline-offset-4 hover:text-[#DC2626]"
                        >
                          Reset filters
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                      {flattenedImages.map((entry, idx) => {
                        const metaParts: string[] = [];
                        if (entry.collectionName) metaParts.push(entry.collectionName);
                        metaParts.push(SHORT_CATEGORY_LABEL[entry.category]);
                        if (entry.year) metaParts.push(entry.year);

                        return (
                          <button
                            key={entry.key}
                            type="button"
                            onClick={() => onSelectProject(entry.project.id, entry.visualIndex)}
                            className="group flex flex-col text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#DC2626] rounded-2xl"
                          >
                            <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                              <img
                                src={entry.src}
                                alt={entry.title}
                                loading="lazy"
                                decoding="async"
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                              />
                            </div>
                            <div className="mt-3 flex items-start justify-between gap-2 px-0.5">
                              <div className="min-w-0">
                                <h3 className="text-sm font-bold tracking-tight text-[var(--ink-primary)] truncate group-hover:text-[#DC2626] transition-colors duration-150">
                                  <span className="mr-2 font-normal text-[var(--ink-muted)] tabular-nums">
                                    {String(idx + 1).padStart(2, '0')}
                                  </span>
                                  {entry.title}
                                </h3>
                                <p className="mt-0.5 text-xs text-[var(--ink-muted)] truncate tabular-nums">
                                  {metaParts.join(' · ')}
                                </p>
                              </div>
                              <ArrowUpRight
                                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ink-muted)] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#DC2626]"
                                aria-hidden="true"
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </motion.div>
              ) : browseMode === 'collections' ? (
                <motion.div
                  key={`collections-${filter}-${sortMode}`}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="flex flex-col gap-12"
                >
                  {collectionBoards.length > 0 ? (
                    <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
                      {collectionBoards.map((board) => (
                        <button
                          key={board.project.id}
                          type="button"
                          onClick={() => setActiveBoardId(board.project.id)}
                          className="group flex flex-col text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#DC2626] rounded-2xl"
                        >
                          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                            <BoardCollage visuals={board.visuals} title={board.title} />
                          </div>
                          <div className="mt-3 flex items-start justify-between gap-2 px-0.5">
                            <div className="min-w-0">
                              <h3 className="text-base font-bold tracking-tight text-[var(--ink-primary)] truncate group-hover:text-[#DC2626] transition-colors duration-150">
                                {board.title}
                              </h3>
                              <p className="mt-0.5 text-xs text-[var(--ink-muted)] tabular-nums truncate">
                                {board.totalCount} {board.totalCount === 1 ? 'image' : 'images'} ·{' '}
                                {SHORT_CATEGORY_LABEL[board.project.category]}
                                {board.project.year?.trim() ? ` · ${board.project.year.trim()}` : ''}
                              </p>
                            </div>
                            <ArrowUpRight
                              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ink-muted)] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#DC2626]"
                              aria-hidden="true"
                            />
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-12 text-center">
                      <p className="text-sm font-bold text-[var(--ink-primary)]">
                        {hasActiveFilters ? 'No matching collections' : 'No collections yet'}
                      </p>
                      <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                        {isOwner
                          ? 'Create a collection board to group related posters and event work.'
                          : 'Curated collections will appear here as boards.'}
                      </p>
                    </div>
                  )}

                  {standaloneEntries.length > 0 && (
                    <div className="border-t border-[var(--border-hairline)] pt-10">
                      <div className="mb-6 flex items-baseline justify-between gap-4">
                        <h2 className="text-lg sm:text-xl font-black tracking-tight text-[var(--ink-primary)]">
                          Standalone Works
                        </h2>
                        <span className="text-xs font-medium text-[var(--ink-muted)] tabular-nums">
                          {standaloneEntries.length} {standaloneEntries.length === 1 ? 'piece' : 'pieces'}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        {standaloneEntries.map((entry, idx) => (
                          <button
                            key={entry.project.id}
                            type="button"
                            onClick={() => onSelectProject(entry.project.id, 0)}
                            className="group flex flex-col text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#DC2626] rounded-2xl"
                          >
                            <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                              {entry.project.imageUrl ? (
                                <img
                                  src={entry.project.imageUrl}
                                  alt={entry.title}
                                  loading="lazy"
                                  decoding="async"
                                  referrerPolicy="no-referrer"
                                  className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-[var(--ink-muted)]">
                                  <ImagePlus className="h-6 w-6" aria-hidden="true" />
                                </div>
                              )}
                            </div>
                            <div className="mt-3 flex items-start justify-between gap-2 px-0.5">
                              <div className="min-w-0">
                                <h3 className="text-sm font-bold tracking-tight text-[var(--ink-primary)] truncate group-hover:text-[#DC2626] transition-colors duration-150">
                                  <span className="mr-2 font-normal text-[var(--ink-muted)] tabular-nums">
                                    {String(idx + 1).padStart(2, '0')}
                                  </span>
                                  {entry.title}
                                </h3>
                                <p className="mt-0.5 text-xs text-[var(--ink-muted)] truncate">
                                  {SHORT_CATEGORY_LABEL[entry.project.category]}
                                  {entry.project.year?.trim() ? ` · ${entry.project.year.trim()}` : ''}
                                </p>
                              </div>
                              <ArrowUpRight
                                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ink-muted)] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#DC2626]"
                                aria-hidden="true"
                              />
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </motion.div>
              ) : (
                <motion.div
                  key={`index-${filter}-${sortMode}`}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                >
                  {flattenedImages.length === 0 ? (
                    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-16 text-center">
                      <p className="text-base font-bold text-[var(--ink-primary)]">
                        No works match your selection.
                      </p>
                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={() => {
                            setFilter('ALL');
                            setSearchQuery('');
                          }}
                          className="text-xs font-bold text-[var(--ink-primary)] underline underline-offset-4 hover:text-[#DC2626]"
                        >
                          Reset filters
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="w-full overflow-x-auto">
                      <table className="w-full border-collapse text-left">
                        <thead>
                          <tr className="border-b border-[var(--border-ink)] text-xs font-semibold text-[var(--ink-muted)]">
                            <th className="w-12 py-3 pr-3 font-semibold">No.</th>
                            <th className="w-16 py-3 pr-4 font-semibold">Preview</th>
                            <th className="py-3 pr-4 font-semibold">Title</th>
                            <th className="hidden md:table-cell py-3 pr-4 font-semibold">Collection</th>
                            <th className="hidden sm:table-cell py-3 pr-4 font-semibold">Discipline</th>
                            <th className="hidden sm:table-cell w-20 py-3 pr-4 font-semibold">Year</th>
                            <th className="w-10 py-3 text-right font-semibold">
                              <span className="sr-only">Open</span>
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {flattenedImages.map((entry, idx) => (
                            <tr
                              key={entry.key}
                              onClick={() => onSelectProject(entry.project.id, entry.visualIndex)}
                              className="group cursor-pointer border-b border-[var(--border-hairline)] transition-colors duration-150 hover:bg-[var(--bg-surface)]"
                            >
                              <td className="py-3.5 pr-3 text-xs font-medium text-[var(--ink-muted)] tabular-nums align-middle">
                                {String(idx + 1).padStart(2, '0')}
                              </td>
                              <td className="py-3 pr-4 align-middle">
                                <div className="h-14 w-11 overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface-soft)]">
                                  <img
                                    src={entry.src}
                                    alt={entry.title}
                                    loading="lazy"
                                    decoding="async"
                                    referrerPolicy="no-referrer"
                                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                  />
                                </div>
                              </td>
                              <td className="py-3.5 pr-4 align-middle">
                                <p className="text-sm font-bold text-[var(--ink-primary)] group-hover:text-[#DC2626] transition-colors">
                                  {entry.title}
                                </p>
                                <p className="mt-0.5 text-xs text-[var(--ink-muted)] sm:hidden">
                                  {SHORT_CATEGORY_LABEL[entry.category]}
                                  {entry.year ? ` · ${entry.year}` : ''}
                                </p>
                              </td>
                              <td className="hidden md:table-cell py-3.5 pr-4 text-xs text-[var(--ink-secondary)] align-middle">
                                {entry.collectionName || 'Standalone'}
                              </td>
                              <td className="hidden sm:table-cell py-3.5 pr-4 text-xs text-[var(--ink-secondary)] align-middle">
                                {SHORT_CATEGORY_LABEL[entry.category]}
                              </td>
                              <td className="hidden sm:table-cell py-3.5 pr-4 text-xs text-[var(--ink-muted)] tabular-nums align-middle">
                                {entry.year || '—'}
                              </td>
                              <td className="py-3.5 text-right align-middle">
                                <ArrowUpRight
                                  className="ml-auto h-4 w-4 text-[var(--ink-muted)] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#DC2626]"
                                  aria-hidden="true"
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </div>
      </div>
    </motion.section>
  );
}
