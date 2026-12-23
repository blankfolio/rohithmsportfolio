import { useState, useRef } from 'react';
import {
  motion,
  useMotionValue,
  useSpring,
  useScroll,
  useTransform,
  useReducedMotion,
} from 'motion/react';
import { ASSETS } from '../data/portfolioData';

export function HeroSection() {
  const shouldReduceMotion = useReducedMotion();
  const [isCutoutHovered, setIsCutoutHovered] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });
  const smoothScroll = useSpring(scrollYProgress, {
    stiffness: 105,
    damping: 28,
    mass: 0.55,
    restDelta: 0.0005,
  });

  const backdropY = useTransform(smoothScroll, [0, 1], [0, 58]);
  const backdropScale = useTransform(smoothScroll, [0, 1], [1, 0.94]);
  const backdropOpacity = useTransform(smoothScroll, [0, 0.88], [1, 0.25]);

  const heyThereY = useTransform(smoothScroll, [0, 1], [0, -34]);
  const heyThereX = useTransform(smoothScroll, [0, 1], [0, 16]);
  const heyThereRotate = useTransform(smoothScroll, [0, 1], [0, 4]);
  const heyThereOpacity = useTransform(smoothScroll, [0, 0.78], [1, 0.18]);

  const myselfScrollY = useTransform(smoothScroll, [0, 1], [0, -82]);
  const myselfScrollX = useTransform(smoothScroll, [0, 1], [0, -44]);
  const myselfScrollRotate = useTransform(smoothScroll, [0, 1], [-2.5, -9]);
  const myselfScrollScale = useTransform(smoothScroll, [0, 1], [1, 0.92]);

  const akaScrollY = useTransform(smoothScroll, [0, 1], [0, -96]);
  const akaScrollX = useTransform(smoothScroll, [0, 1], [0, 44]);
  const akaScrollRotate = useTransform(smoothScroll, [0, 1], [2, 8.5]);
  const akaScrollScale = useTransform(smoothScroll, [0, 1], [1, 0.92]);

  const cutoutParallaxY = useTransform(smoothScroll, [0, 1], [0, 24]);
  const ornamentLeftY = useTransform(smoothScroll, [0, 1], [0, -42]);
  const ornamentRightY = useTransform(smoothScroll, [0, 1], [0, -28]);
  const ornamentRightRotate = useTransform(smoothScroll, [0, 1], [0, 25]);

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const rawRotate = useMotionValue(0);

  const springConfig = { stiffness: 135, damping: 24, mass: 0.8 };
  const portraitX = useSpring(rawX, springConfig);
  const portraitY = useSpring(rawY, springConfig);
  const portraitRotate = useSpring(rawRotate, springConfig);

  const handleCutoutMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (shouldReduceMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    rawX.set(nx * 8);
    rawY.set(ny * 5 - 6);
    rawRotate.set(nx * 1.5);
  };

  const handleCutoutMouseEnter = () => {
    setIsCutoutHovered(true);
    if (!shouldReduceMotion) {
      rawY.set(-6);
    }
  };

  const handleCutoutMouseLeave = () => {
    setIsCutoutHovered(false);
    rawX.set(0);
    rawY.set(0);
    rawRotate.set(0);
  };

  return (
    <section
      ref={sectionRef}
      id="top"
      aria-label="Personal introduction hero"
      className="hero-vignette relative w-full overflow-hidden pt-2 sm:pt-4 lg:pt-6 pb-0"
    >
      <div className="relative mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
        {/* Drafting Corner Crop Marks framing the Hero Canvas */}
        <div aria-hidden="true" className="pointer-events-none hidden sm:block">
          <span className="absolute left-6 lg:left-10 top-3 h-5 w-5 border-l-[1.5px] border-t-[1.5px] border-[var(--ink-primary)]/35" />
          <span className="absolute right-6 lg:right-10 top-3 h-5 w-5 border-r-[1.5px] border-t-[1.5px] border-[var(--ink-primary)]/35" />
          <span className="absolute left-6 lg:left-10 bottom-5 h-5 w-5 border-b-[1.5px] border-l-[1.5px] border-[var(--ink-primary)]/35" />
          <span className="absolute right-6 lg:right-10 bottom-5 h-5 w-5 border-b-[1.5px] border-r-[1.5px] border-[var(--ink-primary)]/35" />
        </div>

        {/* Upper-Left Vacant Space: Vector Bezier Curve & 4-Point Studio Star */}
        <motion.div
          aria-hidden="true"
          style={shouldReduceMotion ? undefined : { y: ornamentLeftY }}
          className="pointer-events-none absolute left-[2%] lg:left-[3%] top-[7%] sm:top-[9%] z-10 hidden sm:block will-change-transform"
        >
          <svg
            viewBox="0 0 150 110"
            fill="none"
            className="ambient-float-1 h-20 w-28 md:h-24 md:w-32 text-[var(--ink-primary)]/45"
          >
            {/* Dashed tangent handle & Bezier curve */}
            <line
              x1="14"
              y1="82"
              x2="48"
              y2="24"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeDasharray="4 4"
            />
            <line
              x1="126"
              y1="44"
              x2="86"
              y2="88"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeDasharray="4 4"
            />
            <path
              d="M14 82 C 48 24, 86 88, 126 44"
              stroke="currentColor"
              strokeWidth="1.8"
            />
            <rect x="10" y="78" width="8" height="8" fill="var(--bg-page)" stroke="currentColor" strokeWidth="1.6" />
            <circle cx="48" cy="24" r="3.5" fill="currentColor" />
            <circle cx="86" cy="88" r="3.5" fill="currentColor" />
            <rect x="122" y="40" width="8" height="8" fill="#DC2626" />
          </svg>
          <svg
            viewBox="0 0 24 24"
            fill="currentColor"
            className="ambient-spin-slow mt-2 ml-4 h-5 w-5 text-[#DC2626]/80"
          >
            <path d="M12 0 L14.4 9.6 L24 12 L14.4 14.4 L12 24 L9.6 14.4 L0 12 L9.6 9.6 Z" />
          </svg>
        </motion.div>

        {/* Upper-Right Vacant Space: Halftone Dot Matrix, Registration Target & Ruler Ticks */}
        <motion.div
          aria-hidden="true"
          style={shouldReduceMotion ? undefined : { y: ornamentRightY }}
          className="pointer-events-none absolute right-[2%] lg:right-[3%] top-[7%] sm:top-[9%] z-10 hidden sm:flex flex-col items-end gap-3 will-change-transform"
        >
          <div className="flex items-center gap-3 text-[var(--ink-primary)]/45">
            <svg viewBox="0 0 72 16" fill="none" className="ambient-float-3 h-3.5 w-16">
              <line x1="0" y1="15" x2="72" y2="15" stroke="currentColor" strokeWidth="1.4" />
              {[0, 9, 18, 27, 36, 45, 54, 63, 71].map((tick, idx) => (
                <line
                  key={tick}
                  x1={tick}
                  y1={idx % 2 === 0 ? 4 : 9}
                  x2={tick}
                  y2={15}
                  stroke="currentColor"
                  strokeWidth="1.3"
                />
              ))}
            </svg>
            <motion.svg
              style={shouldReduceMotion ? undefined : { rotate: ornamentRightRotate }}
              viewBox="0 0 36 36"
              fill="none"
              className="h-7 w-7 text-[var(--ink-primary)]/50"
            >
              <circle cx="18" cy="18" r="10" stroke="currentColor" strokeWidth="1.5" />
              <line x1="18" y1="2" x2="18" y2="34" stroke="currentColor" strokeWidth="1.5" />
              <line x1="2" y1="18" x2="34" y2="18" stroke="currentColor" strokeWidth="1.5" />
            </motion.svg>
          </div>
          <svg viewBox="0 0 84 48" fill="currentColor" className="ambient-float-2 h-10 w-18 text-[var(--ink-primary)]/20">
            {[0, 1, 2, 3, 4, 5].map((col) =>
              [0, 1, 2, 3].map((row) => (
                <circle key={`${col}-${row}`} cx={8 + col * 14} cy={6 + row * 12} r="2" />
              ))
            )}
          </svg>
        </motion.div>

        {/* Main Hero Composition Stage */}
        <div className="relative mx-auto flex w-full max-w-[1300px] flex-col items-center justify-end pt-14 sm:pt-16 md:pt-20 lg:pt-24">
          {/* Phone-Only (below sm) MYSELF & aka blank_folio arranged cleanly in front (z-30) and clear of the cutout */}
          <div className="pointer-events-none absolute inset-0 z-30 sm:hidden select-none">
            <motion.div
              initial={{ opacity: 0, x: -14, y: 6, rotate: -3 }}
              whileInView={{ opacity: 1, x: 0, y: 0, rotate: -3 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="absolute left-0 top-[4%] inline-flex items-center justify-center px-5 py-2.5"
            >
              <div className="relative inline-flex items-center justify-center px-5 py-2.5">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center drop-shadow-[3px_6px_12px_rgba(0,0,0,0.28)] dark:drop-shadow-[4px_8px_16px_rgba(0,0,0,0.72)]"
                >
                  <img
                    src={ASSETS.tornPaper}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-[116px] w-[52px] max-w-none shrink-0 -rotate-90 object-fill select-none"
                  />
                </div>
                <span className="relative z-10 text-xs font-extrabold leading-none tracking-tight text-[#111111]">
                  MYSELF
                </span>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 14, y: 6, rotate: 2 }}
              whileInView={{ opacity: 1, x: 0, y: 0, rotate: 2 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 0.55, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
              className="absolute right-0 top-[21%] inline-flex items-center justify-center"
            >
              <div className="relative inline-flex items-center justify-center px-5 py-2.5">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center drop-shadow-[3px_6px_12px_rgba(0,0,0,0.28)] dark:drop-shadow-[4px_8px_16px_rgba(0,0,0,0.72)]"
                >
                  <div className="flex items-center justify-center -scale-x-100">
                    <img
                      src={ASSETS.tornPaper}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="h-[156px] w-[56px] max-w-none shrink-0 -rotate-90 object-fill select-none"
                    />
                  </div>
                </div>
                <span className="relative z-10 whitespace-nowrap text-[11px] font-extrabold leading-none tracking-tight text-[#111111]">
                  aka blank_folio
                </span>
              </div>
            </motion.div>
          </div>

          {/* Upper-Right "HEY THERE!" + Curly Dashed Arrow Connecting Cutout Head to Text */}
          <motion.div
            style={
              shouldReduceMotion
                ? undefined
                : {
                    y: heyThereY,
                    x: heyThereX,
                    rotate: heyThereRotate,
                    opacity: heyThereOpacity,
                  }
            }
            className="pointer-events-none absolute right-[15%] sm:right-[21%] md:right-[23%] lg:right-[24.5%] top-[1%] sm:top-[2%] md:top-[2.5%] z-30 will-change-transform"
          >
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 0.5, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
              className="relative flex flex-col items-start"
            >
              <span className="relative z-10 ml-14 sm:ml-22 md:ml-26 lg:ml-30 text-sm sm:text-xl md:text-2xl lg:text-[28px] font-extrabold tracking-tight text-[var(--ink-primary)] whitespace-nowrap">
                HEY THERE!
              </span>
              <svg
                viewBox="0 0 150 78"
                fill="none"
                aria-hidden="true"
                className="relative z-10 -mt-1 h-11 w-24 sm:h-14 sm:w-32 md:h-16 md:w-36 lg:h-[72px] lg:w-[152px] text-[var(--ink-primary)]"
              >
                <path
                  d="M6 66 C 36 66, 64 52, 66 32 C 68 15, 48 12, 44 26 C 40 40, 64 49, 92 36 C 110 28, 124 18, 134 8"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeDasharray="6 6"
                  strokeLinecap="round"
                />
                <path
                  d="M122 10 L135 7 L132 20"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </motion.div>
          </motion.div>

          {/* Monumental ROHITH Typography Backdrop + Top Labels (MYSELF / aka blank_folio) + Mirror Reflection */}
          <motion.div
            style={
              shouldReduceMotion
                ? undefined
                : {
                    y: backdropY,
                    scale: backdropScale,
                    opacity: backdropOpacity,
                  }
            }
            className="pointer-events-none absolute inset-x-0 bottom-[14%] sm:bottom-[16%] md:bottom-[17%] z-10 mx-auto flex w-full flex-col items-center select-none will-change-transform"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 18 }}
              whileInView={{ opacity: 1, scale: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              className="relative inline-flex w-fit max-w-full flex-col items-stretch"
            >
              <div className="relative z-10 mb-5 sm:mb-8 md:mb-10 lg:mb-12 hidden sm:flex w-full items-center justify-between gap-4">
                {/* Left Label: MYSELF (positioned outward above R of ROHITH, clear of cutout) */}
                <motion.div
                  style={
                    shouldReduceMotion
                      ? undefined
                      : {
                          x: myselfScrollX,
                          y: myselfScrollY,
                          rotate: myselfScrollRotate,
                          scale: myselfScrollScale,
                        }
                  }
                  className="relative -ml-1 sm:-ml-2 md:-ml-4 lg:-ml-6 inline-flex items-center justify-center will-change-transform"
                >
                  <motion.div
                    initial={{ opacity: 0, x: -16, y: 8 }}
                    whileInView={{ opacity: 1, x: 0, y: 0 }}
                    viewport={{ once: true, amount: 0.1 }}
                    transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                    className="relative inline-flex items-center justify-center px-4 py-2 sm:px-7 sm:py-3 md:px-9 md:py-3.5"
                  >
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 flex items-center justify-center drop-shadow-[3px_6px_10px_rgba(0,0,0,0.22)] dark:drop-shadow-[4px_8px_16px_rgba(0,0,0,0.65)]"
                    >
                      <img
                        src={ASSETS.tornPaper}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="h-[104px] w-[48px] sm:h-[172px] sm:w-[78px] md:h-[204px] md:w-[94px] lg:h-[236px] lg:w-[108px] max-w-none shrink-0 -rotate-90 object-fill select-none"
                      />
                    </div>
                    <span className="relative z-10 text-[11px] sm:text-xl md:text-2xl lg:text-[28px] font-extrabold leading-none tracking-tight text-[#111111]">
                      MYSELF
                    </span>
                  </motion.div>
                </motion.div>

                {/* Right Label: aka blank_folio (positioned outward above TH of ROHITH, clear of cutout) */}
                <motion.div
                  style={
                    shouldReduceMotion
                      ? undefined
                      : {
                          x: akaScrollX,
                          y: akaScrollY,
                          rotate: akaScrollRotate,
                          scale: akaScrollScale,
                        }
                  }
                  className="relative -mr-1 sm:-mr-2 md:-mr-4 lg:-mr-6 inline-flex items-center justify-center will-change-transform"
                >
                  <motion.div
                    initial={{ opacity: 0, x: 16, y: 8 }}
                    whileInView={{ opacity: 1, x: 0, y: 0 }}
                    viewport={{ once: true, amount: 0.1 }}
                    transition={{ duration: 0.55, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
                    className="relative inline-flex items-center justify-center px-5 py-2 sm:px-8 sm:py-3 md:px-10 md:py-3.5"
                  >
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 flex items-center justify-center drop-shadow-[3px_6px_10px_rgba(0,0,0,0.22)] dark:drop-shadow-[4px_8px_16px_rgba(0,0,0,0.65)]"
                    >
                      <div className="flex items-center justify-center -scale-x-100">
                        <img
                          src={ASSETS.tornPaper}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="h-[152px] w-[58px] sm:h-[246px] sm:w-[92px] md:h-[282px] md:w-[106px] lg:h-[330px] lg:w-[122px] max-w-none shrink-0 -rotate-90 object-fill select-none"
                        />
                      </div>
                    </div>
                    <span className="relative z-10 whitespace-nowrap text-[10px] sm:text-lg md:text-xl lg:text-[25px] font-extrabold leading-none tracking-tight text-[#111111]">
                      aka blank_folio
                    </span>
                  </motion.div>
                </motion.div>
              </div>

              <div>
                <div className="flex flex-col items-center">
                  <h1
                    className="w-fit whitespace-nowrap text-center font-display font-normal uppercase leading-[0.82] tracking-[0.01em] text-[var(--ink-primary)]"
                    style={{
                      fontSize: 'clamp(5.6rem, 25vw, 23.5rem)',
                    }}
                  >
                    ROHITH
                  </h1>
                  <div
                    aria-hidden="true"
                    className="w-fit whitespace-nowrap text-center font-display font-normal uppercase leading-[0.82] tracking-[0.01em] text-[var(--ink-primary)]"
                    style={{
                      fontSize: 'clamp(5.6rem, 25vw, 23.5rem)',
                      transform: 'scaleY(-1)',
                      height: '0.32em',
                      overflow: 'hidden',
                      WebkitMaskImage:
                        'linear-gradient(to top, rgba(0, 0, 0, 0.36) 0%, rgba(0, 0, 0, 0) 92%)',
                      maskImage:
                        'linear-gradient(to top, rgba(0, 0, 0, 0.36) 0%, rgba(0, 0, 0, 0) 92%)',
                    }}
                  >
                    ROHITH
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>

          {/* Foreground Supplied Portrait Cutout (Exact Unmodified PNG) */}
          <motion.div
            style={shouldReduceMotion ? undefined : { y: cutoutParallaxY }}
            onMouseMove={handleCutoutMouseMove}
            onMouseEnter={handleCutoutMouseEnter}
            onMouseLeave={handleCutoutMouseLeave}
            className="pointer-events-auto relative z-20 mx-auto flex w-[88%] sm:w-[75%] md:w-[71%] lg:w-[69%] max-w-[820px] justify-center will-change-transform"
          >
            <div className="pointer-events-none relative z-20 w-full">
              <motion.img
                src={ASSETS.heroPortrait}
                alt="Rohith M S. portrait"
                referrerPolicy="no-referrer"
                style={
                  shouldReduceMotion
                    ? undefined
                    : {
                        x: portraitX,
                        y: portraitY,
                        rotate: portraitRotate,
                      }
                }
                animate={{
                  scale: isCutoutHovered && !shouldReduceMotion ? 1.022 : 1,
                }}
                transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none relative z-20 h-auto w-full object-contain select-none will-change-transform"
              />
            </div>

            {/* Supplied Affinity Studio Icon (Hyperlinked, Behind Portrait Cutout, In Front of ROHITH) */}
            <div className="pointer-events-auto absolute left-[-2%] sm:left-[0%] md:left-[1%] bottom-[20%] sm:bottom-[22%] z-10 w-[24%] sm:w-[25%] max-w-[205px]">
              <motion.a
                href="https://affinity.serif.com/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Affinity Studio"
                title="Visit Affinity"
                initial={{ opacity: 0, scale: 0.92 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                className="block w-full rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#050505]"
              >
                <img
                  src={ASSETS.affinityIcon}
                  alt="Affinity Studio"
                  referrerPolicy="no-referrer"
                  className="h-auto w-full object-contain drop-shadow-md"
                />
              </motion.a>
            </div>

            {/* Supplied Canva Icon (Hyperlinked, Behind Portrait Cutout, In Front of ROHITH) */}
            <div className="pointer-events-auto absolute right-[5%] sm:right-[6%] md:right-[7%] bottom-[25%] sm:bottom-[27%] z-10 w-[24%] sm:w-[25%] max-w-[210px]">
              <motion.a
                href="https://www.canva.com/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Canva"
                title="Visit Canva"
                initial={{ opacity: 0, scale: 0.92 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                className="block w-full rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#050505]"
              >
                <img
                  src={ASSETS.canvaIcon}
                  alt="Canva"
                  referrerPolicy="no-referrer"
                  className="h-auto w-full object-contain drop-shadow-md"
                />
              </motion.a>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
