import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  ArrowUpRight,
  Check,
  Copy,
  Mail,
  MessageCircle,
  Briefcase,
  Trash2,
  Inbox,
  Send,
  Settings2,
} from 'lucide-react';
import { ContactConfig } from '../data/portfolioData';
import { OWNER_EMAIL } from '../lib/firebase';
import {
  HireInquiryInput,
  HireInquiryRecord,
  submitHireInquiry,
} from '../services/portfolioFirestore';

interface HireMeModalProps {
  isOpen: boolean;
  contactConfig: ContactConfig;
  isOwner: boolean;
  inquiries: HireInquiryRecord[];
  onClose: () => void;
  onDeleteInquiry: (inquiryId: string) => Promise<void> | void;
  onOpenEditLinks?: () => void;
}

const HIRING_AS_OPTIONS = [
  'Graphic Designer',
  'Poster Designer',
  'Logo Designer',
  'Brand Identity Designer',
  'Other',
] as const;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function extractWhatsAppDigits(contactConfig: ContactConfig): string {
  const rawWhatsapp = contactConfig.socialLinks.find((s) => s.id === 'whatsapp')?.url || '';
  const trimmed = rawWhatsapp.trim();
  if (trimmed) {
    const digits = trimmed.replace(/[^\d]/g, '');
    if (digits.length >= 7) return digits;
  }
  const phoneDigits = (contactConfig.phone || '').replace(/[^\d]/g, '');
  return phoneDigits.length >= 7 ? phoneDigits : '';
}

