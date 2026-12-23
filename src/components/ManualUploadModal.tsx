import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Upload,
  ImagePlus,
  Trash2,
  AlertCircle,
  Check,
  FolderPlus,
  LayoutGrid,
  Plus,
  Square,
} from 'lucide-react';
import { PROJECT_CATEGORIES, ProjectCategory } from '../data/portfolioData';
import { CollectionOption } from '../utils/collections';
import { stripFileExtension } from '../utils/fileName';

export type CollectionTarget =
  | { kind: 'standalone' }
  | { kind: 'existing'; collectionId: string }
  | {
      kind: 'new';
      title: string;
      category: ProjectCategory;
      year: string;
      description: string;
    };

export interface UploadWorkItemInput {
  file: File;
  title: string;
  category: ProjectCategory;
  /**
   * Optional per-image destination override:
   * - undefined: use top-level target
   * - 'standalone': keep this image separate
   * - existing collectionId string: save into that existing collection
   */
  destinationOverride?: 'standalone' | string;
}

export interface ManualUploadPayload {
  target: CollectionTarget;
  year: string;
  items: UploadWorkItemInput[];
}

interface ManualUploadItemDraft {
  localId: string;
  file: File;
  previewUrl: string;
  title: string;
  category: ProjectCategory;
  destinationOverride: string; // '' = use default, 'standalone' = separate, else collectionId
}

interface ManualUploadModalProps {
  isOpen: boolean;
  collections: CollectionOption[];
  initialCollectionId?: string | null;
  onClose: () => void;
  onUpload: (
    payload: ManualUploadPayload,
    onProgress: (label: string, completed: number, total: number) => void
  ) => Promise<void>;
}

const IMAGE_EXT_REGEX = /\.(png|jpe?g|webp|gif|bmp|avif|svg)$/i;

function isSupportedImage(file: File): boolean {
  if (file.name.startsWith('.')) return false;
  if (file.type && file.type.startsWith('image/')) return true;
  return IMAGE_EXT_REGEX.test(file.name);
}

type DestinationMode = 'standalone' | 'existing' | 'new';

