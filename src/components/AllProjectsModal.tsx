import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Plus,
  ImagePlus,
  ArrowUpRight,
  RotateCcw,
  Layers,
  FolderSync,
  LayoutGrid,
  FolderOpen,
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
  onOpenFolderSync?: () => void;
}

type BrowseMode = 'posters' | 'folders';

interface FlattenedPosterItem {
  key: string;
  project: ProjectItem;
  visualIndex: number;
  src: string;
  folderHeading: string;
  posterSubHeading: string;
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
  onOpenFolderSync,
}: AllProjectsModalProps) {
  const [filter, setFilter] = useState<ProjectCategory | 'ALL'>(initialFilter);
  const [browseMode, setBrowseMode] = useState<BrowseMode>('posters');
  const [galleryItemsByProject, setGalleryItemsByProject] = useState<
    Record<string, ProjectMediaItem[]>
  >(() => getAllMemoryCachedGalleries());

  useEffect(() => {
    setFilter(initialFilter);
  }, [initialFilter, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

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

  const flattenedPosters = useMemo<FlattenedPosterItem[]>(() => {
    const out: FlattenedPosterItem[] = [];
    const seenGlobal = new Set<string>();

    for (const proj of filtered) {
      const folderHeading = proj.title?.trim() || `Project ${proj.slotNumber}`;
      const galleryItems = galleryItemsByProject[proj.id] || [];
      const captionByUrl = new Map<string, string>();
      for (const item of galleryItems) {
        if (item.imageUrl && item.caption?.trim()) {
          captionByUrl.set(item.imageUrl, item.caption.trim());
        }
      }

      const visuals: Array<{ src: string; caption: string }> = [];

      const pushVisual = (src: string, caption = '') => {
        if (!src || seenGlobal.has(src)) return;
        seenGlobal.add(src);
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

      if (visuals.length === 0) {
        if (!proj.imageUrl) {
          out.push({
            key: `${proj.id}-empty`,
            project: proj,
            visualIndex: 0,
            src: '',
            folderHeading,
            posterSubHeading: '',
          });
        }
        continue;
      }

      visuals.forEach((v, visualIndex) => {
        const posterSubHeading =
          v.caption && v.caption.toLowerCase() !== folderHeading.toLowerCase()
            ? v.caption
            : '';
        out.push({
          key: `${proj.id}-v-${visualIndex}`,
          project: proj,
          visualIndex,
          src: v.src,
          folderHeading,
          posterSubHeading,
        });
      });
    }

    return out;
  }, [filtered, galleryItemsByProject]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
          role="dialog"
          aria-modal="true"
          aria-label="All creative projects"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/62 dark:bg-black/76 p-3 sm:p-6 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 22, scale: 0.96 }}
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
              transition: { type: 'spring', stiffness: 280, damping: 28, mass: 0.85 },
            }}
            exit={{
              opacity: 0,
              y: 14,
              scale: 0.965,
              transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1] },
            }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-[1180px] flex-col overflow-hidden rounded-2xl border border-[var(--border-ink)] bg-[var(--bg-page)] shadow-2xl will-change-transform"
          >
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-4 sm:px-7">
              <div>
                <h3 className="text-xl sm:text-2xl font-black tracking-tight text-[var(--ink-primary)]">
                  All Creative Works
                </h3>
                <p className="text-xs text-[var(--ink-secondary)]">
                  {isOwner
                    ? 'Every saved image shows its file or folder name. Click any poster to view or rename it.'
                    : 'Browse every saved poster and folder across the archive.'}
                </p>
              </div>

              <div className="flex items-center gap-2">
                {isOwner && (
                  <>
                    {onOpenFolderSync && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenFolderSync();
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-[var(--border-ink)] bg-transparent px-4 py-1.5 text-xs font-bold text-[var(--ink-primary)] transition-colors hover:border-[#DC2626] hover:bg-[#DC2626] hover:text-white whitespace-nowrap"
                      >
                        <FolderSync className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Sync PC Folder</span>
                      </button>
                    )}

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

            {/* Category Filter Tabs + View Switch */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--bg-surface-soft)] px-5 py-3 sm:px-7">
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
                  ALL ({projects.length})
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

              <div
                role="group"
                aria-label="Browse layout"
                className="inline-flex shrink-0 items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5"
              >
                <button
                  type="button"
                  onClick={() => setBrowseMode('posters')}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold tracking-wide whitespace-nowrap transition-colors ${
                    browseMode === 'posters'
                      ? 'bg-[var(--ink-primary)] text-[var(--bg-surface)]'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <LayoutGrid className="h-3 w-3" aria-hidden="true" />
                  <span>All Posters ({flattenedPosters.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBrowseMode('folders')}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold tracking-wide whitespace-nowrap transition-colors ${
                    browseMode === 'folders'
                      ? 'bg-[var(--ink-primary)] text-[var(--bg-surface)]'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <FolderOpen className="h-3 w-3" aria-hidden="true" />
                  <span>Folders ({filtered.length})</span>
                </button>
              </div>
            </div>

            {/* Grid Body */}
            <div className="overflow-y-auto p-5 sm:p-7">
              {filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <p className="text-base font-bold text-[var(--ink-primary)]">
                    No projects in this category yet.
                  </p>
                  <button
                    type="button"
                    onClick={() => setFilter('ALL')}
                    className="mt-3 text-xs font-bold underline underline-offset-4 text-[var(--ink-primary)]"
                  >
                    View all slots
                  </button>
                </div>
              ) : browseMode === 'posters' ? (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {flattenedPosters.map((entry) => (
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
                            alt={
                              entry.posterSubHeading
                                ? `${entry.folderHeading} — ${entry.posterSubHeading}`
                                : entry.folderHeading
                            }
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
                            {entry.folderHeading}
                          </h4>
                          {entry.posterSubHeading ? (
                            <p className="mt-0.5 text-xs font-semibold text-[var(--ink-secondary)] truncate">
                              {entry.posterSubHeading}
                            </p>
                          ) : (
                            <p className="mt-0.5 text-[11px] font-bold tracking-wider text-[var(--ink-muted)] truncate">
                              {entry.project.category}
                            </p>
                          )}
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
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {filtered.map((item) => {
                    const galleryItems = galleryItemsByProject[item.id] || [];
                    const seen = new Set<string>();
                    const visuals: Array<{ src: string; caption: string }> = [];
                    const captionByUrl = new Map<string, string>();
                    galleryItems.forEach((g) => {
                      if (g.imageUrl && g.caption?.trim()) {
                        captionByUrl.set(g.imageUrl, g.caption.trim());
                      }
                    });
                    if (item.imageUrl && !seen.has(item.imageUrl)) {
                      seen.add(item.imageUrl);
                      visuals.push({
                        src: item.imageUrl,
                        caption: captionByUrl.get(item.imageUrl) || '',
                      });
                    }
                    (item.additionalImages || []).forEach((src) => {
                      if (src && !seen.has(src)) {
                        seen.add(src);
                        visuals.push({ src, caption: captionByUrl.get(src) || '' });
                      }
                    });
                    galleryItems.forEach((g) => {
                      if (g.imageUrl && !seen.has(g.imageUrl)) {
                        seen.add(g.imageUrl);
                        visuals.push({ src: g.imageUrl, caption: g.caption || '' });
                      }
                    });

                    const totalVisuals = Math.max(
                      visuals.length,
                      (item.imageUrl ? 1 : 0) + (item.additionalImages?.length || 0)
                    );
                    const folderHeading = item.title?.trim() || `Project ${item.slotNumber}`;
                    const firstSub = visuals[0]?.caption?.trim() || '';
                    const distinctSub =
                      firstSub && firstSub.toLowerCase() !== folderHeading.toLowerCase()
                        ? firstSub
                        : '';

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectProject(item.id, 0)}
                        className="group flex flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-left transition-[transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-[#DC2626]"
                      >
                        <div className="relative flex aspect-[4/5] w-full items-center justify-center bg-[var(--bg-grid-media)] p-3">
                          {item.imageUrl ? (
                            <img
                              src={item.imageUrl}
                              alt={folderHeading}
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
                                Placeholder {item.slotNumber}
                              </span>
                            </div>
                          )}
                          {totalVisuals > 1 && (
                            <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-[var(--ink-primary)] backdrop-blur-xs">
                              <Layers className="h-3 w-3" aria-hidden="true" />
                              <span className="tabular-nums">{totalVisuals}</span>
                            </span>
                          )}
                        </div>

                        <div className="flex w-full items-center justify-between gap-2 px-4 py-3.5">
                          <div className="min-w-0">
                            <h4 className="text-sm font-black text-[var(--ink-primary)] truncate">
                              {folderHeading}
                            </h4>
                            <p className="mt-0.5 text-xs font-semibold text-[var(--ink-secondary)] truncate">
                              {distinctSub
                                ? totalVisuals > 1
                                  ? `${distinctSub} · +${totalVisuals - 1} more`
                                  : distinctSub
                                : totalVisuals > 1
                                  ? `${totalVisuals} posters`
                                  : item.category}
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
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
