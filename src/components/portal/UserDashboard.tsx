import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Award,
  BookOpen,
  Briefcase,
  Calendar,
  Check,
  Clock,
  FileText,
  GraduationCap,
  Handshake,
  Lightbulb,
  Plus,
  Printer,
  QrCode,
  Rocket,
  ShieldCheck,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { authFetch } from '../../lib/firebase.ts';
import type { EventItem, Facility, UserProfile } from '../../lib/types.ts';
import { APP_STATUS_LABELS, ROLE_LABELS, STAGE_LABELS } from '../../lib/types.ts';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  humanize,
  statusColorClass,
} from '../../lib/utils.ts';
import { AIF_LOGO_PATH } from '../ui/LoadingScreen.tsx';
import { QrCodeCard } from '../ui/QrCodeCard.tsx';
import { useToast } from '../ui/Toast.tsx';

interface UserDashboardProps {
  user: UserProfile;
  onProfileUpdated: (u: UserProfile) => void;
  onOpenStartupApply: () => void;
  onOpenScanner?: () => void;
}

type PersonaKey =
  | 'student'
  | 'faculty'
  | 'staff'
  | 'startup_founder'
  | 'innovator'
  | 'mentor'
  | 'industry_partner'
  | 'visitor';

const PERSONA_META: Record<
  PersonaKey,
  { label: string; headline: string; accent: string; icon: typeof GraduationCap }
> = {
  student: {
    label: 'Student Dashboard',
    headline: 'Track attendance, campus events, certificates, and your startup journey.',
    accent: 'from-navy-900 via-navy-900 to-royal-700',
    icon: GraduationCap,
  },
  faculty: {
    label: 'Faculty Dashboard',
    headline: 'Coordinate research innovations, campus lab bookings, and student mentorship.',
    accent: 'from-navy-900 via-indigo-950 to-royal-700',
    icon: BookOpen,
  },
  staff: {
    label: 'Staff Dashboard',
    headline: 'Manage daily attendance, campus entry/exit records, visitors, and facilities.',
    accent: 'from-navy-900 via-slate-900 to-royal-700',
    icon: Briefcase,
  },
  startup_founder: {
    label: 'Startup / Founder Dashboard',
    headline: 'Monitor incubation milestones, mentor sessions, funding ledger, and IP records.',
    accent: 'from-navy-950 via-navy-900 to-royal-600',
    icon: Rocket,
  },
  innovator: {
    label: 'Individual Innovator Dashboard',
    headline: 'Refine your prototype, book IDEA Lab slots, and apply for full startup incubation.',
    accent: 'from-navy-900 via-blue-950 to-royal-600',
    icon: Lightbulb,
  },
  mentor: {
    label: 'Mentor Dashboard',
    headline: 'Guide assigned startups, manage mentoring sessions, and review venture progress.',
    accent: 'from-navy-950 via-navy-900 to-emerald-900',
    icon: UserCheck,
  },
  industry_partner: {
    label: 'Industry Partner Dashboard',
    headline: 'Explore campus collaborations, partner startups, pitch days, and visit passes.',
    accent: 'from-navy-950 via-slate-900 to-royal-700',
    icon: Handshake,
  },
  visitor: {
    label: 'Visitor Portal',
    headline: 'Access your temporary QR campus pass, approval status, and visit schedule.',
    accent: 'from-navy-900 via-navy-950 to-royal-700',
    icon: Users,
  },
};

const PITCH_IMG = '/src/assets/images/event_pitch_day_1798017279849.jpg';

function resolvePrimaryPersona(user: UserProfile): PersonaKey {
  const priority: PersonaKey[] = [
    'startup_founder',
    'mentor',
    'industry_partner',
    'innovator',
    'faculty',
    'staff',
    'visitor',
    'student',
  ];
  for (const key of priority) {
    if (user.roles.includes(key)) return key;
  }
  if (priority.includes(user.category as PersonaKey)) {
    return user.category as PersonaKey;
  }
  return 'student';
}

