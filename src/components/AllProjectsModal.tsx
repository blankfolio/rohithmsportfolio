import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Plus,
  ImagePlus,
  ArrowUpRight,
  ArrowLeft,
  RotateCcw,
  Upload,
  LayoutGrid,
  Bookmark,
  FolderPlus,
  Pencil,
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

interface AllProjectsModalProps {
  isOpen: boolean;
  projects: ProjectItem[];
  initialFilter: ProjectCategory | 'ALL';
  isOwner: boolean;
  galleryRefreshToken?: number;
  onClose: () => void;
  onSelectProject: (projectId: string, visualIndex?: number) => void;
  onAddProject: () => void;
  onResetProjects: () => void;
  onOpenUploadWork?: (initialCollectionId?: string | null) => void;
  onOpenCreateCollection?: () => void;
  onOpenEditCollection?: (collection: ProjectItem) => void;
}

type BrowseMode = 'images' | 'collections';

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
  subtitle: string;
  isInCollection: boolean;
}

interface BoardEntry {
  project: ProjectItem;
  title: string;
  visuals: VisualItem[];
  totalCount: number;
  isCollection: boolean;
}

function BoardCollage({ visuals, title }: { visuals: VisualItem[]; title: string }) {
  if (visuals.length === 0) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[var(--bg-grid-media)] text-[var(--ink-secondary)]">
        <ImagePlus className="h-6 w-6 text-[var(--ink-muted)]" aria-hidden="true" />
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
        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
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
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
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
          className="col-span-2 row-span-2 h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <img
          src={visuals[1].src}
          alt={`${title} 2`}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <img
          src={visuals[2].src}
          alt={`${title} 3`}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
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
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      ))}
    </div>
  );
}