export function HireMeModal({
  isOpen,
  contactConfig,
  isOwner,
  inquiries,
  onClose,
  onDeleteInquiry,
  onOpenEditLinks,
}: HireMeModalProps) {
  const [name, setName] = useState('');
  const [hiringAsOption, setHiringAsOption] = useState<string>('');
  const [customHiringAs, setCustomHiringAs] = useState('');
  const [workBrief, setWorkBrief] = useState('');
  const [email, setEmail] = useState('');

  const [attemptedSubmit, setAttemptedSubmit] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedData, setSubmittedData] = useState<HireInquiryInput | null>(null);
  const [whatsappClicked, setWhatsappClicked] = useState(false);
  const [emailClicked, setEmailClicked] = useState(false);
  const [copiedBrief, setCopiedBrief] = useState(false);
  const [showInbox, setShowInbox] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) {
      setShowInbox(false);
      setAttemptedSubmit(false);
      setSubmitError(null);
    }
  }, [isOpen]);

  const effectiveHiringAs =
    hiringAsOption === 'Other' ? customHiringAs.trim() : hiringAsOption.trim();

  const trimmedName = name.trim();
  const trimmedBrief = workBrief.trim();
  const trimmedEmail = email.trim();

  const isNameValid = trimmedName.length >= 1;
  const isHiringAsValid = effectiveHiringAs.length >= 1;
  const isBriefValid = trimmedBrief.length >= 1;
  const isEmailValid = EMAIL_REGEX.test(trimmedEmail);
  const isAllFilled = isNameValid && isHiringAsValid && isBriefValid && isEmailValid;

  const ownerEmail = contactConfig.email.trim() || OWNER_EMAIL;
  const whatsappDigits = useMemo(() => extractWhatsAppDigits(contactConfig), [contactConfig]);

  const dispatchPayload = useMemo(() => {
    const data = submittedData || {
      name: trimmedName,
      hiringAs: effectiveHiringAs,
      workBrief: trimmedBrief,
      email: trimmedEmail,
    };

    const formattedText = [
      'New Hire Inquiry — Rohith M S. Portfolio',
      '',
      `Name: ${data.name}`,
      `Hiring As: ${data.hiringAs}`,
      `Client Email ID: ${data.email}`,
      '',
      'Brief of the Work:',
      data.workBrief,
    ].join('\n');

    const subject = `Hire Inquiry from ${data.name} (${data.hiringAs})`;
    const encodedText = encodeURIComponent(formattedText);
    const whatsappHref = whatsappDigits
      ? `https://wa.me/${whatsappDigits}?text=${encodedText}`
      : `https://api.whatsapp.com/send?text=${encodedText}`;
    const gmailHref = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
      ownerEmail
    )}&su=${encodeURIComponent(subject)}&body=${encodedText}`;
    const mailtoHref = `mailto:${ownerEmail}?subject=${encodeURIComponent(
      subject
    )}&body=${encodedText}`;

    return {
      formattedText,
      whatsappHref,
      gmailHref,
      mailtoHref,
    };
  }, [
    submittedData,
    trimmedName,
    effectiveHiringAs,
    trimmedBrief,
    trimmedEmail,
    whatsappDigits,
    ownerEmail,
  ]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAttemptedSubmit(true);
    setSubmitError(null);

    if (!isAllFilled || submitting) return;

    const payload: HireInquiryInput = {
      name: trimmedName,
      hiringAs: effectiveHiringAs,
      workBrief: trimmedBrief,
      email: trimmedEmail,
    };

    setSubmitting(true);
    try {
      await submitHireInquiry(payload);
      setSubmittedData(payload);
      setWhatsappClicked(false);
      setEmailClicked(false);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to save inquiry. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartNew = () => {
    setSubmittedData(null);
    setName('');
    setHiringAsOption('');
    setCustomHiringAs('');
    setWorkBrief('');
    setEmail('');
    setAttemptedSubmit(false);
    setSubmitError(null);
    setWhatsappClicked(false);
    setEmailClicked(false);
  };

  const handleCopyBrief = async () => {
    try {
      await navigator.clipboard.writeText(dispatchPayload.formattedText);
      setCopiedBrief(true);
      window.setTimeout(() => setCopiedBrief(false), 2200);
    } catch {
      // Ignore clipboard failures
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
          aria-label="Hire Rohith M S."
          className="fixed inset-0 z-[65] flex items-center justify-center bg-black/62 dark:bg-black/76 p-4 backdrop-blur-md"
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
            className="flex max-h-[92vh] w-full max-w-[600px] flex-col overflow-hidden rounded-2xl border border-[var(--border-ink)] bg-[var(--bg-page)] shadow-2xl will-change-transform"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-4 sm:px-6">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--ink-primary)] text-[var(--bg-surface)]">
                  <Briefcase className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-base sm:text-lg font-black tracking-tight text-[var(--ink-primary)]">
                    Hire Me
                  </h3>
                  <p className="text-[11px] font-medium text-[var(--ink-secondary)]">
                    Share your details &amp; project brief to connect directly
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {isOwner && onOpenEditLinks && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenEditLinks();
                    }}
                    data-wave-ignore
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-1.5 text-xs font-bold text-[var(--ink-primary)] transition-colors hover:border-[#DC2626] hover:text-[#DC2626]"
                  >
                    <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit Links</span>
                  </button>
                )}

                {isOwner && (
                  <button
                    type="button"
                    onClick={() => setShowInbox((prev) => !prev)}
                    data-wave-ignore
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ${
                      showInbox
                        ? 'border-[#DC2626] bg-[#DC2626] text-white'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[var(--ink-primary)] hover:border-[#DC2626] hover:text-[#DC2626]'
                    }`}
                  >
                    <Inbox className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Inbox ({inquiries.length})</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onClose}
                  data-wave-ignore
                  aria-label="Close hire me dialog"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-primary)] transition-colors hover:border-[#DC2626] hover:text-[#DC2626]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="overflow-y-auto p-5 sm:p-6">
              {isOwner && showInbox ? (
                /* Owner-only Saved Hire Inquiries Inbox */
                <div className="flex flex-col gap-3">
                  {inquiries.length === 0 ? (
                    <p className="py-10 text-center text-xs font-medium text-[var(--ink-secondary)]">
                      No saved hire inquiries yet.
                    </p>
                  ) : (
                    inquiries.map((inq) => (
                      <div
                        key={inq.id}
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-black text-[var(--ink-primary)]">
                              {inq.name}
                            </p>
                            <p className="text-xs font-semibold text-[#DC2626]">
                              {inq.hiringAs} · {inq.email}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void onDeleteInquiry(inq.id)}
                            aria-label={`Delete inquiry from ${inq.name}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:border-[#DC2626] hover:text-[#DC2626]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <p className="mt-2.5 text-xs leading-relaxed text-[var(--ink-secondary)] whitespace-pre-line">
                          {inq.workBrief}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              ) : submittedData ? (
                /* Post-Submission Dispatch View: Send to WhatsApp & Email */
                <div className="flex flex-col gap-5">
                  <div className="rounded-xl border border-[#16A34A]/30 bg-[#16A34A]/10 px-4 py-3.5">
                    <div className="flex items-center gap-2 text-sm font-black text-[var(--ink-primary)]">
                      <Check className="h-4 w-4 text-[#16A34A] stroke-[2.6]" aria-hidden="true" />
                      <span>All Details Verified &amp; Saved</span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                      Send your filled brief directly to Rohith&apos;s WhatsApp number and Email below:
                    </p>
                  </div>

                  {/* Summary Preview */}
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 text-xs leading-relaxed">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 border-b border-[var(--border-hairline)] pb-3">
                      <div>
                        <span className="font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                          Name
                        </span>
                        <p className="font-extrabold text-[var(--ink-primary)]">
                          {submittedData.name}
                        </p>
                      </div>
                      <div>
                        <span className="font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                          Hiring As
                        </span>
                        <p className="font-extrabold text-[var(--ink-primary)]">
                          {submittedData.hiringAs}
                        </p>
                      </div>
                      <div className="sm:col-span-2">
                        <span className="font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                          Email ID
                        </span>
                        <p className="font-bold text-[var(--ink-primary)]">
                          {submittedData.email}
                        </p>
                      </div>
                    </div>
                    <div className="pt-3">
                      <span className="font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                        Brief of the Work
                      </span>
                      <p className="mt-1 text-[var(--ink-secondary)] whitespace-pre-line">
                        {submittedData.workBrief}
                      </p>
                    </div>
                  </div>

                  {/* Dual Dispatch Links: WhatsApp + Email */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <a
                      href={dispatchPayload.whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setWhatsappClicked(true)}
                      data-wave-ignore
                      className={`group flex items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left transition-colors ${
                        whatsappClicked
                          ? 'border-[#16A34A] bg-[#16A34A]/10 text-[var(--ink-primary)]'
                          : 'border-[var(--border-ink)] bg-[var(--ink-primary)] text-[var(--bg-surface)] hover:border-[#DC2626] hover:bg-[#DC2626] hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <MessageCircle className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                        <div className="min-w-0">
                          <div className="text-xs font-black uppercase tracking-wider">
                            {whatsappClicked ? 'WhatsApp Opened' : 'Send to WhatsApp'}
                          </div>
                          <div className="truncate text-[11px] opacity-80">
                            {whatsappDigits ? `+${whatsappDigits}` : 'Direct WhatsApp message'}
                          </div>
                        </div>
                      </div>
                      {whatsappClicked ? (
                        <Check className="h-4 w-4 shrink-0 text-[#16A34A]" aria-hidden="true" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                      )}
                    </a>

                    <a
                      href={dispatchPayload.gmailHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setEmailClicked(true)}
                      data-wave-ignore
                      className={`group flex items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left transition-colors ${
                        emailClicked
                          ? 'border-[#16A34A] bg-[#16A34A]/10 text-[var(--ink-primary)]'
                          : 'border-[var(--border-ink)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[#DC2626] hover:bg-[#DC2626] hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Mail className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                        <div className="min-w-0">
                          <div className="text-xs font-black uppercase tracking-wider">
                            {emailClicked ? 'Email Opened' : 'Send to Email'}
                          </div>
                          <div className="truncate text-[11px] opacity-80">{ownerEmail}</div>
                        </div>
                      </div>
                      {emailClicked ? (
                        <Check className="h-4 w-4 shrink-0 text-[#16A34A]" aria-hidden="true" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                      )}
                    </a>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-3 text-xs">
                    <div className="flex items-center gap-3">
                      <a
                        href={dispatchPayload.mailtoHref}
                        onClick={() => setEmailClicked(true)}
                        data-wave-ignore
                        className="font-bold text-[var(--ink-primary)] underline underline-offset-4 hover:text-[#DC2626]"
                      >
                        Open Default Mail App
                      </a>

                      <button
                        type="button"
                        onClick={() => void handleCopyBrief()}
                        data-wave-ignore
                        className="inline-flex items-center gap-1 font-bold text-[var(--ink-secondary)] hover:text-[#DC2626]"
                      >
                        {copiedBrief ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>Copy Brief</span>
                          </>
                        )}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleStartNew}
                      data-wave-ignore
                      className="font-bold text-[var(--ink-primary)] hover:text-[#DC2626]"
                    >
                      Submit another inquiry
                    </button>
                  </div>
                </div>
              ) : (
                /* Questionnaire Form: Name -> Hiring As -> Work Brief Box -> Email ID -> Submit */
                <form onSubmit={(e) => void handleSubmit(e)} noValidate className="flex flex-col gap-4.5">
                  {/* 1. Name */}
                  <div>
                    <label
                      htmlFor="hire-name"
                      className="block text-xs font-extrabold uppercase tracking-wider text-[var(--ink-primary)]"
                    >
                      1. Your Name <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      id="hire-name"
                      type="text"
                      required
                      maxLength={120}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Enter your full name"
                      className={`mt-1.5 w-full rounded-xl border bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm font-medium text-[var(--ink-primary)] focus:outline-none ${
                        attemptedSubmit && !isNameValid
                          ? 'border-[#DC2626]'
                          : 'border-[var(--border-subtle)] focus:border-[var(--border-ink)]'
                      }`}
                    />
                    {attemptedSubmit && !isNameValid && (
                      <p className="mt-1 text-[11px] font-semibold text-[#DC2626]">
                        Please enter your name.
                      </p>
                    )}
                  </div>

                  {/* 2. Hiring As */}
                  <div>
                    <span className="block text-xs font-extrabold uppercase tracking-wider text-[var(--ink-primary)]">
                      2. Hiring As <span className="text-[#DC2626]">*</span>
                    </span>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {HIRING_AS_OPTIONS.map((option) => {
                        const isSelected = hiringAsOption === option;
                        return (
                          <button
                            key={option}
                            type="button"
                            onClick={() => setHiringAsOption(option)}
                            data-wave-ignore
                            aria-pressed={isSelected}
                            className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors ${
                              isSelected
                                ? 'border-[#DC2626] bg-[#DC2626] text-white'
                                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[#DC2626] hover:text-[#DC2626]'
                            }`}
                          >
                            {option}
                          </button>
                        );
                      })}
                    </div>

                    <AnimatePresence initial={false}>
                      {hiringAsOption === 'Other' && (
                        <motion.div
                          initial={{ opacity: 0, height: 0, y: -4 }}
                          animate={{ opacity: 1, height: 'auto', y: 0 }}
                          exit={{ opacity: 0, height: 0, y: -4 }}
                          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                          className="overflow-hidden"
                        >
                          <div className="pt-2.5">
                            <input
                              type="text"
                              required
                              maxLength={80}
                              value={customHiringAs}
                              onChange={(e) => setCustomHiringAs(e.target.value)}
                              placeholder="Type the post / role name you need to hire me for..."
                              aria-label="Custom post or role name"
                              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm font-medium text-[var(--ink-primary)] transition-colors duration-200 focus:border-[var(--border-ink)] focus:outline-none"
                            />
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {attemptedSubmit && !isHiringAsValid && (
                      <p className="mt-1 text-[11px] font-semibold text-[#DC2626]">
                        {hiringAsOption === 'Other'
                          ? 'Please type the post / role name you need to hire me for.'
                          : 'Please select a work title you are hiring me as.'}
                      </p>
                    )}
                  </div>

                  {/* 3. Rectangular Brief of the Work Box */}
                  <div>
                    <label
                      htmlFor="hire-brief"
                      className="block text-xs font-extrabold uppercase tracking-wider text-[var(--ink-primary)]"
                    >
                      3. Brief of the Work to be Done <span className="text-[#DC2626]">*</span>
                    </label>
                    <textarea
                      id="hire-brief"
                      rows={5}
                      required
                      maxLength={4000}
                      value={workBrief}
                      onChange={(e) => setWorkBrief(e.target.value)}
                      placeholder="Describe the poster, logo, brand identity, deliverables, timeline, and any references..."
                      className={`mt-1.5 w-full rounded-xl border bg-[var(--bg-surface)] px-3.5 py-3 text-sm leading-relaxed text-[var(--ink-primary)] focus:outline-none ${
                        attemptedSubmit && !isBriefValid
                          ? 'border-[#DC2626]'
                          : 'border-[var(--border-subtle)] focus:border-[var(--border-ink)]'
                      }`}
                    />
                    {attemptedSubmit && !isBriefValid && (
                      <p className="mt-1 text-[11px] font-semibold text-[#DC2626]">
                        Please write a brief of the work before continuing.
                      </p>
                    )}
                  </div>

                  {/* 4. Email ID (Asked right before submitting all details) */}
                  <div>
                    <label
                      htmlFor="hire-email"
                      className="block text-xs font-extrabold uppercase tracking-wider text-[var(--ink-primary)]"
                    >
                      4. Your Email ID <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      id="hire-email"
                      type="email"
                      required
                      maxLength={200}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@company.com"
                      className={`mt-1.5 w-full rounded-xl border bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm font-medium text-[var(--ink-primary)] focus:outline-none ${
                        attemptedSubmit && !isEmailValid
                          ? 'border-[#DC2626]'
                          : 'border-[var(--border-subtle)] focus:border-[var(--border-ink)]'
                      }`}
                    />
                    {attemptedSubmit && !isEmailValid && (
                      <p className="mt-1 text-[11px] font-semibold text-[#DC2626]">
                        Please enter a valid email address before submitting.
                      </p>
                    )}
                  </div>

                  {submitError && (
                    <p className="rounded-lg border border-[#DC2626]/30 bg-[#DC2626]/10 px-3 py-2 text-xs font-semibold text-[#DC2626]">
                      {submitError}
                    </p>
                  )}

                  {/* Strict All-Fields Required Notice + Submit Button */}
                  <div className="mt-1 flex flex-col gap-2">
                    {!isAllFilled && (
                      <p className="text-[11px] font-medium text-[var(--ink-secondary)]">
                        Fill in all 4 fields (Name, Hiring As, Work Brief, and valid Email ID) to enable submission.
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={!isAllFilled || submitting}
                      data-wave-ignore
                      className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--ink-primary)] px-5 py-3 text-xs font-extrabold uppercase tracking-wider text-[var(--bg-surface)] transition-colors duration-200 hover:bg-[#DC2626] hover:text-white disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {submitting
                          ? 'Submitting...'
                          : 'Submit & Send to WhatsApp & Email'}
                      </span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
