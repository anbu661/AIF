import { useRef } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Linkedin } from 'lucide-react';
import type { Startup } from '../../lib/types.ts';
import { STAGE_LABELS } from '../../lib/types.ts';
import { normalizeSafeUrl } from '../../lib/url.ts';
import { SmartImage } from './SmartImage.tsx';

interface StartupLogoCarouselProps {
  title: string;
  eyebrow: string;
  subtitle: string;
  startups: Startup[];
  emptyMessage: string;
  accent?: 'royal' | 'gold';
}

function StartupLogoCard({ startup }: { startup: Startup }) {
  const safeWebsite = normalizeSafeUrl(startup.website);
  const safeLinkedin = normalizeSafeUrl(startup.linkedinUrl);

  const logoBlock = (
    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-royal-50 to-surface border border-hairline flex items-center justify-center overflow-hidden shadow-xs group-hover:scale-105 transition-transform duration-300">
      {startup.logoUrl ? (
        <SmartImage
          src={startup.logoUrl}
          alt={`${startup.name} logo`}
          className="w-full h-full object-contain p-1.5"
        />
      ) : (
        <span className="font-display text-xl font-extrabold text-royal-600">
          {startup.name.slice(0, 2).toUpperCase()}
        </span>
      )}
    </div>
  );

  return (
    <div className="group w-[230px] sm:w-[258px] shrink-0 snap-start bg-surface border border-hairline hover:border-royal-500/60 rounded-2xl p-5 flex flex-col justify-between transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">
      <div className="flex flex-col items-center text-center">
        {safeWebsite ? (
          <a
            href={safeWebsite}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Visit ${startup.name} official website`}
            className="focus:outline-none"
          >
            {logoBlock}
          </a>
        ) : (
          logoBlock
        )}

        <h3 className="mt-3.5 font-display text-sm sm:text-base font-bold text-navy-900 line-clamp-1 w-full">
          {safeWebsite ? (
            <a
              href={safeWebsite}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-royal-600 transition-colors"
            >
              {startup.name}
            </a>
          ) : (
            startup.name
          )}
        </h3>

        <p className="mt-0.5 text-[11px] font-semibold text-royal-600 line-clamp-1">
          {startup.domain}
        </p>
        <p className="mt-0.5 text-[10.5px] text-ink-muted">
          {STAGE_LABELS[startup.stage] || startup.stage}
          {startup.incubationYear ? ` · ${startup.incubationYear}` : ''}
        </p>
      </div>

      <div className="mt-4 pt-3 border-t border-hairline flex items-center justify-center gap-2 min-h-[30px]">
        {safeWebsite && (
          <a
            href={safeWebsite}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-royal-50 hover:bg-royal-600 text-royal-600 hover:text-white text-[11px] font-semibold transition-colors"
          >
            Website
            <ExternalLink className="w-3 h-3" />
          </a>
        )}
        {safeLinkedin && (
          <a
            href={safeLinkedin}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${startup.name} LinkedIn`}
            className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-[#e8f1fa] hover:bg-[#0A66C2] text-[#0A66C2] hover:text-white transition-colors"
            title="Company LinkedIn"
          >
            <Linkedin className="w-3.5 h-3.5" />
          </a>
        )}
        {!safeWebsite && !safeLinkedin && (
          <span className="text-[10.5px] text-ink-muted">Verified Cohort</span>
        )}
      </div>
    </div>
  );
}

/**
 * Premium horizontal auto-sliding Startup Logo Carousel with manual swipe/scroll,
 * arrow controls, hover pause, and safe external website/LinkedIn redirects.
 */
export function StartupLogoCarousel({
  title,
  eyebrow,
  subtitle,
  startups,
  emptyMessage,
  accent = 'royal',
}: StartupLogoCarouselProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const nudge = (dir: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 280, behavior: 'smooth' });
  };

  // Use smooth continuous marquee ONLY when there are 4+ startups so small sets stay centered and un-duplicated.
  const useMarquee = startups.length >= 4;

  return (
    <div className="space-y-6">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p
            className={`text-xs font-bold uppercase tracking-wider mb-1 ${
              accent === 'gold' ? 'text-agni-red-600' : 'text-royal-600'
            }`}
          >
            {eyebrow}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-navy-900 tracking-tight">
            {title}
          </h2>
          <p className="mt-1 text-sm text-ink-secondary max-w-2xl">{subtitle}</p>
        </div>

        {startups.length > 0 && !useMarquee && (
          <div className="hidden sm:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => nudge(-1)}
              aria-label="Scroll left"
              className="w-9 h-9 rounded-full bg-surface border border-hairline hover:border-royal-500 text-navy-900 flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => nudge(1)}
              aria-label="Scroll right"
              className="w-9 h-9 rounded-full bg-surface border border-hairline hover:border-royal-500 text-navy-900 flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {startups.length === 0 ? (
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="bg-surface/80 border border-dashed border-hairline-strong rounded-2xl px-6 py-9 text-center text-sm text-ink-muted">
            {emptyMessage}
          </div>
        </div>
      ) : useMarquee ? (
        <div className="aif-carousel-wrap overflow-x-auto aif-no-scrollbar py-2">
          <div className="aif-carousel-track gap-5 px-5 sm:px-8">
            {[...startups, ...startups].map((st, idx) => (
              <StartupLogoCard key={`${st.id}-${idx}`} startup={st} />
            ))}
          </div>
        </div>
      ) : (
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div
            ref={scrollRef}
            className="flex gap-5 overflow-x-auto aif-no-scrollbar snap-x snap-mandatory py-2"
          >
            {startups.map((st) => (
              <StartupLogoCard key={st.id} startup={st} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
