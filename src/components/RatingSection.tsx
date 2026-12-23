import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { Users, Check, Mail, ArrowUpRight, X, Trash2 } from 'lucide-react';
import {
  PortfolioRatingSummary,
  RatingValue,
} from '../services/portfolioFirestore';

function AsteriskMark({
  className = '',
  filled = false,
}: {
  className?: string;
  filled?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={`${className} ${filled ? 'opacity-100' : 'opacity-30'}`}
    >
      <rect x="10.2" y="2" width="3.6" height="20" rx="1.2" />
      <rect x="10.2" y="2" width="3.6" height="20" rx="1.2" transform="rotate(60 12 12)" />
      <rect x="10.2" y="2" width="3.6" height="20" rx="1.2" transform="rotate(120 12 12)" />
    </svg>
  );
}

interface RatingSectionProps {
  summary: PortfolioRatingSummary;
  onOpenModal: () => void;
}

interface RatingModalProps {
  isOpen: boolean;
  summary: PortfolioRatingSummary;
  userRating: RatingValue | null;
  savedEmail: string;
  submitting: boolean;
  isOwner?: boolean;
  clearing?: boolean;
  onClose: () => void;
  onRate: (rating: RatingValue, email: string) => Promise<void> | void;
  onClearAllRatings?: () => Promise<void> | void;
}

const SCALE_LABELS: Record<RatingValue, string> = {
  1: 'Needs Work',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Exceptional',
};

