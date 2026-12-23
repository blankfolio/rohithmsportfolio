import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowUp, Briefcase } from 'lucide-react';

interface ScrollToTopButtonProps {
  onScrollTop: () => void;
  onOpenHireMe: () => void;
}

export function ScrollToTopButton({ onScrollTop, onOpenHireMe }: ScrollToTopButtonProps) {
  const [visible, setVisible] = useState(false);
  const [hireMeVisible, setHireMeVisible] = useState(true);
  const topWrapperRef = useRef<HTMLDivElement>(null);
  const hireWrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let rafId: number | null = null;
    let lastVisible = false;
    let lastHireVisible = true;
    let lastLift = -1;

    const update = () => {
      rafId = null;
      const secondSlide = document.querySelector<HTMLElement>('main > section:nth-of-type(2)');
      let nextVisible = window.scrollY > 360;
      if (secondSlide) {
        const rect = secondSlide.getBoundingClientRect();
        const enteredSecondSlide = rect.top <= window.innerHeight * 0.55;
        nextVisible = window.scrollY > 120 && enteredSecondSlide;
      }

      if (nextVisible !== lastVisible) {
        lastVisible = nextVisible;
        setVisible(nextVisible);
      }

      const getInTouchBtn =
        document.getElementById('get-in-touch-cta') ||
        document.querySelector<HTMLElement>('section#contact button');
      let nextHireVisible = true;
      if (getInTouchBtn) {
        const btnRect = getInTouchBtn.getBoundingClientRect();
        const isGetInTouchInView =
          btnRect.width > 0 &&
          btnRect.height > 0 &&
          btnRect.top < window.innerHeight - 12 &&
          btnRect.bottom > 12;
        nextHireVisible = !isGetInTouchInView;
      }

      if (nextHireVisible !== lastHireVisible) {
        lastHireVisible = nextHireVisible;
        setHireMeVisible(nextHireVisible);
      }

      const baseBottom = window.innerWidth >= 640 ? 32 : 20;
      let lift = 0;
      const footer = document.querySelector<HTMLElement>('footer');
      if (footer) {
        const overlapWithBottom = window.innerHeight - footer.getBoundingClientRect().top;
        if (overlapWithBottom > 0) {
          lift = Math.max(0, Math.ceil(overlapWithBottom + 14 - baseBottom));
        }
      }

      if (lift !== lastLift) {
        lastLift = lift;
        const transformValue = lift > 0 ? `translate3d(0, -${lift}px, 0)` : '';
        if (topWrapperRef.current) {
          topWrapperRef.current.style.transform = transformValue;
        }
        if (hireWrapperRef.current) {
          hireWrapperRef.current.style.transform = transformValue;
        }
      }
    };

    const scheduleUpdate = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    let intersectionObserver: IntersectionObserver | null = null;
    const getInTouchTarget = document.getElementById('get-in-touch-cta');
    if (getInTouchTarget && typeof IntersectionObserver !== 'undefined') {
      intersectionObserver = new IntersectionObserver(scheduleUpdate, { threshold: 0.02 });
      intersectionObserver.observe(getInTouchTarget);
    }

    update();
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate, { passive: true });
    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      intersectionObserver?.disconnect();
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
    };
  }, []);

  return (
    <>
      {/* Dedicated HIRE ME Button — Aligned Bottom-Left, hidden when GET IN TOUCH is visible */}
      <div
        ref={hireWrapperRef}
        className="fixed bottom-5 left-5 sm:bottom-8 sm:left-8 z-40 will-change-transform"
      >
        <AnimatePresence>
          {hireMeVisible && (
            <motion.button
              type="button"
              onClick={onOpenHireMe}
              data-wave-ignore
              aria-label="Hire Me — Open project inquiry form"
              title="Hire Me"
              initial={{ opacity: 0, y: 18, scale: 0.92 }}
              animate={{
                opacity: 1,
                y: 0,
                scale: 1,
                transition: { type: 'spring', stiffness: 280, damping: 26, mass: 0.8 },
              }}
              exit={{
                opacity: 0,
                y: 14,
                scale: 0.94,
                transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1] },
              }}
              className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[var(--border-ink)] bg-[var(--ink-primary)] px-4 py-2.5 text-xs font-extrabold tracking-wider text-[var(--bg-surface)] shadow-[0_8px_24px_rgba(0,0,0,0.18)] dark:shadow-[0_8px_26px_rgba(0,0,0,0.58)] transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#DC2626] hover:bg-[#DC2626] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink-primary)]"
            >
              <Briefcase className="h-3.5 w-3.5 stroke-[2.4]" aria-hidden="true" />
              <span>HIRE ME</span>
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      {/* TOP Button — Aligned Bottom-Right */}
      <div
        ref={topWrapperRef}
        className="fixed bottom-5 right-5 sm:bottom-8 sm:right-8 z-40 will-change-transform"
      >
        <AnimatePresence>
          {visible && (
            <motion.button
              type="button"
              onClick={onScrollTop}
              data-wave-ignore
              aria-label="Move to top"
              title="Move to top"
              initial={{ opacity: 0, y: 18, scale: 0.92 }}
              animate={{
                opacity: 1,
                y: 0,
                scale: 1,
                transition: { type: 'spring', stiffness: 280, damping: 26, mass: 0.8 },
              }}
              exit={{
                opacity: 0,
                y: 14,
                scale: 0.94,
                transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1] },
              }}
              className="group inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs font-extrabold tracking-wider text-[var(--ink-primary)] shadow-[0_8px_24px_rgba(0,0,0,0.12)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.5)] transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#DC2626] hover:bg-[#DC2626] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink-primary)]"
            >
              <ArrowUp className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
              <span>TOP</span>
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
