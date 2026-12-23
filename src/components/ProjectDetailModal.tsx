import { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  ArrowLeft,
  ArrowRight,
  Upload,
  Pencil,
  Check,
  ImagePlus,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Star,
} from 'lucide-react';
import {
  ProjectItem,
  ProjectMediaItem,
  PROJECT_CATEGORIES,
  ProjectCategory,
} from '../data/portfolioData';
import {
  optimizeImageForFirestore,
  subscribeProjectGallery,
} from '../services/portfolioFirestore';
import {
  getMemoryCachedGallery,
  loadCachedGallery,
  predecodeImageUrl,
} from '../services/projectPreviewCache';
import { stripFileExtension } from '../utils/fileName';
import { CollectionOption, isCollectionProject } from '../utils/collections';

interface ProjectDetailModalProps {
  project: ProjectItem | null;
  initialVisualIndex?: number;
  isOwner: boolean;
  canStepProjects?: boolean;
  collections?: CollectionOption[];
  onMoveToCollection?: (project: ProjectItem, targetCollectionId: string) => Promise<void>;
  onCreateCollectionFromWork?: (project: ProjectItem) => void;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onUpdateProject: (updated: ProjectItem) => Promise<void> | void;
  onDeleteProject?: (projectId: string) => Promise<void> | void;
  onAddGalleryImages?: (
    projectId: string,
    optimizedDataUrls: string[],
    currentGalleryCount: number,
    captions?: string[]
  ) => Promise<void>;
  onDeleteGalleryImage?: (
    projectId: string,
    mediaId: string,
    remainingGalleryCount: number
  ) => Promise<void>;
  onUpdateGalleryCaption?: (
    projectId: string,
    mediaId: string,
    caption: string
  ) => Promise<void>;
  onSaveCoverCaption?: (
    projectId: string,
    coverImageUrl: string,
    caption: string,
    currentGalleryCount: number
  ) => Promise<void>;
}

type VisualEntry =
  | {
      key: string;
      kind: 'cover';
      src: string;
      label: string;
      caption: string;
      media?: ProjectMediaItem;
    }
  | {
      key: string;
      kind: 'legacy';
      index: number;
      src: string;
      label: string;
      caption: string;
    }
  | {
      key: string;
      kind: 'gallery';
      media: ProjectMediaItem;
      src: string;
      label: string;
      caption: string;
    };