export function ManualUploadModal({
  isOpen,
  collections,
  initialCollectionId = null,
  onClose,
  onUpload,
}: ManualUploadModalProps) {
  const [destinationMode, setDestinationMode] = useState<DestinationMode>('standalone');
  const [selectedCollectionId, setSelectedCollectionId] = useState<string>('');
  const [newCollectionName, setNewCollectionName] = useState('');
  const [newCollectionCategory, setNewCollectionCategory] =
    useState<ProjectCategory>('POSTERS DESIGNS');
  const [newCollectionDescription, setNewCollectionDescription] = useState('');
  const [defaultCategory, setDefaultCategory] = useState<ProjectCategory>('POSTERS DESIGNS');
  const [year, setYear] = useState('');

  const [items, setItems] = useState<ManualUploadItemDraft[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ label: string; completed: number; total: number }>({
    label: '',
    completed: 0,
    total: 0,
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const itemsRef = useRef<ManualUploadItemDraft[]>(items);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const selectedCollection = useMemo(
    () => collections.find((c) => c.id === selectedCollectionId) || null,
    [collections, selectedCollectionId]
  );

  const revokeAllPreviews = useCallback((list: ManualUploadItemDraft[]) => {
    list.forEach((item) => {
      try {
        URL.revokeObjectURL(item.previewUrl);
      } catch {
        // Ignore revoke errors
      }
    });
  }, []);

  const resetForm = useCallback(() => {
    revokeAllPreviews(itemsRef.current);
    setItems([]);
    setDestinationMode('standalone');
    setSelectedCollectionId('');
    setNewCollectionName('');
    setNewCollectionDescription('');
    setYear('');
    setErrorMessage(null);
    setIsDragOver(false);
    setProgress({ label: '', completed: 0, total: 0 });
  }, [revokeAllPreviews]);

  useEffect(() => {
    if (!isOpen) {
      resetForm();
      return;
    }
    if (initialCollectionId) {
      const targetCol = collections.find((c) => c.id === initialCollectionId);
      if (targetCol) {
        setDestinationMode('existing');
        setSelectedCollectionId(targetCol.id);
        setDefaultCategory(targetCol.category);
      }
    }
  }, [isOpen, initialCollectionId, collections, resetForm]);

  useEffect(() => {
    return () => {
      revokeAllPreviews(itemsRef.current);
    };
  }, [revokeAllPreviews]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, submitting, onClose]);

  const appendFiles = useCallback(
    (fileList: FileList | File[]) => {
      const valid = Array.from(fileList).filter(isSupportedImage);
      if (valid.length === 0) {
        setErrorMessage('Please select image files (PNG, JPG, WebP, GIF, SVG, or AVIF).');
        return;
      }

      setErrorMessage(null);
      const effectiveCategory =
        destinationMode === 'new'
          ? newCollectionCategory
          : destinationMode === 'existing' && selectedCollection
            ? selectedCollection.category
            : defaultCategory;

      const added: ManualUploadItemDraft[] = valid.map((file, idx) => ({
        localId: `${Date.now().toString(36)}_${idx}_${Math.random().toString(36).slice(2, 7)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        title: stripFileExtension(file.name),
        category: effectiveCategory,
        destinationOverride: '',
      }));

      setItems((prev) => [...prev, ...added]);
    },
    [destinationMode, newCollectionCategory, selectedCollection, defaultCategory]
  );

  const handleRemoveItem = (localId: string) => {
    const current = itemsRef.current;
    const target = current.find((i) => i.localId === localId);
    if (target) {
      try {
        URL.revokeObjectURL(target.previewUrl);
      } catch {
        // Ignore revoke errors
      }
    }
    setItems(current.filter((i) => i.localId !== localId));
  };

  const handleTitleChange = (localId: string, nextTitle: string) => {
    setItems((prev) =>
      prev.map((item) => (item.localId === localId ? { ...item, title: nextTitle } : item))
    );
  };

  const handleItemCategoryChange = (localId: string, nextCategory: ProjectCategory) => {
    setItems((prev) =>
      prev.map((item) =>
        item.localId === localId ? { ...item, category: nextCategory } : item
      )
    );
  };

  const handleItemDestinationChange = (localId: string, nextDest: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.localId === localId ? { ...item, destinationOverride: nextDest } : item
      )
    );
  };

  const handleDefaultCategoryChange = (nextCategory: ProjectCategory) => {
    setDefaultCategory(nextCategory);
    setItems((prev) => prev.map((item) => ({ ...item, category: nextCategory })));
  };

  const handlePickExistingCollection = (col: CollectionOption) => {
    setDestinationMode('existing');
    setSelectedCollectionId(col.id);
    setDefaultCategory(col.category);
    setErrorMessage(null);
  };

  const destinationSummary = useMemo(() => {
    if (destinationMode === 'new') {
      return newCollectionName.trim()
        ? `New collection "${newCollectionName.trim()}"`
        : 'New collection';
    }
    if (destinationMode === 'existing' && selectedCollection) {
      return selectedCollection.title;
    }
    return 'Standalone works';
  }, [destinationMode, newCollectionName, selectedCollection]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (items.length === 0) {
      setErrorMessage('Add at least one image before uploading.');
      return;
    }

    if (destinationMode === 'existing' && !selectedCollectionId) {
      setErrorMessage('Select a collection board or choose Stay separately.');
      return;
    }

    if (destinationMode === 'new' && !newCollectionName.trim()) {
      setErrorMessage('Enter a name for your new collection.');
      return;
    }

    const target: CollectionTarget =
      destinationMode === 'new'
        ? {
            kind: 'new',
            title: newCollectionName.trim(),
            category: newCollectionCategory,
            year: year.trim(),
            description: newCollectionDescription.trim(),
          }
        : destinationMode === 'existing'
          ? { kind: 'existing', collectionId: selectedCollectionId }
          : { kind: 'standalone' };

    setErrorMessage(null);
    setSubmitting(true);

    try {
      await onUpload(
        {
          target,
          year: year.trim(),
          items: items.map((item) => ({
            file: item.file,
            title: item.title.trim() || stripFileExtension(item.file.name) || 'Untitled Work',
            category: item.category,
            destinationOverride: item.destinationOverride || undefined,
          })),
        },
        (label, completed, total) => setProgress({ label, completed, total })
      );
      onClose();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Upload failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const pct =
    progress.total > 0 ? Math.round((progress.completed / progress.total) * 100) : 0;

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
          aria-label="Upload creative work"
          className="fixed inset-0 z-[65] flex items-center justify-center bg-black/62 dark:bg-black/76 p-3 sm:p-5 backdrop-blur-md"
          onClick={() => {
            if (!submitting) onClose();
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
                  <Upload className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-base sm:text-lg font-black tracking-tight text-[var(--ink-primary)]">
                    Upload Work
                  </h3>
                  <p className="text-[11px] font-medium text-[var(--ink-secondary)]">
                    Save to a collection board or post separately — every image appears on the site
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                aria-label="Close upload modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-primary)] transition-colors hover:border-[#DC2626] hover:text-[#DC2626] disabled:opacity-40"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Form Body */}
            <form onSubmit={(e) => void handleSubmit(e)} className="flex min-h-0 flex-1 flex-col">
              <div className="flex-1 overflow-y-auto p-5 sm:p-6 flex flex-col gap-5">
                {/* Save to Collection Board Picker (Pinterest-style) */}
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-primary)]">
                      Save to Collection
                    </span>
                    <span className="text-[11px] font-medium text-[var(--ink-muted)]">
                      {destinationSummary}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 max-h-[210px] overflow-y-auto pr-0.5">
                    {/* Option 1: Stay separately */}
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => {
                        setDestinationMode('standalone');
                        setSelectedCollectionId('');
                        setErrorMessage(null);
                      }}
                      className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition-colors ${
                        destinationMode === 'standalone'
                          ? 'border-[#DC2626] bg-[#DC2626]/8'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-ink)]'
                      }`}
                    >
                      <span
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-dashed ${
                          destinationMode === 'standalone'
                            ? 'border-[#DC2626] text-[#DC2626] bg-[var(--bg-surface)]'
                            : 'border-[var(--border-subtle)] text-[var(--ink-secondary)] bg-[var(--bg-surface-soft)]'
                        }`}
                      >
                        <Square className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-extrabold text-[var(--ink-primary)] truncate">
                          Stay separately
                        </span>
                        <span className="block text-[10.5px] text-[var(--ink-secondary)] truncate">
                          No collection
                        </span>
                      </span>
                    </button>

                    {/* Option 2: Create new collection */}
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => {
                        setDestinationMode('new');
                        setSelectedCollectionId('');
                        setNewCollectionCategory(defaultCategory);
                        setErrorMessage(null);
                      }}
                      className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition-colors ${
                        destinationMode === 'new'
                          ? 'border-[#DC2626] bg-[#DC2626]/8'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-ink)]'
                      }`}
                    >
                      <span
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${
                          destinationMode === 'new'
                            ? 'bg-[#DC2626] text-white'
                            : 'bg-[var(--ink-primary)] text-[var(--bg-surface)]'
                        }`}
                      >
                        <FolderPlus className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-extrabold text-[var(--ink-primary)] truncate">
                          New collection
                        </span>
                        <span className="block text-[10.5px] text-[var(--ink-secondary)] truncate">
                          Create board
                        </span>
                      </span>
                    </button>

                    {/* Existing Collections */}
                    {collections.map((col) => {
                      const isSelected =
                        destinationMode === 'existing' && selectedCollectionId === col.id;
                      return (
                        <button
                          key={col.id}
                          type="button"
                          disabled={submitting}
                          onClick={() => handlePickExistingCollection(col)}
                          className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition-colors ${
                            isSelected
                              ? 'border-[#DC2626] bg-[#DC2626]/8'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-ink)]'
                          }`}
                        >
                          <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-[var(--bg-grid-media)]">
                            {col.coverUrl ? (
                              <img
                                src={col.coverUrl}
                                alt={col.title}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <span className="flex h-full w-full items-center justify-center text-[var(--ink-muted)]">
                                <LayoutGrid className="h-4 w-4" aria-hidden="true" />
                              </span>
                            )}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-xs font-extrabold text-[var(--ink-primary)] truncate">
                              {col.title}
                            </span>
                            <span className="block text-[10.5px] text-[var(--ink-secondary)] tabular-nums truncate">
                              {col.itemCount} {col.itemCount === 1 ? 'image' : 'images'}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* New Collection Fields */}
                  {destinationMode === 'new' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
                      <div className="sm:col-span-2">
                        <label
                          htmlFor="new-collection-name"
                          className="block text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-primary)]"
                        >
                          Collection Name *
                        </label>
                        <input
                          id="new-collection-name"
                          type="text"
                          value={newCollectionName}
                          onChange={(e) => setNewCollectionName(e.target.value)}
                          maxLength={160}
                          disabled={submitting}
                          placeholder="e.g., College Arts Fest 2025 or Typography Series"
                          className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm font-semibold text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[#DC2626] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="new-collection-category"
                          className="block text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-primary)]"
                        >
                          Category
                        </label>
                        <select
                          id="new-collection-category"
                          value={newCollectionCategory}
                          onChange={(e) => {
                            const nextCat = e.target.value as ProjectCategory;
                            setNewCollectionCategory(nextCat);
                            setDefaultCategory(nextCat);
                          }}
                          disabled={submitting}
                          className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-bold text-[var(--ink-primary)] focus:border-[#DC2626] focus:outline-none"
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
                          htmlFor="new-collection-year"
                          className="block text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-primary)]"
                        >
                          Year (Optional)
                        </label>
                        <input
                          id="new-collection-year"
                          type="text"
                          value={year}
                          onChange={(e) => setYear(e.target.value)}
                          maxLength={24}
                          disabled={submitting}
                          placeholder="e.g., 2025"
                          className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm font-semibold text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[#DC2626] focus:outline-none"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label
                          htmlFor="new-collection-desc"
                          className="block text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-primary)]"
                        >
                          Notes (Optional)
                        </label>
                        <textarea
                          id="new-collection-desc"
                          value={newCollectionDescription}
                          onChange={(e) => setNewCollectionDescription(e.target.value)}
                          maxLength={4000}
                          rows={2}
                          disabled={submitting}
                          placeholder="Short description for this collection..."
                          className="mt-1.5 w-full resize-none rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-medium text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[#DC2626] focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {/* Default category & year when standalone */}
                  {destinationMode === 'standalone' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="upload-default-category"
                          className="block text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-primary)]"
                        >
                          Default Category
                        </label>
                        <select
                          id="upload-default-category"
                          value={defaultCategory}
                          onChange={(e) =>
                            handleDefaultCategoryChange(e.target.value as ProjectCategory)
                          }
                          disabled={submitting}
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
                          htmlFor="upload-default-year"
                          className="block text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-primary)]"
                        >
                          Year (Optional)
                        </label>
                        <input
                          id="upload-default-year"
                          type="text"
                          value={year}
                          onChange={(e) => setYear(e.target.value)}
                          maxLength={24}
                          disabled={submitting}
                          placeholder="e.g., 2025"
                          className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm font-semibold text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[#DC2626] focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Hidden File Input */}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files.length > 0) {
                      appendFiles(e.target.files);
                    }
                    e.target.value = '';
                  }}
                />

                {/* Dropzone */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (!submitting) setIsDragOver(true);
                  }}
                  onDragLeave={() => setIsDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragOver(false);
                    if (!submitting && e.dataTransfer.files.length > 0) {
                      appendFiles(e.dataTransfer.files);
                    }
                  }}
                  onClick={() => {
                    if (!submitting) fileInputRef.current?.click();
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && !submitting) {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  className={`flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-5 py-6 text-center transition-colors cursor-pointer ${
                    isDragOver
                      ? 'border-[#DC2626] bg-[#DC2626]/8'
                      : 'border-[var(--border-ink)]/40 bg-[var(--bg-surface)] hover:border-[#DC2626]'
                  } ${submitting ? 'pointer-events-none opacity-60' : ''}`}
                >
                  {items.length > 0 ? (
                    <Plus className="h-5 w-5 text-[var(--ink-primary)]" aria-hidden="true" />
                  ) : (
                    <ImagePlus className="h-6 w-6 text-[var(--ink-primary)]" aria-hidden="true" />
                  )}
                  <p className="text-xs sm:text-sm font-extrabold text-[var(--ink-primary)]">
                    {items.length > 0
                      ? 'Click or drop more images to add them'
                      : 'Click or drop images here to upload'}
                  </p>
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    Every uploaded image will be visible individually on the portfolio
                  </p>
                </div>

                {/* Selected Images Grid */}
                {items.length > 0 && (
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-[var(--ink-primary)]">
                      <span>Selected Images ({items.length})</span>
                      <span className="text-[11px] font-medium normal-case text-[var(--ink-secondary)]">
                        {items.length > 1 && collections.length > 0
                          ? 'Optional: override collection per image below'
                          : 'Rename any title before uploading'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {items.map((item) => (
                        <div
                          key={item.localId}
                          className="flex flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                        >
                          <div className="relative aspect-[4/5] w-full bg-[var(--bg-grid-media)]">
                            <img
                              src={item.previewUrl}
                              alt={item.title || item.file.name}
                              className="h-full w-full object-cover"
                            />
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => handleRemoveItem(item.localId)}
                              aria-label={`Remove ${item.title || item.file.name}`}
                              className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-md bg-black/72 text-white transition-colors hover:bg-[#DC2626]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>

                          <div className="flex flex-col gap-2 p-2.5">
                            <input
                              type="text"
                              value={item.title}
                              disabled={submitting}
                              maxLength={160}
                              onChange={(e) => handleTitleChange(item.localId, e.target.value)}
                              placeholder="Work title"
                              className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface-soft)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[#DC2626] focus:outline-none"
                            />

                            {(destinationMode === 'standalone' ||
                              item.destinationOverride === 'standalone') && (
                              <select
                                value={item.category}
                                disabled={submitting}
                                onChange={(e) =>
                                  handleItemCategoryChange(
                                    item.localId,
                                    e.target.value as ProjectCategory
                                  )
                                }
                                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface-soft)] px-2 py-1 text-[10.5px] font-bold text-[var(--ink-secondary)] focus:border-[#DC2626] focus:outline-none"
                              >
                                {PROJECT_CATEGORIES.map((cat) => (
                                  <option key={cat} value={cat}>
                                    {cat}
                                  </option>
                                ))}
                              </select>
                            )}

                            {items.length > 1 && collections.length > 0 && (
                              <select
                                value={item.destinationOverride}
                                disabled={submitting}
                                aria-label={`Collection for ${item.title || item.file.name}`}
                                onChange={(e) =>
                                  handleItemDestinationChange(item.localId, e.target.value)
                                }
                                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface-soft)] px-2 py-1 text-[10.5px] font-semibold text-[var(--ink-secondary)] focus:border-[#DC2626] focus:outline-none"
                              >
                                <option value="">→ {destinationSummary}</option>
                                {destinationMode !== 'standalone' && (
                                  <option value="standalone">Stay separately</option>
                                )}
                                {collections
                                  .filter(
                                    (c) =>
                                      !(
                                        destinationMode === 'existing' &&
                                        selectedCollectionId === c.id
                                      )
                                  )
                                  .map((c) => (
                                    <option key={c.id} value={c.id}>
                                      {c.title}
                                    </option>
                                  ))}
                              </select>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Progress Bar */}
                {submitting && (
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                    <div className="flex items-center justify-between text-xs font-bold text-[var(--ink-primary)]">
                      <span className="truncate pr-2">
                        {progress.label || 'Optimizing and uploading...'}
                      </span>
                      <span className="tabular-nums shrink-0">{pct}%</span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface-soft)]">
                      <div
                        style={{ width: `${pct}%` }}
                        className="h-full rounded-full bg-[#DC2626] transition-[width] duration-200"
                      />
                    </div>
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
                <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                  {items.length === 0
                    ? 'No images selected yet'
                    : `All ${items.length} ${items.length === 1 ? 'image' : 'images'} shown on site · ${destinationSummary}`}
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    disabled={submitting}
                    className="rounded-full border border-[var(--border-subtle)] bg-transparent px-4 py-2 text-xs font-bold text-[var(--ink-secondary)] transition-colors hover:border-[#DC2626] hover:text-[#DC2626] disabled:opacity-40"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={submitting || items.length === 0}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-ink)] bg-[var(--ink-primary)] px-5 py-2 text-xs font-extrabold uppercase tracking-wider text-[var(--bg-surface)] transition-colors hover:border-[#DC2626] hover:bg-[#DC2626] hover:text-white disabled:opacity-50"
                  >
                    {submitting ? (
                      <span>Uploading...</span>
                    ) : (
                      <>
                        <Check className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                        <span>
                          {items.length > 1 ? `Upload ${items.length} Works` : 'Upload Work'}
                        </span>
                      </>
                    )}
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
