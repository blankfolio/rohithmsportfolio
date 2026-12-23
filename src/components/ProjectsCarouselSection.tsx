import { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useSpring,
  useScroll,
  useTransform,
  useReducedMotion,
  MotionValue,
} from 'motion/react';
import { ArrowUpRight, ArrowLeft, ArrowRight, ImagePlus, Pause, Play, FolderSync, Layers } from 'lucide-react';
import { ProjectItem, ProjectCategory, ProjectMediaItem } from '../data/portfolioData';
import { fetchProjectGalleryItems } from '../services/portfolioFirestore';
import {
  getAllMemoryCachedGalleries,
  loadAllCachedGalleryItems,
  predecodeImageUrl,
} from '../services/projectPreviewCache';

interface ProjectsCarouselSectionProps {
  projects: ProjectItem[];
  activeFilter: ProjectCategory | 'ALL';
  isOwner: boolean;
  isLoadingProjects?: boolean;
  isLiveWatchActive?: boolean;
  galleryRefreshToken?: number;
  onClearFilter: () => void;
  onOpenProject: (projectId: string, initialVisualIndex?: number) => void;
  onOpenViewAll: () => void;
  onOpenFolderSync?: () => void;
}

interface VisualSlideInfo {
  src: string;
  caption: string;
}

const AUTO_ADVANCE_INTERVAL_MS = 3200;

function getCircularDelta(index: number, current: number, total: number): number {
  if (total <= 1) return 0;
  let diff = (index - current) % total;
  if (diff < 0) diff += total;
  const half = total / 2;
  if (diff > half) diff -= total;
  return diff;
}

function interpolateCurve(val: number, points: ReadonlyArray<readonly [number, number]>): number {
  if (val <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    if (val <= x1) {
      const ratio = (val - x0) / (x1 - x0);
      return y0 + (y1 - y0) * ratio;
    }
  }
  return points[points.length - 1][1];
}

interface CarouselSlideItem {
  slideKey: string;
  project: ProjectItem;
  occurrenceIndex: number;
}

interface CarouselCardProps {
  slideKey: string;
  project: ProjectItem;
  index: number;
  total: number;
  coverSrc: string;
  folderItemCount: number;
  smoothIndex: MotionValue<number>;
  isCenter: boolean;
  isOwner: boolean;
  onSelect: () => void;
}

