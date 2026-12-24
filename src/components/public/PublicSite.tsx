import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Brain,
  Building2,
  Calendar,
  Cog,
  Compass,
  ExternalLink,
  Globe,
  GraduationCap,
  Handshake,
  HeartPulse,
  Home,
  Images,
  Info,
  Lightbulb,
  Linkedin,
  Mail,
  MapPin,
  Menu,
  Phone,
  RefreshCw,
  Rocket,
  Sprout,
  Target,
  Trophy,
  X,
} from 'lucide-react';
import type { PublicBootstrapData, UserProfile } from '../../lib/types.ts';
import { STAGE_LABELS } from '../../lib/types.ts';
import { formatDate } from '../../lib/utils.ts';
import { normalizeSafeUrl } from '../../lib/url.ts';
import { AifLetterheadHeader } from '../ui/AifLetterhead.tsx';
import { FloatingInnovationBg } from '../ui/FloatingInnovationBg.tsx';
import { AnimatedCounter, ScrollReveal } from '../ui/ScrollReveal.tsx';
import { CardsSkeletonRow } from '../ui/SkeletonLoaders.tsx';
import { SmartImage } from '../ui/SmartImage.tsx';
import { StartupLogoCarousel } from '../ui/StartupLogoCarousel.tsx';
import { useToast } from '../ui/Toast.tsx';

export type PublicPageKey =
  | 'home'
  | 'about'
  | 'facilities'
  | 'programs'
  | 'startups'
  | 'gallery'
  | 'mentors'
  | 'partners'
  | 'contact';

interface PublicSiteProps {
  data: PublicBootstrapData;
  loading?: boolean;
  loadError?: string;
  onRetryLoad?: () => void;
  currentUser: UserProfile | null;
  activePage: PublicPageKey;
  onNavigate: (page: PublicPageKey) => void;
  onOpenRegister: (category?: string) => void;
  onOpenStartupApply: () => void;
  onOpenPortal: () => void;
  onSignIn: () => void;
  onOpenAdminLogin: () => void;
}

const HERO_IMG = '/assets/aistudio/images_19ef75b3.jpg';
const IDEA_LAB_IMG = '/src/assets/images/facility_idealab_1798017278113.jpg';
const COWORK_IMG = '/src/assets/images/facility_coworking_1798017281493.jpg';
const IOT_IMG = '/src/assets/images/facility_iot_lab_1798017277013.jpg';
const PITCH_IMG = '/src/assets/images/event_pitch_day_1798017279849.jpg';

const FOCUS_AREAS = [
  {
    title: 'AI & Emerging Technologies',
    description: 'Applied machine learning, edge AI hardware, robotics, and enterprise automation.',
    icon: Brain,
    iconBg: 'bg-royal-50 text-royal-600',
  },
  {
    title: 'HealthTech & MedTech',
    description: 'Affordable point-of-care diagnostics, biomedical devices, and assistive systems.',
    icon: HeartPulse,
    iconBg: 'bg-rose-50 text-rose-600',
  },
  {
    title: 'AgriTech & Sustainability',
    description: 'Precision farming robotics, clean energy microgrids, and water conservation tech.',
    icon: Sprout,
    iconBg: 'bg-emerald-50 text-emerald-700',
  },
  {
    title: 'Innovative Solutions',
    description: 'Smart manufacturing, mobility platforms, and deep-tech industrial prototypes.',
    icon: Cog,
    iconBg: 'bg-amber-50 text-amber-700',
  },
];

const PROGRAMS_LIST = [
  {
    index: '01',
    title: 'Pre-Incubation Track',
    duration: '12 Weeks · Cohort Based',
    description: 'Structured problem discovery, customer validation, CAD/PCB mentoring, and early proof-of-concept development for students and faculty.',
  },
  {
    index: '02',
    title: 'Full Startup Incubation',
    duration: '24 Months · Milestone Driven',
    description: 'Dedicated co-working desks, lab access, legal/IP advisory, seed-readiness coaching, and periodic review committee support.',
  },
  {
    index: '03',
    title: 'Entrepreneurship Development',
    duration: 'Continuous Academic Track',
    description: 'Credit-aligned workshops, venture finance fundamentals, business model canvases, and regulatory compliance clinics.',
  },
  {
    index: '04',
    title: 'Hackathons & Ideathons',
    duration: 'Quarterly Campus Sprints',
    description: 'Inter-departmental rapid prototyping sprints tackling real industry problem statements with partner mentorship.',
  },
  {
    index: '05',
    title: 'Technical Prototyping Workshops',
    duration: 'Monthly Lab Bootcamps',
    description: 'Hands-on training inside the AICTE-IDEA Lab covering 3D printing, laser fabrication, KiCad PCB design, and embedded testing.',
  },
  {
    index: '06',
    title: 'Startup Mentoring & Industry Connect',
    duration: 'Bi-Weekly Advisory Clinics',
    description: 'Direct office hours with venture partners, patent attorneys, manufacturing leaders, and corporate innovation cells.',
  },
];