export function AllProjectsModal({
  isOpen,
  projects,
  initialFilter,
  isOwner,
  galleryRefreshToken = 0,
  onClose,
  onSelectProject,
  onAddProject,
  onResetProjects,
  onOpenUploadWork,
  onOpenCreateCollection,
  onOpenEditCollection,
}: AllProjectsModalProps) {
  const [filter, setFilter] = useState<ProjectCategory | 'ALL'>(initialFilter);
  const [browseMode, setBrowseMode] = useState<BrowseMode>('images');
  const [activeBoardId, setActiveBoardId] = useState<string | null>(null);
  const [galleryItemsByProject, setGalleryItemsByProject] = useState<
    Record<string, ProjectMediaItem[]>
  >(() => getAllMemoryCachedGalleries());

  useEffect(() => {
    setFilter(initialFilter);
    setActiveBoardId(null);
  }, [initialFilter, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeBoardId) {
          setActiveBoardId(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, activeBoardId, onClose]);

  useEffect(() => {
    if (!isOpen) return;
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

    const missingOrStale = projects.filter((p) => {
      if ((p.galleryCount || 0) <= 0) return false;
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
          // Ignore transient fetch errors
        });
    });

    return () => {
      cancelled = true;
    };
  }, [isOpen, projects, isOwner, galleryRefreshToken]);

  const filtered = useMemo(() => {
    const raw = filter === 'ALL' ? projects : projects.filter((p) => p.category === filter);
    return dedupeProjects(raw);
  }, [projects, filter]);

  const visualsByProjectId = useMemo(() => {
    const map = new Map<string, VisualItem[]>();
    for (const proj of filtered) {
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
  }, [filtered, galleryItemsByProject]);

  const flattenedImages = useMemo<FlattenedImageEntry[]>(() => {
    const out: FlattenedImageEntry[] = [];
    const seenGlobal = new Set<string>();

    for (const proj of filtered) {
      const heading = getProjectDisplayHeading(proj);
      const visuals = visualsByProjectId.get(proj.id) || [];
      const isInCol = isCollectionProject(proj, visuals.length);

      if (visuals.length === 0) {
        if (!proj.imageUrl) {
          out.push({
            key: `${proj.id}-empty`,
            project: proj,
            visualIndex: 0,
            src: '',
            title: heading,
            subtitle: proj.category,
            isInCollection: isInCol,
          });
        }
        continue;
      }

      visuals.forEach((v, visualIndex) => {
        const imgKey = v.src.trim();
        if (!imgKey || seenGlobal.has(imgKey)) return;
        seenGlobal.add(imgKey);

        const hasDistinctCaption =
          Boolean(v.caption) && v.caption.toLowerCase() !== heading.toLowerCase();
        const title = hasDistinctCaption ? v.caption : heading;
        const subtitle =
          isInCol && hasDistinctCaption
            ? `${heading} · ${proj.category}`
            : proj.category;

        out.push({
          key: `${proj.id}-v-${visualIndex}`,
          project: proj,
          visualIndex,
          src: v.src,
          title,
          subtitle,
          isInCollection: isInCol,
        });
      });
    }

    return out;
  }, [filtered, visualsByProjectId]);

  const { collectionBoards, standaloneEntries } = useMemo(() => {
    const boards: BoardEntry[] = [];
    const standalone: BoardEntry[] = [];

    for (const proj of filtered) {
      const visuals = visualsByProjectId.get(proj.id) || [];
      const isCol = isCollectionProject(proj, visuals.length);
      const entry: BoardEntry = {
        project: proj,
        title: getProjectDisplayHeading(proj),
        visuals,
        totalCount: Math.max(visuals.length, proj.galleryCount || 0),
        isCollection: isCol,
      };
      if (isCol) {
        boards.push(entry);
      } else {
        standalone.push(entry);
      }
    }

    return { collectionBoards: boards, standaloneEntries: standalone };
  }, [filtered, visualsByProjectId]);

  const activeBoard = useMemo(
    () =>
      activeBoardId
        ? collectionBoards.find((b) => b.project.id === activeBoardId) || null
        : null,
    [collectionBoards, activeBoardId]
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          role="dialog"
          aria-modal="true"
          aria-label="All creative works and collections"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/62 dark:bg-black/76 p-3 sm:p-6 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
              transition: { type: 'spring', stiffness: 300, damping: 28, mass: 0.85 },
            }}
            exit={{
              opacity: 0,
              y: 12,
              scale: 0.965,
              transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] },
            }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-[1180px] flex-col overflow-hidden rounded-2xl border border-[var(--border-ink)] bg-[var(--bg-page)] shadow-2xl will-change-transform"
          >
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-4 sm:px-7">
              <div>
                <h3 className="text-xl sm:text-2xl font-black tracking-tight text-[var(--ink-primary)]">
                  {activeBoard ? activeBoard.title : 'All Creative Works'}
                </h3>
                <p className="text-xs text-[var(--ink-secondary)]">
                  {activeBoard
                    ? `${activeBoard.totalCount} ${activeBoard.totalCount === 1 ? 'image' : 'images'} · ${activeBoard.project.category}${activeBoard.project.year ? ` · ${activeBoard.project.year}` : ''}`
                    : 'Every image across all collections and standalone works.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isOwner && (
                  <>
                    {activeBoard && onOpenEditCollection && (
                      <button
                        type="button"
                        onClick={() => onOpenEditCollection(activeBoard.project)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-ink)] bg-[var(--bg-surface)] px-4 py-1.5 text-xs font-bold text-[var(--ink-primary)] transition-colors hover:border-[#DC2626] hover:bg-[#DC2626] hover:text-white whitespace-nowrap"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit Collection</span>
                      </button>
                    )}

                    {!activeBoard && onOpenCreateCollection && (
                      <button
                        type="button"
                        onClick={onOpenCreateCollection}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-ink)] bg-[var(--bg-surface)] px-4 py-1.5 text-xs font-bold text-[var(--ink-primary)] transition-colors hover:border-[#DC2626] hover:bg-[#DC2626] hover:text-white whitespace-nowrap"
                      >
                        <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>New Collection</span>
                      </button>
                    )}

                    {onOpenUploadWork && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenUploadWork(activeBoard ? activeBoard.project.id : null);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-ink)] bg-[#DC2626] px-4 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#b91c1c] whitespace-nowrap"
                      >
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{activeBoard ? 'Upload New' : 'Upload Work'}</span>
                      </button>
                    )}

                    {!activeBoard && (
                      <>
                        <button
                          type="button"
                          onClick={onAddProject}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-ink)] bg-[var(--ink-primary)] px-4 py-1.5 text-xs font-bold text-[var(--bg-surface)] transition-colors hover:border-[#DC2626] hover:bg-[#DC2626] hover:text-white whitespace-nowrap"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>New Slot</span>
                        </button>

                        <button
                          type="button"
                          onClick={onResetProjects}
                          title="Reset editable project slots to default"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:border-[#DC2626] hover:bg-[var(--bg-page)] hover:text-[#DC2626]"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </>
                )}

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close all projects"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-primary)] hover:border-[#DC2626] hover:bg-[var(--bg-page)] hover:text-[#DC2626]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Filter Bar + View Switch */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--bg-surface-soft)] px-5 py-3 sm:px-7">
              {activeBoard ? (
                <button
                  type="button"
                  onClick={() => setActiveBoardId(null)}
                  className="inline-flex items-center gap-1.5 text-xs font-extrabold tracking-wide text-[var(--ink-primary)] transition-colors hover:text-[#DC2626]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>All Collections</span>
                </button>
              ) : (
                <div className="flex min-w-0 items-center gap-2 overflow-x-auto">
                  <button
                    type="button"
                    onClick={() => setFilter('ALL')}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold tracking-wide whitespace-nowrap transition-colors ${
                      filter === 'ALL'
                        ? 'bg-[var(--ink-primary)] text-[var(--bg-surface)]'
                        : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[#DC2626] hover:text-[#DC2626]'
                    }`}
                  >
                    ALL
                  </button>
                  {PROJECT_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setFilter(cat)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold tracking-wide whitespace-nowrap transition-colors ${
                        filter === cat
                          ? 'bg-[var(--ink-primary)] text-[var(--bg-surface)]'
                          : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[#DC2626] hover:text-[#DC2626]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              )}

              {!activeBoard && (
                <div
                  role="group"
                  aria-label="Browse layout"
                  className="inline-flex shrink-0 items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5"
                >
                  <button
                    type="button"
                    onClick={() => setBrowseMode('images')}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold tracking-wide whitespace-nowrap transition-colors ${
                      browseMode === 'images'
                        ? 'bg-[var(--ink-primary)] text-[var(--bg-surface)]'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    <LayoutGrid className="h-3 w-3" aria-hidden="true" />
                    <span className="tabular-nums">All Images ({flattenedImages.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBrowseMode('collections')}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold tracking-wide whitespace-nowrap transition-colors ${
                      browseMode === 'collections'
                        ? 'bg-[var(--ink-primary)] text-[var(--bg-surface)]'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    <Bookmark className="h-3 w-3" aria-hidden="true" />
                    <span className="tabular-nums">Collections ({collectionBoards.length})</span>
                  </button>
                </div>
              )}
            </div>

            {/* Content Body */}
            <div className="overflow-y-auto p-5 sm:p-7">
              {activeBoard ? (
                <div className="flex flex-col gap-5">
                  {activeBoard.project.description && (
                    <p className="max-w-2xl text-xs sm:text-sm leading-relaxed text-[var(--ink-secondary)]">
                      {activeBoard.project.description}
                    </p>
                  )}
                  {activeBoard.visuals.length === 0 ? (
                    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-12 text-center">
                      <ImagePlus className="h-7 w-7 text-[var(--ink-muted)]" aria-hidden="true" />
                      <p className="text-sm font-bold text-[var(--ink-primary)]">
                        This collection is empty
                      </p>
                      <p className="max-w-sm text-xs text-[var(--ink-secondary)]">
                        {isOwner
                          ? 'Add works you uploaded earlier or upload new images directly into this board.'
                          : 'No images have been added to this collection yet.'}
                      </p>
                      {isOwner && (
                        <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
                          {onOpenEditCollection && (
                            <button
                              type="button"
                              onClick={() => onOpenEditCollection(activeBoard.project)}
                              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-ink)] bg-[var(--bg-page)] px-4 py-1.5 text-xs font-bold text-[var(--ink-primary)] transition-colors hover:border-[#DC2626] hover:bg-[#DC2626] hover:text-white"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Add Earlier Works</span>
                            </button>
                          )}
                          {onOpenUploadWork && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenUploadWork(activeBoard.project.id);
                              }}
                              className="inline-flex items-center gap-1.5 rounded-full bg-[#DC2626] px-4 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#b91c1c]"
                            >
                              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Upload New Images</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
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
                          className="group flex flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-left transition-[transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-[#DC2626]"
                        >
                          <div className="relative flex aspect-[4/5] w-full items-center justify-center bg-[var(--bg-grid-media)] p-3">
                            <img
                              src={v.src}
                              alt={imgTitle}
                              loading="lazy"
                              decoding="async"
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-[1.03]"
                            />
                          </div>
                          <div className="flex w-full items-center justify-between gap-2 px-4 py-3.5">
                            <div className="min-w-0">
                              <h4 className="text-sm font-black text-[var(--ink-primary)] truncate">
                                {imgTitle}
                              </h4>
                              <p className="mt-0.5 text-[11px] font-semibold text-[var(--ink-muted)] truncate">
                                {activeBoard.title} · {activeBoard.project.category}
                              </p>
                            </div>
                            <ArrowUpRight
                              className="h-4 w-4 shrink-0 text-[var(--ink-primary)] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#DC2626]"
                              aria-hidden="true"
                            />
                          </div>
                        </button>
                      );
                    })}
                    </div>
                  )}
                </div>
              ) : filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <p className="text-base font-bold text-[var(--ink-primary)]">
                    No works in this category yet.
                  </p>
                  <button
                    type="button"
                    onClick={() => setFilter('ALL')}
                    className="mt-3 text-xs font-bold underline underline-offset-4 text-[var(--ink-primary)]"
                  >
                    View all works
                  </button>
                </div>
              ) : browseMode === 'images' ? (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {flattenedImages.map((entry) => (
                    <button
                      key={entry.key}
                      type="button"
                      onClick={() => onSelectProject(entry.project.id, entry.visualIndex)}
                      className="group flex flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-left transition-[transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-[#DC2626]"
                    >
                      <div className="relative flex aspect-[4/5] w-full items-center justify-center bg-[var(--bg-grid-media)] p-3">
                        {entry.src ? (
                          <img
                            src={entry.src}
                            alt={entry.title}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-[1.03]"
                          />
                        ) : (
                          <div className="flex flex-col items-center gap-2 text-[var(--ink-secondary)]">
                            <ImagePlus
                              className="h-6 w-6 text-[var(--ink-primary)]"
                              aria-hidden="true"
                            />
                            <span className="text-xs font-bold">
                              Placeholder {entry.project.slotNumber}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="flex w-full items-center justify-between gap-2 px-4 py-3.5">
                        <div className="min-w-0">
                          <h4 className="text-sm font-black text-[var(--ink-primary)] truncate">
                            {entry.title}
                          </h4>
                          <p className="mt-0.5 text-[11px] font-semibold text-[var(--ink-muted)] truncate">
                            {entry.subtitle}
                          </p>
                        </div>
                        <ArrowUpRight
                          className="h-4 w-4 shrink-0 text-[var(--ink-primary)] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#DC2626]"
                          aria-hidden="true"
                        />
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col gap-8">
                  {/* Named Collection Boards (Pinterest-style) */}
                  {collectionBoards.length > 0 ? (
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                      {collectionBoards.map((board) => (
                        <button
                          key={board.project.id}
                          type="button"
                          onClick={() => setActiveBoardId(board.project.id)}
                          className="group flex flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-left transition-[transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-[#DC2626]"
                        >
                          <div className="relative aspect-[4/3] w-full overflow-hidden bg-[var(--bg-grid-media)]">
                            <BoardCollage visuals={board.visuals} title={board.title} />
                          </div>

                          <div className="flex w-full items-center justify-between gap-2 px-4 py-3.5">
                            <div className="min-w-0">
                              <h4 className="text-sm font-black text-[var(--ink-primary)] truncate">
                                {board.title}
                              </h4>
                              <p className="mt-0.5 text-[11px] font-semibold text-[var(--ink-muted)] tabular-nums truncate">
                                {board.totalCount} {board.totalCount === 1 ? 'image' : 'images'} · {board.project.category}
                              </p>
                            </div>
                            <ArrowUpRight
                              className="h-4 w-4 shrink-0 text-[var(--ink-primary)] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#DC2626]"
                              aria-hidden="true"
                            />
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-10 text-center">
                      <p className="text-sm font-bold text-[var(--ink-primary)]">
                        No collections yet
                      </p>
                      <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                        {isOwner
                          ? 'Upload a work and choose "New collection" to create your first board.'
                          : 'Works saved into named collections will appear here as boards.'}
                      </p>
                    </div>
                  )}

                  {/* Standalone Works */}
                  {standaloneEntries.length > 0 && (
                    <div className="flex flex-col gap-4 border-t border-[var(--border-hairline)] pt-6">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
                          Standalone Works · {standaloneEntries.length}
                        </h4>
                      </div>
                      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                        {standaloneEntries.map((entry) => (
                          <button
                            key={entry.project.id}
                            type="button"
                            onClick={() => onSelectProject(entry.project.id, 0)}
                            className="group flex flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-left transition-[transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-[#DC2626]"
                          >
                            <div className="relative flex aspect-[4/5] w-full items-center justify-center bg-[var(--bg-grid-media)] p-3">
                              {entry.project.imageUrl ? (
                                <img
                                  src={entry.project.imageUrl}
                                  alt={entry.title}
                                  loading="lazy"
                                  decoding="async"
                                  referrerPolicy="no-referrer"
                                  className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-[1.03]"
                                />
                              ) : (
                                <div className="flex flex-col items-center gap-2 text-[var(--ink-secondary)]">
                                  <ImagePlus
                                    className="h-6 w-6 text-[var(--ink-primary)]"
                                    aria-hidden="true"
                                  />
                                  <span className="text-xs font-bold">
                                    Placeholder {entry.project.slotNumber}
                                  </span>
                                </div>
                              )}
                            </div>
                            <div className="flex w-full items-center justify-between gap-2 px-4 py-3.5">
                              <div className="min-w-0">
                                <h4 className="text-sm font-black text-[var(--ink-primary)] truncate">
                                  {entry.title}
                                </h4>
                                <p className="mt-0.5 text-[11px] font-semibold text-[var(--ink-muted)] truncate">
                                  {entry.project.category}
                                </p>
                              </div>
                              <ArrowUpRight
                                className="h-4 w-4 shrink-0 text-[var(--ink-primary)] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#DC2626]"
                                aria-hidden="true"
                              />
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
