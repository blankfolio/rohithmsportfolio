import { ProjectCategory } from '../data/portfolioData';

export interface ScannedFolderImage {
  file: File;
  caption: string;
}

export interface ScannedFolderProject {
  projectId: string;
  folderName: string;
  folderPath: string;
  isFolder: boolean;
  inferredCategory: ProjectCategory;
  fingerprint: string;
  images: ScannedFolderImage[];
}

export interface ScannedMainFolderResult {
  mainFolderName: string;
  projects: ScannedFolderProject[];
}

const IMAGE_EXT_REGEX = /\.(png|jpe?g|webp|gif|bmp|avif|svg)$/i;
const VALID_CATEGORIES = new Set<ProjectCategory>([
  'GRAPHIC DESIGNS',
  'POSTERS DESIGNS',
  'LOGO DESIGNS',
  'BRAND IDENTITY DESIGNS',
]);

const IDB_NAME = 'rohith_folio_pc_folder_db_v1';
const IDB_STORE = 'handles';
const IDB_KEY = 'mainFolderHandle';
const SYNC_FINGERPRINT_KEY = 'rohith_folio_folder_fingerprints_v1';

interface DirectoryHandleLike {
  kind: 'directory' | 'file';
  name: string;
  values?: () => AsyncIterable<DirectoryHandleLike | FileHandleLike>;
  queryPermission?: (desc?: { mode?: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
  requestPermission?: (desc?: { mode?: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
}

interface FileHandleLike {
  kind: 'file';
  name: string;
  getFile: () => Promise<File>;
}

export type SavedDirectoryHandle = DirectoryHandleLike;

function isImageFile(fileName: string, mimeType?: string): boolean {
  if (fileName.startsWith('.')) return false;
  if (mimeType && mimeType.startsWith('image/')) return true;
  return IMAGE_EXT_REGEX.test(fileName);
}

export function stripFileExtension(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, '').trim() || fileName.trim();
}

export function inferCategoryFromPath(
  folderPath: string,
  fallback: ProjectCategory = 'GRAPHIC DESIGNS'
): ProjectCategory {
  const lower = folderPath.toLowerCase();
  if (lower.includes('logo')) return 'LOGO DESIGNS';
  if (lower.includes('poster')) return 'POSTERS DESIGNS';
  if (lower.includes('brand') || lower.includes('identity')) return 'BRAND IDENTITY DESIGNS';
  if (lower.includes('graphic')) return 'GRAPHIC DESIGNS';
  return VALID_CATEGORIES.has(fallback) ? fallback : 'GRAPHIC DESIGNS';
}

export function buildFolderProjectId(folderPath: string): string {
  const normalized = folderPath.trim().toLowerCase();
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i++) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).padStart(8, '0');
  const slug = normalized
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
  return `dir_${slug || 'project'}_${hex}`;
}

function computeFingerprint(files: File[]): string {
  return files
    .map((f) => `${f.name}:${f.size}:${f.lastModified}`)
    .join('|');
}

function naturalSortCompare(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

export function loadSavedFolderFingerprints(): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(SYNC_FINGERPRINT_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function saveFolderFingerprints(map: Record<string, string>): void {
  try {
    window.localStorage.setItem(SYNC_FINGERPRINT_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage write errors
  }
}

export function parseSubfoldersFromFileList(fileList: FileList | File[]): ScannedMainFolderResult {
  const files = Array.from(fileList);
  const grouped = new Map<
    string,
    {
      folderName: string;
      folderPath: string;
      fullPath: string;
      isFolder: boolean;
      files: File[];
    }
  >();
  const looseRootFiles: Array<{ file: File; fullPath: string; mainFolder: string }> = [];

  let mainFolderName = 'Selected Folder';

  for (const file of files) {
    if (!isImageFile(file.name, file.type)) continue;
    const relPath = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
    const segments = relPath.split('/').filter(Boolean);

    if (segments.length >= 3) {
      mainFolderName = segments[0];
      const subSegments = segments.slice(1, segments.length - 1);
      if (subSegments.some((s) => s.startsWith('.') || s === '__MACOSX')) continue;
      const folderName = subSegments[subSegments.length - 1];
      const folderPath = subSegments.join('/');
      const entry = grouped.get(folderPath) || {
        folderName,
        folderPath,
        fullPath: segments.slice(0, segments.length - 1).join('/'),
        isFolder: true,
        files: [],
      };
      entry.files.push(file);
      grouped.set(folderPath, entry);
    } else if (segments.length === 2) {
      mainFolderName = segments[0];
      looseRootFiles.push({
        file,
        fullPath: `${segments[0]}/${file.name}`,
        mainFolder: segments[0],
      });
    } else if (segments.length === 1) {
      looseRootFiles.push({
        file,
        fullPath: file.name,
        mainFolder: mainFolderName,
      });
    }
  }

  const hasSubfolders = grouped.size > 0;

  if (looseRootFiles.length > 0) {
    if (!hasSubfolders) {
      // Single folder with no subfolders: treat the folder as main heading and each file as a named poster
      grouped.set('__root__', {
        folderName: mainFolderName,
        folderPath: mainFolderName,
        fullPath: mainFolderName,
        isFolder: true,
        files: looseRootFiles.map((l) => l.file),
      });
    } else {
      // Mixed folder: keep every loose image alongside subfolders using its exact saved filename
      looseRootFiles
        .sort((a, b) => naturalSortCompare(a.file.name, b.file.name))
        .forEach((entry) => {
          const baseName = stripFileExtension(entry.file.name);
          const uniquePath = `${entry.mainFolder}/${entry.file.name}`;
          grouped.set(`__file__${uniquePath}`, {
            folderName: baseName,
            folderPath: uniquePath,
            fullPath: entry.fullPath,
            isFolder: false,
            files: [entry.file],
          });
        });
    }
  }

  const projects: ScannedFolderProject[] = Array.from(grouped.values())
    .sort((a, b) => naturalSortCompare(a.folderPath, b.folderPath))
    .map((group) => {
      const sortedFiles = [...group.files].sort((a, b) => naturalSortCompare(a.name, b.name));
      return {
        projectId: buildFolderProjectId(group.folderPath),
        folderName: group.folderName,
        folderPath: group.folderPath,
        isFolder: group.isFolder,
        inferredCategory: inferCategoryFromPath(group.fullPath),
        fingerprint: computeFingerprint(sortedFiles),
        images: sortedFiles.map((f) => ({
          file: f,
          caption: stripFileExtension(f.name),
        })),
      };
    });

  return { mainFolderName, projects };
}

const IGNORED_OS_FILES = new Set(['thumbs.db', 'desktop.ini', '.ds_store', 'icon\r']);

function hasPotentialImageName(fileName: string): boolean {
  if (!fileName || fileName.startsWith('.')) return false;
  if (IGNORED_OS_FILES.has(fileName.toLowerCase())) return false;
  // If the file has an explicit extension, require it to be an image extension
  // so huge non-image files (.psd, .mp4, .zip) are never read from disk.
  const dotIdx = fileName.lastIndexOf('.');
  if (dotIdx > 0 && dotIdx < fileName.length - 1) {
    return IMAGE_EXT_REGEX.test(fileName);
  }
  return true;
}

async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx]);
    }
  });
  await Promise.all(runners);
  return results;
}

