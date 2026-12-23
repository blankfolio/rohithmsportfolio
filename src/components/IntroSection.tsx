import { useRef } from 'react';
import { motion, useScroll, useTransform, useSpring, useReducedMotion } from 'motion/react';
import { MapPin, ArrowUpRight } from 'lucide-react';
import { ASSETS, SPECIALISATIONS, ProjectCategory } from '../data/portfolioData';

interface IntroSectionProps {
  activeFilter?: ProjectCategory | 'ALL';
  onSelectSpecialisation: (category: ProjectCategory) => void;
}

const REVEAL_VIEWPORT = { once: true, amount: 0.14 } as const;
const REVEAL_EASE = [0.22, 1, 0.36, 1] as const;

export function IntroSection({ activeFilter = 'ALL', onSelectSpecialisation }: IntroSectionProps) {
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

  const leftColY = useTransform(smoothScroll, [0, 1], [28, -26]);
  const rightColY = useTransform(smoothScroll, [0, 1], [32, -30]);
  const rowOneDriftX = useTransform(smoothScroll, [0, 1], [-12, 12]);
  const rowTwoDriftX = useTransform(smoothScroll, [0, 1], [12, -12]);

  return (
    <section
      ref={sectionRef}
      aria-label="Introduction and specialisations"
      className="relative w-full py-12 sm:py-16 lg:py-20"
    >
      <div className="relative mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
        {/* Subtle Halftone Dot Matrix behind Specialisations & Top-Right Registration Mark */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-6 lg:right-12 -top-2 hidden sm:flex items-center gap-3 text-[var(--ink-primary)]/35"
        >
          <svg viewBox="0 0 84 36" fill="currentColor" className="ambient-float-2 h-8 w-18 opacity-60">
            {[0, 1, 2, 3, 4, 5].map((c) =>
              [0, 1, 2].map((r) => <circle key={`${c}-${r}`} cx={8 + c * 14} cy={6 + r * 12} r="1.8" />)
            )}
          </svg>
          <svg viewBox="0 0 28 28" fill="none" className="ambient-spin-slow h-6 w-6">
            <circle cx="14" cy="14" r="8" stroke="currentColor" strokeWidth="1.4" />
            <line x1="14" y1="2" x2="14" y2="26" stroke="currentColor" strokeWidth="1.4" />
            <line x1="2" y1="14" x2="26" y2="14" stroke="currentColor" strokeWidth="1.4" />
          </svg>
        </div>

        {/* Center-Gap Curved Vector Path Bridging Intro Copy and Specialisation Stickers */}
        <svg
          aria-hidden="true"
          viewBox="0 0 120 90"
          fill="none"
          className="ambient-float-1 pointer-events-none absolute left-[46%] top-[34%] hidden lg:block h-20 w-28 text-[var(--ink-primary)]/30"
        >
          <path
            d="M8 74 C 34 14, 78 72, 110 18"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeDasharray="5 5"
          />
          <rect x="4" y="70" width="7" height="7" fill="var(--bg-page)" stroke="currentColor" strokeWidth="1.5" />
          <rect x="106" y="14" width="7" height="7" fill="#DC2626" />
        </svg>

        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Left Column: Personal Introduction */}
          <motion.div
            style={shouldReduceMotion ? undefined : { y: leftColY }}
            className="relative lg:col-span-6 flex flex-col items-start will-change-transform"
          >
            <div className="relative z-10 flex flex-col items-start">
            {/* Dashed "HEY THERE!" label */}
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.94 }}
              whileInView={{ opacity: 1, y: 0, scale: 1 }}
              viewport={REVEAL_VIEWPORT}
              transition={{ duration: 0.45, ease: REVEAL_EASE }}
              className="mb-3 inline-flex items-center rounded-full border-[1.5px] border-dashed border-[var(--border-ink)] px-4 py-1"
            >
              <span className="text-xs sm:text-sm font-extrabold tracking-wide text-[var(--ink-primary)]">
                HEY THERE!
              </span>
            </motion.div>

            {/* myself / ROHITH M S. */}
            <h2 className="text-4xl sm:text-5xl lg:text-[56px] font-extrabold leading-[0.95] tracking-tight text-[var(--ink-primary)]">
              <motion.span
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={REVEAL_VIEWPORT}
                transition={{ duration: 0.5, delay: 0.05, ease: REVEAL_EASE }}
                className="block font-extrabold lowercase"
              >
                myself
              </motion.span>
              <motion.span
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={REVEAL_VIEWPORT}
                transition={{ duration: 0.55, delay: 0.1, ease: REVEAL_EASE }}
                className="mt-1 block font-black uppercase"
              >
                ROHITH M S.
              </motion.span>
            </h2>

            {/* aka blank_folio over supplied red brush-stroke artwork */}
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.94, rotate: -2 }}
              whileInView={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
              viewport={REVEAL_VIEWPORT}
              transition={{ duration: 0.5, delay: 0.14, ease: REVEAL_EASE }}
              className="relative mt-2 mb-5 inline-flex items-center justify-center px-3 py-1"
            >
              <img
                src={ASSETS.brushLine}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="pointer-events-none absolute left-1/2 top-1/2 h-[265%] w-[166%] max-w-none -translate-x-1/2 -translate-y-1/2 object-fill select-none"
              />
              <span className="relative z-10 text-xl sm:text-2xl lg:text-[26px] font-bold tracking-tight text-[#050505] whitespace-nowrap">
                aka blank_folio
              </span>
            </motion.div>

            {/* Professional Title */}
            <motion.p
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={REVEAL_VIEWPORT}
              transition={{ duration: 0.5, delay: 0.18, ease: REVEAL_EASE }}
              className="text-xl sm:text-2xl lg:text-[28px] font-semibold leading-snug tracking-tight text-[var(--ink-primary)]"
            >
              Graphic Designer &amp; Visual Creative
            </motion.p>

            {/* Description */}
            <motion.p
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={REVEAL_VIEWPORT}
              transition={{ duration: 0.5, delay: 0.22, ease: REVEAL_EASE }}
              className="mt-3 max-w-[490px] text-sm sm:text-base leading-relaxed text-[var(--ink-secondary)]"
            >
              I turn ideas into meaningful visual experiences through creativity, design and
              experimentation.
            </motion.p>

            {/* Location — Still Google Maps Hyperlink */}
            <div className="mt-5">
              <a
                href="https://www.google.com/maps/search/?api=1&query=Thrissur%2C%20Kerala%2C%20India"
                target="_blank"
                rel="noopener noreferrer"
                data-wave-ignore
                aria-label="Open Thrissur, Kerala, India in Google Maps"
                title="View Thrissur, Kerala, India on Google Maps"
                className="group inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[var(--ink-primary)] transition-colors duration-200 hover:text-[#DC2626] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--ink-primary)]"
              >
                <MapPin
                  className="h-4 w-4 fill-[var(--ink-primary)] text-[var(--bg-page)] shrink-0 transition-colors duration-200 group-hover:fill-[#DC2626]"
                  aria-hidden="true"
                />
                <span className="underline decoration-[var(--border-subtle)] underline-offset-4 transition-colors duration-200 group-hover:decoration-[#DC2626]">
                  Based in Thrissur, Kerala, India.
                </span>
                <ArrowUpRight
                  className="h-3.5 w-3.5 shrink-0 opacity-65 transition-colors duration-200 group-hover:opacity-100"
                  aria-hidden="true"
                />
              </a>
            </div>
            </div>
          </motion.div>

          {/* Right Column: Four Interactive Specialisations with Distinct Shapes & Sizes */}
          <div className="relative lg:col-span-6">
            {/* Subtle Halftone Dot Backdrop Behind Specialisation Stickers */}
            <svg
              aria-hidden="true"
              viewBox="0 0 180 120"
              fill="currentColor"
              className="ambient-float-3 pointer-events-none absolute -right-2 -bottom-6 hidden sm:block h-28 w-44 text-[var(--ink-primary)]/14"
            >
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((col) =>
                [0, 1, 2, 3, 4, 5].map((row) => (
                  <circle key={`${col}-${row}`} cx={10 + col * 17} cy={10 + row * 18} r="2.2" />
                ))
              )}
            </svg>

            <motion.div
              style={shouldReduceMotion ? undefined : { y: rightColY }}
              className="relative z-10 mx-auto flex max-w-[600px] flex-col items-center gap-6 sm:gap-8 lg:ml-auto lg:mr-0 lg:items-end will-change-transform"
            >
              {/* Row 1: GRAPHIC DESIGNER (medium-large) + POSTER DESIGNER (compact) */}
              <motion.div
                style={shouldReduceMotion ? undefined : { x: rowOneDriftX }}
                className="flex flex-wrap items-center justify-center gap-5 sm:gap-7 lg:justify-end will-change-transform"
              >
                {/* 1. GRAPHIC DESIGNER — Wider left, tapering right, arrow bottom-right */}
                <motion.div
                  animate={
                    shouldReduceMotion
                      ? undefined
                      : {
                          x: [-3, 4],
                          y: [-5, 4],
                          rotate: [-0.8, 0.8],
                        }
                  }
                  transition={{
                    duration: 5.8,
                    repeat: Infinity,
                    repeatType: 'mirror',
                    ease: 'easeInOut',
                  }}
                  className="will-change-transform"
                >
                  <motion.button
                    type="button"
                    onClick={() => onSelectSpecialisation(SPECIALISATIONS[0].projectCategory)}
                    aria-pressed={activeFilter === SPECIALISATIONS[0].projectCategory}
                    initial={{ opacity: 0, y: 22, scale: 0.94, rotate: -3.5 }}
                    whileInView={{ opacity: 1, y: 0, scale: 1, rotate: -1.5 }}
                    viewport={REVEAL_VIEWPORT}
                    whileHover={{ scale: 1.045, rotate: 0, y: -3 }}
                    whileTap={{ scale: 0.98 }}
                    transition={{ type: 'spring', stiffness: 220, damping: 24, mass: 0.8 }}
                    title="Explore graphic designer works"
                    className="group relative inline-flex items-center justify-center px-8 py-5 sm:px-10 sm:py-6 text-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#050505]"
                  >
                    <svg
                      viewBox="0 0 260 92"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-0 h-full w-full overflow-visible transition-[transform,color] duration-200 group-hover:scale-[1.03] group-hover:text-[#DC2626] ${
                        activeFilter === SPECIALISATIONS[0].projectCategory
                          ? 'text-[#DC2626] scale-[1.03]'
                          : 'text-[var(--ink-primary)]'
                      }`}
                    >
                      <polygon
                        points="10,8 248,15 240,78 14,82"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeDasharray="10 7"
                      />
                      <rect x="5" y="3" width="9" height="9" fill="currentColor" />
                      <rect x="243" y="10" width="9" height="9" fill="currentColor" />
                      <rect x="235" y="73" width="9" height="9" fill="currentColor" />
                      <rect x="9" y="77" width="9" height="9" fill="currentColor" />
                      <polygon points="241,78 260,86 249,89 246,98" fill="currentColor" />
                    </svg>
                    <span
                      className={`relative z-10 text-xs sm:text-sm font-extrabold tracking-wide transition-colors duration-200 group-hover:text-[#DC2626] whitespace-nowrap ${
                        activeFilter === SPECIALISATIONS[0].projectCategory
                          ? 'text-[#DC2626]'
                          : 'text-[var(--ink-primary)]'
                      }`}
                    >
                      <span className="relative inline-block pb-0.5">
                        {SPECIALISATIONS[0].label}
                        <span
                          aria-hidden="true"
                          className={`absolute bottom-0 left-0 h-[1.5px] w-full origin-left bg-[#DC2626] transition-transform duration-200 group-hover:scale-x-100 ${
                            activeFilter === SPECIALISATIONS[0].projectCategory
                              ? 'scale-x-100'
                              : 'scale-x-0'
                          }`}
                        />
                      </span>
                    </span>
                  </motion.button>
                </motion.div>

                {/* 2. POSTER DESIGNER — Compact & slim, tapering left, arrow bottom-left */}
                <motion.div
                  animate={
                    shouldReduceMotion
                      ? undefined
                      : {
                          x: [4, -4],
                          y: [4, -5],
                          rotate: [0.9, -0.9],
                        }
                  }
                  transition={{
                    duration: 5.2,
                    delay: 0.4,
                    repeat: Infinity,
                    repeatType: 'mirror',
                    ease: 'easeInOut',
                  }}
                  className="will-change-transform"
                >
                  <motion.button
                    type="button"
                    onClick={() => onSelectSpecialisation(SPECIALISATIONS[1].projectCategory)}
                    aria-pressed={activeFilter === SPECIALISATIONS[1].projectCategory}
                    initial={{ opacity: 0, y: 24, scale: 0.94, rotate: 4.5 }}
                    whileInView={{ opacity: 1, y: 0, scale: 1, rotate: 2.5 }}
                    viewport={REVEAL_VIEWPORT}
                    whileHover={{ scale: 1.045, rotate: 0, y: -3 }}
                    whileTap={{ scale: 0.98 }}
                    transition={{ type: 'spring', stiffness: 220, damping: 24, mass: 0.8 }}
                    title="Explore poster designer works"
                    className="group relative inline-flex items-center justify-center px-6 py-3.5 sm:translate-y-4 sm:px-7 sm:py-4 text-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#050505]"
                  >
                    <svg
                      viewBox="0 0 210 74"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-0 h-full w-full overflow-visible transition-[transform,color] duration-200 group-hover:scale-[1.03] group-hover:text-[#DC2626] ${
                        activeFilter === SPECIALISATIONS[1].projectCategory
                          ? 'text-[#DC2626] scale-[1.03]'
                          : 'text-[var(--ink-primary)]'
                      }`}
                    >
                      <polygon
                        points="14,14 198,6 194,64 10,58"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.1"
                        strokeDasharray="9 6"
                      />
                      <rect x="9" y="9" width="8" height="8" fill="currentColor" />
                      <rect x="193" y="2" width="8" height="8" fill="currentColor" />
                      <rect x="189" y="59" width="8" height="8" fill="currentColor" />
                      <rect x="6" y="53" width="8" height="8" fill="currentColor" />
                      <polygon points="10,58 -4,68 4,70 6,78" fill="currentColor" />
                    </svg>
                    <span
                      className={`relative z-10 text-[11px] sm:text-xs font-extrabold tracking-wide transition-colors duration-200 group-hover:text-[#DC2626] whitespace-nowrap ${
                        activeFilter === SPECIALISATIONS[1].projectCategory
                          ? 'text-[#DC2626]'
                          : 'text-[var(--ink-primary)]'
                      }`}
                    >
                      <span className="relative inline-block pb-0.5">
                        {SPECIALISATIONS[1].label}
                        <span
                          aria-hidden="true"
                          className={`absolute bottom-0 left-0 h-[1.5px] w-full origin-left bg-[#DC2626] transition-transform duration-200 group-hover:scale-x-100 ${
                            activeFilter === SPECIALISATIONS[1].projectCategory
                              ? 'scale-x-100'
                              : 'scale-x-0'
                          }`}
                        />
                      </span>
                    </span>
                  </motion.button>
                </motion.div>
              </motion.div>

              {/* Row 2: LOGO DESIGNER (small/short) + BRAND IDENTITY DESIGNER (extra wide & tall) */}
              <motion.div
                style={shouldReduceMotion ? undefined : { x: rowTwoDriftX }}
                className="flex flex-wrap items-center justify-center gap-5 sm:gap-7 lg:justify-end will-change-transform"
              >
                {/* 3. LOGO DESIGNER — Small & tilted, tapering left, arrow bottom-right */}
                <motion.div
                  animate={
                    shouldReduceMotion
                      ? undefined
                      : {
                          x: [-4, 4],
                          y: [5, -4],
                          rotate: [-1.0, 1.0],
                        }
                  }
                  transition={{
                    duration: 4.9,
                    delay: 0.65,
                    repeat: Infinity,
                    repeatType: 'mirror',
                    ease: 'easeInOut',
                  }}
                  className="will-change-transform"
                >
                  <motion.button
                    type="button"
                    onClick={() => onSelectSpecialisation(SPECIALISATIONS[2].projectCategory)}
                    aria-pressed={activeFilter === SPECIALISATIONS[2].projectCategory}
                    initial={{ opacity: 0, y: 24, scale: 0.94, rotate: -5 }}
                    whileInView={{ opacity: 1, y: 0, scale: 1, rotate: -3 }}
                    viewport={REVEAL_VIEWPORT}
                    whileHover={{ scale: 1.045, rotate: 0, y: -3 }}
                    whileTap={{ scale: 0.98 }}
                    transition={{ type: 'spring', stiffness: 220, damping: 24, mass: 0.8 }}
                    title="Explore logo designer works"
                    className="group relative inline-flex items-center justify-center px-5 py-3 sm:-translate-y-1 sm:px-6 sm:py-3.5 text-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#050505]"
                  >
                    <svg
                      viewBox="0 0 185 72"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-0 h-full w-full overflow-visible transition-[transform,color] duration-200 group-hover:scale-[1.03] group-hover:text-[#DC2626] ${
                        activeFilter === SPECIALISATIONS[2].projectCategory
                          ? 'text-[#DC2626] scale-[1.03]'
                          : 'text-[var(--ink-primary)]'
                      }`}
                    >
                      <polygon
                        points="12,12 174,6 170,62 8,56"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.1"
                        strokeDasharray="8 6"
                      />
                      <rect x="8" y="8" width="8" height="8" fill="currentColor" />
                      <rect x="169" y="2" width="8" height="8" fill="currentColor" />
                      <rect x="165" y="57" width="8" height="8" fill="currentColor" />
                      <rect x="4" y="51" width="8" height="8" fill="currentColor" />
                      <polygon points="171,62 187,68 178,71 175,79" fill="currentColor" />
                    </svg>
                    <span
                      className={`relative z-10 text-[11px] sm:text-xs font-extrabold tracking-wide transition-colors duration-200 group-hover:text-[#DC2626] whitespace-nowrap ${
                        activeFilter === SPECIALISATIONS[2].projectCategory
                          ? 'text-[#DC2626]'
                          : 'text-[var(--ink-primary)]'
                      }`}
                    >
                      <span className="relative inline-block pb-0.5">
                        {SPECIALISATIONS[2].label}
                        <span
                          aria-hidden="true"
                          className={`absolute bottom-0 left-0 h-[1.5px] w-full origin-left bg-[#DC2626] transition-transform duration-200 group-hover:scale-x-100 ${
                            activeFilter === SPECIALISATIONS[2].projectCategory
                              ? 'scale-x-100'
                              : 'scale-x-0'
                          }`}
                        />
                      </span>
                    </span>
                  </motion.button>
                </motion.div>

                {/* 4. BRAND IDENTITY DESIGNER — Longest & boldest, taller right, arrow bottom-left */}
                <motion.div
                  animate={
                    shouldReduceMotion
                      ? undefined
                      : {
                          x: [4, -4],
                          y: [-4, 5],
                          rotate: [0.85, -0.85],
                        }
                  }
                  transition={{
                    duration: 6.4,
                    delay: 0.25,
                    repeat: Infinity,
                    repeatType: 'mirror',
                    ease: 'easeInOut',
                  }}
                  className="will-change-transform"
                >
                  <motion.button
                    type="button"
                    onClick={() => onSelectSpecialisation(SPECIALISATIONS[3].projectCategory)}
                    aria-pressed={activeFilter === SPECIALISATIONS[3].projectCategory}
                    initial={{ opacity: 0, y: 26, scale: 0.94, rotate: 3.2 }}
                    whileInView={{ opacity: 1, y: 0, scale: 1, rotate: 1.2 }}
                    viewport={REVEAL_VIEWPORT}
                    whileHover={{ scale: 1.045, rotate: 0, y: -3 }}
                    whileTap={{ scale: 0.98 }}
                    transition={{ type: 'spring', stiffness: 220, damping: 24, mass: 0.8 }}
                    title="Explore brand identity designer works"
                    className="group relative inline-flex items-center justify-center px-8 py-5 sm:translate-y-2 sm:px-11 sm:py-6 text-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#050505]"
                  >
                    <svg
                      viewBox="0 0 320 94"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-0 h-full w-full overflow-visible transition-[transform,color] duration-200 group-hover:scale-[1.03] group-hover:text-[#DC2626] ${
                        activeFilter === SPECIALISATIONS[3].projectCategory
                          ? 'text-[#DC2626] scale-[1.03]'
                          : 'text-[var(--ink-primary)]'
                      }`}
                    >
                      <polygon
                        points="14,15 308,6 312,86 10,74"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.3"
                        strokeDasharray="11 7"
                      />
                      <rect x="9" y="10" width="9" height="9" fill="currentColor" />
                      <rect x="303" y="2" width="9" height="9" fill="currentColor" />
                      <rect x="307" y="81" width="9" height="9" fill="currentColor" />
                      <rect x="6" y="69" width="9" height="9" fill="currentColor" />
                      <polygon points="10,74 -6,84 3,87 6,96" fill="currentColor" />
                    </svg>
                    <span
                      className={`relative z-10 text-xs sm:text-[15px] font-extrabold tracking-wide transition-colors duration-200 group-hover:text-[#DC2626] whitespace-nowrap ${
                        activeFilter === SPECIALISATIONS[3].projectCategory
                          ? 'text-[#DC2626]'
                          : 'text-[var(--ink-primary)]'
                      }`}
                    >
                      <span className="relative inline-block pb-0.5">
                        {SPECIALISATIONS[3].label}
                        <span
                          aria-hidden="true"
                          className={`absolute bottom-0 left-0 h-[1.5px] w-full origin-left bg-[#DC2626] transition-transform duration-200 group-hover:scale-x-100 ${
                            activeFilter === SPECIALISATIONS[3].projectCategory
                              ? 'scale-x-100'
                              : 'scale-x-0'
                          }`}
                        />
                      </span>
                    </span>
                  </motion.button>
                </motion.div>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
