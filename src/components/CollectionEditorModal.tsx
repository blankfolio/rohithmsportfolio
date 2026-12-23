import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  FolderPlus,
  Pencil,
  Check,
  ImagePlus,
  Upload,
  Trash2,
  ArrowUpRight,
  AlertCircle,
  Bookmark,
} from 'lucide-react';
import {
  PROJECT_CATEGORIES,
  ProjectCategory,
  ProjectItem,
  ProjectMediaItem,
} from '../data/portfolioData';
import { fetchProjectGalleryItems } from '../services/portfolioFirestore';
import {
  getAllMemoryCachedGalleries,
  loadAllCachedGalleryItems,
} from '../services/projectPreviewCache';
import { dedupeProjects } from '../utils/dedupeProjects';
import { getProjectDisplayHeading, isCollectionProject } from '../utils/collections';

export interface CollectionImageEntry {
  key: string;
  imageUrl: string;
  caption: string;
  mediaId?: string;
  isCover: boolean;
}

export interface ExternalImageSelection {
  sourceProjectId: string;
  mediaId?: string;
  imageUrl: string;
  caption: string;
  isCover: boolean;
}

export interface SaveCollectionPayload {
  mode: 'create' | 'edit';
  collectionId?: string;
  title: string;
  category: ProjectCategory;
  year: string;
  description: string;
  addStandaloneProjectIds: string[];
  addExternalImages: ExternalImageSelection[];
}

interface CollectionEditorModalProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  collection: ProjectItem | null;
  projects: ProjectItem[];
  preselectedStandaloneIds?: string[];
  onClose: () => void;
  onSave: (payload: SaveCollectionPayload) => Promise<void>;
  onRemoveImage?: (
    collection: ProjectItem,
    entry: CollectionImageEntry,
    action: 'standalone' | 'delete'
  ) => Promise<void>;
  onDeleteCollection?: (collectionId: string) => Promise<void>;
  onOpenUploadIntoCollection?: (collectionId: string) => void;
}

interface CandidateWork {
  key: string;
  kind: 'standalone' | 'external';
  sourceProject: ProjectItem;
  mediaId?: string;
  imageUrl: string;
  title: string;
  subtitle: string;
  isCover: boolean;
}

