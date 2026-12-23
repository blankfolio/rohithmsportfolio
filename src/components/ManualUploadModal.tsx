import { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Upload,
  Layers,
  ImagePlus,
  Star,
  Trash2,
  AlertCircle,
  Check,
} from 'lucide-react';
import { PROJECT_CATEGORIES, ProjectCategory } from '../data/portfolioData';
import { stripFileExtension } from '../utils/fileName';

export type UploadMode = 'group' | 'individual';

export interface ManualUploadItemDraft {
  localId: string;
  file: File;
  previewUrl: string;
  title: string;
  category: ProjectCategory;
}

export interface GroupUploadPayload {
  groupTitle: string;
  category: ProjectCategory;
  year: string;
  description: string;
  coverIndex: number;
  items: Array<{ file: File; caption: string }>;
}

export interface IndividualUploadPayload {
  year: string;
  items: Array<{ file: File; title: string; category: ProjectCategory }>;
}

interface ManualUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUploadGroup: (
    payload: GroupUploadPayload,
    onProgress: (label: string, completed: number, total: number) => void
  ) => Promise<void>;
  onUploadIndividual: (
    payload: IndividualUploadPayload,
    onProgress: (label: string, completed: number, total: number) => void
  ) => Promise<void>;
}

const IMAGE_EXT_REGEX = /\.(png|jpe?g|webp|gif|bmp|avif|svg)$/i;

function isSupportedImage(file: File): boolean {
  if (file.name.startsWith('.')) return false;
  if (file.type && file.type.startsWith('image/')) return true;
  return IMAGE_EXT_REGEX.test(file.name);
}