function CarouselCard({
  slideKey,
  project,
  index,
  total,
  coverSrc,
  folderItemCount,
  smoothIndex,
  isCenter,
  isOwner,
  onSelect,
}: CarouselCardProps) {
  const half = total / 2;
  const fadeEdge = Math.max(1.2, half - 0.15);

  const x = useTransform(smoothIndex, (current) => {
    const d = getCircularDelta(index, current, total);
    const absD = Math.abs(d);
    const mag = interpolateCurve(absD, [
      [0, 0],
      [1, 56],
      [2, 106],
      [3, 148],
      [3.5, 164],
    ]);
    return `${(d < 0 ? -mag : mag).toFixed(3)}%`;
  });

  const scale = useTransform(smoothIndex, (current) => {
    const absD = Math.abs(getCircularDelta(index, current, total));
    return interpolateCurve(absD, [
      [0, 1],
      [1, 0.84],
      [2, 0.7],
      [3, 0.56],
      [3.5, 0.48],
    ]);
  });

  const opacity = useTransform(smoothIndex, (current) => {
    const absD = Math.abs(getCircularDelta(index, current, total));
    return interpolateCurve(absD, [
      [0, 1],
      [1, 0.92],
      [2, 0.65],
      [2.85, 0.28],
      [fadeEdge, 0],
    ]);
  });

  const zIndex = useTransform(smoothIndex, (current) => {
    const absD = Math.abs(getCircularDelta(index, current, total));
    return Math.max(1, Math.round(40 - absD * 10));
  });

  // Only the center/top poster stays sharp and in full color; posters behind it are B&W and blurred
  const imageFilter = useTransform(smoothIndex, (current) => {
    const absD = Math.abs(getCircularDelta(index, current, total));
    const grayscale = interpolateCurve(absD, [
      [0, 0],
      [0.32, 0],
      [0.72, 100],
      [1, 100],
    ]);
    const contrast = interpolateCurve(absD, [
      [0, 100],
      [0.72, 106],
      [1, 106],
    ]);
    const blur = interpolateCurve(absD, [
      [0, 0],
      [0.32, 0],
      [1, 3.2],
      [2, 5.5],
      [3, 8],
    ]);
    return `grayscale(${grayscale.toFixed(1)}%) contrast(${contrast.toFixed(1)}%) blur(${blur.toFixed(2)}px)`;
  });

  const activeCoverSrc = coverSrc;

  return (
    <motion.article
      onClick={onSelect}
      style={{ x, scale, opacity, zIndex }}
      className={`group absolute flex aspect-[4/5] w-[230px] sm:w-[295px] md:w-[345px] lg:w-[375px] flex-col overflow-hidden rounded-[20px] sm:rounded-[24px] will-change-transform transition-shadow duration-300 cursor-pointer ${
        activeCoverSrc ? 'bg-transparent' : 'bg-[var(--bg-card)]'
      } ${
        isCenter
          ? 'shadow-[0_18px_40px_rgba(0,0,0,0.22)] dark:shadow-[0_20px_44px_rgba(0,0,0,0.65)]'
          : 'shadow-[0_10px_24px_rgba(0,0,0,0.12)] dark:shadow-[0_12px_28px_rgba(0,0,0,0.45)]'
      }`}
    >
      {activeCoverSrc ? (
        <motion.div
          style={{ filter: imageFilter }}
          className="relative h-full w-full overflow-hidden rounded-[20px] sm:rounded-[24px] will-change-[filter]"
        >
          <AnimatePresence initial={false}>
            <motion.img
              key={`${slideKey}-cover`}
              src={activeCoverSrc}
              alt={project.title || `Project ${project.slotNumber}`}
              draggable={false}
              loading="eager"
              decoding="async"
              referrerPolicy="no-referrer"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
              className={`absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isCenter ? 'group-hover:scale-[1.02]' : 'scale-[1.04]'
              }`}
            />
          </AnimatePresence>
          {folderItemCount > 1 && (
            <span
              aria-label={`Folder with ${folderItemCount} works`}
              className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-md border border-white/25 bg-black/55 px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-white backdrop-blur-sm"
            >
              <Layers className="h-3 w-3" aria-hidden="true" />
              <span className="tabular-nums">{folderItemCount}</span>
            </span>
          )}
        </motion.div>
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-between p-5 sm:p-6 text-center">
          <div className="flex w-full items-center justify-between text-[11px] font-bold tracking-wider text-[var(--ink-secondary)]">
            <span className="tabular-nums">{project.slotNumber}</span>
            <span>{project.category}</span>
          </div>

          <div className="flex flex-col items-center gap-2.5 px-2">
            <div className="flex h-11 w-11 items-center justify-center rounded-full border border-dashed border-[var(--border-subtle)] text-[var(--ink-primary)]">
              <ImagePlus className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="text-sm sm:text-base font-extrabold tracking-tight text-[var(--ink-primary)]">
              {project.title || `Project ${project.slotNumber}`}
            </p>
            <p className="max-w-[200px] text-[11px] sm:text-xs leading-snug text-[var(--ink-secondary)]">
              {isOwner
                ? 'Artwork slot ready — click to view or upload poster'
                : 'Artwork preview coming soon'}
            </p>
          </div>

          <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--ink-muted)]">
            {isCenter ? 'Open Case Study ↗' : 'Focus'}
          </span>
        </div>
      )}
    </motion.article>
  );
}

