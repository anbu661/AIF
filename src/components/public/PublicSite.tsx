import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Brain,
  Cog,
  Handshake,
  HeartPulse,
  Lightbulb,
  Mail,
  MapPin,
  Menu,
  Phone,
  Rocket,
  Sprout,
  Trophy,
  X,
} from 'lucide-react';
import type { PublicBootstrapData, UserProfile } from '../../lib/types.ts';
import { STAGE_LABELS } from '../../lib/types.ts';
import { formatDate } from '../../lib/utils.ts';
import { AIF_LOGO_PATH } from '../ui/LoadingScreen.tsx';
import { SmartImage } from '../ui/SmartImage.tsx';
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
  currentUser: UserProfile | null;
  activePage: PublicPageKey;
  onNavigate: (page: PublicPageKey) => void;
  onOpenRegister: (category?: string) => void;
  onOpenStartupApply: () => void;
  onOpenPortal: () => void;
  onSignIn: () => void;
  onOpenAdminLogin: () => void;
}

const HERO_IMG = '/src/assets/images/hero_aif_innovation_1798017279528.jpg';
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

  const domains = ['All', ...Array.from(new Set(data.startups.map((s) => s.domain)))];
  const filteredStartups = data.startups.filter((s) => {
    const matchesDomain = startupDomainFilter === 'All' || s.domain === startupDomainFilter;
    const q = startupQuery.trim().toLowerCase();
    const matchesQ =
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.description.toLowerCase().includes(q) ||
      s.domain.toLowerCase().includes(q);
    return matchesDomain && matchesQ;
  });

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

  const navItems: { key: PublicPageKey; label: string }[] = [
    { key: 'about', label: 'About' },
    { key: 'facilities', label: 'Facilities' },
    { key: 'programs', label: 'Programs' },
    { key: 'startups', label: 'Startups' },
    { key: 'gallery', label: 'Gallery' },
    { key: 'contact', label: 'Contact' },
  ];

  const handleNav = (key: PublicPageKey) => {
    onNavigate(key);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      {/* ACT-style Institutional Top Bar — Blue + Yellow + Red highlight */}
      <div className="bg-navy-900 text-white border-b-2 border-gold-400">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
            <span className="font-semibold text-gold-400">
              Agni College of Technology (Autonomous)
            </span>
            <span className="hidden sm:inline text-white/60">|</span>
            <span className="text-white/95">
              A Section 8 Company under Companies Act, 2013
            </span>
          </div>
          <span className="px-2 py-0.5 rounded bg-surface text-agni-red-600 font-bold tracking-tight whitespace-nowrap">
            ★ Admissions &amp; Incubation Open 2026–27
          </span>
        </div>
      </div>

      {/* Clean 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-surface/95 backdrop-blur border-b border-hairline shadow-sm">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <button
            onClick={() => handleNav('home')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer"
          >
            <img
              src={AIF_LOGO_PATH}
              alt="Agni Incubation Foundation"
              referrerPolicy="no-referrer"
              className="w-9 h-9 object-contain"
            />
            <div className="leading-tight">
              <span className="font-display text-base sm:text-lg font-bold tracking-tight text-navy-900 block whitespace-nowrap shrink-0">
                Agni Incubation Foundation
              </span>
              <span className="hidden sm:block text-[10px] font-bold text-agni-red-600 tracking-wide">
                Agni College of Technology · Chennai
              </span>
            </div>
          </button>

          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-ink-secondary">
            {navItems.map((item) => (
              <button
                key={item.key}
                onClick={() => handleNav(item.key)}
                className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 border-b-2 ${
                  activePage === item.key
                    ? 'text-navy-900 border-gold-500 font-semibold'
                    : 'border-transparent hover:text-navy-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="hidden lg:flex items-center gap-2.5 shrink-0">
            <button
              onClick={currentUser ? onOpenPortal : onSignIn}
              className="px-3.5 py-2 text-sm font-semibold text-navy-900 border border-hairline-strong hover:bg-surface-muted rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {currentUser ? 'Open Portal' : 'Login'}
            </button>
            {!currentUser && (
              <button
                onClick={() => onOpenRegister()}
                className="px-4 py-2 text-sm font-semibold text-white bg-navy-900 hover:bg-royal-600 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Register
              </button>
            )}
          </div>

          <button
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="lg:hidden p-2 text-navy-900 rounded-lg hover:bg-surface-muted"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden bg-surface border-t border-hairline px-5 py-4 space-y-2">
            {navItems.map((item) => (
              <button
                key={item.key}
                onClick={() => handleNav(item.key)}
                className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                  activePage === item.key
                    ? 'bg-royal-50 text-royal-600 font-semibold'
                    : 'text-ink-secondary hover:bg-surface-muted'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button onClick={() => handleNav('mentors')} className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-ink-secondary">
              Mentors
            </button>
            <button onClick={() => handleNav('partners')} className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-ink-secondary">
              Industry Partners
            </button>
            <div className="pt-2 border-t border-hairline flex gap-2">
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  onSignIn();
                }}
                className="flex-1 px-4 py-2.5 text-sm font-medium text-navy-900 border border-hairline-strong rounded-lg"
              >
                Login
              </button>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (currentUser) onOpenPortal();
                  else onOpenRegister();
                }}
                className="flex-1 px-4 py-2.5 text-sm font-semibold text-white bg-navy-900 rounded-lg"
              >
                {currentUser ? 'Portal' : 'Register'}
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {activePage === 'home' && (
          <div>
            {/* Full-Bleed Architectural Agni-Blue Hero (No Black Backgrounds) */}
            <section className="relative bg-navy-900 overflow-hidden">
              <div className="absolute inset-0">
                <SmartImage
                  src={HERO_IMG}
                  alt="Agni Incubation Foundation Campus"
                  className="w-full h-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#164473]/95 via-[#1E5086]/85 to-[#1E5086]/45" />
              </div>

              <div className="relative max-w-7xl mx-auto px-5 sm:px-8 pt-16 pb-28 sm:pt-24 sm:pb-32">
                <div className="max-w-2xl">
                  <p className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-agni-red-600 bg-surface/95 px-3 py-1 rounded-full shadow-sm mb-4">
                    <span>●</span>
                    <span>{heroCms?.subtitle || 'Agni College of Technology · Chennai'}</span>
                  </p>
                  <h1 className="font-display text-4xl sm:text-5xl lg:text-[58px] font-bold tracking-tight leading-[1.06] text-white headline-balance">
                    Agni Incubation{' '}
                    <span className="text-gold-400 block sm:inline">Foundation</span>
                  </h1>
                  <p className="mt-4 text-lg sm:text-xl font-semibold text-white tracking-wide">
                    {heroCms?.title || 'Innovate · Incubate · Grow'}
                  </p>
                  <p className="mt-4 text-base text-slate-200 leading-relaxed max-w-xl">
                    {heroCms?.body ||
                      'Connecting students, faculty, startup founders, innovators, mentors, and industry partners to build sustainable, high-impact ventures from campus to market.'}
                  </p>
                  <div className="mt-8 flex flex-wrap items-center gap-3.5">
                    <button
                      onClick={() => onOpenRegister()}
                      className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-navy-950 bg-gold-400 hover:bg-gold-500 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Register Now
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleNav('about')}
                      className="px-6 py-3 text-sm font-medium text-white border border-white/40 hover:bg-white/10 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Know More
                    </button>
                    <button
                      onClick={currentUser ? onOpenPortal : onSignIn}
                      className="px-5 py-3 text-sm font-medium text-gold-400 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {currentUser ? 'Open Dashboard →' : 'Portal Login →'}
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Overlapping White 4-Column Statistics Card */}
            <section className="max-w-7xl mx-auto px-5 sm:px-8 -mt-14 relative z-10">
              <div className="bg-surface border border-hairline rounded-2xl shadow-lg px-6 py-6 sm:px-8 sm:py-7 grid grid-cols-2 lg:grid-cols-4 gap-6 lg:divide-x divide-hairline">
                <div className="flex items-center gap-3.5 lg:pr-4">
                  <div className="w-11 h-11 rounded-xl bg-royal-50 text-royal-600 flex items-center justify-center shrink-0">
                    <Rocket className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-display text-2xl font-bold text-navy-900 tabular-nums">
                      {data.stats.startupsCount}+
                    </p>
                    <p className="text-xs text-ink-secondary">Active Startups</p>
                  </div>
                </div>

                <div className="flex items-center gap-3.5 lg:pl-6 lg:pr-4">
                  <div className="w-11 h-11 rounded-xl bg-gold-100 text-gold-600 flex items-center justify-center shrink-0">
                    <Lightbulb className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-display text-2xl font-bold text-navy-900 tabular-nums">
                      {data.stats.facilitiesCount}
                    </p>
                    <p className="text-xs text-ink-secondary">Labs & Prototyping Spaces</p>
                  </div>
                </div>

                <div className="flex items-center gap-3.5 lg:pl-6 lg:pr-4">
                  <div className="w-11 h-11 rounded-xl bg-royal-50 text-royal-600 flex items-center justify-center shrink-0">
                    <Handshake className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-display text-2xl font-bold text-navy-900 tabular-nums">
                      {data.partners.length}+
                    </p>
                    <p className="text-xs text-ink-secondary">Industry Partners</p>
                  </div>
                </div>

                <div className="flex items-center gap-3.5 lg:pl-6">
                  <div className="w-11 h-11 rounded-xl bg-gold-100 text-gold-600 flex items-center justify-center shrink-0">
                    <Trophy className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-display text-2xl font-bold text-navy-900 tabular-nums">
                      {data.stats.mentorsCount}+
                    </p>
                    <p className="text-xs text-ink-secondary">Active Domain Mentors</p>
                  </div>
                </div>
              </div>
            </section>

            {/* Centered Our Focus Areas with Gold Flanked Dividers */}
            <section className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-20">
              <div className="flex items-center justify-center gap-5 mb-10">
                <div className="hidden sm:block h-0.5 w-24 bg-gradient-to-r from-transparent to-gold-400" />
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-navy-900 text-center">
                  Our <span className="text-agni-red-600">Focus</span> Areas
                </h2>
                <div className="hidden sm:block h-0.5 w-24 bg-gradient-to-l from-transparent to-gold-400" />
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {FOCUS_AREAS.map((area) => {
                  const Icon = area.icon;
                  return (
                    <div
                      key={area.title}
                      className="bg-surface border border-hairline rounded-2xl p-6 text-center flex flex-col items-center hover:border-royal-500/60 hover:shadow-md transition-all"
                    >
                      <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-4 ${area.iconBg}`}>
                        <Icon className="w-6 h-6" />
                      </div>
                      <h3 className="font-display text-base font-semibold text-navy-900 leading-snug">
                        {area.title}
                      </h3>
                      <p className="mt-2 text-xs text-ink-secondary leading-relaxed">
                        {area.description}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Facilities & Infrastructure Showcase */}
            <section className="bg-surface border-y border-hairline py-16 lg:py-20">
              <div className="max-w-7xl mx-auto px-5 sm:px-8">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
                  <div>
                    <p className="text-sm font-medium text-royal-600 mb-1.5">Infrastructure</p>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-navy-900 tracking-tight">
                      Facilities built for rapid engineering validation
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

                <div className="grid md:grid-cols-3 gap-6">
                  {data.facilities.slice(0, 3).map((fac, idx) => (
                    <div
                      key={fac.id}
                      className="bg-canvas border border-hairline rounded-2xl overflow-hidden flex flex-col"
                    >
                      <div className="aspect-[4/3] w-full overflow-hidden bg-surface-muted">
                        <SmartImage
                          src={fac.imageUrl || (idx === 0 ? IDEA_LAB_IMG : idx === 1 ? COWORK_IMG : IOT_IMG)}
                          alt={fac.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-5 flex-1 flex flex-col">
                        <p className="text-xs text-ink-muted">
                          {fac.category} · {fac.location} · Capacity {fac.capacity}
                        </p>
                        <h3 className="mt-1.5 font-display text-base font-semibold text-navy-900">
                          {fac.name}
                        </h3>
                        <p className="mt-2 text-sm text-ink-secondary leading-relaxed line-clamp-3">
                          {fac.description}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Startup Ecosystem Highlights */}
            <section className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-20">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
                <div>
                  <p className="text-sm font-medium text-royal-600 mb-1.5">Featured Startups</p>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-navy-900 tracking-tight">
                    Ventures scaling inside Agni Incubation Foundation
                  </h2>
                </div>
                <div className="flex items-center gap-5">
                  <button
                    onClick={onOpenStartupApply}
                    className="px-4 py-2 text-xs font-semibold text-navy-950 bg-gold-400 hover:bg-gold-500 rounded-lg whitespace-nowrap"
                  >
                    Apply for Incubation
                  </button>
                  <button
                    onClick={() => handleNav('startups')}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-royal-600 hover:text-navy-900 whitespace-nowrap"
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
              <section className="py-16 lg:py-20 bg-canvas border-t border-hairline overflow-hidden">
                <div className="max-w-7xl mx-auto px-5 sm:px-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
                  <div>
                    <p className="text-sm font-medium text-royal-600 mb-1.5">Campus & Activities</p>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-navy-900 tracking-tight">
                      Events, Labs & Incubation Moments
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
            <section className="bg-surface border-y border-hairline py-16 lg:py-20">
              <div className="max-w-7xl mx-auto px-5 sm:px-8 grid lg:grid-cols-12 gap-12">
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
            <section className="max-w-7xl mx-auto px-5 sm:px-8 py-16">
              <div className="bg-navy-900 text-white rounded-2xl border-t-4 border-gold-400 p-8 sm:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-8 shadow-md">
                <div className="max-w-2xl">
                  <p className="inline-block text-xs font-bold text-agni-red-600 bg-surface px-2.5 py-0.5 rounded mb-3">
                    Join the Ecosystem
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight headline-balance">
                    One central identity across incubation, mentoring, events, and campus QR access.
                  </h2>
                  <p className="mt-3 text-sm sm:text-base text-white/90 leading-relaxed">
                    Choose your registration category or submit a five-step startup incubation application directly online.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3 shrink-0">
                  <button
                    onClick={() => onOpenRegister()}
                    className="px-6 py-3 text-sm font-bold text-navy-950 bg-gold-400 hover:bg-gold-500 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Register With AIF
                  </button>
                  <button
                    onClick={currentUser ? onOpenPortal : onSignIn}
                    className="px-5 py-3 text-sm font-semibold text-white border border-white/40 hover:bg-white/10 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {currentUser ? 'Open Portal' : 'Member Login'}
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}

        {activePage === 'about' && (
          <section className="max-w-7xl mx-auto px-5 sm:px-8 py-14">
            <p className="text-sm font-bold text-agni-red-600 mb-2">About AIF</p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-navy-900 tracking-tight headline-balance max-w-3xl">
              Institutional foundation for applied innovation and venture creation
            </h1>
            <p className="mt-4 text-base text-ink-secondary max-w-3xl leading-relaxed">
              Associated with Agni College of Technology, Chennai, the Agni Incubation Foundation (AIF) provides structured mentorship, prototyping infrastructure, intellectual property guidance, and transparent governance for engineering-led startups.
            </p>
            <div className="mt-12 grid md:grid-cols-2 gap-8">
              <div className="bg-surface border border-hairline rounded-2xl p-7">
                <h2 className="font-display text-xl font-semibold text-navy-900">
                  {visionCms?.title || 'Our Vision'}
                </h2>
                <p className="mt-3 text-sm text-ink-secondary leading-relaxed">{visionCms?.body}</p>
              </div>
              <div className="bg-surface border border-hairline rounded-2xl p-7">
                <h2 className="font-display text-xl font-semibold text-navy-900">
                  {missionCms?.title || 'Our Mission'}
                </h2>
                <p className="mt-3 text-sm text-ink-secondary leading-relaxed">{missionCms?.body}</p>
              </div>
            </div>
            <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                { step: '01', name: 'Ideation & Screening', desc: 'Open calls for student, faculty, and external innovator proposals with initial committee review.' },
                { step: '02', name: 'Pre-Incubation & IP', desc: 'Problem validation, prototyping inside IDEA Lab, and formal intellectual property declarations.' },
                { step: '03', name: 'MVP & Validation', desc: 'Mentor pairing, quarterly progress milestones, pilot testing, and funding applications.' },
                { step: '04', name: 'Commercialization & Exit', desc: 'Customer revenue scaling, investor pitch days, statutory filings, and alumni graduation.' },
              ].map((stage) => (
                <div key={stage.step} className="bg-surface border border-hairline rounded-2xl p-6">
                  <p className="font-mono text-xs font-medium text-royal-600 tabular-nums">{stage.step}</p>
                  <h3 className="mt-2 font-display text-base font-semibold text-navy-900">{stage.name}</h3>
                  <p className="mt-2 text-sm text-ink-secondary leading-relaxed">{stage.desc}</p>
                </div>
              ))}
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

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
              <div className="flex flex-wrap items-center gap-1 p-1 bg-surface-muted rounded-lg border border-hairline">
                {domains.map((domain) => (
                  <button
                    key={domain}
                    onClick={() => setStartupDomainFilter(domain)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      startupDomainFilter === domain
                        ? 'bg-surface text-navy-900 shadow-sm'
                        : 'text-ink-secondary hover:text-navy-900'
                    }`}
                  >
                    {domain}
                  </button>
                ))}
              </div>
              <input
                type="search"
                value={startupQuery}
                onChange={(e) => setStartupQuery(e.target.value)}
                placeholder="Search startups..."
                className="px-3.5 py-2 text-sm bg-surface border border-hairline rounded-lg w-full sm:w-64"
              />
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              {filteredStartups.map((st) => (
                <div key={st.id} className="bg-surface border border-hairline rounded-2xl p-6">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-xl bg-royal-50 border border-hairline flex items-center justify-center overflow-hidden shrink-0">
                      {st.logoUrl ? (
                        <SmartImage src={st.logoUrl} alt={`${st.name} logo`} className="w-full h-full object-cover" />
                      ) : (
                        <span className="font-display text-lg font-bold text-royal-600">
                          {st.name.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-ink-muted">
                        {st.domain} · {STAGE_LABELS[st.stage] || st.stage}
                        {st.incubationYear ? ` · Incubated ${st.incubationYear}` : ''}
                      </p>
                      <h2 className="mt-1 font-display text-xl font-semibold text-navy-900">{st.name}</h2>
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
                  <div className="mt-3 pt-3 border-t border-hairline flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-ink-muted">{st.registrationStatus} · Team of {st.teamSize}</span>
                    {st.achievements && (
                      <span className="font-medium text-emerald-700">{st.achievements}</span>
                    )}
                  </div>
                </div>
              ))}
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
                      <p className="text-ink-secondary mt-0.5">incubation@act.edu.in</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Phone className="w-4 h-4 text-royal-600 shrink-0 mt-1" />
                    <div>
                      <p className="font-semibold text-navy-900">Office Telephone</p>
                      <p className="text-ink-secondary mt-0.5 tabular-nums">+91 44 6740 9444</p>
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
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-8 text-sm">
          <div>
            <p className="font-display font-bold text-gold-400 text-base">Agni Incubation Foundation</p>
            <p className="mt-2 text-xs text-white/90 leading-relaxed">
              Agni College of Technology, OMR, Thalambur, Chennai 600130. Innovate, Incubate, Grow.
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
    </div>
  );
}