export function ManualUploadModal({
  isOpen,
  onClose,
  onUploadGroup,
  onUploadIndividual,
}: ManualUploadModalProps) {
  const [mode, setMode] = useState<UploadMode>('group');
  const [items, setItems] = useState<ManualUploadItemDraft[]>([]);
  const [coverId, setCoverId] = useState<string | null>(null);
  const [groupTitle, setGroupTitle] = useState('');
  const [defaultCategory, setDefaultCategory] = useState<ProjectCategory>('POSTERS DESIGNS');
  const [year, setYear] = useState('');
  const [description, setDescription] = useState('');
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
    setCoverId(null);
    setGroupTitle('');
    setYear('');
    setDescription('');
    setErrorMessage(null);
    setIsDragOver(false);
    setProgress({ label: '', completed: 0, total: 0 });
  }, [revokeAllPreviews]);

  useEffect(() => {
    if (!isOpen) {
      resetForm();
    }
  }, [isOpen, resetForm]);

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
      const added: ManualUploadItemDraft[] = valid.map((file, idx) => ({
        localId: `${Date.now().toString(36)}_${idx}_${Math.random().toString(36).slice(2, 7)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        title: stripFileExtension(file.name),
        category: defaultCategory,
      }));

      setItems((prev) => {
        const next = [...prev, ...added];
        if (!coverId && next.length > 0) {
          setCoverId(next[0].localId);
        }
        return next;
      });
    },
    [coverId, defaultCategory]
  );

  const handleRemoveItem = (localId: string) => {
    setItems((prev) => {
      const target = prev.find((i) => i.localId === localId);
      if (target) {
        try {
          URL.revokeObjectURL(target.previewUrl);
        } catch {
          // Ignore revoke errors
        }
      }
      const next = prev.filter((i) => i.localId !== localId);
      if (coverId === localId) {
        setCoverId(next[0]?.localId || null);
      }
      return next;
    });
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

  const handleDefaultCategoryChange = (nextCategory: ProjectCategory) => {
    setDefaultCategory(nextCategory);
    if (mode === 'individual') {
      setItems((prev) => prev.map((item) => ({ ...item, category: nextCategory })));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (items.length === 0) {
      setErrorMessage('Add at least one image before uploading.');
      return;
    }

    if (mode === 'group' && !groupTitle.trim()) {
      setErrorMessage('Enter a title for this group or event.');
      return;
    }

    setErrorMessage(null);
    setSubmitting(true);

    try {
      if (mode === 'group') {
        const selectedIdx = items.findIndex((i) => i.localId === coverId);
        await onUploadGroup(
          {
            groupTitle: groupTitle.trim(),
            category: defaultCategory,
            year: year.trim(),
            description: description.trim(),
            coverIndex: selectedIdx >= 0 ? selectedIdx : 0,
            items: items.map((item) => ({
              file: item.file,
              caption: item.title.trim() || stripFileExtension(item.file.name),
            })),
          },
          (label, completed, total) => setProgress({ label, completed, total })
        );
      } else {
        await onUploadIndividual(
          {
            year: year.trim(),
            items: items.map((item) => ({
              file: item.file,
              title: item.title.trim() || stripFileExtension(item.file.name),
              category: item.category,
            })),
          },
          (label, completed, total) => setProgress({ label, completed, total })
        );
      }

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
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          role="dialog"
          aria-modal="true"
          aria-label="Upload creative work"
          className="fixed inset-0 z-[65] flex items-center justify-center bg-black/62 dark:bg-black/76 p-3 sm:p-5 backdrop-blur-md"
          onClick={() => {
            if (!submitting) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
              transition: { type: 'spring', stiffness: 300, damping: 30, mass: 0.8 },
            }}
            exit={{
              opacity: 0,
              y: 12,
              scale: 0.97,
              transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] },
            }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[92vh] w-full max-w-[780px] flex-col overflow-hidden rounded-2xl border border-[var(--border-ink)] bg-[var(--bg-page)] shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-4 sm:px-6">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--ink-primary)] text-[var(--bg-surface)]">
                  <Upload className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-base sm:text-lg font-black tracking-tight text-[var(--ink-primary)]">
                    Upload Work
                  </h3>
                  <p className="text-[11px] font-medium text-[var(--ink-secondary)]">
                    Group images under one event cover, or upload each work separately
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
                {/* Mode Toggle */}
                <div
                  role="tablist"
                  aria-label="Upload mode"
                  className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'group'}
                    disabled={submitting}
                    onClick={() => {
                      setMode('group');
                      setErrorMessage(null);
                    }}
                    className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${
                      mode === 'group'
                        ? 'border-[#DC2626] bg-[#DC2626]/8 text-[var(--ink-primary)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--border-ink)]'
                    }`}
                  >
                    <Layers
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        mode === 'group' ? 'text-[#DC2626]' : ''
                      }`}
                      aria-hidden="true"
                    />
                    <span>
                      <span className="block text-xs font-extrabold uppercase tracking-wide text-[var(--ink-primary)]">
                        Group / Event
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-snug text-[var(--ink-secondary)]">
                        Upload images together; only your chosen cover shows on preview
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'individual'}
                    disabled={submitting}
                    onClick={() => {
                      setMode('individual');
                      setErrorMessage(null);
                    }}
                    className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${
                      mode === 'individual'
                        ? 'border-[#DC2626] bg-[#DC2626]/8 text-[var(--ink-primary)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--border-ink)]'
                    }`}
                  >
                    <ImagePlus
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        mode === 'individual' ? 'text-[#DC2626]' : ''
                      }`}
                      aria-hidden="true"
                    />
                    <span>
                      <span className="block text-xs font-extrabold uppercase tracking-wide text-[var(--ink-primary)]">
                        Separate Works
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-snug text-[var(--ink-secondary)]">
                        Upload each image as its own standalone work on preview
                      </span>
                    </span>
                  </button>
                </div>

                {/* Metadata Inputs */}
                {mode === 'group' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="manual-group-title"
                        className="block text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-primary)]"
                      >
                        Group / Event Name *
                      </label>
                      <input
                        id="manual-group-title"
                        type="text"
                        value={groupTitle}
                        onChange={(e) => setGroupTitle(e.target.value)}
                        maxLength={160}
                        disabled={submitting}
                        placeholder="e.g., College Arts Fest 2025"
                        className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm font-semibold text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[#DC2626] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="manual-group-category"
                        className="block text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-primary)]"
                      >
                        Category
                      </label>
                      <select
                        id="manual-group-category"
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
                        htmlFor="manual-upload-year"
                        className="block text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-primary)]"
                      >
                        Year (Optional)
                      </label>
                      <input
                        id="manual-upload-year"
                        type="text"
                        value={year}
                        onChange={(e) => setYear(e.target.value)}
                        maxLength={24}
                        disabled={submitting}
                        placeholder="e.g., 2025"
                        className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm font-semibold text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[#DC2626] focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor="manual-group-desc"
                        className="block text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-primary)]"
                      >
                        Event Notes (Optional)
                      </label>
                      <textarea
                        id="manual-group-desc"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        maxLength={4000}
                        rows={2}
                        disabled={submitting}
                        placeholder="Short description of the event or series..."
                        className="mt-1.5 w-full resize-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[#DC2626] focus:outline-none"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label
                        htmlFor="manual-individual-category"
                        className="block text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-primary)]"
                      >
                        Default Category
                      </label>
                      <select
                        id="manual-individual-category"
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
                        htmlFor="manual-individual-year"
                        className="block text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-primary)]"
                      >
                        Year (Optional)
                      </label>
                      <input
                        id="manual-individual-year"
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
                      : 'border-[var(--border-ink)]/45 bg-[var(--bg-surface)] hover:border-[#DC2626]'
                  } ${submitting ? 'pointer-events-none opacity-60' : ''}`}
                >
                  <ImagePlus className="h-6 w-6 text-[var(--ink-primary)]" aria-hidden="true" />
                  <p className="text-xs sm:text-sm font-extrabold text-[var(--ink-primary)]">
                    {items.length > 0
                      ? 'Click or drop more images to add them'
                      : 'Click or drop images here to upload'}
                  </p>
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    {mode === 'group'
                      ? 'Select multiple event images, then star the one to show on preview'
                      : 'Select one or more images — each becomes its own separate work'}
                  </p>
                </div>

                {/* Queued Images Grid */}
                {items.length > 0 && (
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-[var(--ink-primary)]">
                      <span>
                        Selected Images ({items.length})
                      </span>
                      {mode === 'group' && (
                        <span className="text-[11px] font-semibold normal-case text-[var(--ink-secondary)]">
                          Tap the star to pick the preview cover
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {items.map((item, idx) => {
                        const isCover =
                          mode === 'group' &&
                          (coverId === item.localId || (!coverId && idx === 0));

                        return (
                          <div
                            key={item.localId}
                            className={`flex flex-col overflow-hidden rounded-xl border bg-[var(--bg-surface)] ${
                              isCover ? 'border-[#DC2626]' : 'border-[var(--border-subtle)]'
                            }`}
                          >
                            <div className="relative aspect-[4/5] w-full bg-[var(--bg-grid-media)]">
                              <img
                                src={item.previewUrl}
                                alt={item.title || item.file.name}
                                className="h-full w-full object-cover"
                              />

                              {mode === 'group' && (
                                <button
                                  type="button"
                                  disabled={submitting}
                                  onClick={() => setCoverId(item.localId)}
                                  className={`absolute left-2 top-2 inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider transition-colors ${
                                    isCover
                                      ? 'bg-[#DC2626] text-white'
                                      : 'bg-black/72 text-white hover:bg-[#DC2626]'
                                  }`}
                                >
                                  <Star
                                    className={`h-3 w-3 ${isCover ? 'fill-current' : ''}`}
                                    aria-hidden="true"
                                  />
                                  <span>{isCover ? 'Cover' : 'Set Cover'}</span>
                                </button>
                              )}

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
                                placeholder={
                                  mode === 'group' ? 'Poster name' : 'Work title'
                                }
                                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface-soft)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[#DC2626] focus:outline-none"
                              />

                              {mode === 'individual' && (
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
                            </div>
                          </div>
                        );
                      })}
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
                    : mode === 'group'
                      ? `1 event card on preview (${items.length} ${items.length === 1 ? 'image' : 'images'} inside)`
                      : `${items.length} separate ${items.length === 1 ? 'work' : 'works'} on preview`}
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
                          {mode === 'group'
                            ? 'Publish Event'
                            : items.length > 1
                              ? `Publish ${items.length} Works`
                              : 'Publish Work'}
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