export function CollectionEditorModal({
  isOpen,
  mode,
  collection,
  projects,
  preselectedStandaloneIds = [],
  onClose,
  onSave,
  onRemoveImage,
  onDeleteCollection,
  onOpenUploadIntoCollection,
}: CollectionEditorModalProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ProjectCategory>('POSTERS DESIGNS');
  const [year, setYear] = useState('');
  const [description, setDescription] = useState('');
  const [candidateFilter, setCandidateFilter] = useState<'standalone' | 'all'>('standalone');
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [galleryMap, setGalleryMap] = useState<Record<string, ProjectMediaItem[]>>(() =>
    getAllMemoryCachedGalleries()
  );

  const [saving, setSaving] = useState(false);
  const [removingKey, setRemovingKey] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    if (mode === 'edit' && collection) {
      setTitle(collection.title || '');
      setCategory(collection.category);
      setYear(collection.year || '');
      setDescription(collection.description || '');
      setSelectedKeys(new Set());
    } else {
      setTitle('');
      setCategory('POSTERS DESIGNS');
      setYear('');
      setDescription('');
      setSelectedKeys(new Set(preselectedStandaloneIds.map((id) => `standalone:${id}`)));
    }
    setCandidateFilter('standalone');
    setConfirmDelete(false);
    setErrorMessage(null);
  }, [isOpen, mode, collection, preselectedStandaloneIds]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    const mem = getAllMemoryCachedGalleries();
    if (Object.keys(mem).length > 0) {
      setGalleryMap((prev) => ({ ...prev, ...mem }));
    }

    void loadAllCachedGalleryItems().then((cached) => {
      if (!cancelled && Object.keys(cached).length > 0) {
        setGalleryMap((prev) => ({ ...cached, ...prev }));
      }
    });

    const needFetch = projects.filter((p) => {
      if ((p.galleryCount || 0) <= 0) return false;
      const existing = mem[p.id];
      return !existing || existing.length < (p.galleryCount || 0);
    });

    needFetch.forEach((proj) => {
      void fetchProjectGalleryItems(proj.id, true)
        .then((items) => {
          if (cancelled) return;
          setGalleryMap((prev) => ({ ...prev, [proj.id]: items }));
        })
        .catch(() => {
          // Ignore transient fetch errors
        });
    });

    return () => {
      cancelled = true;
    };
  }, [isOpen, projects]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, saving, onClose]);

  const currentImages = useMemo<CollectionImageEntry[]>(() => {
    if (mode !== 'edit' || !collection) return [];
    const items = galleryMap[collection.id] || [];
    const mediaByUrl = new Map<string, ProjectMediaItem>();
    for (const m of items) {
      if (m.imageUrl && !mediaByUrl.has(m.imageUrl)) {
        mediaByUrl.set(m.imageUrl, m);
      }
    }

    const seen = new Set<string>();
    const out: CollectionImageEntry[] = [];

    if (collection.imageUrl) {
      const matched = mediaByUrl.get(collection.imageUrl);
      seen.add(collection.imageUrl);
      out.push({
        key: matched ? `cur:${matched.id}` : 'cur:cover',
        imageUrl: collection.imageUrl,
        caption: matched?.caption?.trim() || getProjectDisplayHeading(collection),
        mediaId: matched?.id,
        isCover: true,
      });
    }

    for (const extra of collection.additionalImages || []) {
      if (!extra || seen.has(extra)) continue;
      seen.add(extra);
      out.push({
        key: `cur:extra:${out.length}`,
        imageUrl: extra,
        caption: getProjectDisplayHeading(collection),
        isCover: false,
      });
    }

    for (const m of items) {
      if (!m.imageUrl || seen.has(m.imageUrl)) continue;
      seen.add(m.imageUrl);
      out.push({
        key: `cur:${m.id}`,
        imageUrl: m.imageUrl,
        caption: m.caption?.trim() || getProjectDisplayHeading(collection),
        mediaId: m.id,
        isCover: false,
      });
    }

    return out;
  }, [mode, collection, galleryMap]);

  const candidates = useMemo<CandidateWork[]>(() => {
    const unique = dedupeProjects(projects);
    const currentUrlSet = new Set(currentImages.map((i) => i.imageUrl.trim()));
    const list: CandidateWork[] = [];

    for (const proj of unique) {
      if (mode === 'edit' && collection && proj.id === collection.id) continue;
      const items = galleryMap[proj.id] || [];
      const isCol = isCollectionProject(proj, Math.max(items.length, proj.imageUrl ? 1 : 0));

      if (!isCol) {
        if (!proj.imageUrl || currentUrlSet.has(proj.imageUrl.trim())) continue;
        list.push({
          key: `standalone:${proj.id}`,
          kind: 'standalone',
          sourceProject: proj,
          imageUrl: proj.imageUrl,
          title: getProjectDisplayHeading(proj),
          subtitle: proj.category,
          isCover: true,
        });
      } else if (candidateFilter === 'all') {
        const seen = new Set<string>();
        const mediaByUrl = new Map<string, ProjectMediaItem>();
        for (const m of items) {
          if (m.imageUrl && !mediaByUrl.has(m.imageUrl)) {
            mediaByUrl.set(m.imageUrl, m);
          }
        }
        const pushExternal = (url: string, caption: string, mediaId: string | undefined, isCover: boolean) => {
          const trimmed = url.trim();
          if (!trimmed || seen.has(trimmed) || currentUrlSet.has(trimmed)) return;
          seen.add(trimmed);
          list.push({
            key: `ext:${proj.id}:${mediaId || trimmed.slice(-16)}`,
            kind: 'external',
            sourceProject: proj,
            mediaId,
            imageUrl: url,
            title: caption || getProjectDisplayHeading(proj),
            subtitle: `From ${getProjectDisplayHeading(proj)}`,
            isCover,
          });
        };

        if (proj.imageUrl) {
          const matched = mediaByUrl.get(proj.imageUrl);
          pushExternal(proj.imageUrl, matched?.caption?.trim() || '', matched?.id, true);
        }
        for (const m of items) {
          pushExternal(m.imageUrl, m.caption?.trim() || '', m.id, false);
        }
      }
    }

    return list;
  }, [projects, mode, collection, galleryMap, currentImages, candidateFilter]);

  const toggleSelect = (key: string) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setErrorMessage('Enter a name for this collection.');
      return;
    }

    const addStandaloneProjectIds: string[] = [];
    const addExternalImages: ExternalImageSelection[] = [];

    for (const c of candidates) {
      if (!selectedKeys.has(c.key)) continue;
      if (c.kind === 'standalone') {
        addStandaloneProjectIds.push(c.sourceProject.id);
      } else {
        addExternalImages.push({
          sourceProjectId: c.sourceProject.id,
          mediaId: c.mediaId,
          imageUrl: c.imageUrl,
          caption: c.title,
          isCover: c.isCover,
        });
      }
    }

    setErrorMessage(null);
    setSaving(true);
    try {
      await onSave({
        mode,
        collectionId: collection?.id,
        title: trimmedTitle,
        category,
        year: year.trim(),
        description: description.trim(),
        addStandaloneProjectIds,
        addExternalImages,
      });
      onClose();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not save collection.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveExisting = async (entry: CollectionImageEntry, action: 'standalone' | 'delete') => {
    if (!collection || !onRemoveImage || removingKey) return;
    setRemovingKey(entry.key);
    setErrorMessage(null);
    try {
      await onRemoveImage(collection, entry, action);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not update image.');
    } finally {
      setRemovingKey(null);
    }
  };

  const handleConfirmDeleteCollection = async () => {
    if (!collection || !onDeleteCollection || saving) return;
    setSaving(true);
    setErrorMessage(null);
    try {
      await onDeleteCollection(collection.id);
      onClose();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not delete collection.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          role="dialog"
          aria-modal="true"
          aria-label={mode === 'edit' ? 'Edit collection' : 'Create new collection'}
          className="fixed inset-0 z-[68] flex items-center justify-center bg-black/65 dark:bg-black/78 p-3 sm:p-5 backdrop-blur-md"
          onClick={() => {
            if (!saving) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
              transition: { type: 'spring', stiffness: 320, damping: 30, mass: 0.8 },
            }}
            exit={{
              opacity: 0,
              y: 12,
              scale: 0.97,
              transition: { duration: 0.18, ease: [0.22, 1, 0.36, 1] },
            }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[92vh] w-full max-w-[820px] flex-col overflow-hidden rounded-2xl border border-[var(--border-ink)] bg-[var(--bg-page)] shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-4 sm:px-6">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--ink-primary)] text-[var(--bg-surface)]">
                  {mode === 'edit' ? (
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <FolderPlus className="h-4 w-4" aria-hidden="true" />
                  )}
                </span>
                <div>
                  <h3 className="text-base sm:text-lg font-black tracking-tight text-[var(--ink-primary)]">
                    {mode === 'edit' ? 'Edit Collection' : 'New Collection'}
                  </h3>
                  <p className="text-[11px] font-medium text-[var(--ink-secondary)]">
                    {mode === 'edit'
                      ? 'Update board details, manage images, or add earlier uploaded works'
                      : 'Create a collection board and add earlier uploaded works right away'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                aria-label="Close collection editor"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-primary)] transition-colors hover:border-[#DC2626] hover:text-[#DC2626] disabled:opacity-40"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="flex min-h-0 flex-1 flex-col">
              <div className="flex-1 overflow-y-auto p-5 sm:p-6 flex flex-col gap-6">
                {/* Metadata */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="col-editor-title"
                      className="block text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-primary)]"
                    >
                      Collection Name *
                    </label>
                    <input
                      id="col-editor-title"
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      maxLength={160}
                      disabled={saving}
                      placeholder="e.g., Arts Fest 2025, Minimal Logos"
                      className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm font-semibold text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[#DC2626] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="col-editor-category"
                      className="block text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-primary)]"
                    >
                      Category
                    </label>
                    <select
                      id="col-editor-category"
                      value={category}
                      onChange={(e) => setCategory(e.target.value as ProjectCategory)}
                      disabled={saving}
                      className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs font-bold text-[var(--ink-primary)] focus:border-[#DC2626] focus:outline-none"
                    >
                      {PROJECT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="col-editor-year"
                      className="block text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-primary)]"
                    >
                      Year (Optional)
                    </label>
                    <input
                      id="col-editor-year"
                      type="text"
                      value={year}
                      onChange={(e) => setYear(e.target.value)}
                      maxLength={24}
                      disabled={saving}
                      placeholder="e.g., 2025"
                      className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm font-semibold text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[#DC2626] focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="col-editor-desc"
                      className="block text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-primary)]"
                    >
                      Notes / Description (Optional)
                    </label>
                    <textarea
                      id="col-editor-desc"
                      rows={2}
                      maxLength={4000}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      disabled={saving}
                      placeholder="Short note about this collection..."
                      className="mt-1.5 w-full resize-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[#DC2626] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Current Images inside this collection (Edit Mode) */}
                {mode === 'edit' && collection && (
                  <div className="flex flex-col gap-3 border-t border-[var(--border-hairline)] pt-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-primary)] tabular-nums">
                        Works in this Collection ({currentImages.length})
                      </span>
                      {onOpenUploadIntoCollection && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => {
                            onClose();
                            onOpenUploadIntoCollection(collection.id);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-ink)] bg-[var(--bg-surface)] px-3.5 py-1 text-[11px] font-bold text-[var(--ink-primary)] transition-colors hover:border-[#DC2626] hover:bg-[#DC2626] hover:text-white"
                        >
                          <Upload className="h-3 w-3" aria-hidden="true" />
                          <span>Upload New Images</span>
                        </button>
                      )}
                    </div>

                    {currentImages.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-6 text-center text-xs text-[var(--ink-secondary)]">
                        This collection has no images yet. Select earlier uploaded works below or upload new images.
                      </p>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                        {currentImages.map((entry) => {
                          const isBusy = removingKey === entry.key;
                          return (
                            <div
                              key={entry.key}
                              className="flex flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                            >
                              <div className="relative aspect-[4/5] w-full bg-[var(--bg-grid-media)]">
                                <img
                                  src={entry.imageUrl}
                                  alt={entry.caption}
                                  loading="lazy"
                                  decoding="async"
                                  referrerPolicy="no-referrer"
                                  className="h-full w-full object-cover"
                                />
                              </div>
                              <div className="flex flex-col gap-1.5 p-2">
                                <p className="text-[11px] font-bold text-[var(--ink-primary)] truncate">
                                  {entry.caption}
                                </p>
                                {onRemoveImage && (
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={isBusy || saving}
                                      onClick={() => void handleRemoveExisting(entry, 'standalone')}
                                      title="Move back to Standalone Works"
                                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface-soft)] px-1.5 py-1 text-[10px] font-bold text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-ink)] hover:text-[var(--ink-primary)] disabled:opacity-40"
                                    >
                                      <ArrowUpRight className="h-2.5 w-2.5" aria-hidden="true" />
                                      <span>Separate</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isBusy || saving}
                                      onClick={() => void handleRemoveExisting(entry, 'delete')}
                                      aria-label={`Delete ${entry.caption}`}
                                      title="Delete image permanently"
                                      className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface-soft)] text-[var(--ink-secondary)] transition-colors hover:border-[#DC2626] hover:text-[#DC2626] disabled:opacity-40"
                                    >
                                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Add from Earlier Uploaded Works */}
                <div className="flex flex-col gap-3 border-t border-[var(--border-hairline)] pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-primary)]">
                        Add from Earlier Uploaded Works
                      </span>
                      {selectedKeys.size > 0 && (
                        <span className="ml-2 text-xs font-bold text-[#DC2626] tabular-nums">
                          ({selectedKeys.size} selected)
                        </span>
                      )}
                    </div>

                    <div className="inline-flex items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
                      <button
                        type="button"
                        onClick={() => setCandidateFilter('standalone')}
                        className={`rounded-full px-2.5 py-1 text-[10.5px] font-extrabold transition-colors ${
                          candidateFilter === 'standalone'
                            ? 'bg-[var(--ink-primary)] text-[var(--bg-surface)]'
                            : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                        }`}
                      >
                        Standalone
                      </button>
                      <button
                        type="button"
                        onClick={() => setCandidateFilter('all')}
                        className={`rounded-full px-2.5 py-1 text-[10.5px] font-extrabold transition-colors ${
                          candidateFilter === 'all'
                            ? 'bg-[var(--ink-primary)] text-[var(--bg-surface)]'
                            : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                        }`}
                      >
                        All Other Works
                      </button>
                    </div>
                  </div>

                  {candidates.length === 0 ? (
                    <div className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-6 text-center">
                      <ImagePlus className="h-5 w-5 text-[var(--ink-muted)]" aria-hidden="true" />
                      <p className="text-xs font-semibold text-[var(--ink-secondary)]">
                        {candidateFilter === 'standalone'
                          ? 'No separate standalone works available to add.'
                          : 'No other uploaded images found.'}
                      </p>
                      {candidateFilter === 'standalone' && (
                        <button
                          type="button"
                          onClick={() => setCandidateFilter('all')}
                          className="text-[11px] font-bold text-[#DC2626] underline underline-offset-2"
                        >
                          Show works from other collections
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-h-[300px] overflow-y-auto pr-0.5">
                      {candidates.map((c) => {
                        const isPicked = selectedKeys.has(c.key);
                        return (
                          <button
                            key={c.key}
                            type="button"
                            disabled={saving}
                            onClick={() => toggleSelect(c.key)}
                            className={`group flex flex-col overflow-hidden rounded-xl border text-left transition-colors ${
                              isPicked
                                ? 'border-[#DC2626] bg-[#DC2626]/8'
                                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-ink)]'
                            }`}
                          >
                            <div className="relative aspect-[4/5] w-full bg-[var(--bg-grid-media)]">
                              <img
                                src={c.imageUrl}
                                alt={c.title}
                                loading="lazy"
                                decoding="async"
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                              <span
                                className={`absolute right-2 top-2 inline-flex h-6 w-6 items-center justify-center rounded-full border transition-colors ${
                                  isPicked
                                    ? 'border-[#DC2626] bg-[#DC2626] text-white'
                                    : 'border-white/60 bg-black/50 text-transparent group-hover:text-white/70'
                                }`}
                              >
                                <Check className="h-3.5 w-3.5 stroke-[2.6]" aria-hidden="true" />
                              </span>
                            </div>
                            <div className="p-2">
                              <p className="text-[11px] font-bold text-[var(--ink-primary)] truncate">
                                {c.title}
                              </p>
                              <p className="text-[10px] font-medium text-[var(--ink-muted)] truncate">
                                {c.subtitle}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Danger Zone: Delete Collection (Edit Mode) */}
                {mode === 'edit' && collection && onDeleteCollection && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DC2626]/25 bg-[#DC2626]/5 px-4 py-3">
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[var(--ink-primary)]">
                        Delete collection board
                      </p>
                      <p className="text-[11px] text-[var(--ink-secondary)]">
                        Removes this board and all images currently inside it.
                      </p>
                    </div>
                    {!confirmDelete ? (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => setConfirmDelete(true)}
                        className="rounded-full border border-[#DC2626]/50 px-3.5 py-1.5 text-[11px] font-bold text-[#DC2626] transition-colors hover:bg-[#DC2626] hover:text-white"
                      >
                        Delete Collection
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => setConfirmDelete(false)}
                          className="rounded-full border border-[var(--border-subtle)] px-3 py-1 text-[11px] font-bold text-[var(--ink-secondary)]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleConfirmDeleteCollection()}
                          className="rounded-full bg-[#DC2626] px-3.5 py-1 text-[11px] font-bold text-white hover:bg-[#b91c1c]"
                        >
                          Confirm Delete
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Error Banner */}
                {errorMessage && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-[#DC2626]/35 bg-[#DC2626]/10 px-4 py-3 text-xs font-semibold text-[#DC2626]">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{errorMessage}</span>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-3.5 sm:px-6">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--ink-muted)]">
                  <Bookmark className="h-3 w-3" aria-hidden="true" />
                  <span>
                    {selectedKeys.size > 0
                      ? `${selectedKeys.size} earlier ${selectedKeys.size === 1 ? 'work' : 'works'} will be moved into this collection`
                      : mode === 'edit'
                        ? 'Save updates to this collection board'
                        : 'You can add more works now or anytime later'}
                  </span>
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    disabled={saving}
                    className="rounded-full border border-[var(--border-subtle)] bg-transparent px-4 py-2 text-xs font-bold text-[var(--ink-secondary)] transition-colors hover:border-[#DC2626] hover:text-[#DC2626] disabled:opacity-40"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-ink)] bg-[var(--ink-primary)] px-5 py-2 text-xs font-extrabold uppercase tracking-wider text-[var(--bg-surface)] transition-colors hover:border-[#DC2626] hover:bg-[#DC2626] hover:text-white disabled:opacity-50"
                  >
                    <Check className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                    <span>
                      {saving
                        ? 'Saving...'
                        : mode === 'edit'
                          ? 'Save Changes'
                          : 'Create Collection'}
                    </span>
                  </button>
                </div>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