export function ProjectsCarouselSection({
  projects,
  activeFilter,
  isOwner,
  isLoadingProjects = false,
  isLiveWatchActive = false,
  galleryRefreshToken = 0,
  onClearFilter,
  onOpenProject,
  onOpenViewAll,
  onOpenFolderSync,
}: ProjectsCarouselSectionProps) {
  const shouldReduceMotion = useReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });
  const smoothScroll = useSpring(scrollYProgress, {
    stiffness: 105,
    damping: 28,
    mass: 0.55,
    restDelta: 0.0005,
  });
  const headingY = useTransform(smoothScroll, [0, 1], [22, -20]);
  const stageY = useTransform(smoothScroll, [0, 1], [30, -24]);
  const stageScale = useTransform(smoothScroll, [0, 0.5, 1], [0.96, 1, 0.97]);
  const ornamentRotate = useTransform(smoothScroll, [0, 1], [-18, 22]);

  const [galleryItemsByProject, setGalleryItemsByProject] = useState<
    Record<string, ProjectMediaItem[]>
  >(() => getAllMemoryCachedGalleries());

  useEffect(() => {
    let cancelled = false;
    void loadAllCachedGalleryItems().then((cached) => {
      if (cancelled || Object.keys(cached).length === 0) return;
      setGalleryItemsByProject((prev) => ({ ...cached, ...prev }));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (galleryRefreshToken === 0) return;
    setGalleryItemsByProject(getAllMemoryCachedGalleries());
  }, [galleryRefreshToken]);

  const visualsByProjectId = useMemo(() => {
    const map = new Map<string, VisualSlideInfo[]>();
    for (const proj of projects) {
      const galleryItems = galleryItemsByProject[proj.id] || [];
      const captionByUrl = new Map<string, string>();
      for (const item of galleryItems) {
        if (item.imageUrl && item.caption?.trim()) {
          captionByUrl.set(item.imageUrl, item.caption.trim());
        }
      }

      const seen = new Set<string>();
      const visuals: VisualSlideInfo[] = [];

      const pushVisual = (src: string, caption = '') => {
        if (!src || seen.has(src)) return;
        seen.add(src);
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

      map.set(proj.id, visuals);
    }
    return map;
  }, [projects, galleryItemsByProject]);

  const coversByProjectId = useMemo(() => {
    const map = new Map<string, string[]>();
    visualsByProjectId.forEach((visuals, projectId) => {
      map.set(
        projectId,
        visuals.map((v) => v.src)
      );
    });
    return map;
  }, [visualsByProjectId]);

  // Show strictly each isolated work and each folder's selected cover once — never cycle inner folder images on the carousel stage
  const carouselSlides = useMemo<CarouselSlideItem[]>(() => {
    const filtered =
      activeFilter === 'ALL' ? projects : projects.filter((p) => p.category === activeFilter);
    if (filtered.length === 0) return [];

    const ordered = [...filtered].sort(
      (a, b) =>
        (a.orderIndex ?? 0) - (b.orderIndex ?? 0) ||
        (a.createdAtMs ?? 0) - (b.createdAtMs ?? 0)
    );

    return ordered.map((source, idx) => ({
      slideKey: `${source.id}__slide_${idx}`,
      project: source,
      occurrenceIndex: 0,
    }));
  }, [projects, activeFilter]);

  const initialIndex = Math.floor(carouselSlides.length / 2);
  const [virtualIndex, setVirtualIndex] = useState(initialIndex);
  const [isDragging, setIsDragging] = useState(false);
  const [isPausedByUser, setIsPausedByUser] = useState(false);
  const [isStageHovered, setIsStageHovered] = useState(false);
  const [isStageFocused, setIsStageFocused] = useState(false);
  const [isSectionVisible, setIsSectionVisible] = useState(false);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsSectionVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsSectionVisible(entry.isIntersecting);
      },
      { threshold: 0.05 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const targetProgress = useMotionValue(initialIndex);
  const smoothIndex = useSpring(targetProgress, {
    stiffness: 110,
    damping: 26,
    mass: 0.8,
    restDelta: 0.0004,
  });

  const pointerStartX = useRef<number | null>(null);
  const dragBaseIndexRef = useRef(initialIndex);
  const hasDraggedRef = useRef(false);
  const prevFilterRef = useRef(activeFilter);
  const prevTotalRef = useRef(carouselSlides.length);
  const galleryCacheKeyRef = useRef<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    const targets = projects.filter((p) => (p.galleryCount || 0) > 0);

    if (targets.length === 0) {
      return;
    }

    // Prioritize center and visible projects first so the primary preview is ready immediately
    const midIdx = Math.floor(targets.length / 2);
    const prioritizedTargets = [...targets].sort((a, b) => {
      const idxA = targets.indexOf(a);
      const idxB = targets.indexOf(b);
      return Math.abs(idxA - midIdx) - Math.abs(idxB - midIdx);
    });

    prioritizedTargets.forEach((proj) => {
      const cacheKey = `${proj.galleryCount || 0}_${proj.imageUrl.slice(0, 24)}`;
      if (galleryCacheKeyRef.current[proj.id] === cacheKey) {
        return;
      }

      void fetchProjectGalleryItems(proj.id, isOwner)
        .then((items) => {
          if (cancelled) return;
          galleryCacheKeyRef.current[proj.id] = cacheKey;
          items.forEach((item) => predecodeImageUrl(item.imageUrl));
          setGalleryItemsByProject((prev) => {
            const existing = prev[proj.id];
            if (
              existing &&
              existing.length === items.length &&
              existing.every(
                (val, i) =>
                  val.id === items[i].id &&
                  val.imageUrl === items[i].imageUrl &&
                  val.caption === items[i].caption
              )
            ) {
              return prev;
            }
            return { ...prev, [proj.id]: items };
          });
        })
        .catch(() => {
          // Ignore transient fetch failure; project cover still displays
        });
    });

    return () => {
      cancelled = true;
    };
  }, [projects, isOwner]);

  useEffect(() => {
    if (prevFilterRef.current !== activeFilter || prevTotalRef.current !== carouselSlides.length) {
      prevFilterRef.current = activeFilter;
      prevTotalRef.current = carouselSlides.length;
      const centerIdx = Math.floor(carouselSlides.length / 2);
      setVirtualIndex(centerIdx);
      targetProgress.set(centerIdx);
      smoothIndex.jump(centerIdx);
    }
  }, [activeFilter, carouselSlides.length, targetProgress, smoothIndex]);

  const safeIndex =
    carouselSlides.length > 0
      ? ((virtualIndex % carouselSlides.length) + carouselSlides.length) % carouselSlides.length
      : 0;

  // Pre-decode selected cover images for crisp zero-lag carousel transitions
  useEffect(() => {
    coversByProjectId.forEach((covers) => {
      if (covers[0]) predecodeImageUrl(covers[0]);
    });
  }, [coversByProjectId]);

  useEffect(() => {
    targetProgress.set(virtualIndex);
    if (shouldReduceMotion) {
      smoothIndex.jump(virtualIndex);
    }
  }, [virtualIndex, shouldReduceMotion, targetProgress, smoothIndex]);

  const stepCarousel = useCallback(
    (delta: number) => {
      if (carouselSlides.length <= 1) return;
      setVirtualIndex((prev) => prev + delta);
    },
    [carouselSlides.length]
  );

  // Dynamic interval-based project movement (advances carousel slides smoothly; covers change after each round)
  useEffect(() => {
    if (
      shouldReduceMotion ||
      !isSectionVisible ||
      isPausedByUser ||
      isStageHovered ||
      isStageFocused ||
      isDragging ||
      carouselSlides.length === 0
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      stepCarousel(1);
    }, AUTO_ADVANCE_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [
    shouldReduceMotion,
    isSectionVisible,
    isPausedByUser,
    isStageHovered,
    isStageFocused,
    isDragging,
    carouselSlides.length,
    stepCarousel,
  ]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    pointerStartX.current = e.clientX;
    dragBaseIndexRef.current = virtualIndex;
    hasDraggedRef.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerStartX.current === null) return;
    const dx = e.clientX - pointerStartX.current;
    if (Math.abs(dx) > 8) {
      hasDraggedRef.current = true;
      setIsDragging(true);
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.setPointerCapture(e.pointerId);
      }
    }
    if (!hasDraggedRef.current) return;
    const clampedDx = Math.max(-320, Math.min(320, dx));
    targetProgress.set(dragBaseIndexRef.current - clampedDx / 195);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerStartX.current === null) return;
    const dx = e.clientX - pointerStartX.current;
    const wasDragging = hasDraggedRef.current;
    pointerStartX.current = null;
    setIsDragging(false);

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (!wasDragging) return;

    if (dx < -40) {
      const steps = Math.max(1, Math.round(-dx / 195));
      setVirtualIndex(dragBaseIndexRef.current + steps);
    } else if (dx > 40) {
      const steps = Math.max(1, Math.round(dx / 195));
      setVirtualIndex(dragBaseIndexRef.current - steps);
    } else {
      targetProgress.set(dragBaseIndexRef.current);
    }
  };

  const handleCardSelect = (project: ProjectItem, index: number) => {
    if (hasDraggedRef.current || carouselSlides.length === 0) return;
    const delta = getCircularDelta(index, safeIndex, carouselSlides.length);
    if (delta === 0) {
      onOpenProject(project.id, 0);
    } else {
      stepCarousel(delta);
    }
  };

  return (
    <section
      ref={sectionRef}
      id="projects"
      aria-label="Selected creative works"
      className="relative w-full py-14 sm:py-20 lg:py-24 overflow-hidden"
    >
      <div className="relative mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
        {/* Vacant-Space Flanking Ornaments Beside Centered Heading */}
        <motion.div
          aria-hidden="true"
          style={shouldReduceMotion ? undefined : { rotate: ornamentRotate }}
          className="pointer-events-none absolute left-6 lg:left-12 top-2 hidden md:flex items-center gap-3 text-[var(--ink-primary)]/40 will-change-transform"
        >
          <svg viewBox="0 0 28 28" fill="currentColor" className="ambient-spin-slow h-6 w-6 text-[#DC2626]/75">
            <path d="M14 0 L16.8 11.2 L28 14 L16.8 16.8 L14 28 L11.2 16.8 L0 14 L11.2 11.2 Z" />
          </svg>
          <svg viewBox="0 0 36 36" fill="none" className="ambient-spin-reverse h-7 w-7">
            <circle cx="18" cy="18" r="10" stroke="currentColor" strokeWidth="1.5" />
            <line x1="18" y1="2" x2="18" y2="34" stroke="currentColor" strokeWidth="1.4" />
            <line x1="2" y1="18" x2="34" y2="18" stroke="currentColor" strokeWidth="1.4" />
          </svg>
        </motion.div>

        <div
          aria-hidden="true"
          className="ambient-float-2 pointer-events-none absolute right-6 lg:right-12 top-2 hidden md:flex items-center gap-3 text-[var(--ink-primary)]/35"
        >
          <svg viewBox="0 0 64 40" fill="none" className="h-9 w-14">
            <circle cx="20" cy="20" r="15" stroke="currentColor" strokeWidth="1.4" strokeDasharray="4 4" />
            <circle cx="20" cy="20" r="6" stroke="currentColor" strokeWidth="1.4" />
            <line x1="36" y1="20" x2="62" y2="6" stroke="currentColor" strokeWidth="1.4" strokeDasharray="3 3" />
            <rect x="58" y="3" width="5" height="5" fill="#DC2626" />
          </svg>
        </div>

        {/* Centered Section Heading */}
        <motion.div
          style={shouldReduceMotion ? undefined : { y: headingY }}
          className="relative mx-auto max-w-[780px] text-center will-change-transform"
        >
          <h2 className="relative z-10 text-4xl sm:text-5xl lg:text-[62px] font-black leading-[0.98] tracking-tight text-[var(--ink-primary)] text-balance">
            <motion.span
              initial={{ opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              className="block"
            >
              A Selection of
            </motion.span>
            <motion.span
              initial={{ opacity: 0, y: 26 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="block"
            >
              My Creative Work...
            </motion.span>
          </h2>
        </motion.div>

        {/* Right-aligned VIEW ALL ↗ capsule & optional active filter indicator */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.45, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
          className="mt-6 sm:mt-8 flex flex-wrap items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3">
            {activeFilter !== 'ALL' && (
              <div className="flex items-center gap-2.5 text-xs font-semibold text-[var(--ink-secondary)]">
                <span>
                  Showing: <strong className="font-extrabold text-[var(--ink-primary)]">{activeFilter}</strong>
                </span>
                <button
                  type="button"
                  onClick={onClearFilter}
                  className="underline underline-offset-4 text-[var(--ink-primary)] font-bold hover:text-[#DC2626]"
                >
                  Show all
                </button>
              </div>
            )}
          </div>

          <div className="ml-auto flex items-center gap-2.5">
            {isOwner && onOpenFolderSync && (
              <button
                type="button"
                onClick={onOpenFolderSync}
                data-wave-ignore
                className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-dashed border-[var(--border-ink)] bg-transparent px-4 py-1.5 text-xs sm:text-sm font-extrabold tracking-wide text-[var(--ink-primary)] transition-colors duration-200 hover:border-[#DC2626] hover:bg-[#DC2626] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink-primary)]"
              >
                <FolderSync className="h-3.5 w-3.5 stroke-[2.4]" aria-hidden="true" />
                <span>SYNC PC FOLDER</span>
                {isLiveWatchActive && (
                  <span
                    aria-label="Live auto-watch active"
                    className="h-2 w-2 rounded-full bg-[#16A34A]"
                  />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={onOpenViewAll}
              className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-dashed border-[var(--border-ink)] bg-transparent px-4 py-1.5 text-xs sm:text-sm font-extrabold tracking-wide text-[var(--ink-primary)] transition-colors duration-200 hover:border-[#DC2626] hover:bg-[#DC2626] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink-primary)]"
            >
              <span>VIEW ALL</span>
              <ArrowUpRight className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
            </button>
          </div>
        </motion.div>

        {/* Overlapping Interactive Poster Carousel */}
        <motion.div
          style={shouldReduceMotion ? undefined : { y: stageY, scale: stageScale }}
          className="relative will-change-transform"
        >
          {/* Left & Right Vertical Drafting Scale Marks */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-2 top-1/2 -translate-y-1/2 hidden lg:block text-[var(--ink-primary)]/30"
          >
            <div className="ambient-float-1 flex flex-col gap-3">
              {[0, 1, 2, 3, 4, 5, 6].map((tick) => (
                <span
                  key={tick}
                  className={`block h-[1.5px] bg-current ${tick % 3 === 0 ? 'w-4' : 'w-2'}`}
                />
              ))}
            </div>
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-2 top-1/2 -translate-y-1/2 hidden lg:block text-[var(--ink-primary)]/30"
          >
            <div className="ambient-float-2 flex flex-col items-end gap-3">
              {[0, 1, 2, 3, 4, 5, 6].map((tick) => (
                <span
                  key={tick}
                  className={`block h-[1.5px] bg-current ${tick % 3 === 0 ? 'w-4' : 'w-2'}`}
                />
              ))}
            </div>
          </div>

          <div
            role="region"
            aria-roledescription="carousel"
            aria-label="Creative project posters"
            tabIndex={0}
            onMouseEnter={() => setIsStageHovered(true)}
            onMouseLeave={() => setIsStageHovered(false)}
            onFocus={() => setIsStageFocused(true)}
            onBlur={() => setIsStageFocused(false)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') stepCarousel(-1);
              if (e.key === 'ArrowRight') stepCarousel(1);
            }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            className={`relative isolate mt-8 sm:mt-10 flex h-[340px] sm:h-[420px] md:h-[485px] lg:h-[520px] w-full items-center justify-center select-none touch-pan-y focus-visible:outline-2 focus-visible:outline-dashed focus-visible:outline-[#050505] ${
              isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          >
            {/* Left & Right Arrow Buttons Flanking the Main Center Preview Slide */}
            {carouselSlides.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    stepCarousel(-1);
                  }}
                  aria-label="Previous project"
                  className="absolute left-1 sm:left-[calc(50%-204px)] md:left-[calc(50%-234px)] lg:left-[calc(50%-254px)] top-1/2 z-50 -translate-y-1/2 inline-flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full border-[2px] border-[#050505] dark:border-[#E5E5E5] bg-[var(--bg-surface)] text-[#050505] dark:text-[#F5F5F5] shadow-[0_6px_18px_rgba(0,0,0,0.14)] transition-colors duration-200 hover:bg-[#DC2626] hover:text-white dark:hover:bg-[#DC2626] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DC2626]"
                >
                  <ArrowLeft className="h-5 w-5 stroke-[2.4]" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    stepCarousel(1);
                  }}
                  aria-label="Next project"
                  className="absolute right-1 sm:right-[calc(50%-204px)] md:right-[calc(50%-234px)] lg:right-[calc(50%-254px)] top-1/2 z-50 -translate-y-1/2 inline-flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full border-[2px] border-[#050505] dark:border-[#E5E5E5] bg-[var(--bg-surface)] text-[#050505] dark:text-[#F5F5F5] shadow-[0_6px_18px_rgba(0,0,0,0.14)] transition-colors duration-200 hover:bg-[#DC2626] hover:text-white dark:hover:bg-[#DC2626] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DC2626]"
                >
                  <ArrowRight className="h-5 w-5 stroke-[2.4]" aria-hidden="true" />
                </button>
              </>
            )}

            <AnimatePresence mode="wait">
              <motion.div
                key={activeFilter}
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                className="relative flex h-full w-full items-center justify-center"
              >
                {carouselSlides.length === 0 && isLoadingProjects ? (
                  <div
                    aria-label="Loading creative works"
                    className="relative flex h-full w-full items-center justify-center"
                  >
                    {[-2, -1, 0, 1, 2].map((offset) => {
                      const absOffset = Math.abs(offset);
                      const translateX =
                        offset === 0 ? '0%' : offset < 0 ? `${offset * 54}%` : `${offset * 54}%`;
                      const scaleVal = absOffset === 0 ? 1 : absOffset === 1 ? 0.84 : 0.7;
                      const opacityVal = absOffset === 0 ? 1 : absOffset === 1 ? 0.9 : 0.6;
                      return (
                        <div
                          key={offset}
                          style={{
                            transform: `translateX(${translateX}) scale(${scaleVal})`,
                            opacity: opacityVal,
                            zIndex: 40 - absOffset * 10,
                          }}
                          className="absolute flex aspect-[4/5] w-[230px] sm:w-[295px] md:w-[345px] lg:w-[375px] overflow-hidden rounded-[20px] sm:rounded-[24px] bg-[var(--bg-surface-soft)] shadow-lg"
                        >
                          <div className="h-full w-full animate-pulse bg-[var(--bg-surface-soft)]" />
                        </div>
                      );
                    })}
                  </div>
                ) : carouselSlides.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-3 px-6 text-center">
                    <p className="text-sm sm:text-base font-bold text-[var(--ink-primary)]">
                      No projects listed under {activeFilter} yet.
                    </p>
                    <button
                      type="button"
                      onClick={onClearFilter}
                      className="rounded-full border-[1.5px] border-[var(--border-ink)] px-4 py-1.5 text-xs font-extrabold tracking-wide text-[var(--ink-primary)] transition-colors hover:border-[#DC2626] hover:bg-[#DC2626] hover:text-white"
                    >
                      Show all projects
                    </button>
                  </div>
                ) : (
                  carouselSlides.map((slide, idx) => {
                    const { project, slideKey } = slide;
                    const covers = coversByProjectId.get(project.id) || [];
                    const selectedCoverSrc = project.imageUrl || covers[0] || '';
                    const folderItemCount = Math.max(
                      covers.length,
                      project.galleryCount || 0
                    );

                    return (
                      <CarouselCard
                        key={slideKey}
                        slideKey={slideKey}
                        project={project}
                        index={idx}
                        total={carouselSlides.length}
                        coverSrc={selectedCoverSrc}
                        folderItemCount={folderItemCount}
                        smoothIndex={smoothIndex}
                        isCenter={idx === safeIndex}
                        isOwner={isOwner}
                        onSelect={() => handleCardSelect(project, idx)}
                      />
                    );
                  })
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.div>

        {/* Active Folder Main Heading & Cover Poster Sub Heading */}
        {carouselSlides.length > 0 && (() => {
          const activeSlide = carouselSlides[safeIndex];
          const activeProject = activeSlide?.project;
          const activeVisuals = activeProject
            ? visualsByProjectId.get(activeProject.id) || []
            : [];
          const activeCoverVisual = activeVisuals[0] || null;
          const mainHeading =
            activeProject?.title?.trim() ||
            (activeProject ? `Project ${activeProject.slotNumber}` : '');
          const rawSubHeading = activeCoverVisual?.caption?.trim() || '';
          const subHeading =
            rawSubHeading && rawSubHeading.toLowerCase() !== mainHeading.toLowerCase()
              ? rawSubHeading
              : '';

          return (
            <div className="mt-5 sm:mt-6 min-h-[48px] text-center">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeSlide?.slideKey}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="mx-auto flex max-w-[600px] flex-col items-center gap-0.5 px-4"
                >
                  <h3 className="text-base sm:text-lg lg:text-xl font-black tracking-tight text-[var(--ink-primary)] leading-tight truncate max-w-full">
                    {mainHeading}
                  </h3>
                  {subHeading ? (
                    <p className="text-xs sm:text-sm font-semibold text-[var(--ink-secondary)] leading-snug truncate max-w-full">
                      {subHeading}
                    </p>
                  ) : activeProject?.category ? (
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--ink-muted)] leading-snug">
                      {activeProject.category}
                    </p>
                  ) : null}
                </motion.div>
              </AnimatePresence>
            </div>
          );
        })()}

        {/* Bottom Instruction & Playback Counter */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="mt-4 sm:mt-6 flex flex-wrap items-center justify-between gap-4"
        >
          <p className="text-xs sm:text-sm font-medium text-[var(--ink-secondary)] text-center sm:text-left">
            *Click on the poster to view closely.
          </p>

          <div className="flex items-center justify-end gap-3 text-xs font-bold tabular-nums text-[var(--ink-secondary)]">
            {carouselSlides.length > 1 && (
              <button
                type="button"
                onClick={() => setIsPausedByUser((prev) => !prev)}
                aria-label={isPausedByUser ? 'Resume carousel auto-rotation' : 'Pause carousel auto-rotation'}
                title={isPausedByUser ? 'Resume auto-play' : 'Pause auto-play'}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-primary)] transition-colors hover:border-[#DC2626] hover:bg-[#DC2626] hover:text-white focus-visible:outline-2 focus-visible:outline-[var(--ink-primary)]"
              >
                {isPausedByUser ? (
                  <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                ) : (
                  <Pause className="h-3 w-3 fill-current" aria-hidden="true" />
                )}
              </button>
            )}
            <span className="inline-block">
              {carouselSlides.length > 0
                ? `${String(safeIndex + 1).padStart(2, '0')} / ${String(carouselSlides.length).padStart(2, '0')}`
                : '00 / 00'}
            </span>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