export function PublicSite({
  data,
  loading = false,
  loadError = '',
  onRetryLoad,
  currentUser,
  activePage,
  onNavigate,
  onOpenRegister,
  onOpenStartupApply,
  onOpenPortal,
  onSignIn,
  onOpenAdminLogin,
}: PublicSiteProps) {
  const { notify } = useToast();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [startupDomainFilter, setStartupDomainFilter] = useState('All');
  const [startupCohortFilter, setStartupCohortFilter] = useState<'all' | 'current' | 'graduated'>('all');
  const [startupQuery, setStartupQuery] = useState('');

  const [contactForm, setContactForm] = useState({
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: '',
  });
  const [submittingContact, setSubmittingContact] = useState(false);
  const [contactSent, setContactSent] = useState(false);

  const heroCms = data.content.find((c) => c.key === 'hero');
  const missionCms = data.content.find((c) => c.key === 'mission');
  const visionCms = data.content.find((c) => c.key === 'vision');

  const isGraduatedStartup = (s: PublicBootstrapData['startups'][number]) =>
    s.cohortType === 'graduated' || s.stage === 'graduated';

  const currentStartups = useMemo(
    () => data.startups.filter((s) => !isGraduatedStartup(s)),
    [data.startups],
  );
  const graduatedStartups = useMemo(
    () => data.startups.filter((s) => isGraduatedStartup(s)),
    [data.startups],
  );

  const domains = useMemo(
    () => ['All', ...Array.from(new Set(data.startups.map((s) => s.domain)))],
    [data.startups],
  );
  const filteredStartups = useMemo(() => {
    const q = startupQuery.trim().toLowerCase();
    return data.startups.filter((s) => {
      const matchesDomain = startupDomainFilter === 'All' || s.domain === startupDomainFilter;
      const matchesCohort =
        startupCohortFilter === 'all' ||
        (startupCohortFilter === 'graduated' ? isGraduatedStartup(s) : !isGraduatedStartup(s));
      const matchesQ =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.domain.toLowerCase().includes(q);
      return matchesDomain && matchesCohort && matchesQ;
    });
  }, [data.startups, startupDomainFilter, startupCohortFilter, startupQuery]);

  const handleContactSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmittingContact(true);
    try {
      const res = await fetch('/api/public/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(contactForm),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error || 'Could not send message.', 'error');
        return;
      }
      setContactSent(true);
      setContactForm({ name: '', email: '', phone: '', subject: '', message: '' });
      notify('Your inquiry has been submitted to AIF administration.', 'success');
    } catch {
      notify('Network error while sending inquiry.', 'error');
    } finally {
      setSubmittingContact(false);
    }
  };

  const navItems: { key: PublicPageKey; label: string; icon: typeof Home }[] = [
    { key: 'home', label: 'Home', icon: Home },
    { key: 'about', label: 'About', icon: Info },
    { key: 'facilities', label: 'Facilities', icon: Building2 },
    { key: 'programs', label: 'Programs', icon: Calendar },
    { key: 'startups', label: 'Startups', icon: Rocket },
    { key: 'gallery', label: 'Gallery', icon: Images },
    { key: 'contact', label: 'Contact', icon: Mail },
  ];

  const mobileDockItems: { key: PublicPageKey; label: string; icon: typeof Home }[] = [
    { key: 'home', label: 'Home', icon: Home },
    { key: 'facilities', label: 'Labs', icon: Building2 },
    { key: 'startups', label: 'Startups', icon: Rocket },
    { key: 'programs', label: 'Events', icon: Calendar },
    { key: 'contact', label: 'Contact', icon: Mail },
  ];

  const handleNav = (key: PublicPageKey) => {
    onNavigate(key);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink pb-16 lg:pb-0">
      {/* Official AIF Letterhead Website Head (matching attached letterhead PDF) */}
      <AifLetterheadHeader />

      {/* iOS-Inspired Frosted Floating Navigation Bar */}
      <header className="sticky top-0 z-40 px-2 sm:px-4 pt-1.5 pb-1.5 bg-canvas/70 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto aif-glass-nav text-white rounded-2xl border border-white/15 shadow-lg px-3 sm:px-4 h-12 flex items-center justify-between gap-3">
          <nav className="hidden lg:flex items-center gap-1 text-[12.5px] font-medium text-white/90">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => handleNav(item.key)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl whitespace-nowrap shrink-0 transition-all duration-200 cursor-pointer ${
                    isActive
                      ? 'bg-gold-400 text-navy-950 font-bold shadow-sm'
                      : 'hover:bg-white/12 hover:text-gold-400'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="hidden lg:flex items-center gap-2 shrink-0">
            <button
              onClick={currentUser ? onOpenPortal : onSignIn}
              className="px-3 py-1.5 text-xs font-semibold text-white border border-white/35 hover:bg-white/12 rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              {currentUser ? 'Open Portal' : 'Login'}
            </button>
            {!currentUser && (
              <button
                onClick={() => onOpenRegister()}
                className="px-3.5 py-1.5 text-xs font-bold text-navy-950 bg-gold-400 hover:bg-gold-500 rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
              >
                Register
              </button>
            )}
          </div>

          {/* Mobile / Tablet compact navigation bar */}
          <div className="flex lg:hidden items-center justify-between w-full gap-2">
            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="p-1.5 text-white rounded-xl hover:bg-white/12 shrink-0 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <div className="flex items-center gap-2">
              <button
                onClick={currentUser ? onOpenPortal : onSignIn}
                className="px-3 py-1 text-xs font-semibold text-white border border-white/35 hover:bg-white/12 rounded-xl whitespace-nowrap cursor-pointer"
              >
                {currentUser ? 'Portal' : 'Login'}
              </button>
              {!currentUser && (
                <button
                  onClick={() => onOpenRegister()}
                  className="px-3.5 py-1 text-xs font-bold text-navy-950 bg-gold-400 hover:bg-gold-500 rounded-xl whitespace-nowrap cursor-pointer"
                >
                  Register
                </button>
              )}
            </div>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden mt-1.5 max-w-7xl mx-auto aif-glass-dock border border-hairline rounded-2xl p-3 space-y-1 shadow-xl">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.key}
                  onClick={() => handleNav(item.key)}
                  className={`flex items-center gap-2.5 w-full text-left px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                    activePage === item.key
                      ? 'bg-royal-600 text-white font-semibold'
                      : 'text-ink-secondary hover:bg-royal-50'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
            <button
              onClick={() => handleNav('mentors')}
              className={`flex items-center gap-2.5 w-full text-left px-3 py-2 rounded-xl text-sm font-medium ${
                activePage === 'mentors' ? 'bg-royal-600 text-white' : 'text-ink-secondary hover:bg-royal-50'
              }`}
            >
              <GraduationCap className="w-4 h-4 shrink-0" />
              <span>Mentors</span>
            </button>
            <button
              onClick={() => handleNav('partners')}
              className={`flex items-center gap-2.5 w-full text-left px-3 py-2 rounded-xl text-sm font-medium ${
                activePage === 'partners' ? 'bg-royal-600 text-white' : 'text-ink-secondary hover:bg-royal-50'
              }`}
            >
              <Handshake className="w-4 h-4 shrink-0" />
              <span>Industry Partners</span>
            </button>
          </div>
        )}
      </header>

      {/* Non-intrusive connectivity retry banner if API refresh failed */}
      {loadError && (
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 pt-2">
          <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-2 flex items-center justify-between gap-3 text-xs text-amber-900">
            <span>{loadError}</span>
            {onRetryLoad && (
              <button
                type="button"
                onClick={onRetryLoad}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 font-semibold whitespace-nowrap cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                Retry
              </button>
            )}
          </div>
        </div>
      )}

      <main className="flex-1">
        {activePage === 'home' && (
          <div>
            {/* Full-Bleed Architectural Agni-Blue Hero (No Black Backgrounds) */}
            <section className="relative bg-navy-900 overflow-hidden">
              <div className="absolute inset-0">
                <SmartImage
                  src={HERO_IMG}
                  alt="Agni Incubation Foundation Campus"
                  eager
                  className="w-full h-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#164473]/92 via-[#1E5086]/68 to-[#1E5086]/20" />
                <FloatingInnovationBg tone="hero" />
              </div>

              <div className="relative max-w-7xl mx-auto px-5 sm:px-8 pt-12 pb-22 sm:pt-16 sm:pb-26">
                <div className="max-w-2xl">
                  <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight leading-[1.08] text-white headline-balance">
                    {heroCms?.title || 'Innovate · Incubate · Grow'}
                  </h1>
                  <p className="mt-3 text-sm sm:text-base text-white/95 leading-relaxed max-w-xl">
                    {heroCms?.body ||
                      'Connecting students, faculty, startup founders, mentors, and industry partners to turn research and ideas into market-ready ventures.'}
                  </p>
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <button
                      onClick={onOpenStartupApply}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-navy-950 bg-gold-400 hover:bg-gold-500 rounded-full transition-all hover:scale-[1.02] cursor-pointer whitespace-nowrap shadow-sm"
                    >
                      Apply Incubation
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleNav('about')}
                      className="px-3 py-2.5 text-sm font-medium text-gold-400 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Learn More →
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Overlapping White 4-Column Statistics Card with Animated Counters */}
            <section className="max-w-7xl mx-auto px-5 sm:px-8 -mt-11 relative z-10">
              <div className="bg-surface/95 backdrop-blur-md border border-hairline rounded-2xl shadow-lg px-5 py-4 sm:px-7 sm:py-5 grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 lg:divide-x divide-hairline">
                <div className="flex items-center gap-3 lg:pr-4">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-royal-50 to-royal-100 text-royal-600 flex items-center justify-center shrink-0">
                    <Rocket className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-display text-xl sm:text-2xl font-bold text-navy-900">
                      <AnimatedCounter value={data.stats.startupsCount} suffix="+" />
                    </p>
                    <p className="text-xs text-ink-secondary">Incubated Startups</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 lg:pl-5 lg:pr-4">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-gold-100 to-amber-50 text-gold-600 flex items-center justify-center shrink-0">
                    <Lightbulb className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-display text-xl sm:text-2xl font-bold text-navy-900">
                      <AnimatedCounter value={data.stats.facilitiesCount} />
                    </p>
                    <p className="text-xs text-ink-secondary">Labs & Prototyping Spaces</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 lg:pl-5 lg:pr-4">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-royal-50 to-royal-100 text-royal-600 flex items-center justify-center shrink-0">
                    <Handshake className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-display text-xl sm:text-2xl font-bold text-navy-900">
                      <AnimatedCounter value={data.partners.length} suffix="+" />
                    </p>
                    <p className="text-xs text-ink-secondary">Industry Partners</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 lg:pl-5">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-gold-100 to-amber-50 text-gold-600 flex items-center justify-center shrink-0">
                    <Trophy className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-display text-xl sm:text-2xl font-bold text-navy-900">
                      <AnimatedCounter value={data.stats.mentorsCount} suffix="+" />
                    </p>
                    <p className="text-xs text-ink-secondary">Domain Mentors</p>
                  </div>
                </div>
              </div>
            </section>

            {/* Centered Our Focus Areas with Layered Surface & Floating Depth */}
            <section className="relative overflow-hidden bg-gradient-to-b from-canvas via-surface to-royal-50/40 py-12 lg:py-16">
              <FloatingInnovationBg tone="light" density="subtle" />
              <div className="relative max-w-7xl mx-auto px-5 sm:px-8">
                <ScrollReveal>
                  <div className="flex items-center justify-center gap-4 mb-9">
                    <div className="hidden sm:block h-0.5 w-20 bg-gradient-to-r from-transparent to-gold-400" />
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-navy-900 text-center">
                      Our <span className="text-agni-red-600">Focus</span> Areas
                    </h2>
                    <div className="hidden sm:block h-0.5 w-20 bg-gradient-to-l from-transparent to-gold-400" />
                  </div>
                </ScrollReveal>

                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  {FOCUS_AREAS.map((area, idx) => {
                    const Icon = area.icon;
                    return (
                      <ScrollReveal key={area.title} variant="scale" delayMs={idx * 70}>
                        <div className="h-full bg-surface border border-hairline rounded-2xl p-6 text-center flex flex-col items-center shadow-xs hover:shadow-lg hover:-translate-y-1 hover:border-royal-500/50 transition-all duration-300 border-t-2 border-t-gold-400">
                          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-3.5 shadow-xs ${area.iconBg}`}>
                            <Icon className="w-6 h-6" />
                          </div>
                          <h3 className="font-display text-base font-bold text-navy-900 leading-snug">
                            {area.title}
                          </h3>
                          <p className="mt-2 text-xs text-ink-secondary leading-relaxed">
                            {area.description}
                          </p>
                        </div>
                      </ScrollReveal>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Dual Horizontal Auto-Sliding Startup Logo Carousels */}
            <section className="py-12 lg:py-16 bg-gradient-to-b from-royal-50/50 to-surface border-t border-hairline space-y-12 overflow-hidden">
              <ScrollReveal>
                <StartupLogoCarousel
                  eyebrow="Active Cohort"
                  title="Our Current Startups"
                  subtitle="Click any verified startup logo to visit its official website or connect via LinkedIn."
                  startups={currentStartups}
                  emptyMessage="Published current cohort startups will appear here automatically once verified by Admin."
                  accent="royal"
                />
              </ScrollReveal>

              <div className="max-w-7xl mx-auto px-5 sm:px-8">
                <div className="h-px bg-gradient-to-r from-transparent via-hairline-strong to-transparent" />
              </div>

              <ScrollReveal delayMs={80}>
                <StartupLogoCarousel
                  eyebrow="Alumni Ventures"
                  title="Our Graduated Startups"
                  subtitle="Enterprises that completed incubation and scaled independently from our campus ecosystem."
                  startups={graduatedStartups}
                  emptyMessage="Graduated ventures published by Admin will be showcased here."
                  accent="gold"
                />
              </ScrollReveal>
            </section>

            {/* Facilities & Infrastructure Showcase */}
            <section className="bg-surface border-y border-hairline py-12 lg:py-14">
              <div className="max-w-7xl mx-auto px-5 sm:px-8">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-royal-600 mb-1">Infrastructure</p>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-navy-900 tracking-tight">
                      Prototyping labs &amp; workspaces
                    </h2>
                  </div>
                  <button
                    onClick={() => handleNav('facilities')}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-royal-600 hover:text-navy-900 whitespace-nowrap"
                  >
                    View all facilities
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                {loading && data.facilities.length === 0 ? (
                  <CardsSkeletonRow count={3} />
                ) : (
                  <div className="grid md:grid-cols-3 gap-6">
                    {data.facilities.slice(0, 3).map((fac, idx) => (
                      <ScrollReveal key={fac.id} delayMs={idx * 80}>
                        <div className="h-full bg-gradient-to-b from-canvas to-surface border border-hairline rounded-2xl overflow-hidden flex flex-col shadow-xs hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                          <div className="aspect-[4/3] w-full overflow-hidden bg-surface-muted">
                            <SmartImage
                              src={fac.imageUrl || (idx === 0 ? IDEA_LAB_IMG : idx === 1 ? COWORK_IMG : IOT_IMG)}
                              alt={fac.name}
                              className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                            />
                          </div>
                          <div className="p-5 flex-1 flex flex-col">
                            <p className="text-xs font-medium text-royal-600">
                              {fac.category} · {fac.location} · Capacity {fac.capacity}
                            </p>
                            <h3 className="mt-1.5 font-display text-base font-bold text-navy-900">
                              {fac.name}
                            </h3>
                            <p className="mt-2 text-sm text-ink-secondary leading-relaxed line-clamp-3">
                              {fac.description}
                            </p>
                          </div>
                        </div>
                      </ScrollReveal>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* Startup Ecosystem Highlights */}
            <section className="max-w-7xl mx-auto px-5 sm:px-8 py-12 lg:py-14">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-royal-600 mb-1">Portfolio</p>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-navy-900 tracking-tight">
                    Incubated &amp; graduated ventures
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  <button
                    onClick={onOpenStartupApply}
                    className="px-4 py-2 text-xs font-semibold text-navy-950 bg-gold-400 hover:bg-gold-500 rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    Apply for Incubation
                  </button>
                  <button
                    onClick={() => handleNav('startups')}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-royal-600 hover:text-navy-900 whitespace-nowrap cursor-pointer"
                  >
                    Browse Directory
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                {data.startups.slice(0, 6).map((st) => (
                  <div
                    key={st.id}
                    className="bg-surface border border-hairline rounded-2xl p-6 flex flex-col justify-between hover:shadow-md hover:border-royal-500/40 transition-all"
                  >
                    <div>
                      <div className="flex items-start gap-4">
                        <div className="w-12 h-12 rounded-xl bg-royal-50 border border-hairline flex items-center justify-center overflow-hidden shrink-0">
                          {st.logoUrl ? (
                            <SmartImage
                              src={st.logoUrl}
                              alt={`${st.name} logo`}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="font-display text-lg font-bold text-royal-600">
                              {st.name.slice(0, 2).toUpperCase()}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                            <span className="font-medium text-royal-600">{st.domain}</span>
                            <span>·</span>
                            <span>{STAGE_LABELS[st.stage] || st.stage}</span>
                            {st.incubationYear && (
                              <>
                                <span>·</span>
                                <span className="font-semibold text-navy-900 tabular-nums">
                                  Batch {st.incubationYear}
                                </span>
                              </>
                            )}
                          </div>
                          <h3 className="mt-1 font-display text-lg font-semibold text-navy-900 truncate">
                            {st.name}
                          </h3>
                          {st.founderNames && (
                            <p className="text-xs text-ink-secondary mt-0.5 truncate">
                              Founders: {st.founderNames}
                            </p>
                          )}
                        </div>
                      </div>
                      <p className="mt-3 text-sm text-ink-secondary leading-relaxed">
                        {st.description}
                      </p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-hairline flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-ink-muted">Team of {st.teamSize}</span>
                      {st.achievements && (
                        <span className="text-emerald-700 font-medium">{st.achievements}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Auto-Scrolling Event & Campus Photo Gallery */}
            {data.gallery && data.gallery.length > 0 && (
              <section className="py-12 lg:py-14 bg-canvas border-t border-hairline overflow-hidden">
                <div className="max-w-7xl mx-auto px-5 sm:px-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-royal-600 mb-1">Campus Life</p>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-navy-900 tracking-tight">
                      Workshops, sprints &amp; demo days
                    </h2>
                  </div>
                  <button
                    onClick={() => handleNav('gallery')}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-royal-600 hover:text-navy-900 whitespace-nowrap"
                  >
                    View full gallery
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="aif-marquee-wrapper overflow-hidden">
                  <div className="aif-marquee-track gap-5 px-5">
                    {[...data.gallery, ...data.gallery].map((item, idx) => (
                      <div
                        key={`${item.id}-${idx}`}
                        className="w-[300px] sm:w-[340px] shrink-0 bg-surface border border-hairline rounded-2xl overflow-hidden shadow-sm"
                      >
                        <div className="aspect-[16/10] bg-surface-muted overflow-hidden">
                          <SmartImage
                            src={item.imageUrl}
                            alt={item.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="p-4">
                          <p className="text-[11px] font-medium text-royal-600">
                            {item.category}
                            {item.eventDate ? ` · ${formatDate(item.eventDate)}` : ''}
                          </p>
                          <h3 className="mt-1 font-display text-sm font-semibold text-navy-900 truncate">
                            {item.title}
                          </h3>
                          {item.caption && (
                            <p className="mt-1 text-xs text-ink-secondary line-clamp-2">
                              {item.caption}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {/* Mentors, Partners & Events */}
            <section className="bg-surface border-y border-hairline py-12 lg:py-14">
              <div className="max-w-7xl mx-auto px-5 sm:px-8 grid lg:grid-cols-12 gap-10">
                <div className="lg:col-span-6">
                  <div className="flex items-end justify-between mb-6">
                    <div>
                      <p className="text-sm font-medium text-royal-600 mb-1">Advisory Network</p>
                      <h2 className="font-display text-2xl font-bold text-navy-900">
                        Mentors & Industry Partners
                      </h2>
                    </div>
                    <div className="flex items-center gap-4 text-sm font-medium text-royal-600">
                      <button onClick={() => handleNav('mentors')} className="hover:text-navy-900">
                        Mentors
                      </button>
                      <button onClick={() => handleNav('partners')} className="hover:text-navy-900">
                        Partners
                      </button>
                    </div>
                  </div>
                  <div className="divide-y divide-hairline border-y border-hairline">
                    {data.mentors.slice(0, 4).map((m) => (
                      <div key={m.id} className="py-4">
                        <p className="text-sm font-semibold text-navy-900">{m.name}</p>
                        <p className="text-xs text-ink-secondary mt-0.5">
                          {m.designation} · {m.organization}
                        </p>
                        <p className="text-xs text-ink-muted mt-1">{m.expertise}</p>
                      </div>
                    ))}
                  </div>
                  <div className="mt-6 grid sm:grid-cols-2 gap-4">
                    {data.partners.slice(0, 4).map((p) => (
                      <div key={p.id} className="p-4 bg-canvas border border-hairline rounded-xl">
                        <p className="text-sm font-semibold text-navy-900">{p.organizationName}</p>
                        <p className="text-xs text-ink-muted mt-0.5">{p.sector}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <div className="flex items-end justify-between mb-6">
                    <div>
                      <p className="text-sm font-medium text-royal-600 mb-1">Calendar</p>
                      <h2 className="font-display text-2xl font-bold text-navy-900">
                        Upcoming Events
                      </h2>
                    </div>
                    <button
                      onClick={() => handleNav('programs')}
                      className="text-sm font-medium text-royal-600 hover:text-navy-900"
                    >
                      All Programs
                    </button>
                  </div>
                  <div className="aspect-[16/9] rounded-2xl overflow-hidden border border-hairline mb-6 bg-surface-muted">
                    <SmartImage
                      src={PITCH_IMG}
                      alt="AIF Demo Day and Entrepreneurship Seminars"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="space-y-4">
                    {data.events.slice(0, 3).map((ev) => (
                      <div
                        key={ev.id}
                        className="p-4 bg-canvas border border-hairline rounded-xl flex items-start justify-between gap-4"
                      >
                        <div>
                          <p className="text-xs text-ink-muted">
                            {ev.category} · {formatDate(ev.eventDate)} · {ev.eventTime}
                          </p>
                          <h3 className="mt-1 text-sm font-semibold text-navy-900">{ev.title}</h3>
                          <p className="text-xs text-ink-secondary mt-1">{ev.venue}</p>
                        </div>
                        <button
                          onClick={currentUser ? onOpenPortal : onSignIn}
                          className="text-xs font-semibold text-royal-600 hover:text-navy-900 whitespace-nowrap shrink-0 mt-1"
                        >
                          Register
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* Closing CTA Strip */}
            <section className="max-w-7xl mx-auto px-5 sm:px-8 py-10 lg:py-12">
              <div className="bg-navy-900 text-white rounded-2xl border-t-4 border-gold-400 p-7 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-md">
                <div className="max-w-2xl">
                  <p className="inline-block text-xs font-bold text-agni-red-600 bg-surface px-2.5 py-0.5 rounded mb-2.5">
                    Get Started
                  </p>
                  <h2 className="font-display text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight headline-balance">
                    Single portal for mentoring, events, lab bookings, and visitor QR passes.
                  </h2>
                  <p className="mt-2 text-sm text-white/90 leading-relaxed">
                    Select your membership category to create an account and access role-specific dashboards.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3 shrink-0">
                  <button
                    onClick={() => onOpenRegister()}
                    className="px-5 py-2.5 text-sm font-bold text-navy-950 bg-gold-400 hover:bg-gold-500 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Create Account
                  </button>
                  <button
                    onClick={currentUser ? onOpenPortal : onSignIn}
                    className="px-5 py-2.5 text-sm font-semibold text-white border border-white/40 hover:bg-white/10 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {currentUser ? 'Open Portal' : 'Member Login'}
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}

        {activePage === 'about' && (
          <section className="relative overflow-hidden bg-gradient-to-b from-royal-50/70 via-canvas to-surface py-14 lg:py-16">
            <FloatingInnovationBg tone="light" />
            <div className="relative max-w-7xl mx-auto px-5 sm:px-8">
              <ScrollReveal>
                <p className="inline-block text-xs font-bold uppercase tracking-wider text-agni-red-600 bg-surface border border-agni-red-100 px-3 py-1 rounded-full mb-3">
                  About AIF
                </p>
                <h1 className="font-display text-3xl sm:text-4xl font-bold text-navy-900 tracking-tight headline-balance max-w-3xl">
                  Institutional foundation for applied innovation and venture creation
                </h1>
                <p className="mt-4 text-base text-ink-secondary max-w-3xl leading-relaxed">
                  Associated with Agni College of Technology, Chennai, the Agni Incubation Foundation (AIF) provides structured mentorship, prototyping infrastructure, intellectual property guidance, and transparent governance for engineering-led startups.
                </p>
              </ScrollReveal>

              <div className="mt-10 grid md:grid-cols-2 gap-7">
                <ScrollReveal variant="scale" delayMs={60}>
                  <div className="h-full relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy-900 to-navy-950 text-white p-8 shadow-lg border-t-4 border-gold-400 hover:-translate-y-1 transition-transform duration-300">
                    <div className="w-12 h-12 rounded-2xl bg-gold-400/20 text-gold-400 flex items-center justify-center mb-4">
                      <Compass className="w-6 h-6" />
                    </div>
                    <h2 className="font-display text-2xl font-bold text-white">
                      {visionCms?.title || 'Our Vision'}
                    </h2>
                    <p className="mt-3 text-sm sm:text-[15px] text-white/90 leading-relaxed">
                      {visionCms?.body ||
                        'Empowering innovators to build inclusive, socially responsible, and sustainable technology ventures solving real-world challenges.'}
                    </p>
                  </div>
                </ScrollReveal>

                <ScrollReveal variant="scale" delayMs={140}>
                  <div className="h-full relative overflow-hidden rounded-3xl bg-gradient-to-br from-surface via-royal-50/60 to-gold-100/40 p-8 shadow-md border border-hairline border-t-4 border-t-royal-600 hover:-translate-y-1 transition-transform duration-300">
                    <div className="w-12 h-12 rounded-2xl bg-royal-100 text-royal-600 flex items-center justify-center mb-4">
                      <Target className="w-6 h-6" />
                    </div>
                    <h2 className="font-display text-2xl font-bold text-navy-900">
                      {missionCms?.title || 'Our Mission'}
                    </h2>
                    <p className="mt-3 text-sm sm:text-[15px] text-ink-secondary leading-relaxed">
                      {missionCms?.body ||
                        'Transforming promising ideas into viable products and scalable companies through lab access, mentoring, IP support, and industry collaboration.'}
                    </p>
                  </div>
                </ScrollReveal>
              </div>

              <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {[
                  { step: '01', name: 'Ideation & Screening', desc: 'Open calls for student, faculty, and external innovator proposals with initial committee review.' },
                  { step: '02', name: 'Pre-Incubation & IP', desc: 'Problem validation, prototyping inside IDEA Lab, and formal intellectual property declarations.' },
                  { step: '03', name: 'MVP & Validation', desc: 'Mentor pairing, quarterly progress milestones, pilot testing, and funding applications.' },
                  { step: '04', name: 'Commercialization & Exit', desc: 'Customer revenue scaling, investor pitch days, statutory filings, and alumni graduation.' },
                ].map((stage, idx) => (
                  <ScrollReveal key={stage.step} delayMs={idx * 70}>
                    <div className="h-full bg-surface border border-hairline hover:border-royal-500/50 rounded-2xl p-6 shadow-xs hover:shadow-md hover:-translate-y-1 transition-all duration-300">
                      <p className="font-mono text-xs font-bold text-agni-red-600 tabular-nums">{stage.step}</p>
                      <h3 className="mt-2 font-display text-base font-bold text-navy-900">{stage.name}</h3>
                      <p className="mt-2 text-sm text-ink-secondary leading-relaxed">{stage.desc}</p>
                    </div>
                  </ScrollReveal>
                ))}
              </div>
            </div>
          </section>
        )}

        {activePage === 'facilities' && (
          <section className="max-w-7xl mx-auto px-5 sm:px-8 py-14">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
              <div>
                <p className="text-sm font-medium text-royal-600 mb-2">Facilities & Infrastructure</p>
                <h1 className="font-display text-3xl sm:text-4xl font-bold text-navy-900 tracking-tight">
                  Labs, co-working spaces, and fabrication equipment
                </h1>
              </div>
              <button
                onClick={currentUser ? onOpenPortal : onSignIn}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-navy-900 hover:bg-royal-600 rounded-lg whitespace-nowrap self-start md:self-auto"
              >
                Book a Facility
              </button>
            </div>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {data.facilities.map((fac) => (
                <div key={fac.id} className="bg-surface border border-hairline rounded-2xl overflow-hidden flex flex-col">
                  <div className="aspect-[4/3] w-full bg-surface-muted overflow-hidden">
                    <SmartImage src={fac.imageUrl || IDEA_LAB_IMG} alt={fac.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="p-6 flex-1 flex flex-col">
                    <p className="text-xs text-ink-muted">{fac.category} · {fac.location}</p>
                    <h2 className="mt-1.5 font-display text-lg font-semibold text-navy-900">{fac.name}</h2>
                    <p className="mt-2 text-sm text-ink-secondary leading-relaxed flex-1">{fac.description}</p>
                    <div className="mt-4 pt-3 border-t border-hairline flex items-center justify-between text-xs text-ink-muted">
                      <span className="tabular-nums">Capacity: {fac.capacity} seats</span>
                      <span className="tabular-nums font-medium text-navy-900">
                        {Number(fac.hourlyRate) === 0 ? 'Complimentary for Members' : `₹${fac.hourlyRate}/hr`}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {activePage === 'programs' && (
          <section className="max-w-7xl mx-auto px-5 sm:px-8 py-14">
            <p className="text-sm font-medium text-royal-600 mb-2">Programs & Events</p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-navy-900 tracking-tight">
              Structured pathways from idea validation to venture growth
            </h1>
            <div className="mt-10 grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {PROGRAMS_LIST.map((prog) => (
                <div key={prog.index} className="bg-surface border border-hairline rounded-2xl p-6">
                  <p className="font-mono text-xs text-royal-600 tabular-nums">{prog.index} · {prog.duration}</p>
                  <h2 className="mt-2 font-display text-lg font-semibold text-navy-900">{prog.title}</h2>
                  <p className="mt-2 text-sm text-ink-secondary leading-relaxed">{prog.description}</p>
                </div>
              ))}
            </div>

            <h2 className="mt-14 mb-6 font-display text-2xl font-bold text-navy-900">Upcoming Events</h2>
            <div className="grid md:grid-cols-3 gap-6">
              {data.events.map((ev) => (
                <div key={ev.id} className="bg-surface border border-hairline rounded-2xl overflow-hidden flex flex-col">
                  <div className="aspect-[16/10] bg-surface-muted overflow-hidden">
                    <SmartImage src={ev.imageUrl || PITCH_IMG} alt={ev.title} className="w-full h-full object-cover" />
                  </div>
                  <div className="p-5 flex-1 flex flex-col">
                    <p className="text-xs text-ink-muted">{ev.category} · {formatDate(ev.eventDate)} · {ev.eventTime}</p>
                    <h3 className="mt-1.5 font-display text-base font-semibold text-navy-900">{ev.title}</h3>
                    <p className="mt-2 text-sm text-ink-secondary leading-relaxed flex-1">{ev.description}</p>
                    <div className="mt-4 pt-3 border-t border-hairline flex items-center justify-between">
                      <span className="text-xs text-ink-muted">{ev.venue}</span>
                      <button
                        onClick={currentUser ? onOpenPortal : onSignIn}
                        className="text-xs font-semibold text-royal-600 hover:text-navy-900"
                      >
                        Register
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {activePage === 'startups' && (
          <section className="max-w-7xl mx-auto px-5 sm:px-8 py-14">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
              <div>
                <p className="text-sm font-medium text-royal-600 mb-2">Startup Directory</p>
                <h1 className="font-display text-3xl sm:text-4xl font-bold text-navy-900 tracking-tight">
                  Approved & Incubated Startups
                </h1>
              </div>
              <button
                onClick={onOpenStartupApply}
                className="px-5 py-2.5 text-sm font-semibold text-navy-950 bg-gold-400 hover:bg-gold-500 rounded-lg whitespace-nowrap self-start md:self-auto"
              >
                Apply for Incubation
              </button>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div className="flex flex-wrap items-center gap-2">
                {(['all', 'current', 'graduated'] as const).map((cohort) => (
                  <button
                    key={cohort}
                    onClick={() => setStartupCohortFilter(cohort)}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-full border transition-colors cursor-pointer ${
                      startupCohortFilter === cohort
                        ? 'bg-navy-900 text-white border-navy-900'
                        : 'bg-surface text-ink-secondary border-hairline hover:border-royal-500'
                    }`}
                  >
                    {cohort === 'all' ? 'All Cohorts' : cohort === 'current' ? 'Current Startups' : 'Graduated'}
                  </button>
                ))}
              </div>
              <input
                type="search"
                value={startupQuery}
                onChange={(e) => setStartupQuery(e.target.value)}
                placeholder="Search startups..."
                className="px-3.5 py-2 text-sm bg-surface border border-hairline rounded-xl w-full sm:w-64"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-surface-muted rounded-xl border border-hairline mb-8 w-fit max-w-full">
              {domains.map((domain) => (
                <button
                  key={domain}
                  onClick={() => setStartupDomainFilter(domain)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    startupDomainFilter === domain
                      ? 'bg-surface text-navy-900 shadow-sm'
                      : 'text-ink-secondary hover:text-navy-900'
                  }`}
                >
                  {domain}
                </button>
              ))}
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              {filteredStartups.map((st) => {
                const safeWebsite = normalizeSafeUrl(st.website);
                const safeLinkedin = normalizeSafeUrl(st.linkedinUrl);
                const safeFounderLi = normalizeSafeUrl(st.founderLinkedinUrl);
                const safeFounderWeb = normalizeSafeUrl(st.founderWebsiteUrl);
                return (
                  <div key={st.id} className="bg-surface border border-hairline hover:border-royal-500/50 rounded-2xl p-6 shadow-xs hover:shadow-md transition-all">
                    <div className="flex items-start gap-4">
                      <div className="w-14 h-14 rounded-2xl bg-royal-50 border border-hairline flex items-center justify-center overflow-hidden shrink-0">
                        {st.logoUrl ? (
                          <SmartImage src={st.logoUrl} alt={`${st.name} logo`} className="w-full h-full object-contain p-1" />
                        ) : (
                          <span className="font-display text-lg font-bold text-royal-600">
                            {st.name.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                          <span className="font-semibold text-royal-600">{st.domain}</span>
                          <span>·</span>
                          <span>{isGraduatedStartup(st) ? 'Graduated' : 'Current'}</span>
                          {st.incubationYear ? <span>· {st.incubationYear}</span> : null}
                        </div>
                        <h2 className="mt-1 font-display text-xl font-bold text-navy-900">{st.name}</h2>
                        {st.founderNames && (
                          <p className="text-xs text-ink-secondary mt-0.5">Founders: {st.founderNames}</p>
                        )}
                      </div>
                    </div>
                    <p className="mt-3 text-sm text-ink-secondary leading-relaxed">{st.description}</p>
                    {st.productDetails && (
                      <p className="mt-3 text-sm text-ink">
                        <span className="font-medium text-navy-900">Product: </span>
                        {st.productDetails}
                      </p>
                    )}
                    <div className="mt-4 pt-3 border-t border-hairline flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        {safeWebsite && (
                          <a
                            href={safeWebsite}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-royal-50 text-royal-600 hover:bg-royal-600 hover:text-white font-semibold transition-colors"
                          >
                            <Globe className="w-3 h-3" />
                            Website
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                        {safeLinkedin && (
                          <a
                            href={safeLinkedin}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#e8f1fa] text-[#0A66C2] hover:bg-[#0A66C2] hover:text-white font-semibold transition-colors"
                          >
                            <Linkedin className="w-3 h-3" />
                            LinkedIn
                          </a>
                        )}
                        {safeFounderLi && (
                          <a
                            href={safeFounderLi}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-royal-600 hover:underline font-medium"
                          >
                            Founder LinkedIn
                          </a>
                        )}
                        {safeFounderWeb && (
                          <a
                            href={safeFounderWeb}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-royal-600 hover:underline font-medium"
                          >
                            Portfolio
                          </a>
                        )}
                      </div>
                      <span className="text-ink-muted">Team of {st.teamSize}</span>
                    </div>
                  </div>
                );
              })}
              {filteredStartups.length === 0 && (
                <p className="text-sm text-ink-muted col-span-2 py-12 text-center bg-surface border border-hairline rounded-2xl">
                  No startups match your current filter.
                </p>
              )}
            </div>
          </section>
        )}

        {activePage === 'gallery' && (
          <section className="max-w-7xl mx-auto px-5 sm:px-8 py-14">
            <p className="text-sm font-medium text-royal-600 mb-2">Photo Gallery</p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-navy-900 tracking-tight mb-3">
              Events, Prototyping Labs & Demo Days
            </h1>
            <p className="text-sm text-ink-secondary max-w-2xl mb-10">
              Highlights from hackathons, industry workshops, startup pitch days, and campus innovation labs managed by Agni Incubation Foundation.
            </p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {(data.gallery || []).map((item) => (
                <div
                  key={item.id}
                  className="bg-surface border border-hairline rounded-2xl overflow-hidden flex flex-col hover:shadow-md transition-shadow"
                >
                  <div className="aspect-[16/10] bg-surface-muted overflow-hidden">
                    <SmartImage src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
                  </div>
                  <div className="p-5 flex-1 flex flex-col">
                    <p className="text-xs font-medium text-royal-600">
                      {item.category}
                      {item.eventDate ? ` · ${formatDate(item.eventDate)}` : ''}
                    </p>
                    <h2 className="mt-1.5 font-display text-base font-semibold text-navy-900">{item.title}</h2>
                    {item.caption && (
                      <p className="mt-2 text-sm text-ink-secondary leading-relaxed flex-1">{item.caption}</p>
                    )}
                  </div>
                </div>
              ))}
              {(!data.gallery || data.gallery.length === 0) && (
                <p className="text-sm text-ink-muted col-span-3 py-12 text-center bg-surface border border-hairline rounded-2xl">
                  Gallery photos will appear here once published by AIF Administration.
                </p>
              )}
            </div>
          </section>
        )}

        {activePage === 'mentors' && (
          <section className="max-w-7xl mx-auto px-5 sm:px-8 py-14">
            <p className="text-sm font-medium text-royal-600 mb-2">Mentors</p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-navy-900 tracking-tight mb-10">
              Domain experts, operators, and institutional advisors
            </h1>
            <div className="grid md:grid-cols-2 gap-6">
              {data.mentors.map((m) => (
                <div key={m.id} className="bg-surface border border-hairline rounded-2xl p-6">
                  <p className="text-xs text-ink-muted">
                    {m.experienceYears} years experience · {m.organization}
                  </p>
                  <h2 className="mt-1.5 font-display text-lg font-semibold text-navy-900">{m.name}</h2>
                  <p className="text-sm font-medium text-royal-600 mt-0.5">{m.designation}</p>
                  <p className="mt-3 text-sm text-ink-secondary leading-relaxed">{m.bio}</p>
                  <div className="mt-4 pt-3 border-t border-hairline text-xs text-ink-muted space-y-1">
                    <p><strong className="text-ink">Expertise:</strong> {m.expertise}</p>
                    <p><strong className="text-ink">Availability:</strong> {m.availability}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {activePage === 'partners' && (
          <section className="max-w-7xl mx-auto px-5 sm:px-8 py-14">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
              <div>
                <p className="text-sm font-medium text-royal-600 mb-2">Industry Partners</p>
                <h1 className="font-display text-3xl sm:text-4xl font-bold text-navy-900 tracking-tight">
                  Organizations collaborating with AIF
                </h1>
              </div>
              <button
                onClick={() => onOpenRegister('industry_partner')}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-navy-900 hover:bg-royal-600 rounded-lg whitespace-nowrap self-start md:self-auto"
              >
                Partner With Us
              </button>
            </div>
            <div className="grid md:grid-cols-2 gap-6">
              {data.partners.map((p) => (
                <div key={p.id} className="bg-surface border border-hairline rounded-2xl p-6">
                  <p className="text-xs text-ink-muted">{p.sector} · {p.partnershipType}</p>
                  <h2 className="mt-1.5 font-display text-lg font-semibold text-navy-900">
                    {p.organizationName}
                  </h2>
                  <p className="mt-2.5 text-sm text-ink-secondary leading-relaxed">{p.description}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {activePage === 'contact' && (
          <section className="max-w-7xl mx-auto px-5 sm:px-8 py-14">
            <div className="grid lg:grid-cols-12 gap-10">
              <div className="lg:col-span-5">
                <p className="text-sm font-medium text-royal-600 mb-2">Contact Us</p>
                <h1 className="font-display text-3xl font-bold text-navy-900 tracking-tight">
                  Connect with Agni Incubation Foundation
                </h1>
                <p className="mt-3 text-sm text-ink-secondary leading-relaxed">
                  Reach our incubation management office for admissions, campus tours, lab bookings, corporate partnerships, or evaluation inquiries.
                </p>
                <div className="mt-8 space-y-5 text-sm">
                  <div className="flex items-start gap-3">
                    <MapPin className="w-4 h-4 text-royal-600 shrink-0 mt-1" />
                    <div>
                      <p className="font-semibold text-navy-900">Campus Address</p>
                      <p className="text-ink-secondary mt-0.5">
                        Agni College of Technology, Old Mahabalipuram Road (OMR), Thalambur, Chennai, Tamil Nadu 600130
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Mail className="w-4 h-4 text-royal-600 shrink-0 mt-1" />
                    <div>
                      <p className="font-semibold text-navy-900">Email</p>
                      <p className="text-ink-secondary mt-0.5">aif@act.edu.in</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Phone className="w-4 h-4 text-royal-600 shrink-0 mt-1" />
                    <div>
                      <p className="font-semibold text-navy-900">Office Telephone</p>
                      <p className="text-ink-secondary mt-0.5 tabular-nums">044 4997 2901 · +91 94450 24081</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7">
                <form
                  onSubmit={handleContactSubmit}
                  className="bg-surface border border-hairline rounded-2xl p-6 sm:p-8 space-y-4"
                >
                  <h2 className="font-display text-lg font-semibold text-navy-900 mb-2">
                    Send an Inquiry
                  </h2>
                  {contactSent && (
                    <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
                      Thank you. Your message has been recorded and our team will respond shortly.
                    </div>
                  )}
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-ink-secondary mb-1.5">Full Name *</label>
                      <input required type="text" value={contactForm.name} onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg bg-surface" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-ink-secondary mb-1.5">Email Address *</label>
                      <input required type="email" value={contactForm.email} onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg bg-surface" />
                    </div>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-ink-secondary mb-1.5">Phone Number</label>
                      <input type="tel" value={contactForm.phone} onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg bg-surface" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-ink-secondary mb-1.5">Subject *</label>
                      <input required type="text" value={contactForm.subject} onChange={(e) => setContactForm({ ...contactForm, subject: e.target.value })} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg bg-surface" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink-secondary mb-1.5">Message *</label>
                    <textarea required rows={5} value={contactForm.message} onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg bg-surface" />
                  </div>
                  <button type="submit" disabled={submittingContact} className="px-6 py-2.5 text-sm font-semibold text-white bg-navy-900 hover:bg-royal-600 rounded-lg transition-colors disabled:opacity-60 cursor-pointer">
                    {submittingContact ? 'Sending...' : 'Submit Inquiry'}
                  </button>
                </form>
              </div>
            </div>
          </section>
        )}
      </main>

      <footer className="bg-navy-900 text-white border-t-4 border-gold-400">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-9 sm:py-10 grid sm:grid-cols-2 lg:grid-cols-4 gap-8 text-sm">
          <div>
            <p className="font-display font-bold text-gold-400 text-base">Agni Incubation Foundation</p>
            <p className="mt-2 text-xs text-white/90 leading-relaxed">
              OMR, Thalambur, Chennai 600130 · aif@act.edu.in
            </p>
          </div>
          <div>
            <p className="font-semibold text-gold-400 text-xs mb-3">Ecosystem</p>
            <ul className="space-y-2 text-xs text-white/90">
              <li><button onClick={() => handleNav('about')} className="hover:text-gold-400 cursor-pointer">About AIF</button></li>
              <li><button onClick={() => handleNav('facilities')} className="hover:text-gold-400 cursor-pointer">Facilities &amp; Labs</button></li>
              <li><button onClick={() => handleNav('programs')} className="hover:text-gold-400 cursor-pointer">Programs &amp; Events</button></li>
              <li><button onClick={() => handleNav('startups')} className="hover:text-gold-400 cursor-pointer">Incubated Startups</button></li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-gold-400 text-xs mb-3">Network</p>
            <ul className="space-y-2 text-xs text-white/90">
              <li><button onClick={() => handleNav('mentors')} className="hover:text-gold-400 cursor-pointer">Mentors</button></li>
              <li><button onClick={() => handleNav('partners')} className="hover:text-gold-400 cursor-pointer">Industry Partners</button></li>
              <li><button onClick={() => onOpenRegister()} className="hover:text-gold-400 cursor-pointer">Register</button></li>
              <li><button onClick={onOpenStartupApply} className="hover:text-gold-400 cursor-pointer">Apply for Incubation</button></li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-gold-400 text-xs mb-3">Platform</p>
            <ul className="space-y-2 text-xs text-white/90">
              <li><button onClick={currentUser ? onOpenPortal : onSignIn} className="hover:text-gold-400 cursor-pointer">Common Login / User Portal</button></li>
              <li><button onClick={onOpenAdminLogin} className="text-gold-400 hover:text-white font-semibold cursor-pointer">Admin Portal Login</button></li>
              <li><button onClick={() => onOpenRegister('visitor')} className="hover:text-gold-400 cursor-pointer">Visitor Pre-Registration</button></li>
              <li><button onClick={() => handleNav('contact')} className="hover:text-gold-400 cursor-pointer">Contact Office</button></li>
            </ul>
          </div>
        </div>
        <div className="bg-navy-950 border-t border-white/15 py-4 px-5 sm:px-8 text-center text-xs text-white/85">
          © {new Date().getFullYear()} Agni Incubation Foundation · Agni College of Technology
        </div>
      </footer>

      {/* iOS-Inspired Frosted Floating Mobile Bottom Navigation Dock */}
      <nav
        aria-label="Mobile quick navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 px-3 pb-2 pt-1 pointer-events-none"
      >
        <div className="pointer-events-auto aif-glass-dock border border-hairline/90 shadow-xl rounded-2xl px-1.5 py-1.5 flex items-center justify-around">
          {mobileDockItems.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleNav(item.key)}
                className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-royal-600 text-white shadow-xs'
                    : 'text-ink-secondary hover:text-royal-600'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
