import { useEffect, useRef, useState, useCallback } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
} from 'motion/react';
import { Volume2, VolumeX } from 'lucide-react';
import { ASSETS } from '../data/portfolioData';

interface InitialLoaderProps {
  isVisible: boolean;
  onComplete: () => void;
}

const SAFETY_TIMEOUT_MS = 10500;
const REDUCED_SPLASH_MS = 500;

function preloadAsset(src: string): Promise<void> {
  return new Promise<void>((resolve) => {
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().catch(() => undefined).finally(() => resolve());
      } else {
        resolve();
      }
    };
    img.onerror = () => resolve();
    img.src = src;
  });
}

export function InitialLoader({ isVisible, onComplete }: InitialLoaderProps) {
  const shouldReduceMotion = useReducedMotion();
  const [videoReady, setVideoReady] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  const progressRatio = useMotionValue(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const completedRef = useRef(false);
  const userToggledMuteRef = useRef(false);
  const prevOverflowRef = useRef('');
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const finishIntro = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    progressRatio.set(1);
    document.body.style.overflow = prevOverflowRef.current;
    if (videoRef.current) {
      videoRef.current.pause();
    }
    onCompleteRef.current();
  }, [progressRatio]);

  useEffect(() => {
    if (!isVisible) return;

    completedRef.current = false;
    userToggledMuteRef.current = false;
    progressRatio.set(0);
    setVideoReady(false);
    setVideoFailed(false);
    setIsMuted(false);

    prevOverflowRef.current = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    let rafId = 0;
    let exitTimerId = 0;

    // Silently warm fonts and Hero artwork behind the film
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.catch(() => undefined);
    }
    void preloadAsset(ASSETS.heroPortrait);
    void preloadAsset(ASSETS.tornPaper);
    void preloadAsset(ASSETS.brandLogo);

    if (shouldReduceMotion) {
      progressRatio.set(1);
      exitTimerId = window.setTimeout(finishIntro, REDUCED_SPLASH_MS);
      return () => {
        window.clearTimeout(exitTimerId);
        document.body.style.overflow = prevOverflowRef.current;
      };
    }

    const safetyTimeoutId = window.setTimeout(() => {
      finishIntro();
    }, SAFETY_TIMEOUT_MS);

    const videoEl = videoRef.current;
    if (videoEl) {
      videoEl.currentTime = 0;
      videoEl.muted = false;
      videoEl.volume = 1;

      const startPlayback = async () => {
        try {
          await videoEl.play();
          setIsMuted(videoEl.muted);
        } catch {
          // Browsers block unmuted autoplay before first user gesture; start muted and unmute on any tap/click
          videoEl.muted = true;
          setIsMuted(true);
          try {
            await videoEl.play();
          } catch {
            setVideoFailed(true);
            exitTimerId = window.setTimeout(finishIntro, 650);
          }
        }
      };

      void startPlayback();
    }

    // Automatically unlock sound effects on the user's very first pointer interaction if muted by autoplay policy
    const unlockSoundOnGesture = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-splash-control]')) return;
      const el = videoRef.current;
      if (!el || userToggledMuteRef.current || !el.muted) return;
      el.muted = false;
      el.volume = 1;
      setIsMuted(false);
    };

    window.addEventListener('pointerdown', unlockSoundOnGesture, { passive: true });

    const syncProgress = () => {
      if (completedRef.current) return;
      const el = videoRef.current;
      if (el && Number.isFinite(el.duration) && el.duration > 0) {
        progressRatio.set(Math.min(1, Math.max(0, el.currentTime / el.duration)));
      }
      rafId = window.requestAnimationFrame(syncProgress);
    };
    rafId = window.requestAnimationFrame(syncProgress);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        finishIntro();
        return;
      }
      if (e.key.toLowerCase() === 'm' && !completedRef.current) {
        const el = videoRef.current;
        if (!el) return;
        userToggledMuteRef.current = true;
        const nextMuted = !el.muted;
        el.muted = nextMuted;
        el.volume = 1;
        setIsMuted(nextMuted);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(exitTimerId);
      window.clearTimeout(safetyTimeoutId);
      window.removeEventListener('pointerdown', unlockSoundOnGesture);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflowRef.current;
    };
  }, [isVisible, progressRatio, shouldReduceMotion, finishIntro]);

  const handleToggleSound = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const el = videoRef.current;
    if (!el) return;
    userToggledMuteRef.current = true;
    const nextMuted = !el.muted;
    el.muted = nextMuted;
    el.volume = 1;
    if (el.paused) {
      void el.play().catch(() => undefined);
    }
    setIsMuted(nextMuted);
  }, []);

  const handleVideoEnded = useCallback(() => {
    finishIntro();
  }, [finishIntro]);

  const handleSkip = useCallback(() => {
    finishIntro();
  }, [finishIntro]);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          role="status"
          aria-live="polite"
          aria-label="Loading Blank Folio by Rohith M S portfolio"
          initial={{ y: 0, opacity: 1 }}
          animate={{ y: 0, opacity: 1 }}
          exit={
            shouldReduceMotion
              ? { opacity: 0, transition: { duration: 0.28, ease: 'easeOut' } }
              : {
                  y: '-100%',
                  transition: { duration: 0.72, ease: [0.76, 0, 0.24, 1] },
                }
          }
          className="fixed inset-0 z-[90] overflow-hidden bg-[#1646E6] text-white select-none will-change-transform"
        >
          <div className="relative flex h-full w-full items-center justify-center">
            {!shouldReduceMotion && !videoFailed ? (
              <motion.video
                ref={videoRef}
                src={ASSETS.introFilm}
                autoPlay
                playsInline
                preload="auto"
                onLoadedData={() => setVideoReady(true)}
                onCanPlay={() => setVideoReady(true)}
                onEnded={handleVideoEnded}
                onError={() => {
                  setVideoFailed(true);
                  window.setTimeout(handleSkip, 400);
                }}
                initial={{ opacity: 0 }}
                animate={{ opacity: videoReady ? 1 : 0 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="h-full w-full object-contain pointer-events-none"
              />
            ) : (
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col items-center justify-center gap-4 px-6 text-center"
              >
                <img
                  src={ASSETS.brandLogo}
                  alt="blank folio by Rohith M S. logo"
                  referrerPolicy="no-referrer"
                  className="h-24 w-36 object-contain invert select-none"
                />
                <p className="text-xs font-bold uppercase tracking-[0.26em] text-white/85">
                  ROHITH M S
                </p>
              </motion.div>
            )}

            {/* Top-Right Sound Toggle + Skip Controls */}
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.35, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="absolute right-5 top-5 sm:right-8 sm:top-7 z-20 flex items-center gap-2.5"
            >
              {!shouldReduceMotion && !videoFailed && (
                <button
                  type="button"
                  data-splash-control
                  onClick={handleToggleSound}
                  aria-label={isMuted ? 'Enable loading sound effects' : 'Mute loading sound effects'}
                  title={isMuted ? 'Enable sound effects (M)' : 'Mute sound effects (M)'}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.18em] backdrop-blur-sm transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white ${
                    isMuted
                      ? 'border-white bg-white text-[#1646E6] hover:bg-white/90'
                      : 'border-white/30 bg-[#0D2EA8]/45 text-white/90 hover:border-white hover:bg-white hover:text-[#1646E6]'
                  }`}
                >
                  {isMuted ? (
                    <>
                      <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Tap for Sound</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Sound On</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                data-splash-control
                onClick={handleSkip}
                className="rounded-full border border-white/30 bg-[#0D2EA8]/45 px-3.5 py-1.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.2em] text-white/90 backdrop-blur-sm transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-white hover:bg-white hover:text-[#1646E6] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
              >
                Skip
              </button>
            </motion.div>

            {/* Razor-Thin Playback Progress Hairline along Bottom Edge */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[2.5px] bg-white/20"
            >
              <motion.div
                className="h-full w-full origin-left bg-white will-change-transform"
                style={{ scaleX: progressRatio }}
              />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