export function ProjectDetailModal({
  project,
  initialVisualIndex = 0,
  isOwner,
  canStepProjects = true,
  collections = [],
  onMoveToCollection,
  onCreateCollectionFromWork,
  onClose,
  onPrev,
  onNext,
  onUpdateProject,
  onDeleteProject,
  onAddGalleryImages,
  onDeleteGalleryImage,
  onUpdateGalleryCaption,
  onSaveCoverCaption,
}: ProjectDetailModalProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ProjectCategory>('POSTERS DESIGNS');
  const [description, setDescription] = useState('');
  const [year, setYear] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [galleryState, setGalleryState] = useState<{
    projectId: string | null;
    items: ProjectMediaItem[];
  }>({ projectId: null, items: [] });
  const [activeVisualIndex, setActiveVisualIndex] = useState(initialVisualIndex);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [captionDrafts, setCaptionDrafts] = useState<Record<string, string>>({});
  const [inlineRenameOpen, setInlineRenameOpen] = useState(false);
  const [inlineRenameValue, setInlineRenameValue] = useState('');
  const [savingInlineRename, setSavingInlineRename] = useState(false);
  const [movingCollection, setMovingCollection] = useState(false);
  const swipeStartXRef = useRef<number | null>(null);

  const projectId = project?.id || null;

  const galleryItems = useMemo(() => {
    if (!projectId) return [];
    if (galleryState.projectId === projectId) return galleryState.items;
    return getMemoryCachedGallery(projectId) || [];
  }, [projectId, galleryState]);

  useEffect(() => {
    if (project) {
      setTitle(project.title);
      setCategory(project.category);
      setDescription(project.description);
      setYear(project.year);
      setIsEditing(false);
      setUploadError(null);
      setCaptionDrafts({});
      setInlineRenameOpen(false);
      setActiveVisualIndex(Math.max(0, initialVisualIndex));
    }
  }, [projectId, initialVisualIndex]);

  useEffect(() => {
    if (!projectId) {
      setGalleryState({ projectId: null, items: [] });
      return;
    }

    let cancelled = false;
    const memCached = getMemoryCachedGallery(projectId);
    if (memCached) {
      setGalleryState({ projectId, items: memCached });
    } else {
      void loadCachedGallery(projectId).then((diskCached) => {
        if (!cancelled && diskCached && diskCached.length > 0) {
          setGalleryState((prev) =>
            prev.projectId === projectId && prev.items.length > 0
              ? prev
              : { projectId, items: diskCached }
          );
        }
      });
    }

    const unsub = subscribeProjectGallery(
      projectId,
      isOwner,
      (items) => {
        if (!cancelled) {
          setGalleryState({ projectId, items });
        }
      },
      () => {
        if (!cancelled && !getMemoryCachedGallery(projectId)) {
          setGalleryState({ projectId, items: [] });
        }
      }
    );
    return () => {
      cancelled = true;
      unsub();
    };
  }, [projectId, isOwner]);

  useEffect(() => {
    if (!isOwner && isEditing) {
      setIsEditing(false);
    }
  }, [isOwner, isEditing]);

  const allVisuals = useMemo<VisualEntry[]>(() => {
    if (!project) return [];
    const list: VisualEntry[] = [];
    const seen = new Set<string>();
    const mediaByUrl = new Map<string, ProjectMediaItem>();
    for (const media of galleryItems) {
      if (media.imageUrl && !mediaByUrl.has(media.imageUrl)) {
        mediaByUrl.set(media.imageUrl, media);
      }
    }

    if (project.imageUrl) {
      const matchedMedia = mediaByUrl.get(project.imageUrl);
      const caption = matchedMedia?.caption?.trim() || '';
      seen.add(project.imageUrl);
      list.push({
        key: matchedMedia
          ? `${project.id}-cover-${matchedMedia.id}`
          : `${project.id}-cover`,
        kind: 'cover',
        src: project.imageUrl,
        caption,
        label: caption || 'Main Poster',
        media: matchedMedia,
      });
    }

    project.additionalImages.forEach((src, idx) => {
      if (!src || seen.has(src)) return;
      seen.add(src);
      list.push({
        key: `${project.id}-legacy-${idx}`,
        kind: 'legacy',
        index: idx,
        src,
        caption: '',
        label: `Visual ${list.length + 1}`,
      });
    });

    galleryItems.forEach((media) => {
      if (!media.imageUrl || seen.has(media.imageUrl)) return;
      seen.add(media.imageUrl);
      const caption = media.caption?.trim() || '';
      list.push({
        key: `${project.id}-media-${media.id}`,
        kind: 'gallery',
        media,
        src: media.imageUrl,
        caption,
        label: caption || `Visual ${list.length + 1}`,
      });
    });

    return list;
  }, [project, galleryItems]);

  useEffect(() => {
    allVisuals.forEach((entry) => {
      predecodeImageUrl(entry.src);
    });
  }, [allVisuals]);

  const safeVisualIndex =
    allVisuals.length > 0 ? Math.min(activeVisualIndex, allVisuals.length - 1) : 0;
  const activeVisual = allVisuals[safeVisualIndex] || null;

  useEffect(() => {
    if (!project) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (!isEditing && e.key === 'ArrowLeft') {
        if (allVisuals.length > 1) {
          setActiveVisualIndex((prev) => (prev - 1 + allVisuals.length) % allVisuals.length);
        } else if (canStepProjects) {
          onPrev();
        }
      }
      if (!isEditing && e.key === 'ArrowRight') {
        if (allVisuals.length > 1) {
          setActiveVisualIndex((prev) => (prev + 1) % allVisuals.length);
        } else if (canStepProjects) {
          onNext();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [project, isEditing, allVisuals.length, canStepProjects, onClose, onPrev, onNext]);

  useEffect(() => {
    setInlineRenameOpen(false);
  }, [safeVisualIndex, projectId]);

  const persistEntryCaption = async (entry: VisualEntry, nextCaption: string) => {
    if (!isOwner || !project) return;
    const trimmed = nextCaption.trim();
    if (entry.kind === 'gallery' && onUpdateGalleryCaption) {
      await onUpdateGalleryCaption(project.id, entry.media.id, trimmed);
    } else if (entry.kind === 'cover') {
      if (entry.media && onUpdateGalleryCaption) {
        await onUpdateGalleryCaption(project.id, entry.media.id, trimmed);
      } else if (onSaveCoverCaption && entry.src) {
        await onSaveCoverCaption(project.id, entry.src, trimmed, galleryItems.length);
      }
    }
  };

  const handleSaveInlineRename = async () => {
    if (!activeVisual || !isOwner || savingInlineRename) return;
    setSavingInlineRename(true);
    try {
      await persistEntryCaption(activeVisual, inlineRenameValue);
      setInlineRenameOpen(false);
    } finally {
      setSavingInlineRename(false);
    }
  };

  const handleSaveDetails = async () => {
    if (!isOwner || !project) return;
    await onUpdateProject({
      ...project,
      title: title.trim() || `Project ${project.slotNumber}`,
      category,
      description: description.trim(),
      year: year.trim(),
    });

    const captionUpdates: Promise<void>[] = [];
    for (const entry of allVisuals) {
      if (!(entry.key in captionDrafts)) continue;
      const nextCaption = captionDrafts[entry.key].trim();
      if (nextCaption === entry.caption.trim()) continue;
      captionUpdates.push(persistEntryCaption(entry, nextCaption));
    }
    if (captionUpdates.length > 0) {
      await Promise.all(captionUpdates);
    }

    setCaptionDrafts({});
    setIsEditing(false);
  };

  const processEventImageFiles = async (files: File[], replaceCoverOnly = false) => {
    if (!isOwner || !project || files.length === 0) return;
    const imageFiles = files.filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) {
      setUploadError('Please select valid image files (PNG, JPG, WebP).');
      return;
    }

    setUploadError(null);
    setUploading(true);
    try {
      const optimizedList = await Promise.all(
        imageFiles.map((file) => optimizeImageForFirestore(file, 700000, 1600))
      );
      const captionsList = imageFiles.map((file) => stripFileExtension(file.name));

      if (replaceCoverOnly) {
        await onUpdateProject({ ...project, imageUrl: optimizedList[0] });
        if (onSaveCoverCaption && optimizedList[0]) {
          await onSaveCoverCaption(
            project.id,
            optimizedList[0],
            captionsList[0],
            galleryItems.length
          );
        }
        setActiveVisualIndex(0);
        if (optimizedList.length > 1 && onAddGalleryImages) {
          await onAddGalleryImages(
            project.id,
            optimizedList.slice(1),
            galleryItems.length + (onSaveCoverCaption ? 1 : 0),
            captionsList.slice(1)
          );
        }
        return;
      }

      if (!project.imageUrl) {
        const [coverImg, ...restImgs] = optimizedList;
        const [coverCap, ...restCaps] = captionsList;
        await onUpdateProject({ ...project, imageUrl: coverImg });
        if (onSaveCoverCaption && coverImg) {
          await onSaveCoverCaption(
            project.id,
            coverImg,
            coverCap,
            galleryItems.length
          );
        }
        setActiveVisualIndex(0);
        if (restImgs.length > 0 && onAddGalleryImages) {
          await onAddGalleryImages(
            project.id,
            restImgs,
            galleryItems.length + (onSaveCoverCaption ? 1 : 0),
            restCaps
          );
        }
      } else if (onAddGalleryImages) {
        await onAddGalleryImages(
          project.id,
          optimizedList,
          galleryItems.length,
          captionsList
        );
        setActiveVisualIndex(allVisuals.length);
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to upload images.');
    } finally {
      setUploading(false);
    }
  };

  const handleMainImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!project) return;
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    await processEventImageFiles(files, Boolean(project.imageUrl));
  };

  const handleAdditionalImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    await processEventImageFiles(files, false);
  };

  const handleDropFiles = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFiles(false);
    if (!isOwner) return;
    const files = Array.from(e.dataTransfer.files || []);
    await processEventImageFiles(files, false);
  };

  const handleRemoveVisual = async (entry: VisualEntry, entryIdx: number) => {
    if (!isOwner || !project) return;
    if (entry.kind === 'cover') {
      if (entry.media && onDeleteGalleryImage) {
        await onDeleteGalleryImage(
          project.id,
          entry.media.id,
          Math.max(0, galleryItems.length - 1)
        );
      }
      await onUpdateProject({ ...project, imageUrl: '' });
    } else if (entry.kind === 'legacy') {
      await onUpdateProject({
        ...project,
        additionalImages: project.additionalImages.filter((_, i) => i !== entry.index),
      });
    } else if (entry.kind === 'gallery' && onDeleteGalleryImage) {
      await onDeleteGalleryImage(
        project.id,
        entry.media.id,
        Math.max(0, galleryItems.length - 1)
      );
    }
    if (safeVisualIndex >= entryIdx && safeVisualIndex > 0) {
      setActiveVisualIndex((prev) => Math.max(0, prev - 1));
    }
  };

  const trimmedTitle = project?.title?.trim() || '';
  const trimmedYear = project?.year?.trim() || '';
  const trimmedDescription = project?.description?.trim() || '';

  return (
    <AnimatePresence>
      {project && (
        <motion.div
          key="project-preview-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          role="dialog"
          aria-modal="true"
          aria-label={trimmedTitle || `Project ${project.slotNumber}`}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/68 dark:bg-black/80 p-4 sm:p-8 backdrop-blur-md"
          onClick={onClose}
        >
          {isOwner && isEditing ? (
            /* Owner Edit Mode: Full Editing Card */
            <motion.div
              key={`edit-${project.id}`}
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
              className="relative flex max-h-[92vh] w-full max-w-[1080px] flex-col overflow-hidden rounded-2xl border border-[var(--border-ink)] bg-[var(--bg-page)] shadow-2xl will-change-transform"
            >
              {/* Edit Header */}
              <div className="flex items-center justify-between gap-4 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3.5 sm:px-6">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-[var(--ink-primary)] hover:text-[#DC2626] whitespace-nowrap"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Back to Preview</span>
                </button>

                <div className="flex items-center gap-2 sm:gap-3">
                  {onDeleteProject && (
                    <button
                      type="button"
                      onClick={() => void onDeleteProject(project.id)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-bold text-[var(--ink-secondary)] hover:border-[#DC2626] hover:bg-[#DC2626] hover:text-white whitespace-nowrap"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleSaveDetails()}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[var(--ink-primary)] px-4 py-1.5 text-xs font-bold text-[var(--bg-surface)] hover:bg-[#DC2626] hover:text-white whitespace-nowrap"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Save Changes</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close project view"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-primary)] hover:border-[#DC2626] hover:text-[#DC2626]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Edit Body */}
              <div className="overflow-y-auto p-5 sm:p-8">
                <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                  {/* Cover & Media Controls */}
                  <div className="lg:col-span-6 flex flex-col items-center">
                    <div className="relative mx-auto flex aspect-[4/5] w-full max-w-[440px] flex-col items-center justify-center overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-modal-media)] p-2">
                      {activeVisual ? (
                        <img
                          src={activeVisual.src}
                          alt={`${project.title} — ${activeVisual.label}`}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <div className="flex flex-col items-center justify-center gap-3 p-6 text-center">
                          <div className="flex h-14 w-14 items-center justify-center rounded-full border border-dashed border-[var(--border-subtle)] text-[var(--ink-primary)]">
                            <ImagePlus className="h-6 w-6" aria-hidden="true" />
                          </div>
                          <p className="text-base font-extrabold text-[var(--ink-primary)]">
                            4:5 Poster Frame ({project.slotNumber})
                          </p>
                          <p className="max-w-xs text-xs leading-relaxed text-[var(--ink-secondary)]">
                            Upload your 4:5 cover poster and multiple event or program images together.
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="mt-3 flex w-full max-w-[440px] flex-wrap items-center justify-between gap-2.5">
                      <label
                        className={`inline-flex items-center gap-2 rounded-full border border-[var(--border-ink)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-bold text-[var(--ink-primary)] transition-colors ${
                          uploading
                            ? 'cursor-wait opacity-60'
                            : 'cursor-pointer hover:border-[#DC2626] hover:bg-[#DC2626] hover:text-white'
                        }`}
                      >
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {uploading
                            ? 'Uploading...'
                            : project.imageUrl
                              ? 'Replace Cover'
                              : 'Upload Posters'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple={!project.imageUrl}
                          disabled={uploading}
                          onChange={(e) => void handleMainImageUpload(e)}
                          className="sr-only"
                        />
                      </label>

                      <label
                        className={`inline-flex items-center gap-1.5 rounded-full bg-[var(--ink-primary)] px-4 py-2 text-xs font-bold text-[var(--bg-surface)] transition-colors ${
                          uploading
                            ? 'cursor-wait opacity-60'
                            : 'cursor-pointer hover:bg-[#DC2626] hover:text-white'
                        }`}
                      >
                        <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{uploading ? 'Processing...' : 'Add Multiple Images'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          disabled={uploading}
                          onChange={(e) => void handleAdditionalImageUpload(e)}
                          className="sr-only"
                        />
                      </label>
                    </div>

                    {uploadError && (
                      <p className="mt-2 w-full max-w-[440px] rounded-lg border border-[#DC2626]/30 bg-[#DC2626]/10 px-3 py-2 text-xs font-semibold text-[#DC2626]">
                        {uploadError}
                      </p>
                    )}
                  </div>

                  {/* Form Fields + Gallery Strip */}
                  <div className="lg:col-span-6 flex flex-col justify-between">
                    <div className="flex flex-col gap-4">
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                          Collection / Work Title
                        </label>
                        <input
                          type="text"
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          placeholder={`Project ${project.slotNumber}`}
                          className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm font-bold text-[var(--ink-primary)] focus:border-[var(--border-ink)] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                          Category
                        </label>
                        <select
                          value={category}
                          onChange={(e) => setCategory(e.target.value as ProjectCategory)}
                          className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm font-semibold text-[var(--ink-primary)] focus:border-[var(--border-ink)] focus:outline-none"
                        >
                          {PROJECT_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                          Year (Optional)
                        </label>
                        <input
                          type="text"
                          value={year}
                          onChange={(e) => setYear(e.target.value)}
                          placeholder="e.g. 2026"
                          className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm font-semibold text-[var(--ink-primary)] focus:border-[var(--border-ink)] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                          Short Description
                        </label>
                        <textarea
                          rows={4}
                          value={description}
                          onChange={(e) => setDescription(e.target.value)}
                          placeholder="Add your event, program, or design brief..."
                          className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--ink-primary)] focus:border-[var(--border-ink)] focus:outline-none"
                        />
                      </div>

                      {(onMoveToCollection || onCreateCollectionFromWork) &&
                        project.imageUrl &&
                        !isCollectionProject(project, allVisuals.length) && (
                          <div>
                            <label
                              htmlFor="detail-move-collection"
                              className="block text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]"
                            >
                              Save to Collection
                            </label>
                            <select
                              id="detail-move-collection"
                              defaultValue=""
                              disabled={movingCollection}
                              onChange={async (e) => {
                                const targetId = e.target.value;
                                if (!targetId) return;
                                if (targetId === '__new__') {
                                  e.target.value = '';
                                  onCreateCollectionFromWork?.(project);
                                  return;
                                }
                                if (!onMoveToCollection) return;
                                setMovingCollection(true);
                                try {
                                  await onMoveToCollection(project, targetId);
                                } catch (err) {
                                  setUploadError(
                                    err instanceof Error
                                      ? err.message
                                      : 'Could not move work to collection.'
                                  );
                                } finally {
                                  setMovingCollection(false);
                                }
                              }}
                              className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm font-semibold text-[var(--ink-primary)] focus:border-[var(--border-ink)] focus:outline-none disabled:opacity-60"
                            >
                              <option value="">Stay separately (Standalone)</option>
                              {onCreateCollectionFromWork && (
                                <option value="__new__">+ Create new collection with this work</option>
                              )}
                              {onMoveToCollection &&
                                collections
                                  .filter((c) => c.id !== project.id)
                                  .map((c) => (
                                    <option key={c.id} value={c.id}>
                                      Move to {c.title}
                                    </option>
                                  ))}
                            </select>
                          </div>
                        )}
                    </div>

                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDraggingFiles(true);
                      }}
                      onDragLeave={() => setIsDraggingFiles(false)}
                      onDrop={(e) => void handleDropFiles(e)}
                      className={`mt-7 rounded-xl border p-4 transition-colors ${
                        isDraggingFiles
                          ? 'border-[#DC2626] bg-[#DC2626]/5'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-surface-soft)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-primary)]">
                          Gallery ({allVisuals.length})
                        </h4>
                        <label
                          className={`inline-flex items-center gap-1.5 text-xs font-bold text-[var(--ink-primary)] underline underline-offset-4 ${
                            uploading
                              ? 'cursor-wait opacity-60'
                              : 'cursor-pointer hover:text-[#DC2626]'
                          }`}
                        >
                          <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Add images</span>
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            disabled={uploading}
                            onChange={(e) => void handleAdditionalImageUpload(e)}
                            className="sr-only"
                          />
                        </label>
                      </div>

                      {allVisuals.length > 0 ? (
                        <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-3">
                          {allVisuals.map((entry, idx) => {
                            const isSelected = idx === safeVisualIndex;
                            const canEditCaption = entry.kind !== 'legacy';
                            const draftValue =
                              entry.key in captionDrafts
                                ? captionDrafts[entry.key]
                                : entry.caption;
                            return (
                              <div key={entry.key} className="flex flex-col gap-1.5">
                                <div
                                  className={`group relative aspect-[4/5] overflow-hidden rounded-lg border bg-[var(--bg-surface)] transition-all ${
                                    isSelected
                                      ? 'border-[2px] border-[#DC2626] shadow-sm'
                                      : 'border-[var(--border-subtle)] hover:border-[var(--border-ink)]'
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => setActiveVisualIndex(idx)}
                                    className="h-full w-full p-1"
                                    aria-label={`View ${entry.label}`}
                                  >
                                    <img
                                      src={entry.src}
                                      alt={`${project.title} ${entry.label}`}
                                      referrerPolicy="no-referrer"
                                      className="h-full w-full object-contain"
                                    />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleRemoveVisual(entry, idx)}
                                    aria-label={`Remove ${entry.label}`}
                                    className="absolute right-1 top-1 rounded-full bg-[var(--bg-surface)] p-1 text-[var(--ink-primary)] opacity-0 shadow-xs transition-opacity group-hover:opacity-100 hover:text-[#DC2626]"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                  {entry.kind === 'cover' ? (
                                    <span className="pointer-events-none absolute left-1 top-1 inline-flex items-center gap-0.5 rounded bg-[#DC2626] px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-white">
                                      <Star className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                                      Cover
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        void onUpdateProject({
                                          ...project,
                                          imageUrl: entry.src,
                                        });
                                        setActiveVisualIndex(0);
                                      }}
                                      title="Feature first in collection"
                                      aria-label={`Set ${entry.label} as featured`}
                                      className="absolute left-1 top-1 inline-flex items-center gap-0.5 rounded bg-black/68 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white opacity-0 transition-opacity group-hover:opacity-100 hover:bg-[#DC2626]"
                                    >
                                      <Star className="h-2.5 w-2.5" aria-hidden="true" />
                                      Set Cover
                                    </button>
                                  )}
                                </div>
                                {canEditCaption && (
                                  <input
                                    type="text"
                                    value={draftValue}
                                    onChange={(e) =>
                                      setCaptionDrafts((prev) => ({
                                        ...prev,
                                        [entry.key]: e.target.value,
                                      }))
                                    }
                                    placeholder={`Poster ${idx + 1} name`}
                                    aria-label={`Poster ${idx + 1} sub heading`}
                                    className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-semibold text-[var(--ink-primary)] focus:border-[#DC2626] focus:outline-none"
                                  />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="mt-2 text-xs text-[var(--ink-secondary)]">
                          Select or drag &amp; drop multiple posters or photos for this project.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          ) : (
            /* Clean Boxless Floating Preview Mode */
            <>
              {/* Minimal Floating Top-Right Actions */}
              <div
                onClick={(e) => e.stopPropagation()}
                className="fixed right-4 top-4 sm:right-7 sm:top-6 z-[70] flex items-center gap-2.5"
              >
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => setIsEditing(true)}
                    className="inline-flex h-10 items-center gap-1.5 rounded-full bg-white/14 px-4 text-xs font-bold tracking-wide text-white backdrop-blur-md transition-colors duration-200 hover:bg-[#DC2626]"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close project preview"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/14 text-white backdrop-blur-md transition-colors duration-200 hover:bg-[#DC2626]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Subtle Project Navigation Arrows (only when multiple filtered projects exist) */}
              {canStepProjects && (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onPrev();
                    }}
                    aria-label="Previous project"
                    className="hidden md:inline-flex fixed left-5 top-1/2 -translate-y-1/2 z-[68] h-11 w-11 items-center justify-center rounded-full bg-white/12 text-white backdrop-blur-md transition-all duration-200 hover:scale-105 hover:bg-[#DC2626]"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onNext();
                    }}
                    aria-label="Next project"
                    className="hidden md:inline-flex fixed right-5 top-1/2 -translate-y-1/2 z-[68] h-11 w-11 items-center justify-center rounded-full bg-white/12 text-white backdrop-blur-md transition-all duration-200 hover:scale-105 hover:bg-[#DC2626]"
                  >
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </>
              )}

              {/* Floating Poster + Provided Details Only (Zero Outer Container Box) */}
              <motion.div
                key={`preview-${project.id}`}
                initial={{ opacity: 0, y: 16, scale: 0.97 }}
                animate={{
                  opacity: 1,
                  y: 0,
                  scale: 1,
                  transition: { duration: 0.32, ease: [0.22, 1, 0.36, 1] },
                }}
                exit={{
                  opacity: 0,
                  y: 10,
                  scale: 0.975,
                  transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] },
                }}
                onClick={(e) => e.stopPropagation()}
                className="no-scrollbar relative flex max-h-[92vh] w-full max-w-[1040px] flex-col items-center justify-center gap-7 overflow-y-auto px-2 py-4 sm:px-6 sm:py-6 lg:flex-row lg:items-center lg:gap-12 will-change-transform"
              >
                {/* Floating Poster / Project Visual (rendered only if artwork exists) */}
                {activeVisual && (
                  <div className="relative flex max-w-full flex-col items-center">
                    <div
                      onTouchStart={(e) => {
                        swipeStartXRef.current = e.touches[0]?.clientX ?? null;
                      }}
                      onTouchEnd={(e) => {
                        if (swipeStartXRef.current === null) return;
                        const endX = e.changedTouches[0]?.clientX;
                        const startX = swipeStartXRef.current;
                        swipeStartXRef.current = null;
                        if (typeof endX !== 'number') return;
                        const dx = endX - startX;
                        if (Math.abs(dx) < 42) return;
                        if (dx < 0) {
                          if (allVisuals.length > 1) {
                            setActiveVisualIndex((safeVisualIndex + 1) % allVisuals.length);
                          } else if (canStepProjects) {
                            onNext();
                          }
                        } else if (allVisuals.length > 1) {
                          setActiveVisualIndex(
                            (safeVisualIndex - 1 + allVisuals.length) % allVisuals.length
                          );
                        } else if (canStepProjects) {
                          onPrev();
                        }
                      }}
                      className="relative flex items-center justify-center touch-pan-y"
                    >
                      <AnimatePresence mode="wait" initial={false}>
                        <motion.img
                          key={activeVisual.key}
                          src={activeVisual.src}
                          alt={`${trimmedTitle || `Project ${project.slotNumber}`} — ${activeVisual.label}`}
                          referrerPolicy="no-referrer"
                          loading="eager"
                          decoding="async"
                          initial={{ opacity: 0, scale: 0.985 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.985 }}
                          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                          className={`${
                            allVisuals.length > 1
                              ? 'max-h-[56vh] sm:max-h-[68vh]'
                              : 'max-h-[66vh] sm:max-h-[78vh]'
                          } w-auto max-w-full rounded-xl object-contain shadow-[0_24px_64px_rgba(0,0,0,0.52)] select-none will-change-transform`}
                        />
                      </AnimatePresence>

                      {allVisuals.length > 1 && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setActiveVisualIndex(
                                (safeVisualIndex - 1 + allVisuals.length) % allVisuals.length
                              )
                            }
                            aria-label="Previous visual"
                            className="absolute left-2.5 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md transition-colors duration-200 hover:bg-[#DC2626]"
                          >
                            <ChevronLeft className="h-4 w-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setActiveVisualIndex((safeVisualIndex + 1) % allVisuals.length)
                            }
                            aria-label="Next visual"
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md transition-colors duration-200 hover:bg-[#DC2626]"
                          >
                            <ChevronRight className="h-4 w-4" />
                          </button>

                          <span className="absolute bottom-2.5 right-2.5 rounded-full bg-black/55 px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-white backdrop-blur-md">
                            {safeVisualIndex + 1} / {allVisuals.length}
                          </span>
                        </>
                      )}
                    </div>

                    {/* Floating Multi-Visual Thumbnails (only when >1 visuals exist) */}
                    {allVisuals.length > 1 && (
                      <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                        {allVisuals.map((entry, idx) => {
                          const isSelected = idx === safeVisualIndex;
                          return (
                            <button
                              key={entry.key}
                              type="button"
                              onClick={() => setActiveVisualIndex(idx)}
                              aria-label={`View ${entry.label}`}
                              className={`h-14 w-11 overflow-hidden rounded-lg transition-all duration-200 ${
                                isSelected
                                  ? 'ring-2 ring-[#DC2626] scale-105 opacity-100 shadow-lg'
                                  : 'opacity-55 hover:opacity-95'
                              }`}
                            >
                              <img
                                src={entry.src}
                                alt={`${trimmedTitle || 'Project'} ${entry.label}`}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Floating Project Details (Only given fields — zero boilerplate boxes) */}
                <div
                  className={`flex flex-col ${
                    activeVisual
                      ? 'w-full max-w-[420px] items-center text-center lg:items-start lg:text-left'
                      : 'w-full max-w-[540px] items-center text-center'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.2em] text-white/75 lg:justify-start">
                    <span>{project.category}</span>
                    {trimmedYear && (
                      <>
                        <span aria-hidden="true" className="text-[#FF5A5A]">
                          ·
                        </span>
                        <span className="tabular-nums">{trimmedYear}</span>
                      </>
                    )}
                    {allVisuals.length > 1 && (
                      <>
                        <span aria-hidden="true" className="text-[#FF5A5A]">
                          ·
                        </span>
                        <span className="tabular-nums">
                          {safeVisualIndex + 1} / {allVisuals.length}
                        </span>
                      </>
                    )}
                  </div>

                  {trimmedTitle && (
                    <h3 className="mt-2.5 text-2xl sm:text-4xl font-black tracking-tight text-white leading-[1.06] drop-shadow-sm">
                      {trimmedTitle}
                    </h3>
                  )}

                  {/* Poster Sub Heading (saved filename or owner-edited name) + Owner quick rename */}
                  {activeVisual && (() => {
                    const rawCaption = activeVisual.caption.trim();
                    const showSubHeading =
                      rawCaption &&
                      rawCaption.toLowerCase() !== trimmedTitle.toLowerCase();
                    const canRenameInline =
                      isOwner &&
                      activeVisual.kind !== 'legacy' &&
                      (Boolean(onUpdateGalleryCaption) || Boolean(onSaveCoverCaption));

                    if (inlineRenameOpen && canRenameInline) {
                      return (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void handleSaveInlineRename();
                          }}
                          className="mt-2.5 flex w-full max-w-[340px] items-center gap-1.5"
                        >
                          <input
                            type="text"
                            autoFocus
                            value={inlineRenameValue}
                            onChange={(e) => setInlineRenameValue(e.target.value)}
                            placeholder="Poster name"
                            aria-label="Rename poster"
                            className="min-w-0 flex-1 rounded-md border border-white/30 bg-white/14 px-2.5 py-1.5 text-xs sm:text-sm font-semibold text-white placeholder:text-white/50 focus:border-[#DC2626] focus:outline-none backdrop-blur-md"
                          />
                          <button
                            type="submit"
                            disabled={savingInlineRename}
                            aria-label="Save poster name"
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#DC2626] text-white transition-opacity hover:opacity-90 disabled:opacity-60"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setInlineRenameOpen(false)}
                            aria-label="Cancel rename"
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-white/14 text-white transition-colors hover:bg-white/25"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </form>
                      );
                    }

                    if (!showSubHeading && !canRenameInline) return null;

                    return (
                      <div className="mt-2 flex items-center justify-center gap-2 lg:justify-start">
                        {showSubHeading && (
                          <p className="text-base sm:text-lg font-bold tracking-tight text-white/88 leading-snug">
                            {rawCaption}
                          </p>
                        )}
                        {canRenameInline && (
                          <button
                            type="button"
                            onClick={() => {
                              setInlineRenameValue(rawCaption);
                              setInlineRenameOpen(true);
                            }}
                            aria-label={showSubHeading ? 'Rename poster' : 'Add poster name'}
                            title={showSubHeading ? 'Rename poster' : 'Add poster name'}
                            className="inline-flex items-center gap-1 rounded-md bg-white/12 px-2 py-1 text-[11px] font-bold text-white/85 backdrop-blur-md transition-colors hover:bg-[#DC2626] hover:text-white"
                          >
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                            {!showSubHeading && <span>Name poster</span>}
                          </button>
                        )}
                      </div>
                    );
                  })()}

                  {trimmedDescription && (
                    <p className="mt-4 text-sm sm:text-base leading-relaxed text-white/85 whitespace-pre-line">
                      {trimmedDescription}
                    </p>
                  )}

                  {/* Owner quick actions directly in floating preview if logged in as owner */}
                  {isOwner && (
                    <div className="mt-6 flex flex-wrap items-center gap-2.5">
                      {activeVisual && activeVisual.kind !== 'cover' && allVisuals.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            void onUpdateProject({
                              ...project,
                              imageUrl: activeVisual.src,
                            });
                            setActiveVisualIndex(0);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#DC2626] px-4 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90"
                        >
                          <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                          <span>Set as Cover</span>
                        </button>
                      )}

                      <label
                        className={`inline-flex items-center gap-2 rounded-full bg-white/14 px-4 py-2 text-xs font-bold text-white backdrop-blur-md transition-colors ${
                          uploading
                            ? 'cursor-wait opacity-60'
                            : 'cursor-pointer hover:bg-[#DC2626]'
                        }`}
                      >
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {uploading
                            ? 'Uploading...'
                            : project.imageUrl
                              ? 'Replace Cover'
                              : 'Upload Poster'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple={!project.imageUrl}
                          disabled={uploading}
                          onChange={(e) => void handleMainImageUpload(e)}
                          className="sr-only"
                        />
                      </label>

                      <label
                        className={`inline-flex items-center gap-1.5 rounded-full bg-white/14 px-4 py-2 text-xs font-bold text-white backdrop-blur-md transition-colors ${
                          uploading
                            ? 'cursor-wait opacity-60'
                            : 'cursor-pointer hover:bg-[#DC2626]'
                        }`}
                      >
                        <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{uploading ? 'Processing...' : 'Add Visuals'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          disabled={uploading}
                          onChange={(e) => void handleAdditionalImageUpload(e)}
                          className="sr-only"
                        />
                      </label>
                    </div>
                  )}

                  {uploadError && (
                    <p className="mt-3 rounded-lg bg-[#DC2626]/20 px-3 py-2 text-xs font-semibold text-[#FCA5A5]">
                      {uploadError}
                    </p>
                  )}

                  {/* Compact Mobile Project Stepper */}
                  {canStepProjects && (
                    <div className="mt-6 flex items-center gap-3 md:hidden">
                      <button
                        type="button"
                        onClick={onPrev}
                        aria-label="Previous project"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/14 text-white backdrop-blur-md transition-colors hover:bg-[#DC2626]"
                      >
                        <ArrowLeft className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={onNext}
                        aria-label="Next project"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/14 text-white backdrop-blur-md transition-colors hover:bg-[#DC2626]"
                      >
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              </motion.div>
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