export function UserDashboard({
  user,
  onProfileUpdated,
  onOpenStartupApply,
  onOpenScanner,
}: UserDashboardProps) {
  const { notify } = useToast();
  const [persona, setPersona] = useState<PersonaKey>(() => resolvePrimaryPersona(user));
  const [tab, setTab] = useState<
    'overview' | 'id' | 'attendance' | 'startups' | 'mentoring' | 'collaboration' | 'events' | 'facilities' | 'documents' | 'profile'
  >('overview');
  const [summary, setSummary] = useState<any>(null);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [loading, setLoading] = useState(true);
  const [certEvent, setCertEvent] = useState<any>(null);

  const [bookingForm, setBookingForm] = useState({
    facilityId: '',
    bookingDate: new Date().toISOString().slice(0, 10),
    startTime: '10:00',
    endTime: '11:30',
    purpose: '',
  });
  const [docForm, setDocForm] = useState({
    title: '',
    category: 'IP Declaration',
    fileName: '',
    mimeType: 'application/pdf',
    fileSize: 0,
    fileDataUrl: '',
  });
  const [profileForm, setProfileForm] = useState({
    fullName: user.fullName,
    phone: user.phone || '',
    department: user.department || '',
    registerNumber: user.registerNumber || '',
    employeeId: user.employeeId || '',
    academicYear: user.academicYear || '',
    designation: user.designation || '',
    organization: user.organization || '',
  });

  useEffect(() => {
    setPersona(resolvePrimaryPersona(user));
  }, [user]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [sumRes, evRes, facRes] = await Promise.all([
        authFetch('/api/me/summary'),
        authFetch('/api/events'),
        authFetch('/api/facilities'),
      ]);
      if (sumRes.ok) setSummary(await sumRes.json());
      if (evRes.ok) {
        const d = await evRes.json();
        setEvents(d.events || []);
      }
      if (facRes.ok) {
        const d = await facRes.json();
        setFacilities(d.facilities || []);
        if (d.facilities?.length && !bookingForm.facilityId) {
          setBookingForm((prev) => ({ ...prev, facilityId: String(d.facilities[0].id) }));
        }
      }
    } catch {
      notify('Could not load dashboard data.', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const registerEvent = async (eventId: number) => {
    try {
      const res = await authFetch(`/api/events/${eventId}/register`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error || 'Could not register.', 'error');
        return;
      }
      notify(
        json.alreadyRegistered
          ? 'You are already registered.'
          : 'Event registered! QR pass and certificate record issued.',
        'success',
      );
      await loadData();
    } catch {
      notify('Error registering for event.', 'error');
    }
  };

  const submitBooking = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const res = await authFetch('/api/bookings', {
        method: 'POST',
        body: JSON.stringify({ ...bookingForm, facilityId: Number(bookingForm.facilityId) }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error || 'Booking failed.', 'error');
        return;
      }
      notify('Facility booking request submitted for approval.', 'success');
      setBookingForm((prev) => ({ ...prev, purpose: '' }));
      await loadData();
    } catch {
      notify('Network error submitting booking.', 'error');
    }
  };

  const handleDocFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      notify('Please upload a file smaller than 3 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDocForm((prev) => ({
          ...prev,
          fileName: file.name,
          mimeType: file.type || 'application/octet-stream',
          fileSize: file.size,
          fileDataUrl: reader.result as string,
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const submitDoc = async (e: FormEvent) => {
    e.preventDefault();
    if (!docForm.fileName) {
      notify('Select a file to upload.', 'error');
      return;
    }
    try {
      const res = await authFetch('/api/documents', {
        method: 'POST',
        body: JSON.stringify(docForm),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error || 'Upload failed.', 'error');
        return;
      }
      notify('Document uploaded to secure repository.', 'success');
      setDocForm({
        title: '',
        category: 'IP Declaration',
        fileName: '',
        mimeType: 'application/pdf',
        fileSize: 0,
        fileDataUrl: '',
      });
      await loadData();
    } catch {
      notify('Network error uploading document.', 'error');
    }
  };

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const res = await authFetch('/api/me', {
        method: 'PATCH',
        body: JSON.stringify(profileForm),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error || 'Could not update profile.', 'error');
        return;
      }
      onProfileUpdated(json.user);
      notify('Profile updated.', 'success');
    } catch {
      notify('Network error updating profile.', 'error');
    }
  };

  const meta = PERSONA_META[persona];
  const PersonaIcon = meta.icon;

  // Derived real stats
  const attList = summary?.attendance || [];
  const presentCount = attList.filter((a: any) => a.status === 'present' || a.status === 'late').length;
  const attendancePct = attList.length > 0 ? Math.round((presentCount / attList.length) * 100) : 0;
  const latestApp = summary?.startupApplications?.[0];
  const hasStartup = (summary?.startups?.length ?? 0) > 0;
  const appSubmitted = Boolean(latestApp && latestApp.status !== 'draft');
  const appApproved =
    Boolean(latestApp && ['approved', 'approved_conditions'].includes(latestApp.status)) || hasStartup;
  const mentorAssignments = summary?.mentorAssignments || [];
  const mentorMeetings = summary?.mentorMeetings || [];
  const partners = summary?.partners || [];
  const eventRegs = summary?.eventRegistrations || [];

  const journeySteps = [
    { label: 'Application', sub: appSubmitted ? 'Submitted' : 'Pending', state: appSubmitted ? 'done' : 'active' },
    { label: 'Evaluation', sub: appApproved ? 'Approved' : appSubmitted ? 'In Review' : 'Upcoming', state: appApproved ? 'done' : appSubmitted ? 'active' : 'pending' },
    { label: 'Onboarding', sub: hasStartup ? 'Completed' : appApproved ? 'Ready' : 'Upcoming', state: hasStartup ? 'done' : appApproved ? 'active' : 'pending' },
    { label: 'Milestone 1', sub: hasStartup ? 'In Progress' : 'Upcoming', state: hasStartup ? 'active' : 'pending' },
    { label: 'Next Review', sub: 'Quarterly', state: 'pending' },
  ];

  // Role-ordered tabs
  const tabs: { key: typeof tab; label: string }[] = [
    { key: 'overview', label: 'Overview' },
    { key: 'id', label: persona === 'visitor' ? 'Visitor QR Pass' : 'QR Digital ID' },
    ...(persona !== 'visitor' ? [{ key: 'attendance' as const, label: 'Attendance' }] : []),
    ...(persona === 'mentor' || persona === 'startup_founder'
      ? [{ key: 'mentoring' as const, label: 'Mentoring' }]
      : []),
    ...(persona === 'industry_partner'
      ? [{ key: 'collaboration' as const, label: 'Collaborations' }]
      : []),
    ...(persona !== 'visitor' && persona !== 'industry_partner'
      ? [{ key: 'startups' as const, label: persona === 'innovator' ? 'My Ideas' : 'My Startups' }]
      : []),
    { key: 'events', label: 'Events & Certificates' },
    ...(persona !== 'visitor' ? [{ key: 'facilities' as const, label: 'Facilities' }] : []),
    ...(persona !== 'visitor' ? [{ key: 'documents' as const, label: 'Documents & IP' }] : []),
    { key: 'profile', label: 'Profile' },
  ];

  const multiRoleKeys = (Object.keys(PERSONA_META) as PersonaKey[]).filter((k) =>
    user.roles.includes(k),
  );

  return (
    <div className="space-y-6">
      {/* Role-Specific Hero Banner */}
      <div
        className={`rounded-2xl bg-gradient-to-r ${meta.accent} text-white p-6 sm:p-7 shadow-md flex flex-col lg:flex-row lg:items-center justify-between gap-5`}
      >
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-gold-400">
            <PersonaIcon className="w-4 h-4" />
            <span>{meta.label}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">
            Welcome, {user.fullName}
          </h1>
          <p className="text-sm text-slate-200 max-w-2xl">{meta.headline}</p>
          <p className="text-[11px] text-slate-300/90">
            Active Roles: {user.roles.map((r) => ROLE_LABELS[r] || humanize(r)).join(' · ')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {onOpenScanner && (
            <button
              onClick={onOpenScanner}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer"
            >
              <QrCode className="w-4 h-4" />
              Scan Visitor QR
            </button>
          )}
          {persona !== 'visitor' && (
            <button
              onClick={onOpenStartupApply}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-navy-950 bg-gold-400 hover:bg-gold-500 rounded-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Apply for Incubation
            </button>
          )}
        </div>
      </div>

      {/* Multi-role switcher when account holds > 1 member role */}
      {multiRoleKeys.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-ink-muted">Switch Dashboard View:</span>
          {multiRoleKeys.map((k) => (
            <button
              key={k}
              onClick={() => {
                setPersona(k);
                setTab('overview');
              }}
              className={`px-3 py-1 rounded-md font-semibold cursor-pointer ${
                persona === k
                  ? 'bg-royal-600 text-white'
                  : 'bg-surface border border-hairline text-ink-secondary hover:text-navy-900'
              }`}
            >
              {ROLE_LABELS[k] || humanize(k)}
            </button>
          ))}
        </div>
      )}

      {/* Horizontal Tab Bar */}
      <div className="flex items-center gap-1 p-1 bg-surface border border-hairline rounded-xl overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              tab === t.key ? 'bg-navy-900 text-white' : 'text-ink-secondary hover:text-navy-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid sm:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-28 bg-surface border border-hairline rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          {tab === 'overview' && (
            <div className="space-y-6">
              {/* Role-Specific Primary KPI Cards */}
              {persona === 'visitor' ? (
                <div className="grid md:grid-cols-2 gap-6">
                  {summary?.visitors?.[0] ? (
                    <QrCodeCard
                      value={summary.visitors[0].passToken}
                      title={`Visitor Pass: ${summary.visitors[0].name}`}
                      subtitle={`Host: ${summary.visitors[0].hostName} · Status: ${humanize(summary.visitors[0].status)}`}
                      size={200}
                    />
                  ) : (
                    <QrCodeCard
                      value={user.qrToken}
                      title={user.fullName}
                      subtitle="Temporary Visitor Digital Token"
                      size={200}
                    />
                  )}
                  <div className="bg-surface border border-hairline rounded-2xl p-6 space-y-4">
                    <h3 className="font-display text-base font-bold text-navy-900">
                      Visit Guidelines &amp; Status
                    </h3>
                    <div className="space-y-2 text-sm text-ink-secondary">
                      <p>Present your QR pass at the Main Incubation Gate or reception desk for verification.</p>
                      {summary?.visitors?.[0] && (
                        <div className="p-4 rounded-xl bg-canvas border border-hairline space-y-1.5 text-xs">
                          <p><strong className="text-navy-900">Purpose:</strong> {summary.visitors[0].purpose}</p>
                          <p><strong className="text-navy-900">Date &amp; Time:</strong> {formatDate(summary.visitors[0].expectedDate)} at {summary.visitors[0].expectedTime}</p>
                          <p><strong className="text-navy-900">Status:</strong> <span className={statusColorClass(summary.visitors[0].status)}>{humanize(summary.visitors[0].status)}</span></p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid sm:grid-cols-3 gap-5">
                  <div className="bg-surface border border-hairline rounded-2xl p-5 flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                      <Clock className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="text-xs text-ink-muted">Attendance</p>
                      <p className="font-display text-2xl font-bold text-navy-900 tabular-nums">
                        {attList.length > 0 ? `${attendancePct}%` : '—'}
                      </p>
                      <p className="text-[11px] text-ink-muted">{attList.length} recorded days</p>
                    </div>
                  </div>

                  <div className="bg-surface border border-hairline rounded-2xl p-5 flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-royal-50 text-royal-600 flex items-center justify-center shrink-0">
                      {persona === 'mentor' ? (
                        <UserCheck className="w-6 h-6" />
                      ) : persona === 'industry_partner' ? (
                        <Handshake className="w-6 h-6" />
                      ) : (
                        <Award className="w-6 h-6" />
                      )}
                    </div>
                    <div>
                      <p className="text-xs text-ink-muted">
                        {persona === 'mentor'
                          ? 'Assigned Startups'
                          : persona === 'industry_partner'
                            ? 'Ecosystem Partners'
                            : 'Events & Certificates'}
                      </p>
                      <p className="font-display text-2xl font-bold text-navy-900 tabular-nums">
                        {persona === 'mentor'
                          ? mentorAssignments.length
                          : persona === 'industry_partner'
                            ? partners.length
                            : eventRegs.length}
                      </p>
                      <p className="text-[11px] text-ink-muted">
                        {persona === 'mentor'
                          ? `${mentorMeetings.length} mentoring sessions`
                          : persona === 'industry_partner'
                            ? 'Active industry network'
                            : 'Verified event passes'}
                      </p>
                    </div>
                  </div>

                  <div className="bg-surface border border-hairline rounded-2xl p-5 flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-gold-100 text-gold-600 flex items-center justify-center shrink-0">
                      <Rocket className="w-6 h-6" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-ink-muted">
                        {persona === 'faculty' || persona === 'staff' ? 'Department' : 'My Startup'}
                      </p>
                      <p className="font-display text-lg font-bold text-navy-900 truncate">
                        {persona === 'faculty' || persona === 'staff'
                          ? user.department || 'AIF Campus'
                          : summary?.startups?.[0]?.name || latestApp?.step1Details?.startupName || 'Not Started'}
                      </p>
                      <p className="text-[11px] text-emerald-700 font-medium">
                        {persona === 'faculty' || persona === 'staff'
                          ? user.employeeId || 'Verified Member'
                          : hasStartup
                            ? 'Active Incubatee'
                            : appSubmitted
                              ? 'Under Review'
                              : 'Ready to Apply'}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Incubation Journey Timeline */}
              {['student', 'startup_founder', 'innovator'].includes(persona) && (
                <div className="bg-surface border border-hairline rounded-2xl p-6">
                  <div className="flex items-center justify-between mb-6">
                    <h2 className="font-display text-base font-bold text-navy-900">
                      Your Incubation Journey
                    </h2>
                    <button
                      onClick={() => setTab('startups')}
                      className="text-xs font-semibold text-royal-600 hover:underline cursor-pointer"
                    >
                      View Details →
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2 overflow-x-auto pb-2">
                    {journeySteps.map((st, idx) => (
                      <div key={st.label} className="flex-1 min-w-[110px] flex flex-col items-center">
                        <div className="flex items-center w-full">
                          <div className={`h-0.5 flex-1 ${idx === 0 ? 'bg-transparent' : st.state !== 'pending' ? 'bg-emerald-600' : 'bg-hairline'}`} />
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-xs font-bold ${
                              st.state === 'done'
                                ? 'bg-emerald-600 text-white'
                                : st.state === 'active'
                                  ? 'bg-gold-400 text-navy-950 ring-4 ring-gold-100'
                                  : 'bg-surface-muted text-ink-muted border border-hairline'
                            }`}
                          >
                            {st.state === 'done' ? <Check className="w-4 h-4" /> : idx + 1}
                          </div>
                          <div className={`h-0.5 flex-1 ${idx === journeySteps.length - 1 ? 'bg-transparent' : st.state === 'done' ? 'bg-emerald-600' : 'bg-hairline'}`} />
                        </div>
                        <p className="mt-2 text-xs font-semibold text-navy-900 text-center">{st.label}</p>
                        <p className="text-[11px] text-ink-muted text-center">{st.sub}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Bottom 2-Column Split: Events + Quick Actions */}
              <div className="grid lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-surface border border-hairline rounded-2xl p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-display text-base font-bold text-navy-900">Upcoming Events</h3>
                    <button onClick={() => setTab('events')} className="text-xs font-semibold text-royal-600 hover:underline cursor-pointer">
                      View All →
                    </button>
                  </div>
                  <div className="space-y-3">
                    {events.slice(0, 3).map((ev) => (
                      <div key={ev.id} className="flex items-center gap-4 p-3 rounded-xl bg-canvas border border-hairline">
                        <img
                          src={ev.imageUrl || PITCH_IMG}
                          alt={ev.title}
                          referrerPolicy="no-referrer"
                          className="w-16 h-16 rounded-lg object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-navy-900 truncate">{ev.title}</p>
                          <p className="text-xs text-ink-muted mt-0.5">
                            {formatDate(ev.eventDate)} · {ev.eventTime}
                          </p>
                        </div>
                        <button
                          onClick={() => registerEvent(ev.id)}
                          className="text-xs font-semibold text-royal-600 hover:text-navy-900 shrink-0 cursor-pointer"
                        >
                          Register
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-5 bg-surface border border-hairline rounded-2xl p-6">
                  <h3 className="font-display text-base font-bold text-navy-900 mb-4">Quick Actions</h3>
                  <div className="space-y-2.5">
                    {persona !== 'visitor' && (
                      <button
                        onClick={() => setTab('facilities')}
                        className="w-full flex items-center gap-3 px-4 py-3 text-sm font-medium text-navy-900 bg-canvas hover:bg-royal-50 border border-hairline rounded-xl transition-colors text-left cursor-pointer"
                      >
                        <Calendar className="w-4 h-4 text-royal-600" />
                        Book a Facility / Meeting Room
                      </button>
                    )}
                    <button
                      onClick={() => setTab('id')}
                      className="w-full flex items-center gap-3 px-4 py-3 text-sm font-medium text-navy-900 bg-canvas hover:bg-royal-50 border border-hairline rounded-xl transition-colors text-left cursor-pointer"
                    >
                      <QrCode className="w-4 h-4 text-royal-600" />
                      View My QR Digital ID
                    </button>
                    <button
                      onClick={() => setTab('events')}
                      className="w-full flex items-center gap-3 px-4 py-3 text-sm font-medium text-navy-900 bg-canvas hover:bg-royal-50 border border-hairline rounded-xl transition-colors text-left cursor-pointer"
                    >
                      <Award className="w-4 h-4 text-royal-600" />
                      My Event Certificates
                    </button>
                    {persona !== 'visitor' && (
                      <button
                        onClick={() => setTab('documents')}
                        className="w-full flex items-center gap-3 px-4 py-3 text-sm font-medium text-navy-900 bg-canvas hover:bg-royal-50 border border-hairline rounded-xl transition-colors text-left cursor-pointer"
                      >
                        <Upload className="w-4 h-4 text-royal-600" />
                        Upload Document / IP Record
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Recent Notifications */}
              <div className="bg-surface border border-hairline rounded-2xl p-6">
                <h3 className="font-display text-base font-bold text-navy-900 mb-3">Notifications</h3>
                <div className="divide-y divide-hairline">
                  {(summary?.notifications || []).slice(0, 5).map((n: any) => (
                    <div key={n.id} className="py-3 flex justify-between gap-4">
                      <div>
                        <p className="text-sm font-medium text-navy-900">{n.title}</p>
                        <p className="text-xs text-ink-secondary mt-0.5">{n.message}</p>
                      </div>
                      <span className="text-[11px] font-mono text-ink-muted whitespace-nowrap tabular-nums">
                        {formatDateTime(n.createdAt)}
                      </span>
                    </div>
                  ))}
                  {(!summary?.notifications || summary.notifications.length === 0) && (
                    <p className="text-sm text-ink-muted py-4 text-center">No notifications yet.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'id' && (
            <div className="grid md:grid-cols-2 gap-6">
              <QrCodeCard
                value={user.qrToken}
                title={user.fullName}
                subtitle={`${humanize(user.category)} · ${user.department || user.college || 'AIF'}`}
                size={210}
              />
              <div className="space-y-4">
                {(summary?.visitors || []).map((v: any) => (
                  <QrCodeCard
                    key={v.id}
                    value={v.passToken}
                    title={`Visitor Pass: ${v.name}`}
                    subtitle={`${formatDate(v.expectedDate)} · Status: ${humanize(v.status)}`}
                    size={150}
                  />
                ))}
                <div className="bg-surface border border-hairline rounded-2xl p-5 text-sm text-ink-secondary space-y-2">
                  <p className="font-semibold text-navy-900 inline-flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-700" /> Digital ID Guidelines
                  </p>
                  <p>Present this QR token at the Main Incubation Gate or AICTE-IDEA Lab reception for verified entry, exit, and attendance logging.</p>
                </div>
              </div>
            </div>
          )}

          {tab === 'attendance' && (
            <div className="grid lg:grid-cols-2 gap-6">
              <div className="bg-surface border border-hairline rounded-2xl overflow-hidden">
                <div className="px-5 py-4 border-b border-hairline flex items-center justify-between">
                  <h3 className="text-sm font-bold text-navy-900">Official Attendance Records</h3>
                  <span className="font-mono text-xs font-semibold text-emerald-700">
                    {attList.length > 0 ? `${attendancePct}% Present` : '0 records'}
                  </span>
                </div>
                <table className="w-full text-sm text-left">
                  <thead className="bg-surface-muted text-xs text-ink-secondary">
                    <tr><th className="px-4 py-2.5">Date</th><th className="px-4 py-2.5">In / Out</th><th className="px-4 py-2.5">Status</th></tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {attList.map((a: any) => (
                      <tr key={a.id}>
                        <td className="px-4 py-3 font-mono text-xs">{a.date}</td>
                        <td className="px-4 py-3 font-mono text-xs">{a.checkInTime || '—'} / {a.checkOutTime || '—'}</td>
                        <td className={`px-4 py-3 text-xs font-semibold ${statusColorClass(a.status)}`}>{humanize(a.status)}</td>
                      </tr>
                    ))}
                    {attList.length === 0 && (
                      <tr><td colSpan={3} className="px-4 py-10 text-center text-ink-muted">No attendance records logged yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="bg-surface border border-hairline rounded-2xl overflow-hidden">
                <div className="px-5 py-4 border-b border-hairline">
                  <h3 className="text-sm font-bold text-navy-900">Recent Campus Entry / Exit Logs</h3>
                </div>
                <table className="w-full text-sm text-left">
                  <thead className="bg-surface-muted text-xs text-ink-secondary">
                    <tr><th className="px-4 py-2.5">Gate</th><th className="px-4 py-2.5">Entered</th><th className="px-4 py-2.5">Status</th></tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {(summary?.entryLogs || []).map((l: any) => (
                      <tr key={l.id}>
                        <td className="px-4 py-3 text-xs font-medium text-navy-900">{l.gate}</td>
                        <td className="px-4 py-3 font-mono text-xs">{formatDateTime(l.entryTime)}</td>
                        <td className={`px-4 py-3 text-xs font-semibold ${statusColorClass(l.status)}`}>{humanize(l.status)}</td>
                      </tr>
                    ))}
                    {(!summary?.entryLogs || summary.entryLogs.length === 0) && (
                      <tr><td colSpan={3} className="px-4 py-10 text-center text-ink-muted">No campus gate logs yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'mentoring' && (
            <div className="grid lg:grid-cols-2 gap-6">
              <div className="bg-surface border border-hairline rounded-2xl p-6 space-y-4">
                <h3 className="font-display text-base font-bold text-navy-900">Mentor Assignments</h3>
                {mentorAssignments.length > 0 ? (
                  <div className="space-y-3">
                    {mentorAssignments.map((a: any) => (
                      <div key={a.id} className="p-4 rounded-xl bg-canvas border border-hairline">
                        <p className="text-sm font-bold text-navy-900">{a.startupName}</p>
                        <p className="text-xs text-ink-secondary mt-0.5">
                          {a.startupDomain} · Stage: {STAGE_LABELS[a.startupStage] || humanize(a.startupStage)}
                        </p>
                        <p className="text-xs text-royal-600 font-medium mt-1">
                          Mentor: {a.mentorName} ({a.mentorOrg})
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-ink-muted py-6 text-center bg-canvas rounded-xl border border-hairline">
                    No mentor assignments yet. Assignments appear here once matched by AIF administration.
                  </p>
                )}
              </div>

              <div className="bg-surface border border-hairline rounded-2xl p-6 space-y-4">
                <h3 className="font-display text-base font-bold text-navy-900">Scheduled Meetings</h3>
                {mentorMeetings.length > 0 ? (
                  <div className="space-y-3">
                    {mentorMeetings.map((mt: any) => (
                      <div key={mt.id} className="p-4 rounded-xl bg-canvas border border-hairline flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-navy-900">{mt.agenda}</p>
                          <p className="text-xs text-ink-muted mt-0.5">
                            {mt.mentorName} ↔ {mt.startupName} · {mt.minutes || 'Scheduled Session'}
                          </p>
                          <p className="text-xs font-mono text-ink-secondary mt-1">
                            {formatDateTime(mt.scheduledAt)}
                          </p>
                        </div>
                        <span className={`text-xs font-semibold ${statusColorClass(mt.status)}`}>
                          {humanize(mt.status)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-ink-muted py-6 text-center bg-canvas rounded-xl border border-hairline">
                    No mentoring sessions scheduled yet.
                  </p>
                )}
              </div>
            </div>
          )}

          {tab === 'collaboration' && (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
              {partners.map((p: any) => (
                <div key={p.id} className="bg-surface border border-hairline rounded-2xl p-5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-royal-600 bg-royal-50 px-2.5 py-0.5 rounded-md">
                      {p.partnershipType}
                    </span>
                    <span className="text-[11px] text-ink-muted">{p.sector}</span>
                  </div>
                  <h3 className="font-display text-base font-bold text-navy-900">{p.organizationName}</h3>
                  <p className="text-xs text-ink-secondary leading-relaxed">{p.description}</p>
                </div>
              ))}
              {partners.length === 0 && (
                <div className="col-span-full bg-surface border border-hairline rounded-2xl p-10 text-center text-sm text-ink-muted">
                  Industry collaboration listings will appear here once published.
                </div>
              )}
            </div>
          )}

          {tab === 'startups' && (
            <div className="space-y-6">
              <div className="bg-surface border border-hairline rounded-2xl overflow-hidden">
                <div className="px-5 py-4 border-b border-hairline flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-navy-900 inline-flex items-center gap-2">
                    <Rocket className="w-4 h-4 text-royal-600" /> My Startup Applications
                  </h3>
                  <button onClick={onOpenStartupApply} className="text-xs font-semibold text-royal-600 hover:underline cursor-pointer">
                    New Application
                  </button>
                </div>
                <table className="w-full text-sm text-left">
                  <thead className="bg-surface-muted text-xs text-ink-secondary">
                    <tr>
                      <th className="px-4 py-2.5">Code</th>
                      <th className="px-4 py-2.5">Startup</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5">Updated</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {(summary?.startupApplications || []).map((app: any) => (
                      <tr key={app.id}>
                        <td className="px-4 py-3 font-mono text-xs tabular-nums">{app.applicationCode}</td>
                        <td className="px-4 py-3 font-medium text-navy-900">
                          {app.step1Details?.startupName || 'Untitled Draft'}
                        </td>
                        <td className={`px-4 py-3 text-xs font-semibold ${statusColorClass(app.status)}`}>
                          {APP_STATUS_LABELS[app.status] || humanize(app.status)}
                        </td>
                        <td className="px-4 py-3 text-xs text-ink-muted">{formatDate(app.updatedAt)}</td>
                      </tr>
                    ))}
                    {(!summary?.startupApplications || summary.startupApplications.length === 0) && (
                      <tr>
                        <td colSpan={4} className="px-4 py-10 text-center text-ink-muted">
                          No startup applications yet. Click &ldquo;Apply for Incubation&rdquo; to begin.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {(summary?.startups || []).length > 0 && (
                <div className="grid md:grid-cols-2 gap-5">
                  {summary.startups.map((st: any) => (
                    <div key={st.id} className="bg-surface border border-hairline rounded-2xl p-5">
                      <p className="text-xs text-ink-muted">{st.domain} · {STAGE_LABELS[st.stage] || st.stage}</p>
                      <h4 className="mt-1 font-display text-lg font-semibold text-navy-900">{st.name}</h4>
                      <p className="mt-2 text-sm text-ink-secondary">{st.description}</p>
                    </div>
                  ))}
                </div>
              )}

              {(summary?.finance || []).length > 0 && (
                <div className="bg-surface border border-hairline rounded-2xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-hairline">
                    <h3 className="text-sm font-semibold text-navy-900">Funding &amp; Fee Ledger</h3>
                  </div>
                  <table className="w-full text-sm text-left">
                    <tbody className="divide-y divide-hairline">
                      {summary.finance.map((f: any) => (
                        <tr key={f.id}>
                          <td className="px-4 py-3 font-mono text-xs">{f.referenceNo}</td>
                          <td className="px-4 py-3">{f.description}</td>
                          <td className="px-4 py-3 font-mono tabular-nums">{formatCurrency(f.amount)}</td>
                          <td className={`px-4 py-3 text-xs font-semibold ${statusColorClass(f.status)}`}>{humanize(f.status)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {tab === 'events' && (
            <div className="space-y-6">
              {eventRegs.length > 0 && (
                <div className="bg-surface border border-hairline rounded-2xl p-6 space-y-4">
                  <h3 className="font-display text-base font-bold text-navy-900 inline-flex items-center gap-2">
                    <Award className="w-5 h-5 text-gold-500" />
                    My Registered Events &amp; Certificates
                  </h3>
                  <div className="grid md:grid-cols-2 gap-4">
                    {eventRegs.map((reg: any) => (
                      <div key={reg.id} className="p-4 rounded-xl bg-canvas border border-hairline flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-navy-900 truncate">{reg.eventTitle}</p>
                          <p className="text-xs text-ink-muted">{formatDate(reg.eventDate)} · Pass: <span className="font-mono">{reg.qrToken}</span></p>
                        </div>
                        <button
                          onClick={() => setCertEvent(reg)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-navy-900 hover:bg-royal-600 rounded-lg shrink-0 cursor-pointer"
                        >
                          <Award className="w-3.5 h-3.5" />
                          Certificate
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid md:grid-cols-2 gap-5">
                {events.map((ev) => {
                  const reg = eventRegs.find((r: any) => r.eventId === ev.id);
                  return (
                    <div key={ev.id} className="bg-surface border border-hairline rounded-2xl p-5 flex flex-col justify-between">
                      <div>
                        <p className="text-xs text-ink-muted">{ev.category} · {formatDate(ev.eventDate)} · {ev.eventTime}</p>
                        <h3 className="mt-1 font-display text-base font-semibold text-navy-900">{ev.title}</h3>
                        <p className="mt-2 text-sm text-ink-secondary">{ev.description}</p>
                        <p className="mt-2 text-xs text-ink-muted inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" /> {ev.venue}
                        </p>
                      </div>
                      <div className="mt-4 pt-3 border-t border-hairline flex items-center justify-between">
                        {reg ? (
                          <span className="text-xs font-semibold text-emerald-700">
                            Registered · Pass {reg.qrToken}
                          </span>
                        ) : (
                          <button
                            onClick={() => registerEvent(ev.id)}
                            className="px-4 py-1.5 text-xs font-semibold text-white bg-navy-900 hover:bg-royal-600 rounded-lg cursor-pointer"
                          >
                            Register Now
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'facilities' && (
            <div className="grid lg:grid-cols-12 gap-6">
              <form onSubmit={submitBooking} className="lg:col-span-5 bg-surface border border-hairline rounded-2xl p-5 space-y-4">
                <h3 className="text-sm font-semibold text-navy-900">Request Facility Slot</h3>
                <select value={bookingForm.facilityId} onChange={(e) => setBookingForm({ ...bookingForm, facilityId: e.target.value })} className="w-full px-3 py-2 text-sm border border-hairline rounded-lg bg-surface">
                  {facilities.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
                <input type="date" required value={bookingForm.bookingDate} onChange={(e) => setBookingForm({ ...bookingForm, bookingDate: e.target.value })} className="w-full px-3 py-2 text-sm border border-hairline rounded-lg" />
                <div className="grid grid-cols-2 gap-3">
                  <input type="time" required value={bookingForm.startTime} onChange={(e) => setBookingForm({ ...bookingForm, startTime: e.target.value })} className="w-full px-3 py-2 text-sm border border-hairline rounded-lg" />
                  <input type="time" required value={bookingForm.endTime} onChange={(e) => setBookingForm({ ...bookingForm, endTime: e.target.value })} className="w-full px-3 py-2 text-sm border border-hairline rounded-lg" />
                </div>
                <input required placeholder="Purpose of booking" value={bookingForm.purpose} onChange={(e) => setBookingForm({ ...bookingForm, purpose: e.target.value })} className="w-full px-3 py-2 text-sm border border-hairline rounded-lg" />
                <button type="submit" className="w-full px-4 py-2.5 text-sm font-semibold text-white bg-navy-900 hover:bg-royal-600 rounded-lg cursor-pointer">
                  Submit Booking Request
                </button>
              </form>

              <div className="lg:col-span-7 bg-surface border border-hairline rounded-2xl overflow-hidden">
                <div className="px-5 py-4 border-b border-hairline">
                  <h3 className="text-sm font-semibold text-navy-900">My Bookings</h3>
                </div>
                <table className="w-full text-sm text-left">
                  <thead className="bg-surface-muted text-xs text-ink-secondary">
                    <tr><th className="px-4 py-2.5">Facility</th><th className="px-4 py-2.5">Slot</th><th className="px-4 py-2.5">Status</th></tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {(summary?.bookings || []).map((b: any) => (
                      <tr key={b.id}>
                        <td className="px-4 py-3 font-medium text-navy-900">{b.facilityName}</td>
                        <td className="px-4 py-3 font-mono text-xs tabular-nums">{b.bookingDate} · {b.startTime}–{b.endTime}</td>
                        <td className={`px-4 py-3 text-xs font-semibold ${statusColorClass(b.status)}`}>{humanize(b.status)}</td>
                      </tr>
                    ))}
                    {(!summary?.bookings || summary.bookings.length === 0) && (
                      <tr><td colSpan={3} className="px-4 py-10 text-center text-ink-muted">No facility bookings yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'documents' && (
            <div className="grid lg:grid-cols-12 gap-6">
              <form onSubmit={submitDoc} className="lg:col-span-5 bg-surface border border-hairline rounded-2xl p-5 space-y-4">
                <h3 className="text-sm font-semibold text-navy-900 inline-flex items-center gap-2">
                  <Upload className="w-4 h-4 text-royal-600" /> Upload Document / IP Record
                </h3>
                <input required placeholder="Document Title *" value={docForm.title} onChange={(e) => setDocForm({ ...docForm, title: e.target.value })} className="w-full px-3 py-2 text-sm border border-hairline rounded-lg" />
                <select value={docForm.category} onChange={(e) => setDocForm({ ...docForm, category: e.target.value })} className="w-full px-3 py-2 text-sm border border-hairline rounded-lg bg-surface">
                  <option>IP Declaration</option><option>Business Plan</option><option>Registration Document</option><option>Founder ID</option><option>Patent Document</option><option>NDA / MoU</option><option>Progress Report</option>
                </select>
                <input type="file" onChange={handleDocFile} className="text-xs text-ink-secondary" />
                {docForm.fileName && <p className="text-xs text-emerald-700">Selected: {docForm.fileName}</p>}
                <button type="submit" className="w-full px-4 py-2.5 text-sm font-semibold text-white bg-navy-900 hover:bg-royal-600 rounded-lg cursor-pointer">
                  Upload to Repository
                </button>
              </form>

              <div className="lg:col-span-7 bg-surface border border-hairline rounded-2xl overflow-hidden">
                <div className="px-5 py-4 border-b border-hairline">
                  <h3 className="text-sm font-semibold text-navy-900 inline-flex items-center gap-2">
                    <FileText className="w-4 h-4 text-royal-600" /> My Documents
                  </h3>
                </div>
                <table className="w-full text-sm text-left">
                  <thead className="bg-surface-muted text-xs text-ink-secondary">
                    <tr><th className="px-4 py-2.5">Title</th><th className="px-4 py-2.5">Category</th><th className="px-4 py-2.5">Status</th></tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {(summary?.documents || []).map((d: any) => (
                      <tr key={d.id}>
                        <td className="px-4 py-3 font-medium text-navy-900">{d.title}</td>
                        <td className="px-4 py-3 text-xs text-ink-secondary">{d.category}</td>
                        <td className={`px-4 py-3 text-xs font-semibold ${statusColorClass(d.verificationStatus)}`}>{humanize(d.verificationStatus)}</td>
                      </tr>
                    ))}
                    {(!summary?.documents || summary.documents.length === 0) && (
                      <tr><td colSpan={3} className="px-4 py-10 text-center text-ink-muted">No documents uploaded yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'profile' && (
            <form onSubmit={saveProfile} className="max-w-2xl bg-surface border border-hairline rounded-2xl p-6 space-y-4">
              <h3 className="text-base font-semibold text-navy-900">Account Profile</h3>
              <div className="grid sm:grid-cols-2 gap-4">
                <input placeholder="Full Name" value={profileForm.fullName} onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })} className="px-3 py-2 text-sm border border-hairline rounded-lg" />
                <input placeholder="Phone" value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} className="px-3 py-2 text-sm border border-hairline rounded-lg" />
                <input placeholder="Department" value={profileForm.department} onChange={(e) => setProfileForm({ ...profileForm, department: e.target.value })} className="px-3 py-2 text-sm border border-hairline rounded-lg" />
                <input placeholder="Register Number / ID" value={profileForm.registerNumber} onChange={(e) => setProfileForm({ ...profileForm, registerNumber: e.target.value })} className="px-3 py-2 text-sm border border-hairline rounded-lg" />
                <input placeholder="Designation" value={profileForm.designation} onChange={(e) => setProfileForm({ ...profileForm, designation: e.target.value })} className="px-3 py-2 text-sm border border-hairline rounded-lg" />
                <input placeholder="Organization" value={profileForm.organization} onChange={(e) => setProfileForm({ ...profileForm, organization: e.target.value })} className="px-3 py-2 text-sm border border-hairline rounded-lg" />
              </div>
              <button type="submit" className="px-5 py-2.5 text-sm font-semibold text-white bg-navy-900 hover:bg-royal-600 rounded-lg cursor-pointer">
                Save Profile Changes
              </button>
            </form>
          )}
        </>
      )}

      {/* Printable Participation Certificate Modal */}
      {certEvent && (
        <div className="fixed inset-0 z-[100] bg-navy-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-surface rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl border border-hairline">
            <div className="flex items-center justify-between px-5 py-3 bg-navy-900 text-white print:hidden">
              <span className="text-xs font-semibold">Event Participation Certificate</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-gold-400 text-navy-950 rounded-md cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print / Save PDF
                </button>
                <button onClick={() => setCertEvent(null)} className="text-slate-300 hover:text-white cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="p-8 sm:p-12 text-center border-8 border-double border-navy-900/15 m-4 rounded-xl space-y-4">
              <img src={AIF_LOGO_PATH} alt="AIF" referrerPolicy="no-referrer" className="w-14 h-14 object-contain mx-auto" />
              <p className="text-xs font-bold tracking-widest uppercase text-royal-600">
                Agni Incubation Foundation · Agni College of Technology
              </p>
              <h2 className="font-display text-3xl font-bold text-navy-900">Certificate of Participation</h2>
              <p className="text-sm text-ink-secondary">This certifies that</p>
              <p className="font-display text-2xl font-bold text-navy-900 border-b-2 border-gold-400 inline-block px-6 pb-1">
                {user.fullName}
              </p>
              <p className="text-sm text-ink-secondary max-w-md mx-auto">
                participated in <strong className="text-navy-900">{certEvent.eventTitle}</strong> ({certEvent.category}) held on <strong className="text-navy-900">{formatDate(certEvent.eventDate)}</strong> at {certEvent.venue}.
              </p>
              <p className="font-mono text-xs text-ink-muted pt-4">
                Verification Pass ID: {certEvent.qrToken}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
