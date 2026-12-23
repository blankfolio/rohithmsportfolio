import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  getDocsFromServer,
  limit,
  onSnapshot,
  query,
  QuerySnapshot,
  DocumentData,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  predecodeImageUrl,
  saveCachedGallery,
  saveCachedProjects,
} from './projectPreviewCache';
import {
  ASSETS,
  ContactConfig,
  INITIAL_CONTACT,
  INITIAL_PROJECTS,
  ProjectCategory,
  ProjectItem,
  ProjectMediaItem,
} from '../data/portfolioData';

export type AvailabilityStatus = 'available' | 'busy' | 'leave';

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const VALID_CATEGORIES = new Set<ProjectCategory>([
  'GRAPHIC DESIGNS',
  'POSTERS DESIGNS',
  'LOGO DESIGNS',
  'BRAND IDENTITY DESIGNS',
]);

function normalizeId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned.length > 0 && VALID_ID_REGEX.test(cleaned)
    ? cleaned
    : `project_${Date.now()}`;
}

export function subscribeAvailability(
  onData: (status: AvailabilityStatus, existsInDb: boolean) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'siteAvailability/current';
  return onSnapshot(
    doc(db, 'siteAvailability', 'current'),
    (snap) => {
      if (!snap.exists()) {
        onData('available', false);
        return;
      }
      const status = snap.data().status;
      if (status === 'available' || status === 'busy' || status === 'leave') {
        onData(status, true);
      } else {
        onData('available', true);
      }
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeContact(
  onData: (config: ContactConfig, existsInDb: boolean) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'siteContact/current';
  return onSnapshot(
    doc(db, 'siteContact', 'current'),
    (snap) => {
      if (!snap.exists()) {
        onData(INITIAL_CONTACT, false);
        return;
      }
      const data = snap.data();
      onData(
        {
          email: typeof data.email === 'string' ? data.email : '',
          phone: typeof data.phone === 'string' ? data.phone : '',
          socialLinks: [
            {
              id: 'pinterest',
              label: 'Pinterest',
              icon: ASSETS.socialPinterest,
              url: typeof data.pinterestUrl === 'string' ? data.pinterestUrl : '',
              placeholderHint: 'https://pinterest.com/...',
            },
            {
              id: 'threads',
              label: 'Threads',
              icon: ASSETS.socialThreads,
              url: typeof data.threadsUrl === 'string' ? data.threadsUrl : '',
              placeholderHint: 'https://threads.net/@...',
            },
            {
              id: 'whatsapp',
              label: 'WhatsApp',
              icon: ASSETS.socialWhatsApp,
              url: typeof data.whatsappUrl === 'string' ? data.whatsappUrl : '',
              placeholderHint: 'https://wa.me/...',
            },
            {
              id: 'instagram',
              label: 'Instagram',
              icon: ASSETS.socialInstagram,
              url: typeof data.instagramUrl === 'string' ? data.instagramUrl : '',
              placeholderHint: 'https://instagram.com/...',
            },
          ],
        },
        true
      );
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

function mapProjectsSnapshot(snapshot: QuerySnapshot<DocumentData>): {
  rows: ProjectItem[];
  ids: Set<string>;
} {
  const ids = new Set<string>();
  const rows: ProjectItem[] = [];

  snapshot.forEach((docSnap) => {
    const d = docSnap.data();
    ids.add(docSnap.id);
    const rawCategory = d.category as ProjectCategory;
    const category = VALID_CATEGORIES.has(rawCategory) ? rawCategory : 'POSTERS DESIGNS';
    const ts = d.createdAt;
    const createdAtMs =
      ts && typeof ts.toMillis === 'function' ? ts.toMillis() : undefined;
    rows.push({
      id: docSnap.id,
      slotNumber: typeof d.slotNumber === 'string' ? d.slotNumber : '01',
      orderIndex: typeof d.orderIndex === 'number' ? d.orderIndex : 9999,
      createdAtMs,
      title: typeof d.title === 'string' ? d.title : `Project ${d.slotNumber || '01'}`,
      category,
      description: typeof d.description === 'string' ? d.description : '',
      imageUrl: typeof d.imageUrl === 'string' ? d.imageUrl : '',
      additionalImages: Array.isArray(d.additionalImages)
        ? d.additionalImages.filter((item): item is string => typeof item === 'string')
        : [],
      galleryCount: typeof d.galleryCount === 'number' ? d.galleryCount : 0,
      year: typeof d.year === 'string' ? d.year : '',
    });
  });

  rows.sort(
    (a, b) =>
      (a.orderIndex ?? 9999) - (b.orderIndex ?? 9999) ||
      (a.createdAtMs ?? 0) - (b.createdAtMs ?? 0) ||
      a.slotNumber.localeCompare(b.slotNumber)
  );
  return { rows, ids };
}

export async function fetchProjectsOnce(isOwner: boolean): Promise<{
  projects: ProjectItem[];
  existingIds: Set<string>;
  hasRemoteDocs: boolean;
}> {
  const path = 'projects';
  const projectsRef = collection(db, 'projects');
  const q = isOwner
    ? query(projectsRef, limit(200))
    : query(projectsRef, where('isPublished', '==', true), limit(200));

  try {
    let snapshot: QuerySnapshot<DocumentData>;
    try {
      snapshot = await getDocsFromServer(q);
    } catch {
      snapshot = await getDocs(q);
    }

    if (snapshot.empty) {
      return { projects: INITIAL_PROJECTS, existingIds: new Set<string>(), hasRemoteDocs: false };
    }

    const { rows, ids } = mapProjectsSnapshot(snapshot);
    void saveCachedProjects(rows);
    rows.forEach((row) => {
      if (row.imageUrl) predecodeImageUrl(row.imageUrl);
    });
    return { projects: rows, existingIds: ids, hasRemoteDocs: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeProjects(
  isOwner: boolean,
  onData: (projects: ProjectItem[], existingIds: Set<string>, hasRemoteDocs: boolean) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'projects';
  const projectsRef = collection(db, 'projects');
  const q = isOwner
    ? query(projectsRef, limit(200))
    : query(projectsRef, where('isPublished', '==', true), limit(200));
  let unsubscribed = false;

  const unsubscribe = onSnapshot(
    q,
    (snapshot) => {
      if (unsubscribed) return;
      if (snapshot.empty) {
        // Avoid flashing empty placeholder cards from an unhydrated local cache before the server replies
        if (snapshot.metadata.fromCache) return;
        onData(INITIAL_PROJECTS, new Set<string>(), false);
        return;
      }

      const { rows, ids } = mapProjectsSnapshot(snapshot);
      void saveCachedProjects(rows);
      rows.forEach((row) => {
        if (row.imageUrl) predecodeImageUrl(row.imageUrl);
      });
      onData(rows, ids, true);
    },
    (error) => {
      // Fallback to a one-time read for mobile networks where WebChannel streams intermittently drop
      void fetchProjectsOnce(isOwner)
        .then((res) => {
          if (unsubscribed) return;
          onData(res.projects, res.existingIds, res.hasRemoteDocs);
        })
        .catch(() => {
          if (unsubscribed) return;
          if (onError) onError(error);
          try {
            handleFirestoreError(error, OperationType.LIST, path);
          } catch {
            // Logged by handleFirestoreError; avoid crashing listener teardown
          }
        });
    }
  );

  return () => {
    unsubscribed = true;
    unsubscribe();
  };
}

export async function saveAvailabilityStatus(
  status: AvailabilityStatus,
  ownerUid: string
): Promise<void> {
  const path = 'siteAvailability/current';
  try {
    await setDoc(doc(db, 'siteAvailability', 'current'), {
      status,
      updatedAt: serverTimestamp(),
      updatedBy: normalizeId(ownerUid),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveContactDetails(config: ContactConfig, ownerUid: string): Promise<void> {
  const path = 'siteContact/current';
  const findUrl = (id: 'pinterest' | 'threads' | 'whatsapp' | 'instagram') =>
    (config.socialLinks.find((s) => s.id === id)?.url || '').trim().slice(0, 500);

  try {
    await setDoc(doc(db, 'siteContact', 'current'), {
      email: config.email.trim().slice(0, 200),
      phone: (config.phone || '').trim().slice(0, 40),
      pinterestUrl: findUrl('pinterest'),
      threadsUrl: findUrl('threads'),
      whatsappUrl: findUrl('whatsapp'),
      instagramUrl: findUrl('instagram'),
      updatedAt: serverTimestamp(),
      updatedBy: normalizeId(ownerUid),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveProjectRecord(
  project: ProjectItem,
  orderIndex: number,
  ownerUid: string,
  existsInFirestore: boolean
): Promise<void> {
  const safeId = normalizeId(project.id);
  const path = `projects/${safeId}`;
  const safeCategory: ProjectCategory = VALID_CATEGORIES.has(project.category)
    ? project.category
    : 'POSTERS DESIGNS';

  const sanitizedExtras = project.additionalImages
    .filter((img) => typeof img === 'string' && img.length <= 350000)
    .slice(0, 6);

  const mutableFields = {
    slotNumber: (project.slotNumber || '01').trim().slice(0, 12),
    orderIndex: Math.max(0, Math.min(10000, Math.floor(orderIndex))),
    title: (project.title || `Project ${project.slotNumber || '01'}`).trim().slice(0, 160),
    category: safeCategory,
    description: (project.description || '').slice(0, 4000),
    imageUrl: (project.imageUrl || '').slice(0, 850000),
    additionalImages: sanitizedExtras,
    galleryCount: Math.max(0, Math.min(500, Math.floor(project.galleryCount ?? 0))),
    year: (project.year || '').trim().slice(0, 24),
    isPublished: true,
    updatedAt: serverTimestamp(),
  };

  try {
    const docRef = doc(db, 'projects', safeId);
    if (existsInFirestore) {
      await updateDoc(docRef, mutableFields);
    } else {
      await setDoc(docRef, {
        id: safeId,
        ...mutableFields,
        ownerId: normalizeId(ownerUid),
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      existsInFirestore ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function deleteProjectRecord(projectId: string): Promise<void> {
  const safeId = normalizeId(projectId);
  const path = `projects/${safeId}`;
  try {
    const gallerySnap = await getDocs(collection(db, 'projects', safeId, 'gallery'));
    const allRefs = [
      ...gallerySnap.docs.map((mediaDoc) => doc(db, 'projects', safeId, 'gallery', mediaDoc.id)),
      doc(db, 'projects', safeId),
    ];
    for (let i = 0; i < allRefs.length; i += 400) {
      const batch = writeBatch(db);
      for (const ref of allRefs.slice(i, i + 400)) {
        batch.delete(ref);
      }
      await batch.commit();
    }
    void saveCachedGallery(safeId, []);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeProjectGallery(
  projectId: string,
  isOwner: boolean,
  onData: (items: ProjectMediaItem[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const safeProjectId = normalizeId(projectId);
  const path = `projects/${safeProjectId}/gallery`;
  const galleryRef = collection(db, 'projects', safeProjectId, 'gallery');
  const q = isOwner ? galleryRef : query(galleryRef, where('isPublished', '==', true));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: ProjectMediaItem[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        if (typeof d.imageUrl === 'string' && d.imageUrl.length > 0) {
          items.push({
            id: docSnap.id,
            projectId: safeProjectId,
            imageUrl: d.imageUrl,
            caption: typeof d.caption === 'string' ? d.caption : '',
            orderIndex: typeof d.orderIndex === 'number' ? d.orderIndex : 0,
          });
        }
      });
      items.sort((a, b) => a.orderIndex - b.orderIndex || a.id.localeCompare(b.id));
      void saveCachedGallery(safeProjectId, items);
      items.forEach((item) => predecodeImageUrl(item.imageUrl));
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function addProjectGalleryImages(
  projectId: string,
  imageUrls: string[],
  startingOrderIndex: number,
  ownerUid: string,
  currentTotalCount: number,
  captions?: string[]
): Promise<void> {
  const safeProjectId = normalizeId(projectId);
  const safeOwnerUid = normalizeId(ownerUid);
  const entries = imageUrls
    .map((url, idx) => ({
      url,
      caption: (captions?.[idx] || '').trim().slice(0, 160),
    }))
    .filter((entry) => typeof entry.url === 'string' && entry.url.length > 0 && entry.url.length <= 850000);
  if (entries.length === 0) return;

  try {
    await Promise.all(
      entries.map((entry, idx) => {
        const mediaId = `media_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 7)}`;
        return setDoc(doc(db, 'projects', safeProjectId, 'gallery', mediaId), {
          id: mediaId,
          projectId: safeProjectId,
          imageUrl: entry.url,
          caption: entry.caption,
          orderIndex: Math.max(0, Math.min(10000, Math.floor(startingOrderIndex + idx))),
          isPublished: true,
          ownerId: safeOwnerUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      })
    );
    await updateDoc(doc(db, 'projects', safeProjectId), {
      galleryCount: Math.max(0, Math.min(500, currentTotalCount + entries.length)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `projects/${safeProjectId}/gallery`);
  }
}

export async function updateProjectGalleryImageCaption(
  projectId: string,
  mediaId: string,
  caption: string
): Promise<void> {
  const safeProjectId = normalizeId(projectId);
  const safeMediaId = normalizeId(mediaId);
  const path = `projects/${safeProjectId}/gallery/${safeMediaId}`;
  try {
    await updateDoc(doc(db, 'projects', safeProjectId, 'gallery', safeMediaId), {
      caption: caption.trim().slice(0, 160),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveCoverGalleryCaption(
  projectId: string,
  coverImageUrl: string,
  caption: string,
  ownerUid: string,
  currentGalleryCount: number
): Promise<void> {
  const safeProjectId = normalizeId(projectId);
  const safeOwnerUid = normalizeId(ownerUid);
  const safeUrl = coverImageUrl.slice(0, 850000);
  if (!safeUrl) return;
  const mediaId = normalizeId(`cover_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);
  const path = `projects/${safeProjectId}/gallery/${mediaId}`;
  try {
    await setDoc(doc(db, 'projects', safeProjectId, 'gallery', mediaId), {
      id: mediaId,
      projectId: safeProjectId,
      imageUrl: safeUrl,
      caption: caption.trim().slice(0, 160),
      orderIndex: 0,
      isPublished: true,
      ownerId: safeOwnerUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'projects', safeProjectId), {
      galleryCount: Math.max(1, Math.min(500, currentGalleryCount + 1)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteProjectGalleryImage(
  projectId: string,
  mediaId: string,
  remainingCount: number
): Promise<void> {
  const safeProjectId = normalizeId(projectId);
  const safeMediaId = normalizeId(mediaId);
  const path = `projects/${safeProjectId}/gallery/${safeMediaId}`;
  try {
    await deleteDoc(doc(db, 'projects', safeProjectId, 'gallery', safeMediaId));
    await updateDoc(doc(db, 'projects', safeProjectId), {
      galleryCount: Math.max(0, Math.min(500, remainingCount)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedProjectsToFirestore(
  projects: ProjectItem[],
  ownerUid: string
): Promise<void> {
  await Promise.all(
    projects.map((proj, idx) => saveProjectRecord(proj, idx, ownerUid, false))
  );
}

export async function fetchProjectGalleryItems(
  projectId: string,
  isOwner: boolean
): Promise<ProjectMediaItem[]> {
  const safeProjectId = normalizeId(projectId);
  const path = `projects/${safeProjectId}/gallery`;
  const galleryRef = collection(db, 'projects', safeProjectId, 'gallery');
  const q = isOwner ? galleryRef : query(galleryRef, where('isPublished', '==', true));

  try {
    const snapshot = await getDocs(q);
    const items: ProjectMediaItem[] = [];
    snapshot.forEach((docSnap) => {
      const d = docSnap.data();
      if (typeof d.imageUrl === 'string' && d.imageUrl.length > 0) {
        items.push({
          id: docSnap.id,
          projectId: safeProjectId,
          imageUrl: d.imageUrl,
          caption: typeof d.caption === 'string' ? d.caption : '',
          orderIndex: typeof d.orderIndex === 'number' ? d.orderIndex : 0,
        });
      }
    });
    items.sort((a, b) => a.orderIndex - b.orderIndex || a.id.localeCompare(b.id));
    void saveCachedGallery(safeProjectId, items);
    items.forEach((item) => predecodeImageUrl(item.imageUrl));
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchProjectGalleryUrls(
  projectId: string,
  isOwner: boolean
): Promise<string[]> {
  const items = await fetchProjectGalleryItems(projectId, isOwner);
  return items.map((item) => item.imageUrl);
}

export interface FolderGalleryInput {
  imageUrl: string;
  caption: string;
}

function buildDeterministicMediaId(caption: string, idx: number): string {
  const normalized = `${idx}:${caption.trim().toLowerCase()}`;
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i++) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).padStart(8, '0');
  return normalizeId(`media_${String(idx).padStart(3, '0')}_${hex}`);
}

export async function syncFolderProjectToFirestore(params: {
  project: ProjectItem;
  galleryImages: FolderGalleryInput[];
  orderIndex: number;
  ownerUid: string;
  existsInFirestore: boolean;
  skipExistingGalleryRead?: boolean;
}): Promise<ProjectMediaItem[]> {
  const {
    project,
    galleryImages,
    orderIndex,
    ownerUid,
    existsInFirestore,
    skipExistingGalleryRead = false,
  } = params;
  const safeId = normalizeId(project.id);
  const safeOwnerUid = normalizeId(ownerUid);
  const safeCategory: ProjectCategory = VALID_CATEGORIES.has(project.category)
    ? project.category
    : 'POSTERS DESIGNS';
  const validGallery = galleryImages.filter(
    (g) => typeof g.imageUrl === 'string' && g.imageUrl.length > 0 && g.imageUrl.length <= 850000
  );

  const mutableProjectFields = {
    slotNumber: (project.slotNumber || '01').trim().slice(0, 12) || '01',
    orderIndex: Math.max(0, Math.min(10000, Math.floor(orderIndex))),
    title: (project.title || `Project ${project.slotNumber || '01'}`).trim().slice(0, 160) || 'Untitled Work',
    category: safeCategory,
    description: (project.description || '').slice(0, 4000),
    imageUrl: (project.imageUrl || '').slice(0, 850000),
    additionalImages: [] as string[],
    galleryCount: Math.max(0, Math.min(500, Math.floor(validGallery.length))),
    year: (project.year || '').trim().slice(0, 24),
    isPublished: true,
    updatedAt: serverTimestamp(),
  };

  const galleryPath = `projects/${safeId}/gallery`;
  const savedItems: ProjectMediaItem[] = validGallery.map((entry, idx) => {
    const caption = (entry.caption || '').trim().slice(0, 160);
    return {
      id: buildDeterministicMediaId(caption, idx),
      projectId: safeId,
      imageUrl: entry.imageUrl,
      caption,
      orderIndex: Math.max(0, Math.min(10000, idx)),
      isPublished: true,
    };
  });

  const parentRef = doc(db, 'projects', safeId);
  let createdParent = false;

  try {
    const existingIds: string[] = [];
    if (existsInFirestore && !skipExistingGalleryRead) {
      const existingSnap = await getDocs(collection(db, 'projects', safeId, 'gallery'));
      existingSnap.docs.forEach((d) => existingIds.push(d.id));
    }

    const nextIds = new Set(savedItems.map((item) => item.id));
    const galleryOps: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

    // Firestore rules check exists()/get() against pre-batch state, so commit
    // new parent documents BEFORE writing any subcollection gallery documents.
    if (!existsInFirestore) {
      await setDoc(parentRef, {
        id: safeId,
        ...mutableProjectFields,
        ownerId: safeOwnerUid,
        createdAt: serverTimestamp(),
      });
      createdParent = true;
    } else {
      galleryOps.push((batch) => batch.update(parentRef, mutableProjectFields));
    }

    // Delete removed/stale gallery docs inside the batch(es)
    existingIds.forEach((oldId) => {
      if (!nextIds.has(oldId)) {
        galleryOps.push((batch) => batch.delete(doc(db, 'projects', safeId, 'gallery', oldId)));
      }
    });

    // Write incoming gallery docs with deterministic IDs
    savedItems.forEach((item) => {
      galleryOps.push((batch) =>
        batch.set(doc(db, 'projects', safeId, 'gallery', item.id), {
          id: item.id,
          projectId: safeId,
          imageUrl: item.imageUrl,
          caption: item.caption,
          orderIndex: item.orderIndex,
          isPublished: true,
          ownerId: safeOwnerUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    });

    // Firestore batch limit is 500 ops; chunk safely at 400
    for (let i = 0; i < galleryOps.length; i += 400) {
      const batch = writeBatch(db);
      for (const apply of galleryOps.slice(i, i + 400)) {
        apply(batch);
      }
      await batch.commit();
    }

    void saveCachedGallery(safeId, savedItems);
    savedItems.slice(0, 2).forEach((item) => predecodeImageUrl(item.imageUrl));
    return savedItems;
  } catch (error) {
    if (createdParent) {
      try {
        await deleteDoc(parentRef);
      } catch {
        // Best-effort cleanup of orphan parent doc
      }
    }
    handleFirestoreError(error, createdParent ? OperationType.WRITE : OperationType.CREATE, createdParent ? galleryPath : `projects/${safeId}`);
    throw error;
  }
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

async function decodeImageSource(file: File): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => {
          try {
            bitmap.close();
          } catch {
            // Ignore close error
          }
        },
      };
    } catch {
      // Fall through to HTMLImageElement + object URL fallback
    }
  }

  const objectUrl = URL.createObjectURL(file);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode the selected image.'));
    };
    img.src = objectUrl;
  });
}

export async function optimizeImageForFirestore(
  file: File,
  maxDataUrlLength = 420000,
  maxDimension = 1400
): Promise<string> {
  const lowerName = file.name.toLowerCase();
  const isSvg = file.type === 'image/svg+xml' || lowerName.endsWith('.svg');
  const isAlreadyCompactFormat =
    file.type === 'image/webp' ||
    file.type === 'image/jpeg' ||
    file.type === 'image/gif' ||
    /\.(webp|jpe?g|gif)$/i.test(lowerName);

  // Fast path: skip canvas work for tiny SVGs or already-compact WebP/JPEG/GIF files
  const maxRawFastBytes = isSvg
    ? Math.floor(maxDataUrlLength * 0.72)
    : Math.min(220 * 1024, Math.floor(maxDataUrlLength * 0.72));
  if ((isSvg || isAlreadyCompactFormat) && file.size > 0 && file.size <= maxRawFastBytes) {
    const rawDataUrl = await readFileAsDataUrl(file);
    if (rawDataUrl.length <= maxDataUrlLength) {
      return rawDataUrl;
    }
  }

  const decoded = await decodeImageSource(file);
  try {
    const dimensionPasses = [maxDimension, 1080, 840].filter(
      (dim, idx, arr) => idx === 0 || (dim < maxDimension && arr.indexOf(dim) === idx)
    );
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Image processing is not supported in this browser.');
    }

    for (let passIdx = 0; passIdx < dimensionPasses.length; passIdx++) {
      const targetMax = dimensionPasses[passIdx];
      const scale = Math.min(1, targetMax / Math.max(decoded.width, decoded.height, 1));
      const targetWidth = Math.max(1, Math.round(decoded.width * scale));
      const targetHeight = Math.max(1, Math.round(decoded.height * scale));
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      ctx.clearRect(0, 0, targetWidth, targetHeight);
      ctx.drawImage(decoded.source, 0, 0, targetWidth, targetHeight);

      const candidates: Array<{ mime: string; quality: number }> =
        passIdx === 0
          ? [
              { mime: 'image/webp', quality: 0.82 },
              { mime: 'image/webp', quality: 0.66 },
              { mime: 'image/jpeg', quality: 0.76 },
            ]
          : passIdx === 1
            ? [
                { mime: 'image/webp', quality: 0.68 },
                { mime: 'image/jpeg', quality: 0.64 },
              ]
            : [
                { mime: 'image/webp', quality: 0.56 },
                { mime: 'image/jpeg', quality: 0.54 },
              ];

      for (const candidate of candidates) {
        const encoded = canvas.toDataURL(candidate.mime, candidate.quality);
        if (encoded.length <= maxDataUrlLength) {
          return encoded;
        }
      }
    }

    throw new Error('Image is too large even after compression. Please use a smaller image file.');
  } finally {
    decoded.cleanup();
  }
}

export type RatingValue = 1 | 2 | 3 | 4 | 5;

export interface PortfolioRatingSummary {
  average: number;
  totalCount: number;
  counts: Record<RatingValue, number>;
}

export interface HireInquiryInput {
  name: string;
  hiringAs: string;
  workBrief: string;
  email: string;
}

export interface HireInquiryRecord extends HireInquiryInput {
  id: string;
  createdAtMs: number;
}

const RATING_EPOCH_PREFIX = 'r2_';
const VOTER_ID_STORAGE_KEY = 'rohith_folio_voter_id_v1';
const LEGACY_MY_RATING_STORAGE_KEY = 'rohith_folio_my_rating_v1';
const MY_RATING_STORAGE_KEY = 'rohith_folio_my_rating_v2';
const MY_RATING_EMAIL_STORAGE_KEY = 'rohith_folio_my_rating_email_v1';

export function getOrCreateVoterId(): string {
  try {
    const existing = window.localStorage.getItem(VOTER_ID_STORAGE_KEY);
    if (existing && VALID_ID_REGEX.test(existing) && existing.length <= 128) {
      return existing;
    }
    const generated = `voter_${Date.now().toString(36)}_${Math.random()
      .toString(36)
      .slice(2, 10)}`.replace(/[^a-zA-Z0-9_-]/g, '_');
    window.localStorage.setItem(VOTER_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `voter_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }
}

export function loadLocalUserRating(): RatingValue | null {
  try {
    window.localStorage.removeItem(LEGACY_MY_RATING_STORAGE_KEY);
    const raw = window.localStorage.getItem(MY_RATING_STORAGE_KEY);
    const num = Number(raw);
    if (num === 1 || num === 2 || num === 3 || num === 4 || num === 5) {
      return num;
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

export function loadLocalUserRatingEmail(): string {
  try {
    return window.localStorage.getItem(MY_RATING_EMAIL_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function saveLocalUserRating(rating: RatingValue, email: string): void {
  try {
    window.localStorage.setItem(MY_RATING_STORAGE_KEY, String(rating));
    window.localStorage.setItem(MY_RATING_EMAIL_STORAGE_KEY, email.trim());
  } catch {
    // Ignore storage write errors
  }
}

export function clearStoredUserRating(): void {
  try {
    window.localStorage.removeItem(MY_RATING_STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_MY_RATING_STORAGE_KEY);
    window.localStorage.removeItem(VOTER_ID_STORAGE_KEY);
  } catch {
    // Ignore storage remove errors
  }
}

export function subscribePortfolioRatings(
  onData: (summary: PortfolioRatingSummary) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'portfolioRatings';
  const ratingsQuery = query(
    collection(db, 'portfolioRatings'),
    where('rating', '>=', 1),
    where('rating', '<=', 5)
  );

  return onSnapshot(
    ratingsQuery,
    (snapshot) => {
      const counts: Record<RatingValue, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      let sum = 0;
      let totalCount = 0;

      snapshot.forEach((docSnap) => {
        if (!docSnap.id.startsWith(RATING_EPOCH_PREFIX)) return;
        const val = docSnap.data().rating;
        if (val === 1 || val === 2 || val === 3 || val === 4 || val === 5) {
          counts[val as RatingValue] += 1;
          sum += val;
          totalCount += 1;
        }
      });

      const average = totalCount > 0 ? sum / totalCount : 0;
      onData({ average, totalCount, counts });
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function submitPortfolioRating(
  rating: RatingValue,
  email: string
): Promise<RatingValue> {
  const cleanEmail = email.trim().slice(0, 200);
  const ratingId = normalizeId(
    `${RATING_EPOCH_PREFIX}${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
  );
  const publicPath = `portfolioRatings/${ratingId}`;
  const publicDocRef = doc(db, 'portfolioRatings', ratingId);
  const privateDocRef = doc(db, 'ratingVoters', ratingId);

  try {
    await setDoc(publicDocRef, {
      id: ratingId,
      rating,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(privateDocRef, {
      id: ratingId,
      email: cleanEmail,
      rating,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    saveLocalUserRating(rating, cleanEmail);
    return rating;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, publicPath);
  }
}

export async function clearLegacyPortfolioRatings(): Promise<void> {
  try {
    const publicQuery = query(
      collection(db, 'portfolioRatings'),
      where('rating', '>=', 1),
      where('rating', '<=', 5)
    );
    const publicSnap = await getDocs(publicQuery);
    const legacyDocs = publicSnap.docs.filter(
      (docSnap) => !docSnap.id.startsWith(RATING_EPOCH_PREFIX)
    );
    for (let i = 0; i < legacyDocs.length; i += 400) {
      const batch = writeBatch(db);
      for (const docSnap of legacyDocs.slice(i, i + 400)) {
        batch.delete(doc(db, 'portfolioRatings', docSnap.id));
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'portfolioRatings');
  }

  try {
    const votersSnap = await getDocs(collection(db, 'ratingVoters'));
    const legacyVoters = votersSnap.docs.filter(
      (docSnap) => !docSnap.id.startsWith(RATING_EPOCH_PREFIX)
    );
    for (let i = 0; i < legacyVoters.length; i += 400) {
      const batch = writeBatch(db);
      for (const docSnap of legacyVoters.slice(i, i + 400)) {
        batch.delete(doc(db, 'ratingVoters', docSnap.id));
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'ratingVoters');
  }
}

export async function clearAllPortfolioRatings(): Promise<void> {
  try {
    const publicQuery = query(
      collection(db, 'portfolioRatings'),
      where('rating', '>=', 1),
      where('rating', '<=', 5)
    );
    const publicSnap = await getDocs(publicQuery);
    for (let i = 0; i < publicSnap.docs.length; i += 400) {
      const batch = writeBatch(db);
      for (const docSnap of publicSnap.docs.slice(i, i + 400)) {
        batch.delete(doc(db, 'portfolioRatings', docSnap.id));
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'portfolioRatings');
  }

  try {
    const votersSnap = await getDocs(collection(db, 'ratingVoters'));
    for (let i = 0; i < votersSnap.docs.length; i += 400) {
      const batch = writeBatch(db);
      for (const docSnap of votersSnap.docs.slice(i, i + 400)) {
        batch.delete(doc(db, 'ratingVoters', docSnap.id));
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'ratingVoters');
  }

  clearStoredUserRating();
}

export async function submitHireInquiry(input: HireInquiryInput): Promise<string> {
  const inquiryId = normalizeId(
    `hire_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
  );
  const path = `hireInquiries/${inquiryId}`;

  const payload = {
    id: inquiryId,
    name: input.name.trim().slice(0, 120),
    hiringAs: input.hiringAs.trim().slice(0, 80),
    workBrief: input.workBrief.trim().slice(0, 4000),
    email: input.email.trim().slice(0, 200),
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'hireInquiries', inquiryId), payload);
    return inquiryId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeHireInquiries(
  isOwner: boolean,
  onData: (inquiries: HireInquiryRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  if (!isOwner) {
    onData([]);
    return () => {};
  }

  const path = 'hireInquiries';
  return onSnapshot(
    collection(db, 'hireInquiries'),
    (snapshot) => {
      const list: HireInquiryRecord[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        const ts = d.createdAt;
        const createdAtMs =
          ts && typeof ts.toMillis === 'function' ? ts.toMillis() : 0;
        list.push({
          id: docSnap.id,
          name: typeof d.name === 'string' ? d.name : '',
          hiringAs: typeof d.hiringAs === 'string' ? d.hiringAs : '',
          workBrief: typeof d.workBrief === 'string' ? d.workBrief : '',
          email: typeof d.email === 'string' ? d.email : '',
          createdAtMs,
        });
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function deleteHireInquiry(inquiryId: string): Promise<void> {
  const safeId = normalizeId(inquiryId);
  const path = `hireInquiries/${safeId}`;
  try {
    await deleteDoc(doc(db, 'hireInquiries', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

