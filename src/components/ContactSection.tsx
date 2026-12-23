import { useState, useRef, useEffect, useCallback } from 'react';
import {
  motion,
  AnimatePresence,
  useScroll,
  useTransform,
  useSpring,
  useVelocity,
  useReducedMotion,
} from 'motion/react';
import { ArrowUpRight, X, Check, Copy, Mail, Settings2, AlertCircle } from 'lucide-react';
import { ContactConfig, SocialLinkItem } from '../data/portfolioData';
import { OWNER_EMAIL } from '../lib/firebase';

interface ContactSectionProps {
  contactConfig: ContactConfig;
  isOwner: boolean;
  onUpdateContactConfig: (updated: ContactConfig) => Promise<void> | void;
  onModalOpenChange?: (isOpen: boolean) => void;
  onOpenGetInTouch?: () => void;
  openEditLinksSignal?: number;
}

function normalizeEditableSocialUrl(id: SocialLinkItem['id'], raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (id === 'whatsapp') {
    if (/^(https?:\/\/|whatsapp:\/\/)/i.test(trimmed)) return trimmed;
    if (/^[+\d\s()-]{7,}$/.test(trimmed)) {
      const digits = trimmed.replace(/[^\d]/g, '');
      return digits ? `https://wa.me/${digits}` : trimmed;
    }
    return `https://${trimmed.replace(/^\/+/, '')}`;
  }
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed.replace(/^\/+/, '')}`;
}

const REVEAL_VIEWPORT = { once: true, amount: 0.14 } as const;
const REVEAL_EASE = [0.22, 1, 0.36, 1] as const;

export function ContactSection({
  contactConfig,
  isOwner,
  onUpdateContactConfig,
  onModalOpenChange,
  onOpenGetInTouch,
  openEditLinksSignal = 0,
}: ContactSectionProps) {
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
  const headingY = useTransform(smoothScroll, [0, 1], [26, -22]);
  const starburstRotate = useTransform(smoothScroll, [0, 1], [-24, 48]);
  const socialRowY = useTransform(smoothScroll, [0, 0.5, 1], [28, 0, -26]);
  const socialRowScale = useTransform(smoothScroll, [0, 0.5, 1], [0.94, 1.04, 0.95]);
  const scrollVelocity = useVelocity(smoothScroll);
  const smoothVelocity = useSpring(scrollVelocity, {
    stiffness: 120,
    damping: 28,
    mass: 0.55,
    restDelta: 0.0005,
  });
  const socialRowRotate = useTransform(smoothVelocity, [-1.5, 0, 1.5], [-3.5, 0, 3.5]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingLinks, setEditingLinks] = useState(false);
  const [emailInput, setEmailInput] = useState(contactConfig.email);
  const [phoneInput, setPhoneInput] = useState(contactConfig.phone);
  const [socialInputs, setSocialInputs] = useState<SocialLinkItem[]>(contactConfig.socialLinks);
  const [savingLinks, setSavingLinks] = useState(false);
  const [saveLinksError, setSaveLinksError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [inquiryName, setInquiryName] = useState('');
  const [inquiryMessage, setInquiryMessage] = useState('');
  const [sentNotice, setSentNotice] = useState(false);

  const lastEditSignalRef = useRef(openEditLinksSignal);

  const openContactModal = useCallback(
    (startInSettings = false) => {
      setEmailInput(contactConfig.email);
      setPhoneInput(contactConfig.phone);
      setSocialInputs(contactConfig.socialLinks);
      setSaveLinksError(null);
      setEditingLinks(isOwner && startInSettings);
      setSentNotice(false);
      setModalOpen(true);
      onModalOpenChange?.(true);
    },
    [contactConfig, isOwner, onModalOpenChange]
  );

  useEffect(() => {
    if (openEditLinksSignal > 0 && openEditLinksSignal !== lastEditSignalRef.current) {
      lastEditSignalRef.current = openEditLinksSignal;
      if (isOwner) {
        openContactModal(true);
      }
    }
  }, [openEditLinksSignal, isOwner, openContactModal]);

  const closeContactModal = useCallback(() => {
    setModalOpen(false);
    setSaveLinksError(null);
    onModalOpenChange?.(false);
  }, [onModalOpenChange]);

  useEffect(() => {
    if (!modalOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !savingLinks) closeContactModal();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [modalOpen, savingLinks, closeContactModal]);

  const handleSaveLinks = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner || savingLinks) return;
    setSavingLinks(true);
    setSaveLinksError(null);

    try {
      await onUpdateContactConfig({
        email: emailInput.trim(),
        phone: phoneInput.trim(),
        socialLinks: socialInputs.map((item) => ({
          ...item,
          url: normalizeEditableSocialUrl(item.id, item.url),
        })),
      });
      setModalOpen(false);
      setEditingLinks(false);
      onModalOpenChange?.(false);
    } catch (err) {
      setSaveLinksError(
        err instanceof Error
          ? err.message
          : 'Unable to save contact links right now. Please try again.'
      );
    } finally {
      setSavingLinks(false);
    }
  };

  const handleCopyEmail = async () => {
    const targetEmail = contactConfig.email.trim() || OWNER_EMAIL;
    if (!targetEmail) return;
    try {
      await navigator.clipboard.writeText(targetEmail);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleInquirySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSentNotice(true);
  };

  return (
    <section
      ref={sectionRef}
      id="contact"
      aria-label="Contact Rohith M S."
      className="relative w-full pt-12 pb-20 sm:pt-16 sm:pb-24 lg:pt-20 lg:pb-28"
    >
      <div className="relative mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
        {/* Top-Right Vacant Space: Scroll-Rotating Geometric Studio Starburst & Registration Ring */}
        <motion.div
          aria-hidden="true"
          style={shouldReduceMotion ? undefined : { rotate: starburstRotate }}
          className="pointer-events-none absolute right-6 lg:right-12 top-2 hidden md:flex items-center justify-center text-[var(--ink-primary)]/40 will-change-transform"
        >
          <svg viewBox="0 0 110 110" fill="none" className="ambient-spin-slow h-24 w-24 lg:h-28 lg:w-28">
            <circle cx="55" cy="55" r="46" stroke="currentColor" strokeWidth="1.4" strokeDasharray="6 6" />
            <circle cx="55" cy="55" r="32" stroke="currentColor" strokeWidth="1.2" />
            <path
              d="M55 21 L59.5 50.5 L89 55 L59.5 59.5 L55 89 L50.5 59.5 L21 55 L50.5 50.5 Z"
              fill="#DC2626"
              fillOpacity="0.82"
            />
            <circle cx="55" cy="55" r="4" fill="var(--bg-page)" />
          </svg>
        </motion.div>

        {/* Oversized Left-Aligned Heading */}
        <motion.div
          style={shouldReduceMotion ? undefined : { y: headingY }}
          className="relative will-change-transform"
        >
          <h2 className="relative z-10 text-4xl sm:text-6xl md:text-7xl lg:text-[84px] font-black uppercase leading-[0.95] tracking-tight text-[var(--ink-primary)]">
            <motion.span
              initial={{ opacity: 0, y: 26 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={REVEAL_VIEWPORT}
              transition={{ duration: 0.5, ease: REVEAL_EASE }}
              className="block"
            >
              LET&apos;S CREATE
            </motion.span>
            <motion.span
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={REVEAL_VIEWPORT}
              transition={{ duration: 0.55, delay: 0.08, ease: REVEAL_EASE }}
              className="block"
            >
              SOMETHING GREAT.
            </motion.span>
          </h2>
        </motion.div>

        {/* Lower Left & Right Flanking Vector Drafting Accents */}
        <div className="relative mt-14 sm:mt-20">
          <div
            aria-hidden="true"
            className="ambient-float-1 pointer-events-none absolute left-0 bottom-2 hidden md:flex flex-col items-start gap-2.5 text-[var(--ink-primary)]/35"
          >
            <svg viewBox="0 0 84 48" fill="currentColor" className="h-9 w-16 opacity-65">
              {[0, 1, 2, 3, 4, 5].map((c) =>
                [0, 1, 2].map((r) => <circle key={`${c}-${r}`} cx={8 + c * 14} cy={8 + r * 14} r="1.8" />)
              )}
            </svg>
            <span className="block h-5 w-5 border-b-[1.5px] border-l-[1.5px] border-current" />
          </div>

          <div
            aria-hidden="true"
            className="ambient-float-2 pointer-events-none absolute right-0 bottom-2 hidden md:flex flex-col items-end gap-2.5 text-[var(--ink-primary)]/35"
          >
            <svg viewBox="0 0 64 24" fill="none" className="h-5 w-16">
              <line x1="4" y1="12" x2="58" y2="12" stroke="currentColor" strokeWidth="1.4" strokeDasharray="4 4" />
              <rect x="2" y="8" width="7" height="7" fill="var(--bg-page)" stroke="currentColor" strokeWidth="1.4" />
              <rect x="54" y="8" width="7" height="7" fill="#DC2626" />
            </svg>
            <span className="block h-5 w-5 border-b-[1.5px] border-r-[1.5px] border-current" />
          </div>

          {/* Centered Supporting Text, GET IN TOUCH ↗ CTA, and Supplied Monochrome Social Icons */}
          <div className="relative mx-auto flex max-w-[420px] flex-col items-start sm:items-center text-left sm:text-center">
          <motion.p
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={REVEAL_VIEWPORT}
            transition={{ duration: 0.5, delay: 0.1, ease: REVEAL_EASE }}
            className="relative z-10 text-base sm:text-lg leading-snug text-[var(--ink-primary)]"
          >
            Have a project in mind? Let&apos;s talk and turn your ideas into reality
          </motion.p>

          <motion.button
            id="get-in-touch-cta"
            type="button"
            onClick={() => {
              if (onOpenGetInTouch) {
                onOpenGetInTouch();
              } else {
                openContactModal(false);
              }
            }}
            data-wave-ignore
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={REVEAL_VIEWPORT}
            transition={{ duration: 0.45, delay: 0.15, ease: REVEAL_EASE }}
            className="relative z-10 mt-7 inline-flex items-center gap-1.5 border-b-[2.5px] border-[var(--border-ink)] pb-1 text-lg sm:text-xl font-black tracking-tight text-[var(--ink-primary)] transition-colors duration-200 hover:border-[#DC2626] hover:text-[#DC2626] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--ink-primary)]"
          >
            <span>GET IN TOUCH</span>
            <ArrowUpRight className="h-5 w-5 stroke-[2.5]" aria-hidden="true" />
          </motion.button>

          {/* 4 Supplied Monochrome Social Icons */}
          <motion.div
            style={
              shouldReduceMotion
                ? undefined
                : { y: socialRowY, scale: socialRowScale, rotate: socialRowRotate }
            }
            className="relative z-10 mt-5 flex items-center gap-4 will-change-transform"
          >
            {contactConfig.socialLinks.map((social, idx) => {
              return social.url ? (
                <motion.a
                  key={social.id}
                  href={social.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={social.label}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={REVEAL_VIEWPORT}
                  transition={{ duration: 0.4, delay: 0.18 + idx * 0.05, ease: REVEAL_EASE }}
                  className="group inline-flex h-10 w-10 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-[var(--ink-primary)]"
                >
                  <img
                    src={social.icon}
                    alt={social.label}
                    referrerPolicy="no-referrer"
                    className="h-7 w-7 object-contain brightness-0 dark:invert transition-[filter] duration-200 group-hover:[filter:brightness(0)_saturate(100%)_invert(18%)_sepia(92%)_saturate(4200%)_hue-rotate(352deg)_brightness(92%)_contrast(100%)]"
                  />
                </motion.a>
              ) : isOwner ? (
                <motion.button
                  key={social.id}
                  type="button"
                  onClick={() => openContactModal(true)}
                  aria-label={`Set ${social.label} URL`}
                  title={`Add your ${social.label} URL`}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={REVEAL_VIEWPORT}
                  transition={{ duration: 0.4, delay: 0.18 + idx * 0.05, ease: REVEAL_EASE }}
                  className="group inline-flex h-10 w-10 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-[var(--ink-primary)]"
                >
                  <img
                    src={social.icon}
                    alt={social.label}
                    referrerPolicy="no-referrer"
                    className="h-7 w-7 object-contain brightness-0 dark:invert opacity-60 transition-[filter,opacity] duration-200 group-hover:opacity-100 group-hover:[filter:brightness(0)_saturate(100%)_invert(18%)_sepia(92%)_saturate(4200%)_hue-rotate(352deg)_brightness(92%)_contrast(100%)]"
                  />
                </motion.button>
              ) : (
                <motion.span
                  key={social.id}
                  aria-label={`${social.label} (link not configured yet)`}
                  title={`${social.label} — link not configured yet`}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 0.38, y: 0 }}
                  viewport={REVEAL_VIEWPORT}
                  transition={{ duration: 0.4, delay: 0.18 + idx * 0.05, ease: REVEAL_EASE }}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full cursor-default"
                >
                  <img
                    src={social.icon}
                    alt={social.label}
                    referrerPolicy="no-referrer"
                    className="h-7 w-7 object-contain brightness-0 dark:invert"
                  />
                </motion.span>
              );
            })}
          </motion.div>

          {isOwner && (
            <button
              type="button"
              onClick={() => openContactModal(true)}
              data-wave-ignore
              className="relative z-10 mt-5 inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-dashed border-[var(--border-ink)] bg-transparent px-4 py-1.5 text-xs font-extrabold tracking-wide text-[var(--ink-primary)] transition-colors duration-200 hover:border-[#DC2626] hover:bg-[#DC2626] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink-primary)]"
            >
              <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Edit Links &amp; Contact</span>
            </button>
          )}
          </div>
        </div>
      </div>

      {/* Interactive Contact & Editable Links Modal */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
            role="dialog"
            aria-modal="true"
            aria-label="Get in touch"
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/62 dark:bg-black/76 p-4 backdrop-blur-md"
            onClick={closeContactModal}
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
              className="flex max-h-[90vh] w-full max-w-[540px] flex-col overflow-hidden rounded-2xl border border-[var(--border-ink)] bg-[var(--bg-page)] shadow-2xl will-change-transform"
            >
              <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-4">
                <h3 className="text-lg font-black tracking-tight text-[var(--ink-primary)]">
                  {isOwner && editingLinks ? 'Configure Contact & Social URLs' : 'Get in Touch'}
                </h3>
                <div className="flex items-center gap-2">
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => setEditingLinks((prev) => !prev)}
                      data-wave-ignore
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-3 py-1 text-xs font-bold text-[var(--ink-primary)] hover:border-[#DC2626] hover:text-[#DC2626]"
                    >
                      <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{editingLinks ? 'Inquiry Form' : 'Edit Links'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={closeContactModal}
                    disabled={savingLinks}
                    aria-label="Close contact dialog"
                    data-wave-ignore
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-primary)] hover:border-[#DC2626] hover:bg-[var(--bg-page)] hover:text-[#DC2626] disabled:opacity-50"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="overflow-y-auto p-5 sm:p-6">
                {isOwner && editingLinks ? (
                  <form onSubmit={(e) => void handleSaveLinks(e)} noValidate className="flex flex-col gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                        Contact Email Address
                      </label>
                      <input
                        type="email"
                        value={emailInput}
                        onChange={(e) => setEmailInput(e.target.value)}
                        placeholder={OWNER_EMAIL}
                        className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm font-medium text-[var(--ink-primary)] focus:border-[var(--border-ink)] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                        Phone Number
                      </label>
                      <input
                        type="tel"
                        value={phoneInput}
                        onChange={(e) => setPhoneInput(e.target.value)}
                        placeholder="+91 98765 43210"
                        className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm font-medium text-[var(--ink-primary)] focus:border-[var(--border-ink)] focus:outline-none"
                      />
                    </div>

                    {socialInputs.map((social, idx) => (
                      <div key={social.id}>
                        <label className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                          <img
                            src={social.icon}
                            alt=""
                            aria-hidden="true"
                            className="h-4 w-4 object-contain brightness-0 dark:invert"
                          />
                          <span>{social.label} URL</span>
                        </label>
                        <input
                          type="text"
                          value={social.url}
                          onChange={(e) => {
                            const next = [...socialInputs];
                            next[idx] = { ...social, url: e.target.value };
                            setSocialInputs(next);
                          }}
                          placeholder={social.placeholderHint}
                          className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--border-ink)] focus:outline-none"
                        />
                      </div>
                    ))}

                    {saveLinksError && (
                      <div className="flex items-start gap-2 rounded-lg border border-[#DC2626]/30 bg-[#DC2626]/10 px-3 py-2 text-xs font-semibold text-[#DC2626]">
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{saveLinksError}</span>
                      </div>
                    )}

                    <div className="mt-2 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={closeContactModal}
                        disabled={savingLinks}
                        data-wave-ignore
                        className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-bold text-[var(--ink-primary)] disabled:opacity-50"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={savingLinks}
                        data-wave-ignore
                        className="inline-flex items-center gap-1.5 rounded-full bg-[var(--ink-primary)] px-5 py-2 text-xs font-bold text-[var(--bg-surface)] hover:bg-[#DC2626] hover:text-white disabled:opacity-60"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{savingLinks ? 'Saving...' : 'Save Links'}</span>
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-col gap-5">
                    {/* Direct Email Box */}
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Mail className="h-4 w-4 shrink-0 text-[var(--ink-primary)]" aria-hidden="true" />
                        {contactConfig.email ? (
                          <a
                            href={`mailto:${contactConfig.email}`}
                            className="text-sm font-bold text-[var(--ink-primary)] truncate hover:underline"
                          >
                            {contactConfig.email}
                          </a>
                        ) : (
                          <span className="text-xs text-[var(--ink-secondary)]">
                            {isOwner
                              ? 'No email configured yet — click "Edit Links" to add yours.'
                              : 'Direct email address is not listed yet — send an inquiry below.'}
                          </span>
                        )}
                      </div>
                      {contactConfig.email && (
                        <button
                          type="button"
                          onClick={handleCopyEmail}
                          className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-3 py-1 text-xs font-bold text-[var(--ink-primary)] hover:bg-[var(--bg-page)] shrink-0"
                        >
                          {copied ? (
                            <>
                              <Check className="h-3 w-3" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    {/* Message Composer */}
                    <form onSubmit={handleInquirySubmit} className="flex flex-col gap-3.5">
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                          Your Name
                        </label>
                        <input
                          type="text"
                          required
                          value={inquiryName}
                          onChange={(e) => setInquiryName(e.target.value)}
                          placeholder="Your name"
                          className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)] focus:border-[var(--border-ink)] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                          Project Brief / Message
                        </label>
                        <textarea
                          rows={4}
                          required
                          value={inquiryMessage}
                          onChange={(e) => setInquiryMessage(e.target.value)}
                          placeholder="Tell me about your poster, logo, or brand identity project..."
                          className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)] focus:border-[var(--border-ink)] focus:outline-none"
                        />
                      </div>

                      {sentNotice && (
                        <p className="rounded-lg bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs font-semibold text-[var(--ink-primary)] border border-[var(--border-subtle)]">
                          {contactConfig.email
                            ? `Opening your mail app to send directly to ${contactConfig.email}.`
                            : isOwner
                              ? 'Message drafted. Add your email address in "Edit Links" to enable direct mailto sending.'
                              : 'Direct email sending will work once the portfolio owner configures an address.'}
                        </p>
                      )}

                      <button
                        type="submit"
                        className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--ink-primary)] px-5 py-3 text-xs font-extrabold uppercase tracking-wider text-[var(--bg-surface)] transition-colors hover:bg-[#DC2626] hover:text-white"
                      >
                        <span>Send Message</span>
                        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </form>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
