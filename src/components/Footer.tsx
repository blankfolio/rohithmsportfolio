import { motion } from 'motion/react';
import { ShieldCheck } from 'lucide-react';

interface FooterProps {
  onNavigate: (sectionId: string) => void;
  isOwner: boolean;
  authLoading: boolean;
  onSignOutOwner: () => void;
}

export function Footer({
  onNavigate,
  isOwner,
  authLoading,
  onSignOutOwner,
}: FooterProps) {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="relative z-10 w-full pb-8 pt-4">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="border-t-[1.5px] border-[var(--border-ink)] pt-4 sm:pt-5"
        >
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <a
                href="#top"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('top');
                }}
                className="text-xs sm:text-sm font-black tracking-tight text-[var(--ink-primary)] transition-colors duration-200 hover:text-[#DC2626]"
              >
                ROHITH M S.
              </a>
              <span className="inline-block text-xs text-[var(--ink-secondary)]">
                © {currentYear} Rohith M S. All rights reserved.
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-6 sm:gap-8">
              <nav aria-label="Footer navigation" className="flex items-center gap-6 sm:gap-8">
                {[
                  { id: 'projects', label: 'PROJECTS' },
                  { id: 'about', label: 'ABOUT' },
                  { id: 'contact', label: 'CONTACT' },
                ].map((link) => (
                  <a
                    key={link.id}
                    href={`#${link.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(link.id);
                    }}
                    className="text-xs font-extrabold tracking-wider text-[var(--ink-primary)] transition-colors duration-200 hover:text-[#DC2626] hover:underline underline-offset-4 whitespace-nowrap"
                  >
                    {link.label}
                  </a>
                ))}
              </nav>

              {isOwner && (
                <button
                  type="button"
                  onClick={onSignOutOwner}
                  disabled={authLoading}
                  title="Signed in as portfolio owner"
                  className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider text-[var(--ink-secondary)] transition-colors duration-200 hover:text-[#DC2626] whitespace-nowrap"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-[#16A34A]" aria-hidden="true" />
                  <span>OWNER · SIGN OUT</span>
                </button>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </footer>
  );
}
