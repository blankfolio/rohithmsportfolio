import { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { flushSync } from 'react-dom';
import { MotionConfig, AnimatePresence, motion } from 'motion/react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { X, ShieldCheck, LogOut, Upload, Settings2, Trash2 } from 'lucide-react';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { EditorialRibbon } from './components/EditorialRibbon';
import { IntroSection } from './components/IntroSection';
import { ProjectsCarouselSection } from './components/ProjectsCarouselSection';
import { AboutSection } from './components/AboutSection';
import { RatingSection, RatingModal } from './components/RatingSection';
import { ContactSection } from './components/ContactSection';
import { Footer } from './components/Footer';
import { ScrollToTopButton } from './components/ScrollToTopButton';
import { ScrollProgressBar } from './components/ScrollProgressBar';
import { ProjectDetailModal } from './components/ProjectDetailModal';
import { AllProjectsModal } from './components/AllProjectsModal';
import { HireMeModal } from './components/HireMeModal';
import {
  ManualUploadModal,
  GroupUploadPayload,
  IndividualUploadPayload,
} from './components/ManualUploadModal';
import { MagneticDotGrid } from './components/MagneticDotGrid';
import { InitialLoader } from './components/InitialLoader';
import { auth, googleProvider, OWNER_EMAIL } from './lib/firebase';
import {
  addProjectGalleryImages,
  AvailabilityStatus,
  clearAllPortfolioRatings,
  clearLegacyPortfolioRatings,
  clearStoredUserRating,
  deleteHireInquiry,
  deleteProjectGalleryImage,
  deleteProjectRecord,
  HireInquiryRecord,
  loadLocalUserRating,
  loadLocalUserRatingEmail,
  optimizeImageForFirestore,
  PortfolioRatingSummary,
  RatingValue,
  saveAvailabilityStatus,
  saveContactDetails,
  saveCoverGalleryCaption,
  saveProjectRecord,
  seedProjectsToFirestore,
  submitPortfolioRating,
  subscribeAvailability,
  subscribeContact,
  subscribeHireInquiries,
  subscribePortfolioRatings,
  subscribeProjects,
  syncFolderProjectToFirestore,
  updateProjectGalleryImageCaption,
} from './services/portfolioFirestore';
import {
  getMemoryCachedProjects,
  loadCachedProjects,
} from './services/projectPreviewCache';
import {
  ProjectItem,
  ProjectCategory,
  ContactConfig,
  INITIAL_CONTACT,
  INITIAL_PROJECTS,
  loadStoredContact,
  loadStoredProjects,
} from './data/portfolioData';
import { dedupeProjects } from './utils/dedupeProjects';

const THEME_STORAGE_KEY = 'rohith_folio_theme_v1';
const AVAILABILITY_STORAGE_KEY = 'rohith_folio_availability_v1';
const RATINGS_WIPED_FLAG_KEY = 'rohith_folio_ratings_wiped_v2';

type ThemeMode = 'light' | 'dark';

function loadStoredTheme(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore storage read errors
  }
  return 'light';
}

