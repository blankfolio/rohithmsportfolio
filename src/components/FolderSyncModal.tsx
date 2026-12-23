import { useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  FolderUp,
  FolderSync,
  Check,
  RefreshCw,
  Unlink,
  Layers,
  AlertCircle,
  Radio,
} from 'lucide-react';
import { ProjectCategory } from '../data/portfolioData';

export interface FolderSyncItemStatus {
  projectId: string;
  folderName: string;
  category: ProjectCategory;
  imageCount: number;
  status: 'synced' | 'skipped' | 'error';
  skippedImages?: number;
  error?: string;
}

export interface FolderSyncProgress {
  active: boolean;
  totalFolders: number;
  completedFolders: number;
  currentFolderName: string;
  detail?: string;
}

interface FolderSyncModalProps {
  isOpen: boolean;
  connectedFolderName: string | null;
  liveWatchEnabled: boolean;
  canUseLiveDirectoryPicker: boolean;
  progress: FolderSyncProgress;
  lastSyncedItems: FolderSyncItemStatus[];
  lastSyncedAt: Date | null;
  errorMessage: string | null;
  onClose: () => void;
  onConnectLiveDirectory: () => Promise<void> | void;
  onUploadFromFileList: (files: FileList) => Promise<void> | void;
  onSyncNow: () => Promise<void> | void;
  onForceResync?: () => Promise<void> | void;
  onToggleLiveWatch: () => void;
  onDisconnectFolder: () => Promise<void> | void;
}

