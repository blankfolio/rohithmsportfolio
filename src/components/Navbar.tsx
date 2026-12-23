import { useState, useEffect, useRef } from 'react';
import {
  Menu,
  X,
  ArrowUpRight,
  Check,
  Sun,
  Moon,
  LogOut,
  ShieldCheck,
  Mail,
  Phone,
  MessageCircle,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { AvailabilityStatus } from '../services/portfolioFirestore';
import { ContactConfig } from '../data/portfolioData';

interface NavbarProps {
  onNavigate: (sectionId: string) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  availability: AvailabilityStatus;
  onUpdateAvailability: (status: AvailabilityStatus) => void;
  contactConfig: ContactConfig;
  isOwner: boolean;
  onSignOutOwner: () => void;
  onOpenEditContactLinks?: () => void;
}

const AVAILABILITY_OPTIONS: ReadonlyArray<{
  id: AvailabilityStatus;
  label: string;
  shortLabel: string;
  description: string;
  dotClass: string;
  ringClass: string;
  badgeClass: string;
}> = [
  {
    id: 'available',
    label: 'AVAILABLE FOR WORK',
    shortLabel: 'FREE',
    description: 'Free & ready to take new projects',
    dotClass: 'bg-[#57E000]',
    ringClass: 'ring-2 ring-[#57E000]/20',
    badgeClass: 'bg-[#57E000]/12 text-[#2E8B00] border-[#57E000]/30',
  },
  {
    id: 'busy',
    label: 'BUSY — OPEN TO WORK',
    shortLabel: 'BUSY',
    description: 'Busy right now, still open to work',
    dotClass: 'bg-[#050505] dark:bg-[#F5F5F5]',
    ringClass: 'ring-2 ring-[var(--border-subtle)]',
    badgeClass:
      'bg-[#050505]/8 text-[#050505] border-[#050505]/20 dark:bg-white/10 dark:text-[#F5F5F5] dark:border-white/25',
  },
  {
    id: 'leave',
    label: 'ON LEAVE / UNAVAILABLE',
    shortLabel: 'ON LEAVE',
    description: 'Not taking any work right now',
    dotClass: 'bg-[#DC2626]',
    ringClass: 'ring-2 ring-[#DC2626]/20',
    badgeClass: 'bg-[#DC2626]/10 text-[#B91C1C] border-[#DC2626]/25',
  },
];

const NAV_ITEMS = [
  { id: 'projects', label: 'PROJECTS' },
  { id: 'about', label: 'ABOUT' },
  { id: 'contact', label: 'CONTACT' },
];

function normalizeWhatsAppHref(rawUrl: string, fallbackPhone: string): string {
  const trimmed = rawUrl.trim();
  if (trimmed) {
    if (/^(https?:\/\/|whatsapp:\/\/)/i.test(trimmed)) {
      return trimmed;
    }
    const digits = trimmed.replace(/[^\d]/g, '');
    if (digits) {
      return `https://wa.me/${digits}`;
    }
  }
  const phoneDigits = fallbackPhone.replace(/[^\d]/g, '');
  return phoneDigits ? `https://wa.me/${phoneDigits}` : '';
}

export function Navbar({
  onNavigate,
  theme,
  onToggleTheme,
  availability,
  onUpdateAvailability,
  contactConfig,
  isOwner,
  onSignOutOwner,
  onOpenEditContactLinks,
}: NavbarProps) {
  const isDark = theme === 'dark';
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [indexOpen, setIndexOpen] = useState(() =>
    typeof window !== 'undefined' ? window.scrollY <= 12 : true
  );
  const [contactOpen, setContactOpen] = useState(false);

  const navPillRef = useRef<HTMLDivElement>(null);
  const fadeRef = useRef<HTMLSpanElement>(null);
  const indexOpenRef = useRef(indexOpen);
  const openScrollYRef = useRef(typeof window !== 'undefined' ? window.scrollY : 0);

  useEffect(() => {
    indexOpenRef.current = indexOpen;
  }, [indexOpen]);

  useEffect(() => {
    let rafId: number | null = null;
    let lastScrolled = window.scrollY > 18;
    let lastFade = -1;

    const updateOnScroll = () => {
      rafId = null;
      const y = window.scrollY;
      const nextScrolled = y > 18;
      if (nextScrolled !== lastScrolled) {
        lastScrolled = nextScrolled;
        setScrolled(nextScrolled);
      }

      const nextFade = Math.min(1, Math.max(0, y / 40));
      if (nextFade !== lastFade && fadeRef.current) {
        lastFade = nextFade;
        fadeRef.current.style.opacity = String(nextFade);
      }

      if (indexOpenRef.current && Math.abs(y - openScrollYRef.current) > 12) {
        setIndexOpen(false);
      }
    };

    const handleScroll = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(updateOnScroll);
      }
    };

    updateOnScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  useEffect(() => {
    if (!indexOpen && !contactOpen) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (navPillRef.current && !navPillRef.current.contains(e.target as Node)) {
        setIndexOpen(false);
        setContactOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIndexOpen(false);
        setContactOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [indexOpen, contactOpen]);

  const activeStatus =
    AVAILABILITY_OPTIONS.find((item) => item.id === availability) ?? AVAILABILITY_OPTIONS[0];

  const handleLinkClick = (sectionId: string) => {
    setMobileOpen(false);
    setIndexOpen(false);
    setContactOpen(false);
    onNavigate(sectionId);
  };

  const handleDotInteraction = (e: React.MouseEvent | React.KeyboardEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setContactOpen(false);
    setMobileOpen(false);
    setIndexOpen((prev) => {
      const next = !prev;
      if (next) {
        openScrollYRef.current = window.scrollY;
      }
      return next;
    });
  };

  const handleToggleContact = () => {
    setIndexOpen(false);
    setMobileOpen(false);
    setContactOpen((prev) => !prev);
  };

  const handleSelectAvailability = (status: AvailabilityStatus) => {
    if (!isOwner) return;
    onUpdateAvailability(status);
    setIndexOpen(false);
  };

  const rawWhatsapp = contactConfig.socialLinks.find((s) => s.id === 'whatsapp')?.url || '';
  const whatsappHref = normalizeWhatsAppHref(rawWhatsapp, contactConfig.phone);
  const emailAddress = contactConfig.email.trim();
  const gmailHref = emailAddress
    ? `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(emailAddress)}`
    : '';
  const phoneDisplay = contactConfig.phone.trim();
  const phoneDial = phoneDisplay.replace(/[^\d+]/g, '');
  const phoneHref = phoneDial ? `tel:${phoneDial}` : '';

  const quickContactItems: Array<{
    id: string;
    label: string;
    detail: string;
    href: string;
    external: boolean;
    icon: typeof MessageCircle;
  }> = [
    {
      id: 'whatsapp',
      label: 'WHATSAPP',
      detail: whatsappHref ? 'Chat on WhatsApp' : 'Not configured yet',
      href: whatsappHref,
      external: true,
      icon: MessageCircle,
    },
    {
      id: 'email',
      label: 'EMAIL',
      detail: emailAddress || 'Not configured yet',
      href: gmailHref,
      external: true,
      icon: Mail,
    },
    {
      id: 'phone',
      label: 'PHONE',
      detail: phoneDisplay || 'Not configured yet',
      href: phoneHref,
      external: false,
      icon: Phone,
    },
  ];

  return (
    <header className="sticky top-0 z-50 w-full px-4 pt-3 pb-2 sm:px-6 lg:px-10">
      <span
        ref={fadeRef}
        aria-hidden="true"
        style={{
          opacity: 0,
          background: isDark
            ? 'linear-gradient(to bottom, rgba(11, 11, 13, 1) 0%, rgba(11, 11, 13, 0.95) 28%, rgba(11, 11, 13, 0.82) 52%, rgba(11, 11, 13, 0.5) 72%, rgba(11, 11, 13, 0.18) 88%, rgba(11, 11, 13, 0) 100%)'
            : 'linear-gradient(to bottom, rgba(255, 255, 255, 1) 0%, rgba(255, 255, 255, 0.96) 28%, rgba(255, 255, 255, 0.82) 52%, rgba(255, 255, 255, 0.5) 72%, rgba(255, 255, 255, 0.18) 88%, rgba(255, 255, 255, 0) 100%)',
        }}
        className="pointer-events-none absolute inset-x-0 top-0 z-0 h-28 sm:h-32 transition-opacity duration-300 ease-out"
      />
      <div
        ref={navPillRef}
        className={`relative z-20 mx-auto flex md:grid md:grid-cols-[1fr_auto_1fr] h-12 sm:h-13 max-w-[1360px] items-center justify-between gap-3 sm:gap-6 rounded-full bg-[var(--bg-surface)] px-4 sm:px-6 border border-[var(--border-subtle)] transition-shadow duration-200 ${
          scrolled
            ? 'shadow-[0_8px_28px_rgba(0,0,0,0.08)] dark:shadow-[0_10px_30px_rgba(0,0,0,0.45)]'
            : 'shadow-[0_2px_10px_rgba(0,0,0,0.03)] dark:shadow-[0_2px_12px_rgba(0,0,0,0.28)]'
        }`}
      >
        {/* Zone 1: Brand mark & Live Availability Dot */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            handleLinkClick('top');
          }}
          className="md:justify-self-start flex items-center gap-2.5 whitespace-nowrap shrink-0 group focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--ink-primary)] rounded-full"
        >
          <span
            role="button"
            tabIndex={0}
            aria-expanded={indexOpen}
            aria-label={`Availability status: ${activeStatus.label}. Click to toggle status index`}
            title={`${activeStatus.label} — Click for status index`}
            onClick={handleDotInteraction}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                handleDotInteraction(e);
              }
            }}
            className={`inline-block h-4.5 w-4.5 sm:h-5 sm:w-5 rounded-full transition-colors duration-300 cursor-pointer ${activeStatus.dotClass} ${activeStatus.ringClass}`}
          />
          <span className="text-xs sm:text-sm font-extrabold tracking-tight text-[var(--ink-primary)]">
            ROHITH M S.
          </span>
        </a>

        {/* Zone 2: Desktop Navigation Links (Centered inside pill) */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex md:justify-self-center items-center gap-8 lg:gap-12"
        >
          {NAV_ITEMS.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={(e) => {
                e.preventDefault();
                handleLinkClick(item.id);
              }}
              className="relative py-1 text-xs font-bold tracking-wider text-[var(--ink-primary)] transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:text-[#DC2626] whitespace-nowrap shrink-0 group focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--ink-primary)]"
            >
              <span>{item.label}</span>
              <span
                aria-hidden="true"
                className="absolute bottom-0 left-0 h-[1.5px] w-full origin-left scale-x-0 bg-[#DC2626] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-x-100"
              />
            </a>
          ))}
        </nav>

        {/* Zone 3: Theme Toggle + Primary CTA + Mobile Toggle */}
        <div className="md:justify-self-end flex items-center gap-2 sm:gap-2.5 shrink-0">
          {/* Dedicated Dark & Light Theme Switch */}
          <button
            type="button"
            role="switch"
            aria-checked={isDark}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            onClick={onToggleTheme}
            className="relative inline-flex h-8 w-[58px] items-center justify-between rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-[3px] transition-colors duration-200 hover:border-[#DC2626] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink-primary)]"
          >
            <motion.span
              aria-hidden="true"
              animate={{ x: isDark ? 26 : 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28, mass: 0.75 }}
              className="absolute left-[3px] top-[3px] h-6 w-6 rounded-full bg-[var(--ink-primary)] shadow-xs"
            />
            <span
              className={`relative z-10 flex h-6 w-6 items-center justify-center transition-colors duration-300 ${
                !isDark ? 'text-[var(--bg-surface)]' : 'text-[var(--ink-muted)]'
              }`}
            >
              <Sun className="h-3.5 w-3.5 stroke-[2.3]" aria-hidden="true" />
            </span>
            <span
              className={`relative z-10 flex h-6 w-6 items-center justify-center transition-colors duration-300 ${
                isDark ? 'text-[var(--bg-surface)]' : 'text-[var(--ink-muted)]'
              }`}
            >
              <Moon className="h-3.5 w-3.5 stroke-[2.3]" aria-hidden="true" />
            </span>
          </button>

          <button
            type="button"
            aria-expanded={contactOpen}
            aria-haspopup="dialog"
            onClick={handleToggleContact}
            className="inline-flex items-center gap-1 rounded-full border border-[var(--border-ink)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-[11px] sm:text-xs font-extrabold tracking-wide text-[var(--ink-primary)] whitespace-nowrap shrink-0 transition-colors duration-200 hover:border-[#DC2626] hover:bg-[#DC2626] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink-primary)]"
          >
            <span>LET&apos;S TALK</span>
            <ArrowUpRight className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex md:hidden h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-page)] focus-visible:outline-2 focus-visible:outline-[var(--ink-primary)]"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>

        {/* Availability Status Index Speech-Bubble Pill */}
        <AnimatePresence>
          {indexOpen && (
            <motion.div
              role="region"
              aria-label="Work availability status index"
              initial={{ opacity: 0, y: -8, scale: 0.96 }}
              animate={{
                opacity: 1,
                y: 0,
                scale: 1,
                transition: { type: 'spring', stiffness: 300, damping: 28, mass: 0.8 },
              }}
              exit={{
                opacity: 0,
                y: -6,
                scale: 0.965,
                transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] },
              }}
              className="absolute left-0 top-full z-30 mt-3 flex max-w-[calc(100vw-2rem)] flex-col items-start gap-2.5 will-change-transform"
            >
              <div className="relative flex items-center gap-3 sm:gap-3.5 rounded-2xl sm:rounded-full border-[1.5px] border-[var(--border-ink)]/25 bg-[var(--bg-surface)] px-4 py-2.5 sm:px-5 sm:py-3 shadow-[0_12px_30px_rgba(0,0,0,0.12)] dark:shadow-[0_14px_34px_rgba(0,0,0,0.65)]">
                {/* Speech-bubble pointer notch aligned directly beneath the status dot */}
                <span
                  aria-hidden="true"
                  className="absolute -top-[6px] left-[21px] sm:left-[28px] h-3 w-3 rotate-45 border-l-[1.5px] border-t-[1.5px] border-[var(--border-ink)]/25 bg-[var(--bg-surface)]"
                />

                <span
                  aria-hidden="true"
                  className={`relative z-10 h-5 w-5 sm:h-6 sm:w-6 shrink-0 rounded-full ${activeStatus.dotClass} ${activeStatus.ringClass}`}
                />

                <div className="relative z-10 flex flex-col justify-center">
                  <span className="text-xs sm:text-[13.5px] font-extrabold uppercase leading-tight tracking-[0.03em] text-[var(--ink-primary)] whitespace-nowrap">
                    {activeStatus.label}
                  </span>
                  <span className="mt-1 text-[11px] sm:text-xs font-medium leading-snug tracking-normal text-[var(--ink-secondary)]">
                    {activeStatus.description}
                  </span>
                </div>
              </div>

              {/* Owner-only status switcher (never shown to viewers) */}
              {isOwner && (
                <div className="w-[265px] sm:w-[295px] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 shadow-[0_14px_34px_rgba(0,0,0,0.14)] dark:shadow-[0_14px_34px_rgba(0,0,0,0.55)]">
                  <div className="flex flex-col gap-1">
                    {AVAILABILITY_OPTIONS.map((option) => {
                      const isActive = option.id === availability;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => handleSelectAvailability(option.id)}
                          className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-left transition-colors duration-150 ${
                            isActive
                              ? 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)]'
                              : 'border-transparent hover:border-[#DC2626]/40 hover:bg-[var(--bg-surface-soft)]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              aria-hidden="true"
                              className={`h-3 w-3 shrink-0 rounded-full ${option.dotClass}`}
                            />
                            <span className="truncate text-[11px] font-extrabold text-[var(--ink-primary)]">
                              {option.shortLabel}
                            </span>
                          </div>
                          {isActive && (
                            <Check
                              className="h-3.5 w-3.5 shrink-0 text-[var(--ink-primary)] stroke-[2.5]"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-2 flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-2 text-[10.5px]">
                    <span className="flex items-center gap-1 text-[var(--ink-muted)]">
                      <ShieldCheck className="h-3 w-3 shrink-0 text-[#57E000]" aria-hidden="true" />
                      <span>Owner mode</span>
                    </span>
                    <button
                      type="button"
                      onClick={onSignOutOwner}
                      className="inline-flex items-center gap-1 font-bold text-[var(--ink-primary)] hover:text-[#DC2626] whitespace-nowrap"
                    >
                      <LogOut className="h-3 w-3" aria-hidden="true" />
                      <span>Sign out</span>
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Quick Contact Popup triggered by LET'S TALK ↗ */}
        <AnimatePresence>
          {contactOpen && (
            <motion.div
              role="dialog"
              aria-label="Direct contact channels"
              initial={{ opacity: 0, y: -10, scale: 0.96 }}
              animate={{
                opacity: 1,
                y: 0,
                scale: 1,
                transition: { type: 'spring', stiffness: 300, damping: 28, mass: 0.8 },
              }}
              exit={{
                opacity: 0,
                y: -8,
                scale: 0.965,
                transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] },
              }}
              className="absolute right-0 top-full z-30 mt-3 w-[285px] sm:w-[315px] max-w-[calc(100vw-2rem)] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 sm:p-4 shadow-[0_18px_42px_rgba(0,0,0,0.14)] dark:shadow-[0_18px_42px_rgba(0,0,0,0.55)] will-change-transform"
            >
              {/* Pointer arrow aligned beneath LET'S TALK */}
              <span
                aria-hidden="true"
                className="absolute -top-1.5 right-[54px] sm:right-[48px] h-3 w-3 rotate-45 border-l border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]"
              />

              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-black uppercase tracking-wider text-[var(--ink-primary)]">
                  Let&apos;s Talk
                </span>
                <button
                  type="button"
                  onClick={() => setContactOpen(false)}
                  aria-label="Close contact options"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-page)] hover:text-[#DC2626]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              <p className="mt-1 text-[11px] leading-snug text-[var(--ink-muted)]">
                Choose how you&apos;d like to connect directly:
              </p>

              <div className="mt-2.5 flex flex-col gap-1.5">
                {quickContactItems.map((item) => {
                  const Icon = item.icon;
                  if (item.href) {
                    return (
                      <a
                        key={item.id}
                        href={item.href}
                        target={item.external ? '_blank' : undefined}
                        rel={item.external ? 'noopener noreferrer' : undefined}
                        onClick={() => setContactOpen(false)}
                        className="group flex w-full items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2.5 text-left transition-colors duration-150 hover:border-[#DC2626] hover:bg-[#DC2626] hover:text-white"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-primary)] transition-colors group-hover:border-white/30 group-hover:bg-white/15 group-hover:text-white">
                            <Icon className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-black tracking-wider text-[var(--ink-primary)] group-hover:text-white">
                              {item.label}
                            </div>
                            <div className="truncate text-[11px] font-medium text-[var(--ink-muted)] group-hover:text-white/90">
                              {item.detail}
                            </div>
                          </div>
                        </div>
                        <ArrowUpRight
                          className="h-4 w-4 shrink-0 text-[var(--ink-secondary)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white"
                          aria-hidden="true"
                        />
                      </a>
                    );
                  }

                  return (
                    <div
                      key={item.id}
                      className="flex w-full items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-soft)] px-3 py-2.5 text-left opacity-55"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]">
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-black tracking-wider text-[var(--ink-primary)]">
                            {item.label}
                          </div>
                          <div className="truncate text-[11px] text-[var(--ink-muted)]">
                            {item.detail}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {isOwner && (
                <div className="mt-2.5 border-t border-[var(--border-hairline)] pt-2 text-right">
                  <button
                    type="button"
                    onClick={() => {
                      setContactOpen(false);
                      if (onOpenEditContactLinks) {
                        onOpenEditContactLinks();
                      } else {
                        handleLinkClick('contact');
                      }
                    }}
                    className="text-[11px] font-bold text-[var(--ink-primary)] underline underline-offset-2 hover:text-[#DC2626]"
                  >
                    Edit contact details
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Compact Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
              transition: { type: 'spring', stiffness: 300, damping: 28, mass: 0.8 },
            }}
            exit={{
              opacity: 0,
              y: -8,
              scale: 0.98,
              transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] },
            }}
            className="relative z-10 mx-auto mt-2 max-w-[1360px] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-lg md:hidden will-change-transform"
          >
            <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    handleLinkClick(item.id);
                  }}
                  className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-bold tracking-wider text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-page)] hover:text-[#DC2626]"
                >
                  <span>{item.label}</span>
                  <ArrowUpRight className="h-4 w-4 opacity-50" aria-hidden="true" />
                </a>
              ))}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