async function collectFromDirectoryHandle(
  dirHandle: DirectoryHandleLike,
  subSegments: string[],
  out: Array<{ folderName: string; folderPath: string; fullPath: string; isFolder: boolean; files: File[] }>,
  looseRootFiles: File[],
  rootName: string
): Promise<boolean> {
  if (!dirHandle.values) return false;
  const fileHandles: FileHandleLike[] = [];
  const childDirs: DirectoryHandleLike[] = [];

  for await (const entry of dirHandle.values()) {
    if (entry.name.startsWith('.') || entry.name === '__MACOSX') continue;
    if (entry.kind === 'file') {
      if (hasPotentialImageName(entry.name)) {
        fileHandles.push(entry as FileHandleLike);
      }
    } else if (entry.kind === 'directory') {
      childDirs.push(entry as DirectoryHandleLike);
    }
  }

  const fetchedFiles = await runWithConcurrency(fileHandles, 8, async (handle) => {
    try {
      const file = await handle.getFile();
      return isImageFile(file.name, file.type) ? file : null;
    } catch {
      return null;
    }
  });
  const directImages = fetchedFiles.filter((f): f is File => f !== null);

  if (subSegments.length === 0) {
    looseRootFiles.push(...directImages);
  } else if (directImages.length > 0) {
    const folderName = subSegments[subSegments.length - 1];
    const folderPath = subSegments.join('/');
    out.push({
      folderName,
      folderPath,
      fullPath: `${rootName}/${folderPath}`,
      isFolder: true,
      files: directImages,
    });
  }

  childDirs.sort((a, b) => naturalSortCompare(a.name, b.name));
  await runWithConcurrency(childDirs, 4, async (child) => {
    try {
      await collectFromDirectoryHandle(
        child,
        [...subSegments, child.name],
        out,
        looseRootFiles,
        rootName
      );
    } catch {
      // Skip unreadable subfolder rather than aborting the entire scan
    }
  });

  return childDirs.length > 0;
}