export function FolderSyncModal({
  isOpen,
  connectedFolderName,
  liveWatchEnabled,
  canUseLiveDirectoryPicker,
  progress,
  lastSyncedItems,
  lastSyncedAt,
  errorMessage,
  onClose,
  onConnectLiveDirectory,
  onUploadFromFileList,
  onSyncNow,
  onForceResync,
  onToggleLiveWatch,
  onDisconnectFolder,
}: FolderSyncModalProps) {
  const dirInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !progress.active) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, progress.active, onClose]);

  const handleOpenStandardPicker = () => {
    dirInputRef.current?.click();
  };

  const handleConnectClick = async () => {
    if (canUseLiveDirectoryPicker) {
      await onConnectLiveDirectory();
    } else {
      handleOpenStandardPicker();
    }
  };

  const pct =
    progress.totalFolders > 0
      ? Math.round((progress.completedFolders / progress.totalFolders) * 100)
      : 0;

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
          aria-label="Sync projects from PC folder"
          className="fixed inset-0 z-[65] flex items-center justify-center bg-black/62 dark:bg-black/76 p-4 backdrop-blur-md"
          onClick={() => {
            if (!progress.active) onClose();
          }}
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
            className="flex max-h-[90vh] w-full max-w-[640px] flex-col overflow-hidden rounded-2xl border border-[var(--border-ink)] bg-[var(--bg-page)] shadow-2xl will-change-transform"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-4 sm:px-6">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--ink-primary)] text-[var(--bg-surface)]">
                  <FolderSync className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-base sm:text-lg font-black tracking-tight text-[var(--ink-primary)]">
                    Auto-Upload from PC Folder
                  </h3>
                  <p className="text-[11px] font-medium text-[var(--ink-secondary)]">
                    Isolated works show all · folders show selected cover only
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                disabled={progress.active}
                data-wave-ignore
                aria-label="Close PC folder sync"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-primary)] transition-colors hover:border-[#DC2626] hover:text-[#DC2626] disabled:opacity-40"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="overflow-y-auto p-5 sm:p-6 flex flex-col gap-5">
              {/* Hidden Standard Folder Input Fallback (webkitdirectory) */}
              <input
                ref={dirInputRef}
                type="file"
                // @ts-expect-error webkitdirectory & directory are non-standard DOM attributes supported by Chromium/Firefox/Safari
                webkitdirectory=""
                directory=""
                multiple
                className="hidden"
                onChange={(e) => {
                  const files = e.target.files;
                  if (files && files.length > 0) {
                    void onUploadFromFileList(files);
                  }
                  e.target.value = '';
                }}
              />

              {/* How folder structure maps */}
              <div className="rounded-xl border border-dashed border-[var(--border-ink)] bg-[var(--bg-surface)] p-4">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-primary)]">
                  Folder Layout on Your PC
                </p>
                <div className="mt-2.5 rounded-lg bg-[var(--bg-surface-soft)] px-3.5 py-2.5 font-mono text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                  <div>📁 Main Portfolio Folder/</div>
                  <div className="pl-4">
                    ├── <strong className="text-[var(--ink-primary)]">Loose Poster Name.png</strong>{' '}
                    <span className="text-[var(--ink-muted)]">→ Shown with its saved filename</span>
                  </div>
                  <div className="pl-4">
                    ├── 📁 <strong className="text-[var(--ink-primary)]">Subfolder Name</strong>{' '}
                    <span className="text-[var(--ink-muted)]">→ Main Heading</span>
                  </div>
                  <div className="pl-8 text-[var(--ink-muted)]">
                    └── Poster Name 01.png, Poster Name 02.jpg{' '}
                    <span className="text-[#DC2626]">→ Sub-heading for each poster</span>
                  </div>
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-[var(--ink-muted)]">
                  All saved folder &amp; poster names sync automatically and can be renamed anytime
                  right from the site while Owner Access is active.
                </p>
              </div>

              {/* Connected Live Folder Banner */}
              {connectedFolderName && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                        liveWatchEnabled ? 'bg-[#16A34A]' : 'bg-[var(--ink-muted)]'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-black text-[var(--ink-primary)]">
                        Linked: {connectedFolderName}
                      </p>
                      <p className="text-[11px] text-[var(--ink-secondary)]">
                        {liveWatchEnabled
                          ? 'Live Auto-Watch ON — checks for changes every 10s'
                          : 'Manual sync mode'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={onToggleLiveWatch}
                      data-wave-ignore
                      className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-bold transition-colors ${
                        liveWatchEnabled
                          ? 'border-[#16A34A] bg-[#16A34A]/10 text-[#16A34A]'
                          : 'border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:border-[#DC2626] hover:text-[#DC2626]'
                      }`}
                    >
                      <Radio className="h-3 w-3" aria-hidden="true" />
                      <span>{liveWatchEnabled ? 'Auto-Watch ON' : 'Auto-Watch OFF'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void onSyncNow()}
                      disabled={progress.active}
                      data-wave-ignore
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-3 py-1 text-[11px] font-bold text-[var(--ink-primary)] transition-colors hover:border-[#DC2626] hover:text-[#DC2626] disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`h-3 w-3 ${progress.active ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                      <span>Sync Now</span>
                    </button>

                    {onForceResync && canUseLiveDirectoryPicker && (
                      <button
                        type="button"
                        onClick={() => void onForceResync()}
                        disabled={progress.active}
                        data-wave-ignore
                        title="Re-upload all images ignoring the change cache"
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink-secondary)] transition-colors hover:border-[#DC2626] hover:text-[#DC2626] disabled:opacity-50"
                      >
                        <span>Force All</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => void onDisconnectFolder()}
                      disabled={progress.active}
                      data-wave-ignore
                      aria-label="Unlink connected folder"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:border-[#DC2626] hover:text-[#DC2626] disabled:opacity-50"
                    >
                      <Unlink className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              )}

              {/* Primary Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => void handleConnectClick()}
                  disabled={progress.active}
                  data-wave-ignore
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-[var(--border-ink)] bg-[var(--ink-primary)] px-5 py-3 text-xs font-extrabold uppercase tracking-wider text-[var(--bg-surface)] transition-colors duration-200 hover:border-[#DC2626] hover:bg-[#DC2626] hover:text-white disabled:opacity-60"
                >
                  <FolderSync className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {connectedFolderName
                      ? 'Switch Main Folder'
                      : canUseLiveDirectoryPicker
                        ? 'Connect Main Folder'
                        : 'Select Main Folder'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenStandardPicker}
                  disabled={progress.active}
                  data-wave-ignore
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-[var(--border-ink)] bg-[var(--bg-surface)] px-5 py-3 text-xs font-extrabold uppercase tracking-wider text-[var(--ink-primary)] transition-colors duration-200 hover:border-[#DC2626] hover:bg-[#DC2626] hover:text-white disabled:opacity-60"
                >
                  <FolderUp className="h-4 w-4" aria-hidden="true" />
                  <span>Upload Folder (Quick)</span>
                </button>
              </div>

              {/* Active Progress Bar */}
              {progress.active && (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                  <div className="flex items-center justify-between text-xs font-bold text-[var(--ink-primary)]">
                    <span className="truncate pr-2">
                      {progress.detail || `Syncing: ${progress.currentFolderName || 'Scanning...'}`}
                    </span>
                    <span className="tabular-nums shrink-0">
                      {progress.completedFolders} / {progress.totalFolders} ({pct}%)
                    </span>
                  </div>
                  <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface-soft)]">
                    <motion.div
                      initial={false}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                      className="h-full rounded-full bg-[#DC2626]"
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

              {/* Synced Subfolders Summary */}
              {lastSyncedItems.length > 0 && (
                <div>
                  <div className="flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-[var(--ink-primary)]">
                    <span>Synced Subfolders ({lastSyncedItems.length})</span>
                    {lastSyncedAt && (
                      <span className="text-[11px] font-medium normal-case text-[var(--ink-muted)]">
                        Last sync: {lastSyncedAt.toLocaleTimeString()}
                      </span>
                    )}
                  </div>

                  <div className="mt-2.5 flex max-h-[210px] flex-col gap-2 overflow-y-auto pr-1">
                    {lastSyncedItems.map((item) => (
                      <div
                        key={item.projectId}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {item.status === 'error' ? (
                            <AlertCircle
                              className="h-4 w-4 shrink-0 text-[#DC2626]"
                              aria-hidden="true"
                            />
                          ) : (
                            <Check
                              className={`h-4 w-4 shrink-0 stroke-[2.5] ${
                                item.status === 'synced' ? 'text-[#16A34A]' : 'text-[var(--ink-muted)]'
                              }`}
                              aria-hidden="true"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-xs font-black text-[var(--ink-primary)]">
                              {item.folderName}
                            </p>
                            <p className="truncate text-[10.5px] font-semibold text-[var(--ink-muted)]">
                              {item.status === 'error'
                                ? item.error || 'Failed to sync folder'
                                : `${item.category}${
                                    item.status === 'skipped' ? ' · Up to date' : ' · Updated'
                                  }${
                                    item.skippedImages && item.skippedImages > 0
                                      ? ` · ${item.skippedImages} skipped`
                                      : ''
                                  }`}
                            </p>
                          </div>
                        </div>

                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface-soft)] px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-[var(--ink-secondary)]">
                          <Layers className="h-3 w-3" aria-hidden="true" />
                          <span>
                            {item.imageCount} {item.imageCount === 1 ? 'image' : 'images'}
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