const SCALE_LEVELS: ReadonlyArray<RatingValue> = [5, 4, 3, 2, 1];
const RATING_VALUES: ReadonlyArray<RatingValue> = [1, 2, 3, 4, 5];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function RatingSection({ summary, onOpenModal }: RatingSectionProps) {
  const shouldReduceMotion = useReducedMotion();
  const displayScore = summary.totalCount > 0 ? summary.average.toFixed(1) : '0.0';

  return (
    <section
      id="ratings"
      aria-label="Work rating summary trigger"
      className="relative w-full px-4 py-8 sm:px-6 sm:py-10 lg:px-10"
    >
      <motion.div
        initial={shouldReduceMotion ? undefined : { opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.62, ease: [0.22, 1, 0.36, 1] }}
        className="mx-auto w-full max-w-[1360px]"
      >
        <button
          type="button"
          onClick={onOpenModal}
          data-wave-ignore
          aria-label={`Open Work Rating popup — current score ${displayScore} out of 5 from ${summary.totalCount} ratings`}
          className="group block w-full rounded-full border-[1.5px] border-dashed border-[var(--border-ink)] bg-transparent text-left transition-[border-color,color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#DC2626] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--ink-primary)]"
        >
          <div className="flex min-h-12 sm:min-h-13 w-full flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-4 py-2 sm:px-6 sm:py-0">
            {/* Left: Work Rating Label, Score, Asterisks, and Rater Count */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:gap-x-5">
              <span className="text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.14em] text-[var(--ink-primary)] transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:text-[#DC2626] whitespace-nowrap">
                WORK RATING
              </span>

              <span
                aria-hidden="true"
                className="hidden sm:inline-block h-3.5 w-[1px] bg-[var(--border-subtle)]"
              />

              <div className="flex items-baseline gap-1">
                <span className="text-base sm:text-lg font-black tracking-tight tabular-nums text-[var(--ink-primary)]">
                  {displayScore}
                </span>
                <span className="text-[11px] sm:text-xs font-bold tabular-nums text-[var(--ink-muted)]">
                  / 5.0
                </span>
              </div>

              <div className="flex items-center gap-1" aria-hidden="true">
                {RATING_VALUES.map((mark) => {
                  const filled = summary.totalCount > 0 && summary.average >= mark - 0.35;
                  return (
                    <AsteriskMark
                      key={mark}
                      filled={filled}
                      className={`h-3.5 w-3.5 sm:h-4 sm:w-4 transition-[color,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        filled ? 'text-[#DC2626]' : 'text-[var(--ink-muted)]'
                      }`}
                    />
                  );
                })}
              </div>

              <span className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-bold tabular-nums text-[var(--ink-secondary)] whitespace-nowrap">
                <Users className="h-3.5 w-3.5 text-[var(--ink-primary)]" aria-hidden="true" />
                <span>
                  {summary.totalCount === 0
                    ? '0 ratings yet'
                    : summary.totalCount === 1
                      ? '1 rating'
                      : `${summary.totalCount} ratings`}
                </span>
              </span>
            </div>

            {/* Right: Rate CTA */}
            <div className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-[var(--ink-primary)] transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:text-[#DC2626] whitespace-nowrap">
              <span>RATE MY WORKS</span>
              <ArrowUpRight
                className="h-3.5 w-3.5 sm:h-4 sm:w-4 stroke-[2.5] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                aria-hidden="true"
              />
            </div>
          </div>
        </button>
      </motion.div>
    </section>
  );
}

export function RatingModal({
  isOpen,
  summary,
  userRating,
  savedEmail,
  submitting,
  isOwner = false,
  clearing = false,
  onClose,
  onRate,
  onClearAllRatings,
}: RatingModalProps) {
  const [emailInput, setEmailInput] = useState(savedEmail);
  const [hoverRating, setHoverRating] = useState<RatingValue | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [clearError, setClearError] = useState<string | null>(null);
  const [justSubmitted, setJustSubmitted] = useState(false);
  const emailInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (savedEmail && !emailInput) {
      setEmailInput(savedEmail);
    }
  }, [savedEmail, emailInput]);

  useEffect(() => {
    if (!isOpen) {
      setEmailError(null);
      setClearError(null);
      setHoverRating(null);
      setJustSubmitted(false);
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const trimmedEmail = emailInput.trim();
  const isEmailValid = EMAIL_REGEX.test(trimmedEmail);

  const displayScore = summary.totalCount > 0 ? summary.average.toFixed(1) : '0.0';
  const scalePercent =
    summary.totalCount > 0
      ? Math.max(0, Math.min(100, ((summary.average - 1) / 4) * 100))
      : 0;
  const activePreview = hoverRating ?? userRating ?? 0;

  const handleRatingClick = async (value: RatingValue) => {
    if (submitting || clearing) return;
    if (!isEmailValid) {
      setEmailError('Please enter a valid Email ID above before rating the works.');
      emailInputRef.current?.focus();
      return;
    }

    setEmailError(null);
    setClearError(null);
    await onRate(value, trimmedEmail);
    setJustSubmitted(true);
    window.setTimeout(() => setJustSubmitted(false), 3000);
  };

  const handleClearAll = async () => {
    if (!isOwner || !onClearAllRatings || clearing || summary.totalCount === 0) return;
    setClearError(null);
    try {
      await onClearAllRatings();
      setJustSubmitted(false);
    } catch (err) {
      setClearError(err instanceof Error ? err.message : 'Failed to clear ratings.');
    }
  };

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
            aria-label="Work rating and scale"
            className="fixed inset-0 z-[65] flex items-center justify-center bg-black/62 dark:bg-black/76 p-4 sm:p-6 backdrop-blur-md"
            onClick={onClose}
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
              className="relative max-h-[90vh] w-full max-w-[1060px] overflow-y-auto rounded-3xl border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-surface)] p-6 sm:p-9 lg:p-11 shadow-2xl will-change-transform"
            >
            {/* Top-Right Close Button */}
            <button
              type="button"
              onClick={onClose}
              data-wave-ignore
              aria-label="Close work rating dialog"
              className="absolute right-5 top-5 sm:right-7 sm:top-7 inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[var(--ink-primary)] transition-colors duration-200 hover:border-[#DC2626] hover:bg-[#DC2626] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12 items-start">
              {/* Left Column: Work Rating Score, Rater Count, Email ID Gate & Pen-Nib Picker */}
              <div className="lg:col-span-5 flex flex-col items-start">
                <span className="inline-flex items-center rounded-full border border-dashed border-[var(--border-ink)] px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-[0.16em] text-[var(--ink-primary)]">
                  WORK RATING
                </span>

                <div className="mt-5 flex items-baseline gap-3">
                  <span className="text-5xl sm:text-6xl font-black tracking-tight tabular-nums text-[var(--ink-primary)]">
                    {displayScore}
                  </span>
                  <span className="text-lg sm:text-xl font-bold tabular-nums text-[var(--ink-muted)]">
                    / 5.0
                  </span>
                </div>

                {/* Overall Average Asterisk Display + Total People Rated */}
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <div
                    className="flex items-center gap-1.5"
                    aria-label={`Overall work rating ${displayScore} out of 5`}
                  >
                    {RATING_VALUES.map((mark) => {
                      const filled = summary.totalCount > 0 && summary.average >= mark - 0.35;
                      return (
                        <AsteriskMark
                          key={mark}
                          filled={filled}
                          className={`h-4.5 w-4.5 transition-[color,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                            filled ? 'text-[#DC2626]' : 'text-[var(--ink-muted)]'
                          }`}
                        />
                      );
                    })}
                  </div>

                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-surface-soft)] border border-[var(--border-hairline)] px-3 py-1 text-xs font-bold tabular-nums text-[var(--ink-secondary)]">
                    <Users className="h-3.5 w-3.5 text-[var(--ink-primary)]" aria-hidden="true" />
                    <span>
                      {summary.totalCount === 0
                        ? '0 ratings yet'
                        : summary.totalCount === 1
                          ? '1 rating'
                          : `${summary.totalCount} ratings`}
                    </span>
                  </span>
                </div>

                {/* Step 1: Email ID + Step 2: Interactive Pen-Nib Rating */}
                <div className="mt-7 w-full border-t border-[var(--border-hairline)] pt-6">
                  <label
                    htmlFor="rating-email"
                    className="block text-xs font-extrabold uppercase tracking-wider text-[var(--ink-primary)]"
                  >
                    1. Enter your Email ID to Rate <span className="text-[#DC2626]">*</span>
                  </label>
                  <div className="relative mt-2">
                    <Mail
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ink-muted)]"
                      aria-hidden="true"
                    />
                    <input
                      ref={emailInputRef}
                      id="rating-email"
                      type="email"
                      required
                      maxLength={200}
                      value={emailInput}
                      onChange={(e) => {
                        setEmailInput(e.target.value);
                        if (emailError) setEmailError(null);
                      }}
                      placeholder="you@domain.com"
                      className={`w-full rounded-xl border bg-[var(--bg-surface-soft)] pl-10 pr-3.5 py-2.5 text-sm font-medium text-[var(--ink-primary)] transition-colors duration-200 focus:outline-none ${
                        emailError
                          ? 'border-[#DC2626]'
                          : 'border-[var(--border-subtle)] focus:border-[var(--border-ink)]'
                      }`}
                    />
                  </div>
                  {emailError && (
                    <p className="mt-1.5 text-[11px] font-semibold text-[#DC2626]">{emailError}</p>
                  )}

                  <div className="mt-5 flex items-center justify-between gap-2">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-primary)]">
                      2. Rate the works
                    </p>
                    {activePreview > 0 && (
                      <span className="text-xs font-bold text-[#DC2626]">
                        {activePreview}/5 · {SCALE_LABELS[activePreview as RatingValue]}
                      </span>
                    )}
                  </div>

                  <div
                    role="radiogroup"
                    aria-label="Rate Rohith's graphic design works from 1 to 5 asterisks"
                    onMouseLeave={() => setHoverRating(null)}
                    className="mt-3 flex items-center gap-2"
                  >
                    {RATING_VALUES.map((value) => {
                      const isHighlighted = activePreview >= value;
                      const isSelected = userRating === value;
                      return (
                        <button
                          key={value}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          aria-label={`Rate ${value} out of 5 — ${SCALE_LABELS[value]}`}
                          title={
                            isEmailValid
                              ? `${value}/5 · ${SCALE_LABELS[value]}`
                              : 'Enter your Email ID above to rate'
                          }
                          disabled={submitting}
                          data-wave-ignore
                          onMouseEnter={() => setHoverRating(value)}
                          onClick={() => void handleRatingClick(value)}
                          className={`inline-flex h-11 w-11 items-center justify-center rounded-xl border transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink-primary)] disabled:opacity-60 ${
                            !isEmailValid
                              ? 'border-[var(--border-hairline)] bg-[var(--bg-surface-soft)] text-[var(--ink-muted)] opacity-75 hover:border-[#DC2626]'
                              : isHighlighted
                                ? 'border-[#DC2626] bg-[#DC2626]/10 text-[#DC2626]'
                                : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[var(--ink-muted)] hover:border-[#DC2626] hover:text-[#DC2626]'
                          }`}
                        >
                          <AsteriskMark
                            filled={isHighlighted && isEmailValid}
                            className={`h-5 w-5 transition-[color,opacity,transform] duration-200 ${
                              isHighlighted && isEmailValid
                                ? 'text-[#DC2626] scale-105'
                                : 'text-[var(--ink-muted)]'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>

                  <p className="mt-2.5 flex items-center gap-1.5 text-xs text-[var(--ink-secondary)]">
                    {justSubmitted ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#16A34A] shrink-0" aria-hidden="true" />
                        <span className="font-semibold text-[var(--ink-primary)]">
                          Thank you! Your {userRating}/5 work rating has been submitted. You can rate
                          again anytime.
                        </span>
                      </>
                    ) : userRating && isEmailValid ? (
                      <span>
                        Last rating submitted:{' '}
                        <strong className="text-[var(--ink-primary)]">{userRating}/5</strong> —
                        click any asterisk to submit another rating.
                      </span>
                    ) : !isEmailValid ? (
                      <span>Enter your Email ID above, then pick 1 to 5 asterisks to rate.</span>
                    ) : (
                      <span>
                        Select 1 to 5 asterisks on the scale to submit a rating (you can rate more
                        than once).
                      </span>
                    )}
                  </p>

                  {isOwner && onClearAllRatings && (
                    <div className="mt-5 border-t border-[var(--border-hairline)] pt-4">
                      <button
                        type="button"
                        onClick={() => void handleClearAll()}
                        disabled={clearing || summary.totalCount === 0}
                        data-wave-ignore
                        className="inline-flex items-center gap-2 rounded-full border border-[var(--border-ink)] bg-[var(--bg-surface-soft)] px-4 py-2 text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-primary)] transition-colors duration-200 hover:border-[#DC2626] hover:bg-[#DC2626] hover:text-white disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{clearing ? 'Clearing Ratings...' : 'Clear All Ratings'}</span>
                      </button>
                      {clearError && (
                        <p className="mt-1.5 text-[11px] font-semibold text-[#DC2626]">
                          {clearError}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: 1.0 - 5.0 Scale Bar + 5-Level Distribution Scale */}
              <div className="lg:col-span-7 flex flex-col gap-7 lg:pr-8">
                {/* Continuous 1 to 5 Linear Scale Indicator */}
                <div>
                  <div className="flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-[var(--ink-primary)]">
                    <span>Work Rating Scale (1.0 — 5.0)</span>
                    <span className="tabular-nums text-[var(--ink-secondary)]">
                      Overall: {displayScore} / 5.0
                    </span>
                  </div>

                  <div className="mt-4">
                    <div className="relative h-3 w-full rounded-full bg-[var(--bg-surface-soft)] border border-[var(--border-hairline)] overflow-hidden">
                      <motion.div
                        initial={false}
                        animate={{ width: `${scalePercent}%` }}
                        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                        className="h-full rounded-full bg-gradient-to-r from-[#DC2626]/70 to-[#DC2626]"
                      />
                    </div>

                    {/* Tick Markers 1..5 */}
                    <div className="mt-2.5 grid grid-cols-5 text-[11px] font-bold text-[var(--ink-secondary)]">
                      {RATING_VALUES.map((tick, idx) => (
                        <div
                          key={tick}
                          className={`flex flex-col ${
                            idx === 0
                              ? 'items-start text-left'
                              : idx === 4
                                ? 'items-end text-right'
                                : 'items-center text-center'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1 tabular-nums text-[var(--ink-primary)]">
                            <span>{tick}.0</span>
                            <AsteriskMark filled className="h-3 w-3 text-[#DC2626]" />
                          </span>
                          <span className="hidden sm:inline text-[10px] font-medium text-[var(--ink-muted)]">
                            {SCALE_LABELS[tick]}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 5-to-1 Breakdown Scale Showing Exact Count Per Rating */}
                <div className="border-t border-[var(--border-hairline)] pt-5">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-primary)]">
                    Breakdown by Rating
                  </p>

                  <div className="mt-3.5 flex flex-col gap-2.5">
                    {SCALE_LEVELS.map((level) => {
                      const count = summary.counts[level] || 0;
                      const pct =
                        summary.totalCount > 0 ? Math.round((count / summary.totalCount) * 100) : 0;

                      return (
                        <div
                          key={level}
                          className="grid grid-cols-[54px_1fr_76px] items-center gap-3"
                        >
                          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold tabular-nums text-[var(--ink-primary)]">
                            <span>{level}</span>
                            <AsteriskMark filled className="h-3.5 w-3.5 text-[#DC2626]" />
                          </span>

                          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface-soft)] border border-[var(--border-hairline)]">
                            <motion.div
                              initial={false}
                              animate={{ width: `${pct}%` }}
                              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                              className="h-full rounded-full bg-[var(--ink-primary)]"
                            />
                          </div>

                          <span className="text-right text-xs font-semibold tabular-nums text-[var(--ink-secondary)]">
                            {count} ({pct}%)
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