export async function readSubfoldersFromDirectoryHandle(
  rootHandle: SavedDirectoryHandle
): Promise<ScannedMainFolderResult> {
  const groups: Array<{
    folderName: string;
    folderPath: string;
    fullPath: string;
    isFolder: boolean;
    files: File[];
  }> = [];
  const looseRootFiles: File[] = [];

  const hasChildDirs = await collectFromDirectoryHandle(
    rootHandle,
    [],
    groups,
    looseRootFiles,
    rootHandle.name
  );

  if (looseRootFiles.length > 0) {
    if (groups.length === 0 && !hasChildDirs) {
      // Single project folder with direct images: folder name is heading, filenames are poster names
      groups.push({
        folderName: rootHandle.name,
        folderPath: rootHandle.name,
        fullPath: rootHandle.name,
        isFolder: true,
        files: looseRootFiles,
      });
    } else {
      // Root contains both subfolders and loose images: preserve every loose image under its saved filename
      looseRootFiles
        .sort((a, b) => naturalSortCompare(a.name, b.name))
        .forEach((file) => {
          const uniquePath = `${rootHandle.name}/${file.name}`;
          groups.push({
            folderName: stripFileExtension(file.name),
            folderPath: uniquePath,
            fullPath: uniquePath,
            isFolder: false,
            files: [file],
          });
        });
    }
  }

  const projects: ScannedFolderProject[] = groups
    .sort((a, b) => naturalSortCompare(a.folderPath, b.folderPath))
    .map((group) => {
      const sortedFiles = [...group.files].sort((a, b) => naturalSortCompare(a.name, b.name));
      return {
        projectId: buildFolderProjectId(group.folderPath),
        folderName: group.folderName,
        folderPath: group.folderPath,
        isFolder: group.isFolder,
        inferredCategory: inferCategoryFromPath(group.fullPath),
        fingerprint: computeFingerprint(sortedFiles),
        images: sortedFiles.map((f) => ({
          file: f,
          caption: stripFileExtension(f.name),
        })),
      };
    });

  return {
    mainFolderName: rootHandle.name,
    projects,
  };
}

export function canUseDirectoryPicker(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof (window as Window & { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function'
  );
}

export async function openMainDirectoryPicker(): Promise<SavedDirectoryHandle> {
  const picker = (
    window as Window & {
      showDirectoryPicker?: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<SavedDirectoryHandle>;
    }
  ).showDirectoryPicker;
  if (!picker) {
    throw new Error('DIRECTORY_PICKER_UNSUPPORTED');
  }
  return picker({ mode: 'read' });
}

export async function ensureDirectoryReadPermission(
  handle: SavedDirectoryHandle,
  requestIfPrompt = false
): Promise<boolean> {
  try {
    if (!handle.queryPermission) return true;
    const current = await handle.queryPermission({ mode: 'read' });
    if (current === 'granted') return true;
    if (requestIfPrompt && handle.requestPermission) {
      const asked = await handle.requestPermission({ mode: 'read' });
      return asked === 'granted';
    }
    return false;
  } catch {
    return false;
  }
}

function openHandleDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

export async function saveDirectoryHandle(handle: SavedDirectoryHandle): Promise<void> {
  try {
    const db = await openHandleDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(handle, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore IDB persistence failures (private browsing / restricted iframes)
  }
}

export async function loadDirectoryHandle(): Promise<SavedDirectoryHandle | null> {
  try {
    const db = await openHandleDb();
    const handle = await new Promise<SavedDirectoryHandle | null>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = () => resolve((req.result as SavedDirectoryHandle) || null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return handle;
  } catch {
    return null;
  }
}

export async function clearDirectoryHandle(): Promise<void> {
  try {
    const db = await openHandleDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore IDB errors
  }
}