function loadLegacyAvailability(): AvailabilityStatus {
  try {
    const saved = window.localStorage.getItem(AVAILABILITY_STORAGE_KEY);
    if (saved === 'available' || saved === 'busy' || saved === 'leave') return saved;
  } catch {
    // Ignore storage read errors
  }
  return 'available';
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [availability, setAvailability] = useState<AvailabilityStatus>('available');
  const [availabilityInDb, setAvailabilityInDb] = useState<boolean | null>(null);

  const [projects, setProjects] = useState<ProjectItem[]>(() => getMemoryCachedProjects() || []);
  const [firestoreProjectIds, setFirestoreProjectIds] = useState<Set<string>>(new Set());
  const [projectsInDb, setProjectsInDb] = useState<boolean | null>(null);

  const [contactConfig, setContactConfig] = useState<ContactConfig>(INITIAL_CONTACT);
  const [contactInDb, setContactInDb] = useState<boolean | null>(null);

  const [activeFilter, setActiveFilter] = useState<ProjectCategory | 'ALL'>('ALL');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [selectedInitialVisualIndex, setSelectedInitialVisualIndex] = useState<number>(0);
  const [galleryRefreshToken, setGalleryRefreshToken] = useState<number>(0);
  const [viewAllOpen, setViewAllOpen] = useState(false);
  const [hireMeOpen, setHireMeOpen] = useState(false);
  const [ratingModalOpen, setRatingModalOpen] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [editContactSignal, setEditContactSignal] = useState(0);
  const [ownerModalOpen, setOwnerModalOpen] = useState(false);
  const [showIntroLoader, setShowIntroLoader] = useState(true);
  const [theme, setTheme] = useState<ThemeMode>(() => loadStoredTheme());

  const [ratingSummary, setRatingSummary] = useState<PortfolioRatingSummary>({
    average: 0,
    totalCount: 0,
    counts: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  });
  const [userRating, setUserRating] = useState<RatingValue | null>(() => loadLocalUserRating());
  const [savedRatingEmail, setSavedRatingEmail] = useState<string>(() =>
    loadLocalUserRatingEmail()
  );
  const [ratingSubmitting, setRatingSubmitting] = useState(false);
  const [clearingRatings, setClearingRatings] = useState(false);
  const [hireInquiries, setHireInquiries] = useState<HireInquiryRecord[]>([]);

  const seededAttemptedRef = useRef(false);
  const ratingsWipeAttemptedRef = useRef(false);
  const projectsRef = useRef<ProjectItem[]>(projects);
  const firestoreProjectIdsRef = useRef<Set<string>>(new Set());

  const isOwner = Boolean(
    user && user.emailVerified && user.email?.toLowerCase() === OWNER_EMAIL.toLowerCase()
  );

  useEffect(() => {
    projectsRef.current = projects;
  }, [projects]);

  useEffect(() => {
    firestoreProjectIdsRef.current = firestoreProjectIds;
  }, [firestoreProjectIds]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage write errors
    }
  }, [theme]);

  useEffect(() => {
    let cancelled = false;
    void loadCachedProjects().then((cached) => {
      if (!cancelled && cached && cached.length > 0) {
        setProjects((prev) => (prev.length === 0 ? cached : prev));
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        seededAttemptedRef.current = false;
        ratingsWipeAttemptedRef.current = false;
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsubAvailability = subscribeAvailability(
      (status, existsInDb) => {
        setAvailability(status);
        setAvailabilityInDb(existsInDb);
      },
      () => {
        setAvailabilityInDb(false);
      }
    );

    const unsubContact = subscribeContact(
      (config, existsInDb) => {
        setContactConfig(config);
        setContactInDb(existsInDb);
      },
      () => {
        setContactInDb(false);
      }
    );

    const unsubProjects = subscribeProjects(
      isOwner,
      (list, ids, hasRemoteDocs) => {
        setProjects(list);
        setFirestoreProjectIds(ids);
        setProjectsInDb(hasRemoteDocs);
      },
      () => {
        setProjects((prev) => (prev.length > 0 ? prev : INITIAL_PROJECTS));
        setProjectsInDb(false);
      }
    );

    const unsubRatings = subscribePortfolioRatings(
      (summary) => {
        setRatingSummary(summary);
        if (summary.totalCount === 0) {
          clearStoredUserRating();
          setUserRating(null);
        }
      },
      () => {
        // Keep last known summary on transient error
      }
    );

    const unsubInquiries = subscribeHireInquiries(
      isOwner,
      (list) => {
        setHireInquiries(list);
      },
      () => {
        setHireInquiries([]);
      }
    );

    return () => {
      unsubAvailability();
      unsubContact();
      unsubProjects();
      unsubRatings();
      unsubInquiries();
    };
  }, [isOwner]);

  // Seed initial portfolio data cleanly the first time the verified owner signs in
  useEffect(() => {
    if (!isOwner || !user || seededAttemptedRef.current) return;
    if (availabilityInDb === null || contactInDb === null || projectsInDb === null) return;

    seededAttemptedRef.current = true;

    const runInitialSeed = async () => {
      try {
        if (!availabilityInDb) {
          await saveAvailabilityStatus(loadLegacyAvailability(), user.uid);
        }
        if (!contactInDb) {
          await saveContactDetails(loadStoredContact(), user.uid);
        }
        if (!projectsInDb) {
          const initial = loadStoredProjects();
          await seedProjectsToFirestore(initial, user.uid);
        }
      } catch (err) {
        console.error('Failed to seed initial portfolio data:', err);
      }
    };

    void runInitialSeed();
  }, [isOwner, user, availabilityInDb, contactInDb, projectsInDb]);

  // Remove any pre-existing ratings once when the verified owner session is active
  useEffect(() => {
    if (!isOwner || !user || ratingsWipeAttemptedRef.current) return;
    ratingsWipeAttemptedRef.current = true;

    let alreadyWiped = false;
    try {
      alreadyWiped = window.localStorage.getItem(RATINGS_WIPED_FLAG_KEY) === 'done';
    } catch {
      alreadyWiped = false;
    }
    if (alreadyWiped) return;

    const wipeExistingRatings = async () => {
      try {
        await clearLegacyPortfolioRatings();
        try {
          window.localStorage.setItem(RATINGS_WIPED_FLAG_KEY, 'done');
        } catch {
          // Ignore storage write errors
        }
      } catch (err) {
        console.error('Failed to clear legacy ratings:', err);
      }
    };

    void wipeExistingRatings();
  }, [isOwner, user]);

  useEffect(() => {
    const checkOwnerTrigger = () => {
      const hashMatch = window.location.hash.toLowerCase() === '#owner';
      const searchParams = new URLSearchParams(window.location.search);
      const queryMatch = searchParams.has('owner');
      if (hashMatch || queryMatch) {
        setOwnerModalOpen(true);
      }
    };

    checkOwnerTrigger();
    window.addEventListener('hashchange', checkOwnerTrigger);

    const handleKeyShortcut = (e: KeyboardEvent) => {
      const isLoginShortcut =
        ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'l') ||
        (e.altKey && e.shiftKey && e.key.toLowerCase() === 'o');
      if (isLoginShortcut) {
        e.preventDefault();
        setOwnerModalOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyShortcut);
    return () => {
      window.removeEventListener('hashchange', checkOwnerTrigger);
      window.removeEventListener('keydown', handleKeyShortcut);
    };
  }, []);

  const closeOwnerModal = useCallback(() => {
    setOwnerModalOpen(false);
    setAuthError(null);
    if (
      window.location.hash.toLowerCase() === '#owner' ||
      new URLSearchParams(window.location.search).has('owner')
    ) {
      const cleanUrl = `${window.location.pathname}`;
      window.history.replaceState(null, '', cleanUrl);
    }
  }, []);

  const handleSignInOwner = useCallback(async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (
        !result.user.emailVerified ||
        result.user.email?.toLowerCase() !== OWNER_EMAIL.toLowerCase()
      ) {
        setAuthError(
          `Signed in as ${result.user.email || 'guest'}. Only the portfolio owner (${OWNER_EMAIL}) can edit content.`
        );
      } else {
        closeOwnerModal();
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Sign-in cancelled or failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    } finally {
      setAuthLoading(false);
    }
  }, [closeOwnerModal]);

  const handleSignOutOwner = useCallback(async () => {
    setAuthError(null);
    try {
      await signOut(auth);
      closeOwnerModal();
    } catch (error) {
      console.error('Sign out failed:', error);
    }
  }, [closeOwnerModal]);

  const handleToggleTheme = useCallback(() => {
    const nextTheme: ThemeMode = theme === 'light' ? 'dark' : 'light';
    const root = document.documentElement;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const docWithTransition = document as Document & {
      startViewTransition?: (callback: () => void) => { finished?: Promise<void> };
    };

    if (typeof docWithTransition.startViewTransition === 'function' && !prefersReducedMotion) {
      docWithTransition.startViewTransition(() => {
        root.classList.toggle('dark', nextTheme === 'dark');
        flushSync(() => {
          setTheme(nextTheme);
        });
      });
      return;
    }

    root.classList.add('theme-transitioning');
    setTheme(nextTheme);
    window.setTimeout(() => {
      root.classList.remove('theme-transitioning');
    }, 420);
  }, [theme]);

  const scrollToSection = useCallback((sectionId: string) => {
    if (sectionId === 'top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const handleSelectSpecialisation = useCallback(
    (category: ProjectCategory) => {
      setActiveFilter((prev) => (prev === category ? 'ALL' : category));
      scrollToSection('projects');
    },
    [scrollToSection]
  );

  const visibleCarouselProjects = useMemo(() => {
    const raw =
      activeFilter === 'ALL' ? projects : projects.filter((p) => p.category === activeFilter);
    return dedupeProjects(raw);
  }, [projects, activeFilter]);

  const selectedProject =
    selectedProjectId ? projects.find((p) => p.id === selectedProjectId) || null : null;

  const handleStepProject = useCallback(
    (delta: number) => {
      const pool = visibleCarouselProjects.length > 0 ? visibleCarouselProjects : projects;
      if (!selectedProjectId || pool.length === 0) return;
      const currentIdx = pool.findIndex((p) => p.id === selectedProjectId);
      if (currentIdx === -1) return;
      const nextIdx = (currentIdx + delta + pool.length) % pool.length;
      setSelectedInitialVisualIndex(0);
      setSelectedProjectId(pool[nextIdx].id);
    },
    [selectedProjectId, visibleCarouselProjects, projects]
  );

  const removeEmptyPlaceholders = useCallback(async () => {
    const remoteIds = firestoreProjectIdsRef.current;
    const emptyPlaceholderIds = projectsRef.current
      .filter(
        (p) =>
          /^project-0[1-7]$/.test(p.id) &&
          !p.imageUrl &&
          !p.description &&
          p.additionalImages.length === 0 &&
          !(p.galleryCount && p.galleryCount > 0) &&
          remoteIds.has(p.id)
      )
      .map((p) => p.id);

    if (emptyPlaceholderIds.length > 0) {
      await Promise.all(emptyPlaceholderIds.map((id) => deleteProjectRecord(id)));
    }
  }, []);

  const runBoundedPool = useCallback(
    async <T, R>(items: T[], limit: number, worker: (item: T, idx: number) => Promise<R>): Promise<R[]> => {
      const results: R[] = new Array(items.length);
      let cursor = 0;
      const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
        while (cursor < items.length) {
          const i = cursor++;
          results[i] = await worker(items[i], i);
        }
      });
      await Promise.all(workers);
      return results;
    },
    []
  );

  const handleUploadGroup = useCallback(
    async (
      payload: GroupUploadPayload,
      onProgress: (label: string, completed: number, total: number) => void
    ) => {
      if (!isOwner || !user) {
        throw new Error('Sign in as portfolio owner to upload work.');
      }

      const totalSteps = payload.items.length + 1;
      let done = 0;
      onProgress(`Optimizing ${payload.items.length} event images...`, 0, totalSteps);

      const encoded = await runBoundedPool(payload.items, 4, async (entry, idx) => {
        try {
          const imageUrl = await optimizeImageForFirestore(entry.file, 420000, 1400);
          done += 1;
          onProgress(`Optimized ${done} of ${payload.items.length}...`, done, totalSteps);
          return { imageUrl, caption: entry.caption, originalIndex: idx };
        } catch (err) {
          done += 1;
          console.warn(`Skipped unreadable image "${entry.file.name}":`, err);
          return null;
        }
      });

      const validImages = encoded.filter(
        (item): item is { imageUrl: string; caption: string; originalIndex: number } => item !== null
      );
      if (validImages.length === 0) {
        throw new Error('None of the selected images could be processed.');
      }

      // Order chosen cover first so it stays the preview cover everywhere
      const chosenCover =
        validImages.find((img) => img.originalIndex === payload.coverIndex) || validImages[0];
      const orderedGallery = [
        chosenCover,
        ...validImages.filter((img) => img.originalIndex !== chosenCover.originalIndex),
      ].map(({ imageUrl, caption }) => ({ imageUrl, caption }));

      const nextOrderIndex =
        projectsRef.current.reduce((max, p) => Math.max(max, p.orderIndex ?? 0), -1) + 1;
      const slug = payload.groupTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 48);
      const projectId = `evt_${slug || 'event'}_${Date.now().toString(36)}`;
      const slotNumber = String(projectsRef.current.length + 1).padStart(2, '0');

      onProgress(`Publishing "${payload.groupTitle}"...`, done, totalSteps);

      await syncFolderProjectToFirestore({
        project: {
          id: projectId,
          slotNumber,
          title: payload.groupTitle,
          category: payload.category,
          description: payload.description,
          imageUrl: chosenCover.imageUrl,
          additionalImages: [],
          galleryCount: orderedGallery.length,
          year: payload.year,
        },
        galleryImages: orderedGallery,
        orderIndex: nextOrderIndex,
        ownerUid: user.uid,
        existsInFirestore: false,
        skipExistingGalleryRead: true,
      });

      await removeEmptyPlaceholders();
      setGalleryRefreshToken((n) => n + 1);
      onProgress('Done', totalSteps, totalSteps);
    },
    [isOwner, user, runBoundedPool, removeEmptyPlaceholders]
  );

  const handleUploadIndividual = useCallback(
    async (
      payload: IndividualUploadPayload,
      onProgress: (label: string, completed: number, total: number) => void
    ) => {
      if (!isOwner || !user) {
        throw new Error('Sign in as portfolio owner to upload work.');
      }

      const total = payload.items.length;
      let completed = 0;
      const baseOrderIndex =
        projectsRef.current.reduce((max, p) => Math.max(max, p.orderIndex ?? 0), -1) + 1;
      const baseSlotCount = projectsRef.current.length;

      onProgress(`Uploading ${total} separate ${total === 1 ? 'work' : 'works'}...`, 0, total);

      let uploadedCount = 0;
      await runBoundedPool(payload.items, 3, async (entry, idx) => {
        try {
          const imageUrl = await optimizeImageForFirestore(entry.file, 420000, 1400);
          const slug = entry.title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/^_+|_+$/g, '')
            .slice(0, 40);
          const projectId = `work_${slug || 'item'}_${Date.now().toString(36)}_${idx}`;
          const slotNumber = String(baseSlotCount + idx + 1).padStart(2, '0');

          await syncFolderProjectToFirestore({
            project: {
              id: projectId,
              slotNumber,
              title: entry.title,
              category: entry.category,
              description: '',
              imageUrl,
              additionalImages: [],
              galleryCount: 1,
              year: payload.year,
            },
            galleryImages: [{ imageUrl, caption: entry.title }],
            orderIndex: baseOrderIndex + idx,
            ownerUid: user.uid,
            existsInFirestore: false,
            skipExistingGalleryRead: true,
          });
          uploadedCount += 1;
        } catch (err) {
          console.warn(`Skipped image "${entry.file.name}":`, err);
        } finally {
          completed += 1;
          onProgress(`Uploaded ${completed} of ${total}...`, completed, total);
        }
      });

      if (uploadedCount === 0) {
        throw new Error('None of the selected images could be uploaded.');
      }

      await removeEmptyPlaceholders();
      setGalleryRefreshToken((n) => n + 1);
    },
    [isOwner, user, runBoundedPool, removeEmptyPlaceholders]
  );

  const handleUpdateAvailability = useCallback(
    async (status: AvailabilityStatus) => {
      if (!isOwner || !user) return;
      setAvailability(status);
      await saveAvailabilityStatus(status, user.uid);
    },
    [isOwner, user]
  );

  const handleUpdateContactConfig = useCallback(
    async (updated: ContactConfig) => {
      if (!isOwner || !user) return;
      setContactConfig(updated);
      await saveContactDetails(updated, user.uid);
    },
    [isOwner, user]
  );

  const handleUpdateProject = useCallback(
    async (updated: ProjectItem) => {
      if (!isOwner || !user) return;
      const idx = projects.findIndex((p) => p.id === updated.id);
      const orderIndex = idx >= 0 ? idx : projects.length;
      const existsRemote = firestoreProjectIds.has(updated.id);
      setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      await saveProjectRecord(updated, orderIndex, user.uid, existsRemote);
    },
    [isOwner, user, projects, firestoreProjectIds]
  );

  const handleAddProject = useCallback(async () => {
    if (!isOwner || !user) return;
    const nextNum = String(projects.length + 1).padStart(2, '0');
    const nextOrderIndex =
      projects.reduce((max, p, idx) => Math.max(max, p.orderIndex ?? idx), -1) + 1;
    const newProject: ProjectItem = {
      id: `project-${Date.now()}`,
      slotNumber: nextNum,
      title: `Project ${nextNum}`,
      category: activeFilter === 'ALL' ? 'POSTERS DESIGNS' : activeFilter,
      description: '',
      imageUrl: '',
      additionalImages: [],
      year: '',
      orderIndex: nextOrderIndex,
      createdAtMs: Date.now(),
    };
    setProjects((prev) => [...prev, newProject]);
    setViewAllOpen(false);
    setSelectedInitialVisualIndex(0);
    setSelectedProjectId(newProject.id);
    await saveProjectRecord(newProject, nextOrderIndex, user.uid, false);
  }, [isOwner, user, projects, activeFilter]);

  const handleDeleteProject = useCallback(
    async (projectId: string) => {
      if (!isOwner || !user) return;
      setSelectedProjectId(null);
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
      if (firestoreProjectIds.has(projectId)) {
        await deleteProjectRecord(projectId);
      }
    },
    [isOwner, user, firestoreProjectIds]
  );

  const handleAddGalleryImages = useCallback(
    async (
      projectId: string,
      optimizedDataUrls: string[],
      currentGalleryCount: number,
      captions?: string[]
    ) => {
      if (!isOwner || !user || optimizedDataUrls.length === 0) return;
      if (!firestoreProjectIds.has(projectId)) {
        const idx = projects.findIndex((p) => p.id === projectId);
        const target = projects[idx];
        if (target) {
          await saveProjectRecord(target, idx >= 0 ? idx : 0, user.uid, false);
        }
      }
      await addProjectGalleryImages(
        projectId,
        optimizedDataUrls,
        currentGalleryCount,
        user.uid,
        currentGalleryCount,
        captions
      );
      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId
            ? { ...p, galleryCount: currentGalleryCount + optimizedDataUrls.length }
            : p
        )
      );
      setGalleryRefreshToken((n) => n + 1);
    },
    [isOwner, user, firestoreProjectIds, projects]
  );

  const handleUpdateGalleryCaption = useCallback(
    async (projectId: string, mediaId: string, caption: string) => {
      if (!isOwner || !user) return;
      await updateProjectGalleryImageCaption(projectId, mediaId, caption);
      setGalleryRefreshToken((n) => n + 1);
    },
    [isOwner, user]
  );

  const handleSaveCoverCaption = useCallback(
    async (
      projectId: string,
      coverImageUrl: string,
      caption: string,
      currentGalleryCount: number
    ) => {
      if (!isOwner || !user) return;
      if (!firestoreProjectIds.has(projectId)) {
        const idx = projects.findIndex((p) => p.id === projectId);
        const target = projects[idx];
        if (target) {
          await saveProjectRecord(target, idx >= 0 ? idx : 0, user.uid, false);
        }
      }
      await saveCoverGalleryCaption(
        projectId,
        coverImageUrl,
        caption,
        user.uid,
        currentGalleryCount
      );
      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId
            ? { ...p, galleryCount: Math.max(1, currentGalleryCount + 1) }
            : p
        )
      );
      setGalleryRefreshToken((n) => n + 1);
    },
    [isOwner, user, firestoreProjectIds, projects]
  );

  const handleDeleteGalleryImage = useCallback(
    async (projectId: string, mediaId: string, remainingGalleryCount: number) => {
      if (!isOwner || !user) return;
      await deleteProjectGalleryImage(projectId, mediaId, remainingGalleryCount);
      setProjects((prev) =>
        prev.map((p) => (p.id === projectId ? { ...p, galleryCount: remainingGalleryCount } : p))
      );
      setGalleryRefreshToken((n) => n + 1);
    },
    [isOwner, user]
  );

  const handleResetProjects = useCallback(async () => {
    if (!isOwner || !user) return;
    const currentIds = Array.from(firestoreProjectIds);
    await Promise.all(currentIds.map((id) => deleteProjectRecord(id)));
    await seedProjectsToFirestore(INITIAL_PROJECTS, user.uid);
  }, [isOwner, user, firestoreProjectIds]);

  const handleRatePortfolio = useCallback(async (rating: RatingValue, email: string) => {
    setRatingSubmitting(true);
    try {
      const saved = await submitPortfolioRating(rating, email);
      setUserRating(saved);
      setSavedRatingEmail(email.trim());
    } finally {
      setRatingSubmitting(false);
    }
  }, []);

  const handleClearAllRatings = useCallback(async () => {
    if (!isOwner) return;
    setClearingRatings(true);
    try {
      await clearAllPortfolioRatings();
      setUserRating(null);
      try {
        window.localStorage.setItem(RATINGS_WIPED_FLAG_KEY, 'done');
      } catch {
        // Ignore storage write errors
      }
    } finally {
      setClearingRatings(false);
    }
  }, [isOwner]);

  const handleDeleteHireInquiry = useCallback(
    async (inquiryId: string) => {
      if (!isOwner) return;
      await deleteHireInquiry(inquiryId);
    },
    [isOwner]
  );

  const handleCompleteIntroLoader = useCallback(() => {
    setShowIntroLoader(false);
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <InitialLoader isVisible={showIntroLoader} onComplete={handleCompleteIntroLoader} />
      <div className="relative min-h-screen w-full bg-[var(--bg-page)] text-[var(--ink-primary)]">
        {/* Global Graph Paper Pattern Overlay */}
        <div
          aria-hidden="true"
          className="graph-paper-overlay pointer-events-none fixed inset-0 z-0"
        />

        {/* Interactive Magnetic Halftone Dot Grid Background */}
        <MagneticDotGrid />

        {/* Subtle Top Scroll Read Progress Indicator */}
        <ScrollProgressBar />

        <div>
          <Navbar
            onNavigate={scrollToSection}
            theme={theme}
            onToggleTheme={handleToggleTheme}
            availability={availability}
            onUpdateAvailability={handleUpdateAvailability}
            contactConfig={contactConfig}
            isOwner={isOwner}
            onSignOutOwner={handleSignOutOwner}
            onOpenEditContactLinks={() => {
              scrollToSection('contact');
              setEditContactSignal((n) => n + 1);
            }}
          />

          <main className="relative z-10">
            <HeroSection />
            <EditorialRibbon />
            <IntroSection
              activeFilter={activeFilter}
              onSelectSpecialisation={handleSelectSpecialisation}
            />
            <ProjectsCarouselSection
              projects={projects}
              activeFilter={activeFilter}
              isOwner={isOwner}
              isLoadingProjects={projectsInDb === null && projects.length === 0}
              galleryRefreshToken={galleryRefreshToken}
              onClearFilter={() => setActiveFilter('ALL')}
              onOpenProject={(id, visualIdx = 0) => {
                setSelectedInitialVisualIndex(visualIdx);
                setSelectedProjectId(id);
              }}
              onOpenViewAll={() => setViewAllOpen(true)}
              onOpenUploadWork={() => setUploadModalOpen(true)}
            />
            <AboutSection />
            <RatingSection
              summary={ratingSummary}
              onOpenModal={() => setRatingModalOpen(true)}
            />
            <ContactSection
              contactConfig={contactConfig}
              isOwner={isOwner}
              onUpdateContactConfig={handleUpdateContactConfig}
              onModalOpenChange={setContactModalOpen}
              onOpenGetInTouch={() => setHireMeOpen(true)}
              openEditLinksSignal={editContactSignal}
            />
          </main>

          <Footer
            onNavigate={scrollToSection}
            isOwner={isOwner}
            authLoading={authLoading}
            onSignOutOwner={handleSignOutOwner}
          />
        </div>

        <ScrollToTopButton
          onScrollTop={() => scrollToSection('top')}
          onOpenHireMe={() => setHireMeOpen(true)}
        />

        <ProjectDetailModal
          project={selectedProject}
          initialVisualIndex={selectedInitialVisualIndex}
          isOwner={isOwner}
          canStepProjects={visibleCarouselProjects.length > 1}
          onClose={() => setSelectedProjectId(null)}
          onPrev={() => handleStepProject(-1)}
          onNext={() => handleStepProject(1)}
          onUpdateProject={handleUpdateProject}
          onDeleteProject={handleDeleteProject}
          onAddGalleryImages={handleAddGalleryImages}
          onDeleteGalleryImage={handleDeleteGalleryImage}
          onUpdateGalleryCaption={handleUpdateGalleryCaption}
          onSaveCoverCaption={handleSaveCoverCaption}
        />

        <AllProjectsModal
          isOpen={viewAllOpen}
          projects={projects}
          initialFilter={activeFilter}
          isOwner={isOwner}
          galleryRefreshToken={galleryRefreshToken}
          onClose={() => setViewAllOpen(false)}
          onSelectProject={(id, visualIdx = 0) => {
            setViewAllOpen(false);
            setSelectedInitialVisualIndex(visualIdx);
            setSelectedProjectId(id);
          }}
          onAddProject={handleAddProject}
          onResetProjects={handleResetProjects}
          onOpenUploadWork={() => setUploadModalOpen(true)}
        />

        <ManualUploadModal
          isOpen={uploadModalOpen}
          onClose={() => setUploadModalOpen(false)}
          onUploadGroup={handleUploadGroup}
          onUploadIndividual={handleUploadIndividual}
        />

        <HireMeModal
          isOpen={hireMeOpen}
          contactConfig={contactConfig}
          isOwner={isOwner}
          inquiries={hireInquiries}
          onClose={() => setHireMeOpen(false)}
          onDeleteInquiry={handleDeleteHireInquiry}
          onOpenEditLinks={() => {
            scrollToSection('contact');
            setEditContactSignal((n) => n + 1);
          }}
        />

        <RatingModal
          isOpen={ratingModalOpen}
          summary={ratingSummary}
          userRating={userRating}
          savedEmail={savedRatingEmail}
          submitting={ratingSubmitting}
          isOwner={isOwner}
          clearing={clearingRatings}
          onClose={() => setRatingModalOpen(false)}
          onRate={handleRatePortfolio}
          onClearAllRatings={handleClearAllRatings}
        />

        {/* Private Owner Access Dialog (opened only via #owner, ?owner, or Ctrl/Cmd+Shift+L) */}
        <AnimatePresence>
          {ownerModalOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              role="dialog"
              aria-modal="true"
              aria-label="Portfolio owner access"
              className="fixed inset-0 z-[70] flex items-center justify-center bg-black/62 dark:bg-black/76 p-4 backdrop-blur-md"
              onClick={closeOwnerModal}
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
                className="w-full max-w-[400px] overflow-hidden rounded-2xl border border-[var(--border-ink)] bg-[var(--bg-page)] p-5 shadow-2xl will-change-transform"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-[var(--ink-primary)]" aria-hidden="true" />
                    <h3 className="text-sm font-black tracking-tight text-[var(--ink-primary)]">
                      Owner Access
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={closeOwnerModal}
                    aria-label="Close owner access"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-primary)] hover:border-[#DC2626] hover:text-[#DC2626]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <p className="mt-2.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {isOwner
                    ? `Signed in as portfolio owner (${user?.email}). Editing controls are unlocked.`
                    : `Sign in with the owner Google account (${OWNER_EMAIL}) to update availability, upload artwork, and edit contact links.`}
                </p>

                {authError && (
                  <p className="mt-3 rounded-lg border border-[#DC2626]/30 bg-[#DC2626]/10 px-3 py-2 text-xs font-semibold text-[#DC2626]">
                    {authError}
                  </p>
                )}

                <div className="mt-4 flex flex-col gap-2">
                  {isOwner ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          closeOwnerModal();
                          setUploadModalOpen(true);
                        }}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--ink-primary)] px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[var(--bg-surface)] transition-colors hover:bg-[#DC2626] hover:text-white"
                      >
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Upload Work</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          closeOwnerModal();
                          scrollToSection('contact');
                          setEditContactSignal((n) => n + 1);
                        }}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[var(--border-ink)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[var(--ink-primary)] transition-colors hover:border-[#DC2626] hover:bg-[#DC2626] hover:text-white"
                      >
                        <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit Contact &amp; Social Links</span>
                      </button>

                      {ratingSummary.totalCount > 0 && (
                        <button
                          type="button"
                          onClick={() => void handleClearAllRatings()}
                          disabled={clearingRatings}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[var(--border-ink)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[var(--ink-primary)] transition-colors hover:border-[#DC2626] hover:bg-[#DC2626] hover:text-white disabled:opacity-60"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {clearingRatings
                              ? 'Clearing Ratings...'
                              : `Clear All Ratings (${ratingSummary.totalCount})`}
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => void handleSignOutOwner()}
                        disabled={authLoading}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[var(--border-ink)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[var(--ink-primary)] transition-colors hover:border-[#DC2626] hover:bg-[#DC2626] hover:text-white"
                      >
                        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Sign Out Owner Mode</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleSignInOwner()}
                        disabled={authLoading}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--ink-primary)] px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[var(--bg-surface)] transition-colors hover:bg-[#DC2626] hover:text-white disabled:opacity-60"
                      >
                        <span>{authLoading ? 'Signing in...' : 'Sign In with Google'}</span>
                      </button>

                      {user && (
                        <button
                          type="button"
                          onClick={() => void handleSignOutOwner()}
                          disabled={authLoading}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-bold text-[var(--ink-secondary)] transition-colors hover:border-[#DC2626] hover:text-[#DC2626]"
                        >
                          <span>Sign out {user.email}</span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
