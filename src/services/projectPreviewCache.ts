import { ProjectItem, ProjectMediaItem } from '../data/portfolioData';

const CACHE_DB_NAME = 'rohith_folio_preview_cache_v1';
const CACHE_DB_VERSION = 1;
const STORE_PROJECTS = 'projectsSnapshot';
const STORE_GALLERIES = 'projectGalleries';
const PROJECTS_CACHE_KEY = 'current';

const memoryGalleryCache = new Map<string, ProjectMediaItem[]>();
let memoryProjectsCache: ProjectItem[] | null = null;
const predecodedSrcs = new Set<string>();

function openCacheDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(CACHE_DB_NAME, CACHE_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
          db.createObjectStore(STORE_PROJECTS);
        }
        if (!db.objectStoreNames.contains(STORE_GALLERIES)) {
          db.createObjectStore(STORE_GALLERIES);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function getMemoryCachedProjects(): ProjectItem[] | null {
  return memoryProjectsCache;
}

export async function loadCachedProjects(): Promise<ProjectItem[] | null> {
  if (memoryProjectsCache && memoryProjectsCache.length > 0) {
    return memoryProjectsCache;
  }
  const db = await openCacheDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_PROJECTS, 'readonly');
      const req = tx.objectStore(STORE_PROJECTS).get(PROJECTS_CACHE_KEY);
      req.onsuccess = () => {
        const val = req.result;
        if (Array.isArray(val) && val.length > 0) {
          memoryProjectsCache = val as ProjectItem[];
          resolve(memoryProjectsCache);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveCachedProjects(projects: ProjectItem[]): Promise<void> {
  memoryProjectsCache = projects;
  const db = await openCacheDb();
  if (!db) return;
  try {
    const tx = db.transaction(STORE_PROJECTS, 'readwrite');
    tx.objectStore(STORE_PROJECTS).put(projects, PROJECTS_CACHE_KEY);
  } catch {
    // Ignore IndexedDB quota/private-mode errors
  }
}

export function getMemoryCachedGallery(projectId: string): ProjectMediaItem[] | null {
  return memoryGalleryCache.get(projectId) || null;
}

export function getAllMemoryCachedGalleries(): Record<string, ProjectMediaItem[]> {
  const out: Record<string, ProjectMediaItem[]> = {};
  memoryGalleryCache.forEach((items, projectId) => {
    out[projectId] = items;
  });
  return out;
}

export function getAllMemoryCachedGalleryUrls(): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  memoryGalleryCache.forEach((items, projectId) => {
    out[projectId] = items.map((item) => item.imageUrl);
  });
  return out;
}

export async function loadCachedGallery(projectId: string): Promise<ProjectMediaItem[] | null> {
  const mem = memoryGalleryCache.get(projectId);
  if (mem) return mem;
  const db = await openCacheDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_GALLERIES, 'readonly');
      const req = tx.objectStore(STORE_GALLERIES).get(projectId);
      req.onsuccess = () => {
        const val = req.result;
        if (Array.isArray(val)) {
          const items = val as ProjectMediaItem[];
          memoryGalleryCache.set(projectId, items);
          resolve(items);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadAllCachedGalleryItems(): Promise<Record<string, ProjectMediaItem[]>> {
  const out = getAllMemoryCachedGalleries();
  const db = await openCacheDb();
  if (!db) return out;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_GALLERIES, 'readonly');
      const store = tx.objectStore(STORE_GALLERIES);
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          const projectId = String(cursor.key);
          const val = cursor.value;
          if (Array.isArray(val)) {
            const items = val as ProjectMediaItem[];
            memoryGalleryCache.set(projectId, items);
            out[projectId] = items;
          }
          cursor.continue();
        } else {
          resolve(out);
        }
      };
      req.onerror = () => resolve(out);
    } catch {
      resolve(out);
    }
  });
}

export async function loadAllCachedGalleries(): Promise<Record<string, string[]>> {
  const itemMap = await loadAllCachedGalleryItems();
  const out: Record<string, string[]> = {};
  Object.entries(itemMap).forEach(([projectId, items]) => {
    out[projectId] = items.map((item) => item.imageUrl);
  });
  return out;
}

export async function saveCachedGallery(
  projectId: string,
  items: ProjectMediaItem[]
): Promise<void> {
  memoryGalleryCache.set(projectId, items);
  const db = await openCacheDb();
  if (!db) return;
  try {
    const tx = db.transaction(STORE_GALLERIES, 'readwrite');
    tx.objectStore(STORE_GALLERIES).put(items, projectId);
  } catch {
    // Ignore IndexedDB errors
  }
}

export function predecodeImageUrl(src: string): void {
  if (!src || predecodedSrcs.has(src) || typeof Image === 'undefined') return;
  predecodedSrcs.add(src);
  const img = new Image();
  img.decoding = 'async';
  img.src = src;
  if (typeof img.decode === 'function') {
    img.decode().catch(() => {
      // Ignore decode failure on unmounted/corrupt assets
    });
  }
}
