import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  Building2,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Download,
  ExternalLink,
  FileText,
  Globe,
  Linkedin,
  Lock,
  Pencil,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  Rocket,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  printApplicationAnnexure1,
  printApplicationIpWorksheet,
} from '../../lib/aifPrint.ts';
import { authFetch } from '../../lib/firebase.ts';
import { normalizeSafeUrl, validateUrlMap } from '../../lib/url.ts';
import {
  APPLICANT_TYPE_LABELS,
  APP_STATUS_LABELS,
  ROLE_LABELS,
  STAGE_LABELS,
  type UserProfile,
} from '../../lib/types.ts';
import {
  exportToCsv,
  exportToExcel,
  exportToPdf,
  formatCurrency,
  formatDate,
  formatDateTime,
  humanize,
  statusColorClass,
} from '../../lib/utils.ts';
import { useToast } from '../ui/Toast.tsx';
import { QrScannerPanel } from './QrScannerPanel.tsx';
import {
  AdminAgreementsSection,
  AdminAnnouncementsSection,
  AdminAppConfigSection,
  AdminGallerySection,
  AdminProgressReportsSection,
} from './AdminExtraModules.tsx';

export type AdminSectionKey =
  | 'dashboard'
  | 'users'
  | 'registrations'
  | 'applications'
  | 'startups'
  | 'committee'
  | 'incubation'
  | 'agreements'
  | 'progress_reports'
  | 'mentors'
  | 'attendance'
  | 'entry_exit'
  | 'visitors'
  | 'events'
  | 'facilities'
  | 'assets'
  | 'documents'
  | 'finance'
  | 'gallery'
  | 'announcements'
  | 'reports'
  | 'notifications'
  | 'roles'
  | 'settings'
  | 'audit';

const DONUT_COLORS = ['#1E5086', '#FFCC00', '#C8102E', '#2B6CB0', '#159E63', '#D9A400'];

const ALL_ROLES = Object.keys(ROLE_LABELS);

const STAGE_ORDER = [
  'ideation',
  'pre_incubation',
  'prototype',
  'mvp',
  'validation',
  'commercialization',
  'graduated',
] as const;

const ROLE_PERMISSION_MATRIX: {
  role: string;
  scope: string;
  capabilities: string[];
}[] = [
  {
    role: 'super_admin',
    scope: 'Full Platform Control',
    capabilities: ['Manage all users & roles', 'Approve startups & funding', 'Edit CMS & settings', 'View full audit logs'],
  },
  {
    role: 'director',
    scope: 'Executive Governance',
    capabilities: ['Approve startup onboarding', 'Committee chair decisions', 'Finance & report exports', 'View audit trail'],
  },
  {
    role: 'incubation_manager',
    scope: 'Operations Lead',
    capabilities: ['Manage registrations & startups', 'Assign mentors & milestones', 'Approve facility bookings', 'Publish events'],
  },
  {
    role: 'incubation_associate',
    scope: 'Program Coordination',
    capabilities: ['Verify documents & registrations', 'Track incubation milestones', 'Manage visitors & attendance', 'Coordinate events'],
  },
  {
    role: 'office_staff',
    scope: 'Administrative Support',
    capabilities: ['Record attendance & bookings', 'Register assets & inventory', 'Log finance entries', 'Handle visitor passes'],
  },
  {
    role: 'security',
    scope: 'Campus Gate Operations',
    capabilities: ['Scan member & visitor QR passes', 'Check in / Check out logs', 'Issue walk-in visitor entries', 'View live occupancy'],
  },
  {
    role: 'committee_member',
    scope: 'Startup Evaluation',
    capabilities: ['Review assigned applications', 'Submit 100-pt rubric scores', 'Declare conflicts of interest', 'Add recommendations'],
  },
  {
    role: 'mentor',
    scope: 'Startup Guidance',
    capabilities: ['View assigned startups', 'Schedule & conduct meetings', 'Provide milestone feedback', 'Book meeting rooms'],
  },
  {
    role: 'startup_founder',
    scope: 'Incubated Venture',
    capabilities: ['Submit incubation applications', 'Track startup milestones', 'Request mentor meetings', 'Book labs & upload IP docs'],
  },
  {
    role: 'student',
    scope: 'Campus Innovator',
    capabilities: ['Personal QR pass & attendance', 'Apply for startup incubation', 'Register for AIF events', 'Access facilities'],
  },
  {
    role: 'faculty',
    scope: 'Academic Innovator',
    capabilities: ['Personal QR pass & attendance', 'Mentor or submit IP proposals', 'Book campus labs', 'Attend programs'],
  },
  {
    role: 'industry_partner',
    scope: 'External Collaboration',
    capabilities: ['View partner ecosystem', 'Join mentor & pitch programs', 'Receive event invitations', 'QR campus visit pass'],
  },
  {
    role: 'visitor',
    scope: 'Guest Access',
    capabilities: ['Temporary visitor QR pass', 'Check-in verification at gate', 'View public campus info', 'Event participation'],
  },
];

const HERO_SPOTLIGHT_IMG = '/src/assets/images/hero_aif_innovation_1798017279528.jpg';

export function AdminSections({
  section,
  currentUser,
}: {
  section: AdminSectionKey;
  currentUser: UserProfile;
}) {
  const { notify } = useToast();
  const [loading, setLoading] = useState(false);

  // Module data states
  const [overview, setOverview] = useState<any>(null);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [registrations, setRegistrations] = useState<any[]>([]);
  const [applications, setApplications] = useState<any[]>([]);
  const [evaluations, setEvaluations] = useState<any[]>([]);
  const [startups, setStartups] = useState<any[]>([]);
  const [milestones, setMilestones] = useState<any[]>([]);
  const [mentors, setMentors] = useState<any[]>([]);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [meetings, setMeetings] = useState<any[]>([]);
  const [attendance, setAttendance] = useState<any[]>([]);
  const [visitors, setVisitors] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [managingEvent, setManagingEvent] = useState<any>(null);
  const [eventParticipants, setEventParticipants] = useState<any[]>([]);
  const [loadingParticipants, setLoadingParticipants] = useState(false);
  const [facilities, setFacilities] = useState<any[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [assets, setAssets] = useState<any[]>([]);
  const [documents, setDocuments] = useState<any[]>([]);
  const [finance, setFinance] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [settingsData, setSettingsData] = useState<{ settings: any[]; content: any[] }>({
    settings: [],
    content: [],
  });
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [reportsData, setReportsData] = useState<any>(null);

  // Inline creation / evaluation states
  const [selectedApp, setSelectedApp] = useState<any>(null);
  const [evalForm, setEvalForm] = useState({
    innovationScore: 20,
    marketScore: 18,
    teamScore: 19,
    feasibilityScore: 18,
    conflictOfInterest: false,
    comments: '',
    recommendation: 'approved',
    presentationDate: '',
  });
  const [editingRolesUser, setEditingRolesUser] = useState<UserProfile | null>(null);
  const [draftRoles, setDraftRoles] = useState<string[]>([]);
  const [newAdminForm, setNewAdminForm] = useState({
    fullName: '',
    email: '',
    role: 'incubation_manager',
    department: 'AIF Administration',
  });
  const isSuperAdmin = currentUser.roles.includes('super_admin');

  const [newStartup, setNewStartup] = useState({
    name: '',
    domain: 'CleanTech & Energy',
    description: '',
    stage: 'pre_incubation',
    cohortType: 'current' as 'current' | 'graduated',
    sortOrder: 0,
    teamSize: 2,
    incubationYear: new Date().getFullYear(),
    founderNames: '',
    logoUrl: '',
    website: '',
    linkedinUrl: '',
    founderLinkedinUrl: '',
    founderWebsiteUrl: '',
    isFeatured: false,
    approvalStatus: 'approved' as 'pending' | 'approved' | 'rejected',
    isActive: true,
    isPublic: true,
  });
  const [editingStartup, setEditingStartup] = useState<{
    id: number;
    name: string;
    domain: string;
    description: string;
    founderNames: string;
    incubationYear: string;
    logoUrl: string;
    website: string;
    linkedinUrl: string;
    founderLinkedinUrl: string;
    founderWebsiteUrl: string;
    cohortType: 'current' | 'graduated';
    sortOrder: string;
  } | null>(null);
  const [verifyTarget, setVerifyTarget] = useState<any>(null);
  const [verifyForm, setVerifyForm] = useState({
    panVerifiedStatus: 'pending' as 'pending' | 'verified' | 'correction_required',
    docVerifiedStatus: 'pending' as 'pending' | 'verified' | 'correction_required',
    assignedEvaluatorId: '' as string,
    meetingScheduledAt: '',
    meetingNotes: '',
    correctionRequest: '',
  });
  const [newMilestone, setNewMilestone] = useState({
    startupId: '',
    title: '',
    description: '',
    startDate: new Date().toISOString().slice(0, 10),
    targetDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    assignedTo: '',
    deliverables: '',
    progressPct: 0,
    status: 'in_progress',
  });
  const [newMentor, setNewMentor] = useState({
    name: '',
    organization: '',
    designation: '',
    expertise: '',
    experienceYears: 10,
  });
  const [assignPair, setAssignPair] = useState({ mentorId: '', startupId: '' });
  const [newEvent, setNewEvent] = useState({
    title: '',
    category: 'Workshop',
    description: '',
    eventDate: '2027-03-10',
    eventTime: '10:00 AM',
    venue: 'AIF Seminar Hall',
    onlineLink: '',
    capacity: 80,
    registrationOpenDate: '',
    registrationCloseDate: '',
    eligibility: 'Open to students, founders & innovators',
    teamSizeMin: 1,
    teamSizeMax: 4,
    terms: '',
    contactDetails: 'aif@act.edu.in',
    imageUrl: '',
  });
  const [newAsset, setNewAsset] = useState({
    name: '',
    category: 'Fabrication',
    location: 'AICTE-IDEA Lab',
    specifications: '',
  });
  const [newFinance, setNewFinance] = useState({
    type: 'funding_request',
    category: 'Seed Grant',
    amount: '50000',
    description: '',
  });
  const [attForm, setAttForm] = useState({
    userId: '',
    date: new Date().toISOString().slice(0, 10),
    checkInTime: '09:00',
    checkOutTime: '17:30',
    status: 'present',
    remarks: '',
  });
  const [newVisitor, setNewVisitor] = useState({
    name: '',
    organization: '',
    phone: '',
    purpose: '',
    hostName: 'AIF Office',
    expectedDate: new Date().toISOString().slice(0, 10),
    expectedTime: '11:00',
    visitorType: 'walk_in',
    groupSize: 1,
  });
  const [cmsDraft, setCmsDraft] = useState<
    Record<string, { title: string; subtitle: string; body: string }>
  >({});

  const loadSection = useCallback(async () => {
    setLoading(true);
    try {
      if (section === 'dashboard') {
        const res = await authFetch('/api/admin/overview');
        if (res.ok) setOverview(await res.json());
      } else if (section === 'users' || section === 'roles') {
        const res = await authFetch(`/api/admin/users?search=${encodeURIComponent(userSearch)}`);
        if (res.ok) setUsers((await res.json()).users || []);
      } else if (section === 'registrations') {
        const res = await authFetch('/api/admin/registrations');
        if (res.ok) setRegistrations((await res.json()).registrations || []);
      } else if (section === 'applications' || section === 'committee') {
        const [aRes, eRes, uRes] = await Promise.all([
          authFetch('/api/startup-applications'),
          authFetch('/api/evaluations'),
          authFetch('/api/admin/users'),
        ]);
        if (aRes.ok) setApplications((await aRes.json()).applications || []);
        if (eRes.ok) setEvaluations((await eRes.json()).evaluations || []);
        if (uRes.ok) setUsers((await uRes.json()).users || []);
      } else if (section === 'startups' || section === 'incubation') {
        const [sRes, mRes] = await Promise.all([
          authFetch('/api/startups'),
          authFetch('/api/milestones'),
        ]);
        if (sRes.ok) {
          const list = (await sRes.json()).startups || [];
          setStartups(list);
          if (list.length && !newMilestone.startupId) {
            setNewMilestone((p) => ({ ...p, startupId: String(list[0].id) }));
          }
        }
        if (mRes.ok) setMilestones((await mRes.json()).milestones || []);
      } else if (section === 'mentors') {
        const [mRes, sRes, aRes, mtRes] = await Promise.all([
          authFetch('/api/mentors'),
          authFetch('/api/startups'),
          authFetch('/api/mentor-assignments'),
          authFetch('/api/mentor-meetings'),
        ]);
        if (mRes.ok) setMentors((await mRes.json()).mentors || []);
        if (sRes.ok) setStartups((await sRes.json()).startups || []);
        if (aRes.ok) setAssignments((await aRes.json()).assignments || []);
        if (mtRes.ok) setMeetings((await mtRes.json()).meetings || []);
      } else if (section === 'attendance') {
        const [aRes, uRes] = await Promise.all([
          authFetch('/api/attendance'),
          authFetch('/api/admin/users'),
        ]);
        if (aRes.ok) setAttendance((await aRes.json()).attendance || []);
        if (uRes.ok) {
          const list = (await uRes.json()).users || [];
          setUsers(list);
          if (list.length && !attForm.userId) {
            setAttForm((p) => ({ ...p, userId: String(list[0].id) }));
          }
        }
      } else if (section === 'visitors') {
        const res = await authFetch('/api/visitors');
        if (res.ok) setVisitors((await res.json()).visitors || []);
      } else if (section === 'events') {
        const res = await authFetch('/api/events');
        if (res.ok) setEvents((await res.json()).events || []);
      } else if (section === 'facilities') {
        const [fRes, bRes] = await Promise.all([
          authFetch('/api/facilities'),
          authFetch('/api/bookings'),
        ]);
        if (fRes.ok) setFacilities((await fRes.json()).facilities || []);
        if (bRes.ok) setBookings((await bRes.json()).bookings || []);
      } else if (section === 'assets') {
        const res = await authFetch('/api/assets');
        if (res.ok) setAssets((await res.json()).assets || []);
      } else if (section === 'documents') {
        const res = await authFetch('/api/documents');
        if (res.ok) setDocuments((await res.json()).documents || []);
      } else if (section === 'finance') {
        const res = await authFetch('/api/finance');
        if (res.ok) setFinance((await res.json()).records || []);
      } else if (section === 'notifications') {
        const res = await authFetch('/api/notifications');
        if (res.ok) setNotifications((await res.json()).notifications || []);
      } else if (section === 'settings') {
        const res = await authFetch('/api/admin/settings');
        if (res.ok) {
          const d = await res.json();
          setSettingsData(d);
          const drafts: Record<string, { title: string; subtitle: string; body: string }> = {};
          for (const c of d.content || []) {
            drafts[c.key] = { title: c.title, subtitle: c.subtitle || '', body: c.body || '' };
          }
          setCmsDraft(drafts);
        }
      } else if (section === 'audit') {
        const res = await authFetch('/api/admin/audit-logs');
        if (res.ok) setAuditLogs((await res.json()).logs || []);
      } else if (section === 'reports') {
        const res = await authFetch('/api/reports/summary');
        if (res.ok) setReportsData(await res.json());
      }
    } catch {
      notify('Error loading module data.', 'error');
    } finally {
      setLoading(false);
    }
  }, [section, userSearch, notify]);

  const selfManagedSections: AdminSectionKey[] = [
    'entry_exit',
    'agreements',
    'progress_reports',
    'gallery',
    'announcements',
  ];

  useEffect(() => {
    if (!selfManagedSections.includes(section)) {
      loadSection();
    }
  }, [section, loadSection]);

  if (section === 'entry_exit') {
    return <QrScannerPanel isAdmin={true} />;
  }

  // Action Helpers
  const reviewRegistration = async (id: number, status: 'approved' | 'rejected') => {
    const res = await authFetch(`/api/admin/registrations/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      notify(`Registration ${status}.`, 'success');
      loadSection();
    } else notify('Failed to update registration.', 'error');
  };

  const updateUserStatus = async (id: number, status: string) => {
    const res = await authFetch(`/api/admin/users/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      notify(`User status updated to ${status}.`, 'success');
      loadSection();
    } else notify('Could not update user status.', 'error');
  };

  const saveUserRoles = async () => {
    if (!editingRolesUser || draftRoles.length === 0) return;
    const res = await authFetch(`/api/admin/users/${editingRolesUser.id}/roles`, {
      method: 'PUT',
      body: JSON.stringify({ roles: draftRoles }),
    });
    const json = await res.json();
    if (res.ok) {
      notify('Roles updated successfully.', 'success');
      setEditingRolesUser(null);
      loadSection();
    } else notify(json.error || 'Could not update roles.', 'error');
  };

  const provisionAdminAccount = async (e: FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/admin/create-admin', {
      method: 'POST',
      body: JSON.stringify(newAdminForm),
    });
    const json = await res.json();
    if (res.ok) {
      notify(json.note || 'Administrator account provisioned.', 'success');
      setNewAdminForm({
        fullName: '',
        email: '',
        role: 'incubation_manager',
        department: 'AIF Administration',
      });
      loadSection();
    } else {
      notify(json.error || 'Could not provision admin account.', 'error');
    }
  };

  const advanceAppStage = async (id: number, status: string, onboardStartup = false) => {
    const res = await authFetch(`/api/startup-applications/${id}/stage`, {
      method: 'PATCH',
      body: JSON.stringify({
        status,
        onboardStartup,
        decisionNotes: `Stage set to ${status} by ${currentUser.fullName}`,
      }),
    });
    if (res.ok) {
      notify(
        `Application moved to ${APP_STATUS_LABELS[status] || status}${
          onboardStartup ? ' and onboarded to Startups!' : '.'
        }`,
        'success',
      );
      loadSection();
    } else notify('Could not update application stage.', 'error');
  };

  const submitEvaluation = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedApp) return;
    const res = await authFetch('/api/evaluations', {
      method: 'POST',
      body: JSON.stringify({ ...evalForm, applicationId: selectedApp.id }),
    });
    if (res.ok) {
      notify('Evaluation score recorded.', 'success');
      setSelectedApp(null);
      loadSection();
    } else notify('Failed to record evaluation.', 'error');
  };

  const openVerifyApp = (app: any) => {
    setVerifyTarget(app);
    setVerifyForm({
      panVerifiedStatus: app.panVerifiedStatus || 'pending',
      docVerifiedStatus: app.docVerifiedStatus || 'pending',
      assignedEvaluatorId: app.assignedEvaluatorId ? String(app.assignedEvaluatorId) : '',
      meetingScheduledAt: app.meetingScheduledAt || '',
      meetingNotes: app.meetingNotes || '',
      correctionRequest: app.correctionRequest || '',
    });
  };

  const saveVerifyApp = async (e: FormEvent) => {
    e.preventDefault();
    if (!verifyTarget) return;
    const payload: Record<string, unknown> = {
      panVerifiedStatus: verifyForm.panVerifiedStatus,
      docVerifiedStatus: verifyForm.docVerifiedStatus,
      meetingScheduledAt: verifyForm.meetingScheduledAt,
      meetingNotes: verifyForm.meetingNotes,
      correctionRequest: verifyForm.correctionRequest,
      assignedEvaluatorId: verifyForm.assignedEvaluatorId
        ? Number(verifyForm.assignedEvaluatorId)
        : null,
    };
    if (verifyForm.correctionRequest.trim()) {
      payload.status = 'info_required';
    }
    const res = await authFetch(`/api/startup-applications/${verifyTarget.id}/verify`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (res.ok) {
      notify('Application verification and assignment updated.', 'success');
      setVerifyTarget(null);
      loadSection();
    } else {
      notify(json.error || 'Could not update verification.', 'error');
    }
  };

  const generateAgreementForApp = async (applicationId: number) => {
    const res = await authFetch('/api/agreements/generate', {
      method: 'POST',
      body: JSON.stringify({ applicationId, status: 'pending_signature' }),
    });
    const json = await res.json();
    if (res.ok) {
      notify('Incubation agreement generated and sent to founder for signing.', 'success');
      loadSection();
    } else {
      notify(json.error || 'Could not generate agreement.', 'error');
    }
  };

  const exportEventParticipants = async (ev: any) => {
    const res = await authFetch(`/api/events/${ev.id}/participants`);
    if (!res.ok) {
      notify('Could not load event participants.', 'error');
      return;
    }
    const data = await res.json();
    const list = data.participants || [];
    if (list.length === 0) {
      notify('No participants registered for this event yet.', 'info');
      return;
    }
    exportToExcel(
      `event_${ev.id}_participants`,
      'Participants',
      ['Name', 'Email', 'Phone', 'Department', 'Category', 'Team', 'Status', 'Waitlisted'],
      list.map((p: any) => [
        p.fullName,
        p.email,
        p.phone || '',
        p.department || '',
        humanize(p.category || ''),
        p.teamName || '',
        humanize(p.status || ''),
        p.isWaitlisted ? 'Yes' : 'No',
      ]),
    );
    notify(`Exported ${list.length} participants for "${ev.title}".`, 'success');
  };

  const openEventParticipants = async (ev: any) => {
    setManagingEvent(ev);
    setLoadingParticipants(true);
    try {
      const res = await authFetch(`/api/events/${ev.id}/participants`);
      if (res.ok) {
        const data = await res.json();
        setEventParticipants(data.participants || []);
      } else {
        notify('Could not load event participants.', 'error');
      }
    } finally {
      setLoadingParticipants(false);
    }
  };

  const updateEventParticipant = async (
    eventId: number,
    regId: number,
    patch: { status?: string; certificateIssued?: boolean },
  ) => {
    const res = await authFetch(`/api/events/${eventId}/participants/${regId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error || 'Could not update participant.', 'error');
      return;
    }
    setEventParticipants((prev) =>
      prev.map((p) => (p.id === regId ? { ...p, ...json.participant } : p)),
    );
    notify(
      patch.certificateIssued !== undefined
        ? patch.certificateIssued
          ? 'Certificate marked issued & participant notified.'
          : 'Certificate revoked.'
        : `Participant marked ${humanize(patch.status || '')}.`,
      'success',
    );
    loadSection();
  };

  const createStartup = async (e: FormEvent) => {
    e.preventDefault();
    const urlError = validateUrlMap([
      { label: 'Company Website', value: newStartup.website },
      { label: 'Company LinkedIn', value: newStartup.linkedinUrl, linkedInOnly: true },
      { label: 'Founder LinkedIn', value: newStartup.founderLinkedinUrl, linkedInOnly: true },
      { label: 'Founder Portfolio', value: newStartup.founderWebsiteUrl },
    ]);
    if (urlError) {
      notify(urlError, 'error');
      return;
    }
    const res = await authFetch('/api/startups', {
      method: 'POST',
      body: JSON.stringify({
        ...newStartup,
        teamSize: Number(newStartup.teamSize),
        incubationYear: Number(newStartup.incubationYear),
        sortOrder: Number(newStartup.sortOrder) || 0,
      }),
    });
    if (res.ok) {
      notify('Startup added.', 'success');
      setNewStartup({
        name: '',
        domain: 'CleanTech & Energy',
        description: '',
        stage: 'pre_incubation',
        cohortType: 'current',
        sortOrder: 0,
        teamSize: 2,
        incubationYear: new Date().getFullYear(),
        founderNames: '',
        logoUrl: '',
        website: '',
        linkedinUrl: '',
        founderLinkedinUrl: '',
        founderWebsiteUrl: '',
        isFeatured: false,
        approvalStatus: 'approved',
        isActive: true,
        isPublic: true,
      });
      loadSection();
    } else {
      const json = await res.json().catch(() => ({}));
      notify(json.error || 'Failed to create startup.', 'error');
    }
  };

  const updateStartupStage = async (id: number, stage: string, isPublic?: boolean) => {
    const body: Record<string, unknown> = { stage };
    if (typeof isPublic === 'boolean') body.isPublic = isPublic;
    const res = await authFetch(`/api/startups/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
    if (res.ok) {
      notify('Startup updated.', 'success');
      loadSection();
    }
  };

  const updateStartupFields = async (id: number, patch: Record<string, unknown>) => {
    const res = await authFetch(`/api/startups/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      notify('Startup record updated.', 'success');
      loadSection();
    } else {
      notify('Could not update startup.', 'error');
    }
  };

  const saveEditStartup = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingStartup) return;
    const urlError = validateUrlMap([
      { label: 'Company Website', value: editingStartup.website },
      { label: 'Company LinkedIn', value: editingStartup.linkedinUrl, linkedInOnly: true },
      { label: 'Founder LinkedIn', value: editingStartup.founderLinkedinUrl, linkedInOnly: true },
      { label: 'Founder Portfolio', value: editingStartup.founderWebsiteUrl },
    ]);
    if (urlError) {
      notify(urlError, 'error');
      return;
    }
    const res = await authFetch(`/api/startups/${editingStartup.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        name: editingStartup.name,
        domain: editingStartup.domain,
        description: editingStartup.description,
        founderNames: editingStartup.founderNames,
        incubationYear: editingStartup.incubationYear ? Number(editingStartup.incubationYear) : null,
        logoUrl: editingStartup.logoUrl,
        website: editingStartup.website,
        linkedinUrl: editingStartup.linkedinUrl,
        founderLinkedinUrl: editingStartup.founderLinkedinUrl,
        founderWebsiteUrl: editingStartup.founderWebsiteUrl,
        cohortType: editingStartup.cohortType,
        sortOrder: Number(editingStartup.sortOrder) || 0,
      }),
    });
    if (res.ok) {
      notify('Startup details updated.', 'success');
      setEditingStartup(null);
      loadSection();
    } else {
      const json = await res.json().catch(() => ({}));
      notify(json.error || 'Could not update startup details.', 'error');
    }
  };

  const deleteStartup = async (id: number, name: string) => {
    const res = await authFetch(`/api/startups/${id}`, { method: 'DELETE' });
    if (res.ok) {
      notify(`Removed startup "${name}".`, 'success');
      loadSection();
    } else {
      notify('Could not remove startup.', 'error');
    }
  };

  const createMilestone = async (e: FormEvent) => {
    e.preventDefault();
    if (!newMilestone.startupId) {
      notify('Select a startup first.', 'error');
      return;
    }
    const res = await authFetch('/api/milestones', {
      method: 'POST',
      body: JSON.stringify({
        ...newMilestone,
        startupId: Number(newMilestone.startupId),
        progressPct: Number(newMilestone.progressPct),
      }),
    });
    if (res.ok) {
      notify('Incubation milestone created.', 'success');
      setNewMilestone((p) => ({
        ...p,
        title: '',
        description: '',
        assignedTo: '',
        deliverables: '',
        progressPct: 0,
        status: 'in_progress',
      }));
      loadSection();
    } else {
      notify('Failed to create milestone.', 'error');
    }
  };

  const updateMilestone = async (id: number, status: string, progressPct: number) => {
    const res = await authFetch(`/api/milestones/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, progressPct }),
    });
    if (res.ok) {
      notify('Milestone progress updated.', 'success');
      loadSection();
    } else {
      notify('Could not update milestone.', 'error');
    }
  };

  const addMentor = async (e: FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/mentors', {
      method: 'POST',
      body: JSON.stringify({ ...newMentor, experienceYears: Number(newMentor.experienceYears) }),
    });
    if (res.ok) {
      notify('Mentor profile created.', 'success');
      setNewMentor({
        name: '',
        organization: '',
        designation: '',
        expertise: '',
        experienceYears: 10,
      });
      loadSection();
    }
  };

  const assignMentor = async (e: FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/mentor-assignments', {
      method: 'POST',
      body: JSON.stringify({
        mentorId: Number(assignPair.mentorId),
        startupId: Number(assignPair.startupId),
      }),
    });
    if (res.ok) {
      notify('Mentor assigned to startup.', 'success');
      loadSection();
    }
  };

  const saveAttendance = async (e: FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/attendance', {
      method: 'POST',
      body: JSON.stringify({ ...attForm, userId: Number(attForm.userId) }),
    });
    if (res.ok) {
      notify('Official attendance record saved.', 'success');
      loadSection();
    } else notify('Failed to save attendance.', 'error');
  };

  const updateVisitor = async (id: number, status: string) => {
    const res = await authFetch(`/api/visitors/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      notify(`Visitor marked ${humanize(status)}.`, 'success');
      loadSection();
    }
  };

  const addWalkInVisitor = async (e: FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/visitors', {
      method: 'POST',
      body: JSON.stringify(newVisitor),
    });
    if (res.ok) {
      notify('Walk-in visitor pass issued.', 'success');
      setNewVisitor({
        name: '',
        organization: '',
        phone: '',
        purpose: '',
        hostName: 'AIF Office',
        expectedDate: new Date().toISOString().slice(0, 10),
        expectedTime: '11:00',
        visitorType: 'walk_in',
        groupSize: 1,
      });
      loadSection();
    }
  };

  const createEvent = async (e: FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/events', {
      method: 'POST',
      body: JSON.stringify({
        ...newEvent,
        capacity: Number(newEvent.capacity) || 50,
        teamSizeMin: Number(newEvent.teamSizeMin) || 1,
        teamSizeMax: Number(newEvent.teamSizeMax) || 4,
      }),
    });
    if (res.ok) {
      notify('Event published.', 'success');
      setNewEvent({
        title: '',
        category: 'Workshop',
        description: '',
        eventDate: '2027-03-10',
        eventTime: '10:00 AM',
        venue: 'AIF Seminar Hall',
        onlineLink: '',
        capacity: 80,
        registrationOpenDate: '',
        registrationCloseDate: '',
        eligibility: 'Open to students, founders & innovators',
        teamSizeMin: 1,
        teamSizeMax: 4,
        terms: '',
        contactDetails: 'aif@act.edu.in',
        imageUrl: '',
      });
      loadSection();
    }
  };

  const decideBooking = async (id: number, status: 'approved' | 'rejected') => {
    const res = await authFetch(`/api/bookings/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      notify(`Booking ${status}.`, 'success');
      loadSection();
    }
  };

  const addAsset = async (e: FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/assets', {
      method: 'POST',
      body: JSON.stringify(newAsset),
    });
    if (res.ok) {
      notify('Asset registered with QR code.', 'success');
      setNewAsset({
        name: '',
        category: 'Fabrication',
        location: 'AICTE-IDEA Lab',
        specifications: '',
      });
      loadSection();
    }
  };

  const verifyDoc = async (id: number, status: string) => {
    const res = await authFetch(`/api/documents/${id}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      notify(`Document marked ${status}.`, 'success');
      loadSection();
    }
  };

  const addFinance = async (e: FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/finance', {
      method: 'POST',
      body: JSON.stringify({ ...newFinance, amount: Number(newFinance.amount) }),
    });
    if (res.ok) {
      notify('Finance record added.', 'success');
      setNewFinance({
        type: 'funding_request',
        category: 'Seed Grant',
        amount: '50000',
        description: '',
      });
      loadSection();
    }
  };

  const updateFinance = async (id: number, status: string) => {
    const res = await authFetch(`/api/finance/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      notify(`Finance entry marked ${status}.`, 'success');
      loadSection();
    }
  };

  const saveCms = async (key: string) => {
    const payload = cmsDraft[key];
    if (!payload) return;
    const res = await authFetch(`/api/admin/content/${key}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    if (res.ok) notify(`Updated public section "${key}".`, 'success');
    else notify('Failed to update content.', 'error');
  };

  const downloadReport = (
    kind: 'users' | 'startups' | 'visitors' | 'finance' | 'agreements' | 'startupReports',
    format: 'csv' | 'excel' | 'pdf',
  ) => {
    if (!reportsData) return;
    let headers: string[] = [];
    let rows: (string | number | null | undefined)[][] = [];
    let title = '';
    if (kind === 'users') {
      title = 'AIF Registered Users Report';
      headers = ['ID', 'Name', 'Email', 'Category', 'Department', 'Status'];
      rows = (reportsData.users || []).map((u: any) => [
        u.id,
        u.fullName,
        u.email,
        u.category,
        u.department,
        u.status,
      ]);
    } else if (kind === 'startups') {
      title = 'AIF Incubated Startups Report';
      headers = ['ID', 'Name', 'Domain', 'Stage', 'Team Size', 'Public'];
      rows = (reportsData.startups || []).map((s: any) => [
        s.id,
        s.name,
        s.domain,
        s.stage,
        s.teamSize,
        s.isPublic ? 'Yes' : 'No',
      ]);
    } else if (kind === 'visitors') {
      title = 'AIF Visitor Management Report';
      headers = ['Name', 'Organization', 'Host', 'Date', 'Time', 'Status'];
      rows = (reportsData.visitors || []).map((v: any) => [
        v.name,
        v.organization,
        v.hostName,
        v.expectedDate,
        v.expectedTime,
        v.status,
      ]);
    } else if (kind === 'finance') {
      title = 'AIF Finance & Funding Report';
      headers = ['Reference', 'Type', 'Category', 'Amount (INR)', 'Status'];
      rows = (reportsData.finance || []).map((f: any) => [
        f.referenceNo,
        f.type,
        f.category,
        Number(f.amount),
        f.status,
      ]);
    } else if (kind === 'agreements') {
      title = 'AIF Agreements & Signatures Report';
      headers = ['Agreement Code', 'Title', 'Status', 'Signer Name', 'Method', 'Signed Date'];
      rows = (reportsData.agreements || []).map((ag: any) => [
        ag.agreementCode,
        ag.title,
        ag.status,
        ag.signerName || 'Pending',
        ag.signatureMethod || '—',
        ag.signedAt ? formatDate(ag.signedAt) : '—',
      ]);
    } else if (kind === 'startupReports') {
      title = 'AIF Startup Progress Reports';
      headers = ['Startup', 'Type', 'Period Label', 'Status', 'Submitted'];
      rows = (reportsData.startupReports || []).map((sr: any) => [
        sr.startupName || sr.startupId,
        sr.reportType,
        sr.periodLabel,
        sr.status,
        sr.createdAt ? formatDate(sr.createdAt) : '—',
      ]);
    }
    if (format === 'csv') exportToCsv(`aif_${kind}_report`, headers, rows);
    else if (format === 'excel') exportToExcel(`aif_${kind}_report`, kind, headers, rows);
    else exportToPdf(title, 'Agni Incubation Foundation Official Report', headers, rows);
    notify(`Exported ${kind} report (${format.toUpperCase()}).`, 'success');
  };

  // Compute chart helpers for overview
  const categoryData: { category: string; count: number; pct: number }[] = (() => {
    const raw = (overview?.charts?.usersByCategory || []) as { category: string; count: number }[];
    const total = raw.reduce((sum, item) => sum + item.count, 0) || 1;
    return raw.map((item) => ({
      category: humanize(item.category),
      count: item.count,
      pct: Math.round((item.count / total) * 100),
    }));
  })();

  const trendData: { month: string; users: number; registrations: number; total: number }[] =
    overview?.charts?.registrationTrend || [];

  const sectionTitle =
    section === 'dashboard'
      ? 'Admin Dashboard'
      : section === 'incubation'
        ? 'Incubation Management'
        : section === 'roles'
          ? 'Roles and Permissions'
          : humanize(section);

  const sectionSubtitle =
    section === 'dashboard'
      ? 'Overview of AIF operations'
      : section === 'incubation'
        ? 'Manage startup lifecycle stages, onboarding, and tracked milestones'
        : section === 'roles'
          ? 'Server-enforced access control matrix and account role assignments'
          : null;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-navy-900 tracking-tight">
            {sectionTitle}
          </h2>
          {sectionSubtitle && (
            <p className="text-sm text-ink-muted mt-0.5">{sectionSubtitle}</p>
          )}
        </div>
        <button
          onClick={loadSection}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-ink-secondary bg-surface border border-hairline rounded-lg hover:bg-surface-muted transition-colors cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* DASHBOARD OVERVIEW */}
      {section === 'dashboard' && overview && (
        <div className="space-y-6">
          {/* Primary 4-column Icon KPI Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {[
              {
                label: 'Total Users',
                value: overview.stats.totalUsers,
                icon: Users,
                iconBg: 'bg-blue-50 text-royal-600',
              },
              {
                label: 'Active Startups',
                value: overview.stats.activeStartups,
                icon: Rocket,
                iconBg: 'bg-emerald-50 text-emerald-600',
              },
              {
                label: 'Pending Applications',
                value: overview.stats.pendingApplications,
                icon: CalendarClock,
                iconBg: 'bg-amber-50 text-amber-600',
              },
              {
                label: "Today's Entries",
                value: overview.stats.todayCheckIns,
                icon: QrCode,
                iconBg: 'bg-violet-50 text-violet-600',
              },
            ].map((kpi) => {
              const Icon = kpi.icon;
              return (
                <div
                  key={kpi.label}
                  className="bg-surface border border-hairline rounded-2xl p-5 shadow-sm flex flex-col justify-between gap-4"
                >
                  <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${kpi.iconBg}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-mono text-3xl font-bold text-navy-900 tabular-nums leading-none">
                      {kpi.value}
                    </p>
                    <p className="text-xs font-medium text-ink-muted mt-1.5">{kpi.label}</p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Secondary Operational Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: 'Pending Registrations', value: overview.stats.pendingRegistrations, icon: ClipboardCheck },
              { label: 'Currently Inside Campus', value: overview.stats.currentlyInside, icon: UserCheck },
              { label: 'Active Visitors', value: overview.stats.currentVisitors, icon: ShieldCheck },
              { label: 'Pending Facility Bookings', value: overview.stats.pendingBookings, icon: Building2 },
              { label: 'Pending Doc Verifications', value: overview.stats.pendingDocVerifications ?? 0, icon: ShieldCheck },
              { label: 'Pending Agreements', value: overview.stats.pendingAgreements ?? 0, icon: FileText },
              { label: 'Signed Agreements', value: overview.stats.signedAgreements ?? 0, icon: CheckCircle2 },
              { label: 'Progress Reports', value: overview.stats.progressReportsCount ?? 0, icon: Activity },
            ].map((kpi) => {
              const Icon = kpi.icon;
              return (
                <div
                  key={kpi.label}
                  className="bg-surface border border-hairline rounded-xl px-4 py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-ink-muted truncate">{kpi.label}</p>
                    <p className="font-mono text-xl font-semibold text-navy-900 tabular-nums mt-0.5">
                      {kpi.value}
                    </p>
                  </div>
                  <Icon className="w-4 h-4 text-ink-muted shrink-0" />
                </div>
              );
            })}
          </div>

          {/* Charts Row: Registration Trend LineChart + User Categories Donut */}
          <div className="grid lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-surface border border-hairline rounded-2xl p-6 shadow-sm">
              <div className="flex items-center justify-between gap-2 mb-5">
                <div>
                  <h3 className="text-base font-bold text-navy-900">Registration Trend</h3>
                  <p className="text-xs text-ink-muted">New accounts and submitted registrations</p>
                </div>
                <span className="px-3 py-1 text-xs font-medium text-ink-secondary bg-surface-muted border border-hairline rounded-lg">
                  Last 6 Months
                </span>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trendData} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF2" vertical={false} />
                    <XAxis
                      dataKey="month"
                      tick={{ fontSize: 12, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 12, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #E2E8F0',
                        borderRadius: '10px',
                        fontSize: '12px',
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="total"
                      name="Total Signups"
                      stroke="#1E60D5"
                      strokeWidth={3}
                      dot={{ r: 4, fill: '#FFFFFF', stroke: '#1E60D5', strokeWidth: 2 }}
                      activeDot={{ r: 6, fill: '#1E60D5' }}
                    />
                    <Line
                      type="monotone"
                      dataKey="registrations"
                      name="Portal Registrations"
                      stroke="#159E63"
                      strokeWidth={2}
                      strokeDasharray="4 4"
                      dot={{ r: 3, fill: '#159E63' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 bg-surface border border-hairline rounded-2xl p-6 shadow-sm flex flex-col">
              <div className="mb-3">
                <h3 className="text-base font-bold text-navy-900">User Categories</h3>
                <p className="text-xs text-ink-muted">Distribution across registered accounts</p>
              </div>
              {categoryData.length > 0 ? (
                <div className="flex-1 flex flex-col sm:flex-row items-center gap-4">
                  <div className="w-48 h-48 shrink-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={categoryData}
                          dataKey="count"
                          nameKey="category"
                          cx="50%"
                          cy="50%"
                          innerRadius={52}
                          outerRadius={80}
                          paddingAngle={3}
                        >
                          {categoryData.map((item, idx) => (
                            <Cell
                              key={item.category}
                              fill={DONUT_COLORS[idx % DONUT_COLORS.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#FFFFFF',
                            border: '1px solid #E2E8F0',
                            borderRadius: '10px',
                            fontSize: '12px',
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex-1 w-full space-y-2.5">
                    {categoryData.map((item, idx) => (
                      <div key={item.category} className="flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                          />
                          <span className="font-medium text-navy-900 truncate">{item.category}</span>
                        </div>
                        <span className="font-mono font-semibold text-ink-secondary tabular-nums whitespace-nowrap">
                          {item.pct}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex-1 flex items-center justify-center text-sm text-ink-muted py-12">
                  No user category data yet.
                </div>
              )}
            </div>
          </div>

          {/* Bottom Split: Recent Activities + Dark Navy AIF Spotlight Card */}
          <div className="grid lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 bg-surface border border-hairline rounded-2xl overflow-hidden shadow-sm">
              <div className="px-6 py-4 border-b border-hairline flex items-center justify-between">
                <h3 className="text-base font-bold text-navy-900">Recent Activities</h3>
                <span className="text-xs font-medium text-ink-muted">Latest audit entries</span>
              </div>
              <div className="divide-y divide-hairline">
                {(overview.recentActivity || []).slice(0, 6).map((log: any, idx: number) => (
                  <div
                    key={log.id}
                    className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-surface-muted/60 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                          idx % 2 === 0
                            ? 'bg-amber-50 text-amber-600'
                            : 'bg-emerald-50 text-emerald-600'
                        }`}
                      >
                        {idx % 2 === 0 ? (
                          <Sparkles className="w-4 h-4" />
                        ) : (
                          <Activity className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-navy-900 truncate">
                          {humanize(log.action)}
                        </p>
                        <p className="text-xs text-ink-muted truncate">
                          {log.actorEmail} · {humanize(log.entityType)}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-[11px] text-ink-muted tabular-nums whitespace-nowrap shrink-0">
                      {formatDateTime(log.createdAt)}
                    </span>
                  </div>
                ))}
                {(!overview.recentActivity || overview.recentActivity.length === 0) && (
                  <p className="px-6 py-10 text-center text-sm text-ink-muted">
                    No recent activity logged yet.
                  </p>
                )}
              </div>
            </div>

            <div className="lg:col-span-4 relative overflow-hidden rounded-2xl bg-navy-900 text-white p-6 flex flex-col justify-between shadow-sm min-h-[240px]">
              <img
                src={HERO_SPOTLIGHT_IMG}
                alt="Agni Incubation Foundation Campus"
                className="absolute inset-0 w-full h-full object-cover opacity-25 mix-blend-luminosity"
              />
              <div className="absolute inset-0 bg-gradient-to-br from-navy-950/90 via-navy-900/80 to-royal-700/70" />
              <div className="relative z-10 space-y-2">
                <div className="inline-flex items-center gap-1.5 text-gold-400 text-xs font-semibold">
                  <Rocket className="w-4 h-4" />
                  <span>Agni College of Technology</span>
                </div>
                <h3 className="font-display text-2xl font-bold leading-tight">
                  Agni Incubation Foundation
                </h3>
                <p className="text-sm text-slate-200/90">
                  Building Tomorrow&apos;s Innovators
                </p>
              </div>
              <div className="relative z-10 pt-5 mt-5 border-t border-white/15 grid grid-cols-2 gap-4">
                <div>
                  <p className="font-mono text-2xl font-bold text-gold-400 tabular-nums">
                    {overview.stats.upcomingEvents}
                  </p>
                  <p className="text-[11px] text-slate-300">Upcoming Events</p>
                </div>
                <div>
                  <p className="font-mono text-2xl font-bold text-white tabular-nums">
                    {overview.stats.upcomingMeetings}
                  </p>
                  <p className="text-[11px] text-slate-300">Mentor Meetings</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* USER MANAGEMENT */}
      {section === 'users' && (
        <div className="space-y-4">
          <div className="flex gap-2 max-w-md">
            <input
              type="search"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search name, email, register number..."
              className="flex-1 px-3.5 py-2 text-sm bg-surface border border-hairline rounded-lg focus:outline-none focus:ring-2 focus:ring-royal-600/30"
            />
            <button
              onClick={loadSection}
              className="px-4 py-2 text-sm font-semibold text-white bg-navy-900 rounded-lg hover:bg-navy-800 cursor-pointer"
            >
              Search
            </button>
          </div>
          <div className="bg-surface border border-hairline rounded-2xl overflow-x-auto shadow-sm">
            <table className="w-full text-sm text-left">
              <thead className="bg-surface-muted text-xs text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">Name / Email</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Assigned Roles</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-surface-muted/40">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-navy-900">{u.fullName}</p>
                      <p className="text-xs text-ink-muted">{u.email}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">{humanize(u.category)}</td>
                    <td className="px-4 py-3 text-xs font-medium text-royal-600">
                      {u.roles.map((r) => ROLE_LABELS[r] || r).join(', ')}
                    </td>
                    <td className={`px-4 py-3 text-xs font-semibold ${statusColorClass(u.status)}`}>
                      {humanize(u.status)}
                    </td>
                    <td className="px-4 py-3 text-right space-x-3 whitespace-nowrap">
                      <button
                        onClick={() => {
                          setEditingRolesUser(u);
                          setDraftRoles(u.roles);
                        }}
                        className="text-xs font-semibold text-royal-600 hover:underline cursor-pointer"
                      >
                        Roles
                      </button>
                      <button
                        onClick={() =>
                          updateUserStatus(u.id, u.status === 'active' ? 'suspended' : 'active')
                        }
                        className="text-xs font-medium text-ink-secondary hover:text-navy-900 cursor-pointer"
                      >
                        {u.status === 'active' ? 'Suspend' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
                {users.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-ink-muted">
                      No matching user accounts found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ROLES AND PERMISSIONS */}
      {section === 'roles' && (
        <div className="space-y-6">
          {isSuperAdmin && (
            <form
              onSubmit={provisionAdminAccount}
              className="bg-navy-900 text-white rounded-2xl p-6 shadow-sm space-y-4 border-l-4 border-gold-400"
            >
              <div>
                <h3 className="font-display text-base font-bold">
                  Provision Administrator Account (Super Admin Only)
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  Admin accounts cannot be created through public registration. Pre-assign an authorized email and admin role below.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <input
                  required
                  placeholder="Full Name"
                  value={newAdminForm.fullName}
                  onChange={(e) => setNewAdminForm({ ...newAdminForm, fullName: e.target.value })}
                  className="px-3 py-2 text-sm rounded-lg bg-surface text-ink border border-hairline"
                />
                <input
                  required
                  type="email"
                  placeholder="Admin Email"
                  value={newAdminForm.email}
                  onChange={(e) => setNewAdminForm({ ...newAdminForm, email: e.target.value })}
                  className="px-3 py-2 text-sm rounded-lg bg-surface text-ink border border-hairline"
                />
                <select
                  value={newAdminForm.role}
                  onChange={(e) => setNewAdminForm({ ...newAdminForm, role: e.target.value })}
                  className="px-3 py-2 text-sm rounded-lg bg-surface text-ink border border-hairline"
                >
                  <option value="director">CEO / Director</option>
                  <option value="incubation_manager">Incubation Manager</option>
                  <option value="incubation_associate">Incubation Associate</option>
                  <option value="office_staff">Office Staff (Admin)</option>
                  <option value="security">Security / Reception</option>
                  <option value="super_admin">Super Admin</option>
                </select>
                <input
                  placeholder="Department"
                  value={newAdminForm.department}
                  onChange={(e) => setNewAdminForm({ ...newAdminForm, department: e.target.value })}
                  className="px-3 py-2 text-sm rounded-lg bg-surface text-ink border border-hairline"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-bold text-navy-950 bg-gold-400 hover:bg-gold-500 rounded-lg cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Create Admin
                </button>
              </div>
            </form>
          )}
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {ROLE_PERMISSION_MATRIX.map((entry) => {
              const memberCount = users.filter((u) => u.roles.includes(entry.role)).length;
              return (
                <div
                  key={entry.role}
                  className="bg-surface border border-hairline rounded-2xl p-5 shadow-sm flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-navy-900 text-gold-400 flex items-center justify-center shrink-0">
                          <Lock className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-navy-900 truncate">
                            {ROLE_LABELS[entry.role] || humanize(entry.role)}
                          </h3>
                          <p className="text-[11px] text-ink-muted truncate">{entry.scope}</p>
                        </div>
                      </div>
                      <span className="font-mono text-xs font-semibold text-royal-600 bg-blue-50 px-2 py-0.5 rounded-md tabular-nums shrink-0">
                        {memberCount}
                      </span>
                    </div>
                    <ul className="mt-4 space-y-1.5">
                      {entry.capabilities.map((cap) => (
                        <li
                          key={cap}
                          className="flex items-start gap-2 text-xs text-ink-secondary"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{cap}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="bg-surface border border-hairline rounded-2xl overflow-x-auto shadow-sm">
            <div className="px-5 py-4 border-b border-hairline flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-navy-900">Quick Role Assignment</h3>
                <p className="text-xs text-ink-muted">Assign or revoke server-enforced roles for active accounts</p>
              </div>
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Filter accounts..."
                className="px-3 py-1.5 text-xs bg-surface border border-hairline rounded-lg w-56"
              />
            </div>
            <table className="w-full text-sm text-left">
              <thead className="bg-surface-muted text-xs text-ink-secondary">
                <tr>
                  <th className="px-4 py-2.5">User</th>
                  <th className="px-4 py-2.5">Current Roles</th>
                  <th className="px-4 py-2.5 text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-navy-900">{u.fullName}</p>
                      <p className="text-xs text-ink-muted">{u.email}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-royal-600 font-medium">
                      {u.roles.map((r) => ROLE_LABELS[r] || r).join(', ')}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => {
                          setEditingRolesUser(u);
                          setDraftRoles(u.roles);
                        }}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-navy-900 hover:bg-navy-800 rounded-lg cursor-pointer"
                      >
                        Edit Roles
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SHARED ROLE EDIT MODAL */}
      {editingRolesUser && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-navy-950/50 p-4">
          <div className="bg-surface border border-hairline rounded-2xl p-6 max-w-md w-full space-y-4 shadow-xl">
            <h3 className="font-display text-lg font-bold text-navy-900">
              Manage Roles: {editingRolesUser.fullName}
            </h3>
            <div className="grid grid-cols-2 gap-2.5 max-h-64 overflow-y-auto">
              {ALL_ROLES.map((r) => (
                <label key={r} className="flex items-center gap-2 text-xs text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftRoles.includes(r)}
                    onChange={(e) => {
                      if (e.target.checked) setDraftRoles([...draftRoles, r]);
                      else setDraftRoles(draftRoles.filter((x) => x !== r));
                    }}
                  />
                  {ROLE_LABELS[r]}
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-hairline">
              <button
                onClick={() => setEditingRolesUser(null)}
                className="px-4 py-2 text-xs font-medium border border-hairline rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={saveUserRoles}
                className="px-4 py-2 text-xs font-semibold text-white bg-navy-900 rounded-lg cursor-pointer"
              >
                Save Roles
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REGISTRATIONS */}
      {section === 'registrations' && (
        <div className="bg-surface border border-hairline rounded-2xl overflow-x-auto shadow-sm">
          <table className="w-full text-sm text-left">
            <thead className="bg-surface-muted text-xs text-ink-secondary">
              <tr>
                <th className="px-4 py-3">Ref</th>
                <th className="px-4 py-3">Applicant</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Organization / Dept</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Decision</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {registrations.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-mono text-xs tabular-nums">{r.referenceCode}</td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-navy-900">{r.applicantName}</p>
                    <p className="text-xs text-ink-muted">{r.applicantEmail}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">{humanize(r.category)}</td>
                  <td className="px-4 py-3 text-xs text-ink-secondary">
                    {r.department || r.organization || '—'}
                  </td>
                  <td className={`px-4 py-3 text-xs font-semibold ${statusColorClass(r.status)}`}>
                    {humanize(r.status)}
                  </td>
                  <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                    {r.status === 'pending' && (
                      <>
                        <button
                          onClick={() => reviewRegistration(r.id, 'approved')}
                          className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => reviewRegistration(r.id, 'rejected')}
                          className="text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                        >
                          Reject
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
              {registrations.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-ink-muted">
                    No registrations submitted yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* STARTUP APPLICATIONS & COMMITTEE */}
      {(section === 'applications' || section === 'committee') && (
        <div className="space-y-6">
          <div className="bg-surface border border-hairline rounded-2xl overflow-x-auto shadow-sm">
            <table className="w-full text-sm text-left">
              <thead className="bg-surface-muted text-xs text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Startup / Applicant</th>
                  <th className="px-4 py-3">PAN &amp; Docs</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Workflow Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {applications.map((app) => (
                  <tr key={app.id}>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums whitespace-nowrap">
                      {app.applicationCode}
                      {app.applicantType && (
                        <span className="block font-sans text-[11px] text-ink-muted">
                          {APPLICANT_TYPE_LABELS[app.applicantType] || humanize(app.applicantType)}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-navy-900">
                        {app.step1Details?.startupName || 'Draft'}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {app.applicantName} · {app.step1Details?.domain}
                      </p>
                      {app.meetingScheduledAt && (
                        <p className="text-[11px] text-royal-600 mt-0.5">
                          Meeting: {app.meetingScheduledAt}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[11px] space-y-1 whitespace-nowrap">
                      <div className="font-mono text-ink-secondary">
                        {app.panNumberMasked || 'No PAN'}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`font-semibold ${statusColorClass(app.panVerifiedStatus || 'pending')}`}>
                          PAN: {humanize(app.panVerifiedStatus || 'pending')}
                        </span>
                        <span className={`font-semibold ${statusColorClass(app.docVerifiedStatus || 'pending')}`}>
                          Doc: {humanize(app.docVerifiedStatus || 'pending')}
                        </span>
                      </div>
                    </td>
                    <td className={`px-4 py-3 text-xs font-semibold whitespace-nowrap ${statusColorClass(app.status)}`}>
                      {APP_STATUS_LABELS[app.status] || humanize(app.status)}
                    </td>
                    <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                      <button
                        onClick={() => openVerifyApp(app)}
                        className="text-xs font-semibold text-navy-900 hover:underline cursor-pointer"
                      >
                        Verify / Assign
                      </button>
                      <button
                        onClick={() => setSelectedApp(app)}
                        className="text-xs font-semibold text-royal-600 hover:underline cursor-pointer"
                      >
                        Evaluate
                      </button>
                      <button
                        onClick={() => generateAgreementForApp(app.id)}
                        className="text-xs font-semibold text-amber-700 hover:underline cursor-pointer"
                      >
                        Send Agreement
                      </button>
                      <button
                        onClick={() => advanceAppStage(app.id, 'committee_evaluation')}
                        className="text-xs text-ink-secondary hover:text-navy-900 cursor-pointer"
                      >
                        Committee
                      </button>
                      <button
                        onClick={() => printApplicationAnnexure1(app)}
                        className="inline-flex items-center gap-1 text-xs text-ink-secondary hover:text-navy-900 cursor-pointer"
                        title="Print Annexure 1 PDF"
                      >
                        <Printer className="w-3 h-3" /> Annexure 1
                      </button>
                      <button
                        onClick={() => printApplicationIpWorksheet(app)}
                        className="inline-flex items-center gap-1 text-xs text-ink-secondary hover:text-navy-900 cursor-pointer"
                        title="Print IP Declaration Worksheet PDF"
                      >
                        <Printer className="w-3 h-3" /> IP Sheet
                      </button>
                      <button
                        onClick={() => advanceAppStage(app.id, 'approved', true)}
                        className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                      >
                        Approve &amp; Onboard
                      </button>
                    </td>
                  </tr>
                ))}
                {applications.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-ink-muted">
                      No startup applications in queue.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {verifyTarget && (
            <form
              onSubmit={saveVerifyApp}
              className="bg-surface border border-hairline rounded-2xl p-6 space-y-4 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-base font-bold text-navy-900">
                    Verify, Assign &amp; Schedule: {verifyTarget.applicationCode}
                  </h3>
                  <p className="text-xs text-ink-muted">
                    {verifyTarget.step1Details?.startupName} · Masked PAN: {verifyTarget.panNumberMasked || 'Not provided'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setVerifyTarget(null)}
                  className="text-xs text-ink-muted cursor-pointer"
                >
                  Close
                </button>
              </div>
              <div className="grid sm:grid-cols-3 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="font-semibold text-navy-900">PAN Verification</span>
                  <select
                    value={verifyForm.panVerifiedStatus}
                    onChange={(e) =>
                      setVerifyForm({ ...verifyForm, panVerifiedStatus: e.target.value as any })
                    }
                    className="w-full px-3 py-2 text-sm border border-hairline rounded-lg bg-surface"
                  >
                    <option value="pending">Pending</option>
                    <option value="verified">Verified</option>
                    <option value="correction_required">Correction Required</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-navy-900">Document Verification</span>
                  <select
                    value={verifyForm.docVerifiedStatus}
                    onChange={(e) =>
                      setVerifyForm({ ...verifyForm, docVerifiedStatus: e.target.value as any })
                    }
                    className="w-full px-3 py-2 text-sm border border-hairline rounded-lg bg-surface"
                  >
                    <option value="pending">Pending</option>
                    <option value="verified">Verified</option>
                    <option value="correction_required">Correction Required</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-navy-900">Assign Evaluator</span>
                  <select
                    value={verifyForm.assignedEvaluatorId}
                    onChange={(e) =>
                      setVerifyForm({ ...verifyForm, assignedEvaluatorId: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-hairline rounded-lg bg-surface"
                  >
                    <option value="">Unassigned</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.fullName} ({u.roles.map((r) => ROLE_LABELS[r] || r).join(', ')})
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="font-semibold text-navy-900">Interview / Meeting Schedule</span>
                  <input
                    placeholder="e.g. 2027-01-15 11:00 AM — AIF Board Room"
                    value={verifyForm.meetingScheduledAt}
                    onChange={(e) =>
                      setVerifyForm({ ...verifyForm, meetingScheduledAt: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-hairline rounded-lg"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-navy-900">Meeting Notes</span>
                  <input
                    placeholder="Optional agenda or panel notes"
                    value={verifyForm.meetingNotes}
                    onChange={(e) => setVerifyForm({ ...verifyForm, meetingNotes: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-hairline rounded-lg"
                  />
                </label>
              </div>
              <textarea
                rows={2}
                placeholder="Correction request message (if filled, notifies applicant and marks Info Required)..."
                value={verifyForm.correctionRequest}
                onChange={(e) => setVerifyForm({ ...verifyForm, correctionRequest: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-hairline rounded-lg"
              />
              <button
                type="submit"
                className="px-5 py-2 text-sm font-semibold text-white bg-navy-900 rounded-lg cursor-pointer"
              >
                Save Verification &amp; Assignment
              </button>
            </form>
          )}

          {selectedApp && (
            <form
              onSubmit={submitEvaluation}
              className="bg-surface border border-hairline rounded-2xl p-6 space-y-4 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-navy-900">
                  Committee Evaluation: {selectedApp.applicationCode} (
                  {selectedApp.step1Details?.startupName})
                </h3>
                <button
                  type="button"
                  onClick={() => setSelectedApp(null)}
                  className="text-xs text-ink-muted cursor-pointer"
                >
                  Close
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <label>
                  Innovation (/25)
                  <input
                    type="number"
                    min={0}
                    max={25}
                    value={evalForm.innovationScore}
                    onChange={(e) =>
                      setEvalForm({ ...evalForm, innovationScore: Number(e.target.value) })
                    }
                    className="mt-1 w-full px-3 py-2 border border-hairline rounded-lg text-sm"
                  />
                </label>
                <label>
                  Market (/25)
                  <input
                    type="number"
                    min={0}
                    max={25}
                    value={evalForm.marketScore}
                    onChange={(e) =>
                      setEvalForm({ ...evalForm, marketScore: Number(e.target.value) })
                    }
                    className="mt-1 w-full px-3 py-2 border border-hairline rounded-lg text-sm"
                  />
                </label>
                <label>
                  Team (/25)
                  <input
                    type="number"
                    min={0}
                    max={25}
                    value={evalForm.teamScore}
                    onChange={(e) =>
                      setEvalForm({ ...evalForm, teamScore: Number(e.target.value) })
                    }
                    className="mt-1 w-full px-3 py-2 border border-hairline rounded-lg text-sm"
                  />
                </label>
                <label>
                  Feasibility (/25)
                  <input
                    type="number"
                    min={0}
                    max={25}
                    value={evalForm.feasibilityScore}
                    onChange={(e) =>
                      setEvalForm({ ...evalForm, feasibilityScore: Number(e.target.value) })
                    }
                    className="mt-1 w-full px-3 py-2 border border-hairline rounded-lg text-sm"
                  />
                </label>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <select
                  value={evalForm.recommendation}
                  onChange={(e) => setEvalForm({ ...evalForm, recommendation: e.target.value })}
                  className="px-3 py-2 text-sm border border-hairline rounded-lg bg-surface"
                >
                  <option value="approved">Recommend: Approved</option>
                  <option value="approved_conditions">Recommend: Approved with Conditions</option>
                  <option value="deferred">Recommend: Deferred</option>
                  <option value="info_required">Recommend: Additional Info Required</option>
                  <option value="rejected">Recommend: Rejected</option>
                </select>
                <label className="flex items-center gap-2 text-xs text-ink-secondary">
                  <input
                    type="checkbox"
                    checked={evalForm.conflictOfInterest}
                    onChange={(e) =>
                      setEvalForm({ ...evalForm, conflictOfInterest: e.target.checked })
                    }
                  />
                  Declare conflict of interest
                </label>
              </div>
              <textarea
                placeholder="Evaluation comments & conditions..."
                rows={3}
                value={evalForm.comments}
                onChange={(e) => setEvalForm({ ...evalForm, comments: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-hairline rounded-lg"
              />
              <button
                type="submit"
                className="px-5 py-2 text-sm font-semibold text-white bg-navy-900 rounded-lg cursor-pointer"
              >
                Save Evaluation Score
              </button>
            </form>
          )}

          {evaluations.length > 0 && (
            <div className="bg-surface border border-hairline rounded-2xl overflow-x-auto shadow-sm">
              <div className="px-5 py-3 border-b border-hairline text-sm font-bold text-navy-900">
                Recorded Evaluations
              </div>
              <table className="w-full text-sm text-left">
                <tbody className="divide-y divide-hairline">
                  {evaluations.map((ev) => (
                    <tr key={ev.id}>
                      <td className="px-4 py-3 font-mono text-xs">{ev.applicationCode}</td>
                      <td className="px-4 py-3">{ev.evaluatorName}</td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums">
                        {ev.innovationScore + ev.marketScore + ev.teamScore + ev.feasibilityScore}
                        /100
                      </td>
                      <td
                        className={`px-4 py-3 text-xs font-semibold ${statusColorClass(
                          ev.recommendation,
                        )}`}
                      >
                        {APP_STATUS_LABELS[ev.recommendation] || ev.recommendation}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* INCUBATION MANAGEMENT */}
      {section === 'incubation' && (
        <div className="space-y-6">
          {/* Lifecycle Stage Summary Strip */}
          <div className="bg-surface border border-hairline rounded-2xl p-5 shadow-sm overflow-x-auto">
            <h3 className="text-sm font-bold text-navy-900 mb-4">Incubation Lifecycle Pipeline</h3>
            <div className="grid grid-cols-7 gap-2 min-w-[700px]">
              {STAGE_ORDER.map((stage, idx) => {
                const count = startups.filter((s) => s.stage === stage).length;
                return (
                  <div
                    key={stage}
                    className="bg-canvas border border-hairline rounded-xl p-3 text-center flex flex-col items-center gap-1"
                  >
                    <span className="w-6 h-6 rounded-full bg-navy-900 text-gold-400 text-[11px] font-bold flex items-center justify-center">
                      {idx + 1}
                    </span>
                    <p className="text-[11px] font-semibold text-navy-900 leading-tight mt-1">
                      {STAGE_LABELS[stage]}
                    </p>
                    <p className="font-mono text-xl font-bold text-royal-600 tabular-nums">
                      {count}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Startups Stage Management Table */}
          <div className="bg-surface border border-hairline rounded-2xl overflow-x-auto shadow-sm">
            <div className="px-5 py-4 border-b border-hairline flex items-center justify-between">
              <h3 className="text-sm font-bold text-navy-900">Active Incubated Ventures</h3>
              <span className="text-xs text-ink-muted">{startups.length} total ventures</span>
            </div>
            <table className="w-full text-sm text-left">
              <thead className="bg-surface-muted text-xs text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">Venture</th>
                  <th className="px-4 py-3">Domain</th>
                  <th className="px-4 py-3">Tenure</th>
                  <th className="px-4 py-3">Stage Progression</th>
                  <th className="px-4 py-3">Milestones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {startups.map((st) => {
                  const sMilestones = milestones.filter((m) => m.startupId === st.id);
                  const completed = sMilestones.filter((m) => m.status === 'approved').length;
                  return (
                    <tr key={st.id}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-navy-900">{st.name}</p>
                        <p className="text-xs text-ink-muted line-clamp-1">{st.description}</p>
                      </td>
                      <td className="px-4 py-3 text-xs">{st.domain}</td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums">
                        {st.tenureMonths || 12} mo
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={st.stage || 'ideation'}
                          onChange={(e) => updateStartupStage(st.id, e.target.value)}
                          className="px-2.5 py-1.5 text-xs font-medium border border-hairline rounded-lg bg-surface"
                        >
                          {STAGE_ORDER.map((k) => (
                            <option key={k} value={k}>
                              {STAGE_LABELS[k]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums text-royal-600">
                        {completed}/{sMilestones.length} approved
                      </td>
                    </tr>
                  );
                })}
                {startups.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-ink-muted">
                      No incubated startups found yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Add Milestone Form */}
          <form
            onSubmit={createMilestone}
            className="bg-surface border border-hairline rounded-2xl p-6 space-y-4 shadow-sm"
          >
            <h3 className="text-sm font-bold text-navy-900">Assign New Incubation Milestone</h3>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <select
                required
                value={newMilestone.startupId}
                onChange={(e) => setNewMilestone({ ...newMilestone, startupId: e.target.value })}
                className="px-3 py-2 text-sm border border-hairline rounded-lg bg-surface"
              >
                <option value="">Select Startup</option>
                {startups.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <input
                required
                placeholder="Milestone Title"
                value={newMilestone.title}
                onChange={(e) => setNewMilestone({ ...newMilestone, title: e.target.value })}
                className="px-3 py-2 text-sm border border-hairline rounded-lg"
              />
              <input
                type="date"
                required
                value={newMilestone.startDate}
                onChange={(e) => setNewMilestone({ ...newMilestone, startDate: e.target.value })}
                className="px-3 py-2 text-sm border border-hairline rounded-lg"
              />
              <input
                type="date"
                required
                value={newMilestone.targetDate}
                onChange={(e) => setNewMilestone({ ...newMilestone, targetDate: e.target.value })}
                className="px-3 py-2 text-sm border border-hairline rounded-lg"
              />
              <input
                placeholder="Deliverables"
                value={newMilestone.deliverables}
                onChange={(e) => setNewMilestone({ ...newMilestone, deliverables: e.target.value })}
                className="sm:col-span-2 px-3 py-2 text-sm border border-hairline rounded-lg"
              />
              <input
                placeholder="Assigned Owner"
                value={newMilestone.assignedTo}
                onChange={(e) => setNewMilestone({ ...newMilestone, assignedTo: e.target.value })}
                className="px-3 py-2 text-sm border border-hairline rounded-lg"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-royal-600 hover:bg-royal-700 rounded-lg cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Milestone
              </button>
            </div>
          </form>

          {/* Milestone Tracking Table */}
          <div className="bg-surface border border-hairline rounded-2xl overflow-x-auto shadow-sm">
            <div className="px-5 py-4 border-b border-hairline text-sm font-bold text-navy-900">
              Tracked Milestones
            </div>
            <table className="w-full text-sm text-left">
              <thead className="bg-surface-muted text-xs text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">Startup / Milestone</th>
                  <th className="px-4 py-3">Target Date</th>
                  <th className="px-4 py-3">Progress</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {milestones.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-navy-900">{m.title}</p>
                      <p className="text-xs text-ink-muted">
                        {m.startupName}
                        {m.deliverables ? ` · ${m.deliverables}` : ''}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums">
                      {formatDate(m.targetDate)}
                    </td>
                    <td className="px-4 py-3 w-40">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-royal-600 rounded-full"
                            style={{ width: `${m.progressPct}%` }}
                          />
                        </div>
                        <span className="font-mono text-xs tabular-nums w-9 text-right">
                          {m.progressPct}%
                        </span>
                      </div>
                    </td>
                    <td className={`px-4 py-3 text-xs font-semibold ${statusColorClass(m.status)}`}>
                      {humanize(m.status)}
                    </td>
                    <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap text-xs">
                      <button
                        onClick={() => updateMilestone(m.id, 'approved', 100)}
                        className="font-semibold text-emerald-700 hover:underline cursor-pointer"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => updateMilestone(m.id, 'delayed', m.progressPct)}
                        className="font-semibold text-amber-700 hover:underline cursor-pointer"
                      >
                        Flag Delay
                      </button>
                    </td>
                  </tr>
                ))}
                {milestones.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-ink-muted">
                      No milestones assigned yet. Create one above to begin tracking.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* STARTUPS */}
      {section === 'startups' && (
        <div className="space-y-6">
          <form
            onSubmit={createStartup}
            className="bg-surface border border-hairline rounded-2xl p-5 grid sm:grid-cols-3 gap-3 shadow-sm"
          >
            <input
              required
              placeholder="Startup / Company Name"
              value={newStartup.name}
              onChange={(e) => setNewStartup({ ...newStartup, name: e.target.value })}
              className="px-3 py-2 text-sm border border-hairline rounded-lg"
            />
            <input
              required
              placeholder="Domain / Industry"
              value={newStartup.domain}
              onChange={(e) => setNewStartup({ ...newStartup, domain: e.target.value })}
              className="px-3 py-2 text-sm border border-hairline rounded-lg"
            />
            <select
              value={newStartup.stage}
              onChange={(e) => setNewStartup({ ...newStartup, stage: e.target.value })}
              className="px-3 py-2 text-sm border border-hairline rounded-lg bg-surface"
            >
              {Object.entries(STAGE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <input
              placeholder="Founder Name(s)"
              value={newStartup.founderNames}
              onChange={(e) => setNewStartup({ ...newStartup, founderNames: e.target.value })}
              className="px-3 py-2 text-sm border border-hairline rounded-lg"
            />
            <input
              type="number"
              min={2010}
              max={2035}
              placeholder="Incubation Year"
              value={newStartup.incubationYear}
              onChange={(e) =>
                setNewStartup({ ...newStartup, incubationYear: Number(e.target.value) })
              }
              className="px-3 py-2 text-sm border border-hairline rounded-lg"
            />
            <input
              placeholder="Logo URL (optional)"
              value={newStartup.logoUrl}
              onChange={(e) => setNewStartup({ ...newStartup, logoUrl: e.target.value })}
              className="px-3 py-2 text-sm border border-hairline rounded-lg"
            />
            <select
              value={newStartup.cohortType}
              onChange={(e) =>
                setNewStartup({
                  ...newStartup,
                  cohortType: e.target.value as 'current' | 'graduated',
                })
              }
              className="px-3 py-2 text-sm border border-hairline rounded-lg bg-surface"
            >
              <option value="current">Current Startup</option>
              <option value="graduated">Graduated Startup</option>
            </select>
            <input
              type="url"
              placeholder="Official Website URL (https://...)"
              value={newStartup.website}
              onChange={(e) => setNewStartup({ ...newStartup, website: e.target.value })}
              className="px-3 py-2 text-sm border border-hairline rounded-lg"
            />
            <input
              type="url"
              placeholder="Company LinkedIn URL"
              value={newStartup.linkedinUrl}
              onChange={(e) => setNewStartup({ ...newStartup, linkedinUrl: e.target.value })}
              className="px-3 py-2 text-sm border border-hairline rounded-lg"
            />
            <input
              type="url"
              placeholder="Founder LinkedIn URL (optional)"
              value={newStartup.founderLinkedinUrl}
              onChange={(e) => setNewStartup({ ...newStartup, founderLinkedinUrl: e.target.value })}
              className="px-3 py-2 text-sm border border-hairline rounded-lg"
            />
            <input
              type="url"
              placeholder="Founder Portfolio URL (optional)"
              value={newStartup.founderWebsiteUrl}
              onChange={(e) => setNewStartup({ ...newStartup, founderWebsiteUrl: e.target.value })}
              className="px-3 py-2 text-sm border border-hairline rounded-lg"
            />
            <input
              type="number"
              min={0}
              placeholder="Display Order (0 = first)"
              value={newStartup.sortOrder}
              onChange={(e) =>
                setNewStartup({ ...newStartup, sortOrder: Number(e.target.value) })
              }
              className="px-3 py-2 text-sm border border-hairline rounded-lg"
            />
            <input
              required
              placeholder="Short Description"
              value={newStartup.description}
              onChange={(e) => setNewStartup({ ...newStartup, description: e.target.value })}
              className="sm:col-span-2 px-3 py-2 text-sm border border-hairline rounded-lg"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-navy-900 rounded-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add Startup
            </button>
          </form>

          {editingStartup && (
            <form
              onSubmit={saveEditStartup}
              className="bg-blue-50/60 border border-royal-200 rounded-2xl p-5 grid sm:grid-cols-3 gap-3 shadow-sm"
            >
              <div className="sm:col-span-3 flex items-center justify-between">
                <h3 className="text-sm font-bold text-navy-900">
                  Edit Startup Details: {editingStartup.name}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingStartup(null)}
                  className="text-xs font-semibold text-ink-muted hover:text-navy-900 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
              <input
                required
                placeholder="Startup Name"
                value={editingStartup.name}
                onChange={(e) => setEditingStartup({ ...editingStartup, name: e.target.value })}
                className="px-3 py-2 text-sm border border-hairline rounded-lg bg-surface"
              />
              <input
                required
                placeholder="Domain"
                value={editingStartup.domain}
                onChange={(e) => setEditingStartup({ ...editingStartup, domain: e.target.value })}
                className="px-3 py-2 text-sm border border-hairline rounded-lg bg-surface"
              />
              <input
                placeholder="Incubation Year"
                type="number"
                value={editingStartup.incubationYear}
                onChange={(e) =>
                  setEditingStartup({ ...editingStartup, incubationYear: e.target.value })
                }
                className="px-3 py-2 text-sm border border-hairline rounded-lg bg-surface"
              />
              <input
                placeholder="Founder Names"
                value={editingStartup.founderNames}
                onChange={(e) =>
                  setEditingStartup({ ...editingStartup, founderNames: e.target.value })
                }
                className="px-3 py-2 text-sm border border-hairline rounded-lg bg-surface"
              />
              <select
                value={editingStartup.cohortType}
                onChange={(e) =>
                  setEditingStartup({
                    ...editingStartup,
                    cohortType: e.target.value as 'current' | 'graduated',
                  })
                }
                className="px-3 py-2 text-sm border border-hairline rounded-lg bg-surface"
              >
                <option value="current">Current Startup</option>
                <option value="graduated">Graduated Startup</option>
              </select>
              <input
                type="number"
                min={0}
                placeholder="Display Order"
                value={editingStartup.sortOrder}
                onChange={(e) =>
                  setEditingStartup({ ...editingStartup, sortOrder: e.target.value })
                }
                className="px-3 py-2 text-sm border border-hairline rounded-lg bg-surface"
              />
              <input
                placeholder="Logo Image URL"
                value={editingStartup.logoUrl}
                onChange={(e) => setEditingStartup({ ...editingStartup, logoUrl: e.target.value })}
                className="px-3 py-2 text-sm border border-hairline rounded-lg bg-surface"
              />
              <input
                type="url"
                placeholder="Official Website URL"
                value={editingStartup.website}
                onChange={(e) => setEditingStartup({ ...editingStartup, website: e.target.value })}
                className="px-3 py-2 text-sm border border-hairline rounded-lg bg-surface"
              />
              <input
                type="url"
                placeholder="Company LinkedIn URL"
                value={editingStartup.linkedinUrl}
                onChange={(e) =>
                  setEditingStartup({ ...editingStartup, linkedinUrl: e.target.value })
                }
                className="px-3 py-2 text-sm border border-hairline rounded-lg bg-surface"
              />
              <input
                type="url"
                placeholder="Founder LinkedIn URL"
                value={editingStartup.founderLinkedinUrl}
                onChange={(e) =>
                  setEditingStartup({ ...editingStartup, founderLinkedinUrl: e.target.value })
                }
                className="px-3 py-2 text-sm border border-hairline rounded-lg bg-surface"
              />
              <input
                type="url"
                placeholder="Founder Portfolio URL"
                value={editingStartup.founderWebsiteUrl}
                onChange={(e) =>
                  setEditingStartup({ ...editingStartup, founderWebsiteUrl: e.target.value })
                }
                className="px-3 py-2 text-sm border border-hairline rounded-lg bg-surface"
              />
              <input
                required
                placeholder="Short Description"
                value={editingStartup.description}
                onChange={(e) =>
                  setEditingStartup({ ...editingStartup, description: e.target.value })
                }
                className="sm:col-span-2 px-3 py-2 text-sm border border-hairline rounded-lg bg-surface"
              />
              <button
                type="submit"
                className="px-4 py-2 text-sm font-semibold text-white bg-royal-600 hover:bg-royal-700 rounded-lg cursor-pointer"
              >
                Save Changes
              </button>
            </form>
          )}

          <div className="bg-surface border border-hairline rounded-2xl overflow-x-auto shadow-sm">
            <table className="w-full text-sm text-left">
              <thead className="bg-surface-muted text-xs text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">Startup / Founders</th>
                  <th className="px-4 py-3">Cohort &amp; Order</th>
                  <th className="px-4 py-3">Lifecycle Stage</th>
                  <th className="px-4 py-3">Approval</th>
                  <th className="px-4 py-3 text-right">Homepage &amp; Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {startups.map((st) => (
                  <tr key={st.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-navy-900">{st.name}</p>
                      <p className="text-xs text-ink-muted">
                        {st.founderNames || 'Founder not specified'}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        {normalizeSafeUrl(st.website) && (
                          <a
                            href={normalizeSafeUrl(st.website)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-0.5 text-[11px] font-medium text-royal-600 hover:underline"
                          >
                            <Globe className="w-3 h-3" /> Web <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                        {normalizeSafeUrl(st.linkedinUrl) && (
                          <a
                            href={normalizeSafeUrl(st.linkedinUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#0A66C2] hover:underline"
                          >
                            <Linkedin className="w-3 h-3" /> LinkedIn
                          </a>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span className="block font-medium text-navy-900">
                        {st.cohortType === 'graduated' || st.stage === 'graduated' ? 'Graduated' : 'Current'}
                      </span>
                      <span className="font-mono text-ink-muted">
                        {st.domain} · Order #{st.sortOrder ?? 0}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={st.stage || 'ideation'}
                        onChange={(e) => updateStartupStage(st.id, e.target.value)}
                        className="px-2 py-1 text-xs border border-hairline rounded bg-surface"
                      >
                        {Object.entries(STAGE_LABELS).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={st.approvalStatus || 'approved'}
                        onChange={(e) =>
                          updateStartupFields(st.id, { approvalStatus: e.target.value })
                        }
                        className="px-2 py-1 text-xs border border-hairline rounded bg-surface"
                      >
                        <option value="pending">Pending</option>
                        <option value="approved">Approved</option>
                        <option value="rejected">Rejected</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right space-x-3 whitespace-nowrap text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          setEditingStartup({
                            id: st.id,
                            name: st.name || '',
                            domain: st.domain || '',
                            description: st.description || '',
                            founderNames: st.founderNames || '',
                            incubationYear: st.incubationYear ? String(st.incubationYear) : '',
                            logoUrl: st.logoUrl || '',
                            website: st.website || '',
                            linkedinUrl: st.linkedinUrl || '',
                            founderLinkedinUrl: st.founderLinkedinUrl || '',
                            founderWebsiteUrl: st.founderWebsiteUrl || '',
                            cohortType:
                              st.cohortType === 'graduated' || st.stage === 'graduated'
                                ? 'graduated'
                                : 'current',
                            sortOrder: String(st.sortOrder ?? 0),
                          })
                        }
                        className="inline-flex items-center gap-1 font-semibold text-navy-900 hover:text-royal-600 cursor-pointer"
                        title="Edit startup details"
                      >
                        <Pencil className="w-3.5 h-3.5" /> Edit
                      </button>
                      <button
                        onClick={() => updateStartupFields(st.id, { isFeatured: !st.isFeatured })}
                        className={`font-semibold cursor-pointer ${st.isFeatured ? 'text-amber-700' : 'text-ink-muted hover:text-navy-900'}`}
                      >
                        {st.isFeatured ? 'Featured' : 'Feature'}
                      </button>
                      <button
                        onClick={() => updateStartupFields(st.id, { isActive: st.isActive === false })}
                        className={`font-semibold cursor-pointer ${st.isActive === false ? 'text-red-700' : 'text-emerald-700'}`}
                      >
                        {st.isActive === false ? 'Inactive' : 'Active'}
                      </button>
                      <button
                        onClick={() => updateStartupStage(st.id, st.stage, !st.isPublic)}
                        className="font-semibold text-royal-600 hover:underline cursor-pointer"
                      >
                        {st.isPublic ? 'Published' : 'Hidden'}
                      </button>
                      <button
                        onClick={() => deleteStartup(st.id, st.name)}
                        className="inline-flex items-center text-red-700 hover:text-red-800 cursor-pointer"
                        title="Delete startup"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {milestones.length > 0 && (
            <div className="bg-surface border border-hairline rounded-2xl p-5 shadow-sm">
              <h3 className="text-sm font-bold text-navy-900 mb-3">Tracked Milestones</h3>
              <div className="space-y-2 text-xs">
                {milestones.map((m) => (
                  <div key={m.id} className="flex justify-between py-2 border-b border-hairline">
                    <span>
                      <strong>{m.startupName}</strong> — {m.title} ({m.progressPct}%)
                    </span>
                    <span className={statusColorClass(m.status)}>{humanize(m.status)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* MENTORS */}
      {section === 'mentors' && (
        <div className="space-y-6">
          <div className="grid lg:grid-cols-2 gap-6">
            <form
              onSubmit={addMentor}
              className="bg-surface border border-hairline rounded-2xl p-5 space-y-3 shadow-sm"
            >
              <h3 className="text-sm font-bold text-navy-900">Add Mentor Profile</h3>
              <input
                required
                placeholder="Full Name"
                value={newMentor.name}
                onChange={(e) => setNewMentor({ ...newMentor, name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-hairline rounded-lg"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Organization"
                  value={newMentor.organization}
                  onChange={(e) => setNewMentor({ ...newMentor, organization: e.target.value })}
                  className="px-3 py-2 text-sm border border-hairline rounded-lg"
                />
                <input
                  required
                  placeholder="Designation"
                  value={newMentor.designation}
                  onChange={(e) => setNewMentor({ ...newMentor, designation: e.target.value })}
                  className="px-3 py-2 text-sm border border-hairline rounded-lg"
                />
              </div>
              <input
                required
                placeholder="Expertise areas"
                value={newMentor.expertise}
                onChange={(e) => setNewMentor({ ...newMentor, expertise: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-hairline rounded-lg"
              />
              <button
                type="submit"
                className="px-4 py-2 text-sm font-semibold text-white bg-navy-900 rounded-lg cursor-pointer"
              >
                Add Mentor
              </button>
            </form>

            <form
              onSubmit={assignMentor}
              className="bg-surface border border-hairline rounded-2xl p-5 space-y-3 shadow-sm"
            >
              <h3 className="text-sm font-bold text-navy-900">Assign Mentor to Startup</h3>
              <select
                required
                value={assignPair.mentorId}
                onChange={(e) => setAssignPair({ ...assignPair, mentorId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-hairline rounded-lg bg-surface"
              >
                <option value="">Select Mentor</option>
                {mentors.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.organization})
                  </option>
                ))}
              </select>
              <select
                required
                value={assignPair.startupId}
                onChange={(e) => setAssignPair({ ...assignPair, startupId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-hairline rounded-lg bg-surface"
              >
                <option value="">Select Startup</option>
                {startups.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-semibold text-white bg-royal-600 rounded-lg cursor-pointer"
              >
                Assign Mentor
              </button>
              <div className="pt-3 border-t border-hairline text-xs space-y-1">
                {assignments.map((a) => (
                  <p key={a.id} className="text-ink-secondary">
                    <strong>{a.mentorName}</strong> → {a.startupName}
                  </p>
                ))}
              </div>
            </form>
          </div>
          {meetings.length > 0 && (
            <div className="bg-surface border border-hairline rounded-2xl p-5 shadow-sm">
              <h3 className="text-sm font-bold text-navy-900 mb-3">Mentor Meetings</h3>
              <div className="divide-y divide-hairline text-sm">
                {meetings.map((mt) => (
                  <div key={mt.id} className="py-2.5 flex justify-between">
                    <span>
                      {mt.mentorName} ↔ {mt.startupName} · {mt.agenda}
                    </span>
                    <span className={`text-xs font-semibold ${statusColorClass(mt.status)}`}>
                      {humanize(mt.status)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ATTENDANCE */}
      {section === 'attendance' && (
        <div className="space-y-6">
          <form
            onSubmit={saveAttendance}
            className="bg-surface border border-hairline rounded-2xl p-5 grid sm:grid-cols-6 gap-3 shadow-sm"
          >
            <select
              required
              value={attForm.userId}
              onChange={(e) => setAttForm({ ...attForm, userId: e.target.value })}
              className="sm:col-span-2 px-3 py-2 text-sm border border-hairline rounded-lg bg-surface"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={attForm.date}
              onChange={(e) => setAttForm({ ...attForm, date: e.target.value })}
              className="px-3 py-2 text-sm border border-hairline rounded-lg"
            />
            <input
              type="time"
              value={attForm.checkInTime}
              onChange={(e) => setAttForm({ ...attForm, checkInTime: e.target.value })}
              className="px-3 py-2 text-sm border border-hairline rounded-lg"
            />
            <select
              value={attForm.status}
              onChange={(e) => setAttForm({ ...attForm, status: e.target.value })}
              className="px-3 py-2 text-sm border border-hairline rounded-lg bg-surface"
            >
              <option value="present">Present</option>
              <option value="late">Late</option>
              <option value="early_exit">Early Exit</option>
              <option value="absent">Absent</option>
              <option value="excused">Excused</option>
            </select>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold text-white bg-navy-900 rounded-lg cursor-pointer"
            >
              Save
            </button>
          </form>

          <div className="bg-surface border border-hairline rounded-2xl overflow-x-auto shadow-sm">
            <table className="w-full text-sm text-left">
              <thead className="bg-surface-muted text-xs text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">In / Out</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {attendance.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-semibold text-navy-900">{r.fullName}</td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums">{r.date}</td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums">
                      {r.checkInTime || '—'} / {r.checkOutTime || '—'}
                    </td>
                    <td className={`px-4 py-3 text-xs font-semibold ${statusColorClass(r.status)}`}>
                      {humanize(r.status)}
                    </td>
                  </tr>
                ))}
                {attendance.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-10 text-center text-ink-muted">
                      No official attendance entries yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VISITORS */}
      {section === 'visitors' && (
        <div className="space-y-6">
          <form
            onSubmit={addWalkInVisitor}
            className="bg-surface border border-hairline rounded-2xl p-5 grid sm:grid-cols-5 gap-3 shadow-sm"
          >
            <input
              required
              placeholder="Visitor Name"
              value={newVisitor.name}
              onChange={(e) => setNewVisitor({ ...newVisitor, name: e.target.value })}
              className="px-3 py-2 text-sm border border-hairline rounded-lg"
            />
            <input
              required
              placeholder="Phone"
              value={newVisitor.phone}
              onChange={(e) => setNewVisitor({ ...newVisitor, phone: e.target.value })}
              className="px-3 py-2 text-sm border border-hairline rounded-lg"
            />
            <input
              required
              placeholder="Purpose"
              value={newVisitor.purpose}
              onChange={(e) => setNewVisitor({ ...newVisitor, purpose: e.target.value })}
              className="px-3 py-2 text-sm border border-hairline rounded-lg"
            />
            <input
              required
              placeholder="Host"
              value={newVisitor.hostName}
              onChange={(e) => setNewVisitor({ ...newVisitor, hostName: e.target.value })}
              className="px-3 py-2 text-sm border border-hairline rounded-lg"
            />
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold text-white bg-navy-900 rounded-lg cursor-pointer"
            >
              Issue Walk-In
            </button>
          </form>

          <div className="bg-surface border border-hairline rounded-2xl overflow-x-auto shadow-sm">
            <table className="w-full text-sm text-left">
              <thead className="bg-surface-muted text-xs text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">Visitor / Pass</th>
                  <th className="px-4 py-3">Host &amp; Purpose</th>
                  <th className="px-4 py-3">Schedule</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {visitors.map((v) => (
                  <tr key={v.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-navy-900">{v.name}</p>
                      <p className="font-mono text-xs text-royal-600">{v.passToken}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {v.hostName} · {v.purpose}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums">
                      {v.expectedDate} {v.expectedTime}
                    </td>
                    <td className={`px-4 py-3 text-xs font-semibold ${statusColorClass(v.status)}`}>
                      {humanize(v.status)}
                    </td>
                    <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap text-xs">
                      {v.status === 'pending' && (
                        <button
                          onClick={() => updateVisitor(v.id, 'approved')}
                          className="font-semibold text-emerald-700 cursor-pointer"
                        >
                          Approve
                        </button>
                      )}
                      {v.status === 'approved' && (
                        <button
                          onClick={() => updateVisitor(v.id, 'checked_in')}
                          className="font-semibold text-royal-600 cursor-pointer"
                        >
                          Check In
                        </button>
                      )}
                      {v.status === 'checked_in' && (
                        <button
                          onClick={() => updateVisitor(v.id, 'checked_out')}
                          className="font-semibold text-navy-900 cursor-pointer"
                        >
                          Check Out
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {visitors.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-ink-muted">
                      No visitor requests recorded.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* EVENTS */}
      {section === 'events' && (
        <div className="space-y-6">
          <form
            onSubmit={createEvent}
            className="bg-surface border border-hairline rounded-2xl p-5 grid sm:grid-cols-4 gap-3 shadow-sm"
          >
            <input
              required
              placeholder="Event Title"
              value={newEvent.title}
              onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
              className="sm:col-span-2 px-3 py-2 text-sm border border-hairline rounded-lg"
            />
            <select
              value={newEvent.category}
              onChange={(e) => setNewEvent({ ...newEvent, category: e.target.value })}
              className="px-3 py-2 text-sm border border-hairline rounded-lg bg-surface"
            >
              <option>Workshop</option>
              <option>Hackathon</option>
              <option>Ideathon</option>
              <option>Pitch Day</option>
              <option>Seminar</option>
              <option>Training</option>
              <option>Competition</option>
            </select>
            <input
              type="number"
              min={1}
              placeholder="Capacity"
              value={newEvent.capacity}
              onChange={(e) => setNewEvent({ ...newEvent, capacity: Number(e.target.value) })}
              className="px-3 py-2 text-sm border border-hairline rounded-lg"
            />
            <input
              type="date"
              title="Event Date"
              value={newEvent.eventDate}
              onChange={(e) => setNewEvent({ ...newEvent, eventDate: e.target.value })}
              className="px-3 py-2 text-sm border border-hairline rounded-lg"
            />
            <input
              placeholder="Time (e.g. 10:00 AM)"
              value={newEvent.eventTime}
              onChange={(e) => setNewEvent({ ...newEvent, eventTime: e.target.value })}
              className="px-3 py-2 text-sm border border-hairline rounded-lg"
            />
            <input
              placeholder="Venue"
              value={newEvent.venue}
              onChange={(e) => setNewEvent({ ...newEvent, venue: e.target.value })}
              className="px-3 py-2 text-sm border border-hairline rounded-lg"
            />
            <input
              placeholder="Online Meet Link (optional)"
              value={newEvent.onlineLink}
              onChange={(e) => setNewEvent({ ...newEvent, onlineLink: e.target.value })}
              className="px-3 py-2 text-sm border border-hairline rounded-lg"
            />
            <label className="text-[11px] text-ink-muted flex flex-col gap-0.5">
              Reg. Open Date
              <input
                type="date"
                value={newEvent.registrationOpenDate}
                onChange={(e) =>
                  setNewEvent({ ...newEvent, registrationOpenDate: e.target.value })
                }
                className="px-3 py-1.5 text-sm text-ink border border-hairline rounded-lg"
              />
            </label>
            <label className="text-[11px] text-ink-muted flex flex-col gap-0.5">
              Reg. Close Date
              <input
                type="date"
                value={newEvent.registrationCloseDate}
                onChange={(e) =>
                  setNewEvent({ ...newEvent, registrationCloseDate: e.target.value })
                }
                className="px-3 py-1.5 text-sm text-ink border border-hairline rounded-lg"
              />
            </label>
            <input
              type="number"
              min={1}
              placeholder="Min Team Size"
              value={newEvent.teamSizeMin}
              onChange={(e) => setNewEvent({ ...newEvent, teamSizeMin: Number(e.target.value) })}
              className="px-3 py-2 text-sm border border-hairline rounded-lg self-end"
            />
            <input
              type="number"
              min={1}
              placeholder="Max Team Size"
              value={newEvent.teamSizeMax}
              onChange={(e) => setNewEvent({ ...newEvent, teamSizeMax: Number(e.target.value) })}
              className="px-3 py-2 text-sm border border-hairline rounded-lg self-end"
            />
            <input
              placeholder="Eligibility criteria"
              value={newEvent.eligibility}
              onChange={(e) => setNewEvent({ ...newEvent, eligibility: e.target.value })}
              className="sm:col-span-2 px-3 py-2 text-sm border border-hairline rounded-lg"
            />
            <input
              placeholder="Contact details (email / phone)"
              value={newEvent.contactDetails}
              onChange={(e) => setNewEvent({ ...newEvent, contactDetails: e.target.value })}
              className="px-3 py-2 text-sm border border-hairline rounded-lg"
            />
            <input
              placeholder="Banner Image URL (optional)"
              value={newEvent.imageUrl}
              onChange={(e) => setNewEvent({ ...newEvent, imageUrl: e.target.value })}
              className="px-3 py-2 text-sm border border-hairline rounded-lg"
            />
            <input
              required
              placeholder="Description"
              value={newEvent.description}
              onChange={(e) => setNewEvent({ ...newEvent, description: e.target.value })}
              className="sm:col-span-2 px-3 py-2 text-sm border border-hairline rounded-lg"
            />
            <input
              placeholder="Terms & guidelines (optional)"
              value={newEvent.terms}
              onChange={(e) => setNewEvent({ ...newEvent, terms: e.target.value })}
              className="px-3 py-2 text-sm border border-hairline rounded-lg"
            />
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold text-white bg-navy-900 rounded-lg cursor-pointer"
            >
              Publish Event
            </button>
          </form>
          <div className="grid md:grid-cols-2 gap-4">
            {events.map((ev) => (
              <div
                key={ev.id}
                className="bg-surface border border-hairline rounded-2xl p-5 shadow-sm flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <p className="text-xs text-ink-muted">
                    {ev.category} · {formatDate(ev.eventDate)}
                    {ev.eventTime ? ` (${ev.eventTime})` : ''} · {ev.venue}
                  </p>
                  <h3 className="font-display text-base font-bold text-navy-900">{ev.title}</h3>
                  <p className="text-sm text-ink-secondary">{ev.description}</p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-ink-muted pt-1">
                    {ev.registrationCloseDate && (
                      <span>Closes: {formatDate(ev.registrationCloseDate)}</span>
                    )}
                    {ev.eligibility && <span>Eligibility: {ev.eligibility}</span>}
                    {(ev.teamSizeMin || ev.teamSizeMax) && (
                      <span>Team: {ev.teamSizeMin || 1}–{ev.teamSizeMax || 4}</span>
                    )}
                    {ev.onlineLink && (
                      <a
                        href={ev.onlineLink}
                        target="_blank"
                        rel="noreferrer"
                        className="text-royal-600 hover:underline font-medium"
                      >
                        Online Link
                      </a>
                    )}
                  </div>
                </div>
                <div className="pt-3 border-t border-hairline flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-mono text-ink-muted tabular-nums">
                    Seats: {ev.registeredCount ?? 0} / {ev.capacity}
                    {(ev.waitlistedCount ?? 0) > 0 ? ` (+${ev.waitlistedCount} waitlisted)` : ''}
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => openEventParticipants(ev)}
                      className="inline-flex items-center gap-1 font-semibold text-navy-900 hover:text-royal-600 cursor-pointer"
                    >
                      <Users className="w-3.5 h-3.5" />
                      Participants
                    </button>
                    <button
                      type="button"
                      onClick={() => exportEventParticipants(ev)}
                      className="inline-flex items-center gap-1 font-semibold text-royal-600 hover:underline cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Export
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {managingEvent && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center bg-navy-950/50 p-4">
              <div className="bg-surface border border-hairline rounded-2xl max-w-4xl w-full max-h-[85vh] overflow-hidden flex flex-col shadow-xl">
                <div className="px-6 py-4 border-b border-hairline flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-bold text-navy-900">
                      {managingEvent.title} — Participants &amp; Attendance
                    </h3>
                    <p className="text-xs text-ink-muted">
                      {managingEvent.category} · {formatDate(managingEvent.eventDate)} · Capacity {managingEvent.capacity}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => exportEventParticipants(managingEvent)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-royal-600 border border-hairline rounded-lg hover:bg-surface-muted cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" /> Export Excel
                    </button>
                    <button
                      type="button"
                      onClick={() => setManagingEvent(null)}
                      className="px-3 py-1.5 text-xs font-semibold text-ink-secondary hover:text-navy-900 cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                </div>
                <div className="overflow-y-auto p-5">
                  {loadingParticipants ? (
                    <div className="h-32 bg-canvas rounded-xl animate-pulse" />
                  ) : eventParticipants.length === 0 ? (
                    <p className="text-sm text-ink-muted text-center py-10">
                      No participants registered yet for this event.
                    </p>
                  ) : (
                    <table className="w-full text-sm text-left">
                      <thead className="bg-surface-muted text-xs text-ink-secondary">
                        <tr>
                          <th className="px-3 py-2.5">Participant</th>
                          <th className="px-3 py-2.5">Team / Dept</th>
                          <th className="px-3 py-2.5">Status</th>
                          <th className="px-3 py-2.5">Certificate</th>
                          <th className="px-3 py-2.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-hairline">
                        {eventParticipants.map((p) => (
                          <tr key={p.id}>
                            <td className="px-3 py-2.5">
                              <p className="font-semibold text-navy-900">{p.fullName}</p>
                              <p className="text-xs text-ink-muted">{p.email}</p>
                            </td>
                            <td className="px-3 py-2.5 text-xs text-ink-secondary">
                              {p.teamName || 'Individual'} · {p.department || humanize(p.category || '')}
                            </td>
                            <td className={`px-3 py-2.5 text-xs font-semibold ${statusColorClass(p.status)}`}>
                              {humanize(p.status)}
                              {p.isWaitlisted ? ' (Waitlist)' : ''}
                            </td>
                            <td className="px-3 py-2.5 text-xs">
                              <span className={p.certificateIssued ? 'text-emerald-700 font-semibold' : 'text-ink-muted'}>
                                {p.certificateIssued ? 'Issued' : 'Pending'}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-right space-x-2 whitespace-nowrap text-xs">
                              {p.isWaitlisted && (
                                <button
                                  type="button"
                                  onClick={() => updateEventParticipant(managingEvent.id, p.id, { status: 'registered' })}
                                  className="font-semibold text-royal-600 hover:underline cursor-pointer"
                                >
                                  Promote
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => updateEventParticipant(managingEvent.id, p.id, { status: 'attended' })}
                                className="font-semibold text-emerald-700 hover:underline cursor-pointer"
                              >
                                Mark Attended
                              </button>
                              <button
                                type="button"
                                onClick={() => updateEventParticipant(managingEvent.id, p.id, { certificateIssued: !p.certificateIssued })}
                                className="font-semibold text-navy-900 hover:underline cursor-pointer"
                              >
                                {p.certificateIssued ? 'Revoke Cert' : 'Issue Cert'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* FACILITIES & BOOKINGS */}
      {section === 'facilities' && (
        <div className="space-y-6">
          <div className="bg-surface border border-hairline rounded-2xl overflow-x-auto shadow-sm">
            <div className="px-5 py-3 border-b border-hairline text-sm font-bold text-navy-900">
              Facility Booking Requests
            </div>
            <table className="w-full text-sm text-left">
              <thead className="bg-surface-muted text-xs text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">Facility</th>
                  <th className="px-4 py-3">Requester</th>
                  <th className="px-4 py-3">Slot</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {bookings.map((b) => (
                  <tr key={b.id}>
                    <td className="px-4 py-3 font-semibold text-navy-900">{b.facilityName}</td>
                    <td className="px-4 py-3 text-xs">
                      {b.userName} · {b.purpose}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums">
                      {b.bookingDate} {b.startTime}–{b.endTime}
                    </td>
                    <td className={`px-4 py-3 text-xs font-semibold ${statusColorClass(b.status)}`}>
                      {humanize(b.status)}
                    </td>
                    <td className="px-4 py-3 text-right space-x-2 text-xs">
                      {b.status === 'pending' && (
                        <>
                          <button
                            onClick={() => decideBooking(b.id, 'approved')}
                            className="font-semibold text-emerald-700 cursor-pointer"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => decideBooking(b.id, 'rejected')}
                            className="font-semibold text-red-700 cursor-pointer"
                          >
                            Reject
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
                {bookings.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-ink-muted">
                      No facility bookings yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {facilities.map((f) => (
              <div
                key={f.id}
                className="bg-surface border border-hairline rounded-2xl p-4 shadow-sm"
              >
                <p className="text-xs text-ink-muted">
                  {f.category} · Capacity {f.capacity}
                </p>
                <p className="font-semibold text-navy-900 mt-1">{f.name}</p>
                <p className="text-xs text-ink-secondary mt-1">{f.location}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ASSETS */}
      {section === 'assets' && (
        <div className="space-y-6">
          <form
            onSubmit={addAsset}
            className="bg-surface border border-hairline rounded-2xl p-5 grid sm:grid-cols-4 gap-3 shadow-sm"
          >
            <input
              required
              placeholder="Equipment / Asset Name"
              value={newAsset.name}
              onChange={(e) => setNewAsset({ ...newAsset, name: e.target.value })}
              className="px-3 py-2 text-sm border border-hairline rounded-lg"
            />
            <input
              required
              placeholder="Category"
              value={newAsset.category}
              onChange={(e) => setNewAsset({ ...newAsset, category: e.target.value })}
              className="px-3 py-2 text-sm border border-hairline rounded-lg"
            />
            <input
              required
              placeholder="Location"
              value={newAsset.location}
              onChange={(e) => setNewAsset({ ...newAsset, location: e.target.value })}
              className="px-3 py-2 text-sm border border-hairline rounded-lg"
            />
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold text-white bg-navy-900 rounded-lg cursor-pointer"
            >
              Register Asset
            </button>
          </form>
          <div className="bg-surface border border-hairline rounded-2xl overflow-x-auto shadow-sm">
            <table className="w-full text-sm text-left">
              <thead className="bg-surface-muted text-xs text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">Asset Code / QR</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Location</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {assets.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-3 font-mono text-xs">
                      {a.assetCode}
                      <span className="block text-ink-muted">{a.qrToken}</span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-navy-900">{a.name}</td>
                    <td className="px-4 py-3 text-xs text-ink-secondary">{a.location}</td>
                    <td className={`px-4 py-3 text-xs font-semibold ${statusColorClass(a.status)}`}>
                      {humanize(a.status)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* DOCUMENTS */}
      {section === 'documents' && (
        <div className="bg-surface border border-hairline rounded-2xl overflow-x-auto shadow-sm">
          <table className="w-full text-sm text-left">
            <thead className="bg-surface-muted text-xs text-ink-secondary">
              <tr>
                <th className="px-4 py-3">Document Title</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Owner</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Verify</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {documents.map((d) => (
                <tr key={d.id}>
                  <td className="px-4 py-3 font-semibold text-navy-900">
                    {d.title}
                    <span className="block text-xs font-normal text-ink-muted">{d.fileName}</span>
                  </td>
                  <td className="px-4 py-3 text-xs">{d.category}</td>
                  <td className="px-4 py-3 text-xs">{d.ownerName || '—'}</td>
                  <td
                    className={`px-4 py-3 text-xs font-semibold ${statusColorClass(
                      d.verificationStatus,
                    )}`}
                  >
                    {humanize(d.verificationStatus)}
                  </td>
                  <td className="px-4 py-3 text-right space-x-2 text-xs">
                    <button
                      onClick={() => verifyDoc(d.id, 'verified')}
                      className="font-semibold text-emerald-700 cursor-pointer"
                    >
                      Verify
                    </button>
                    <button
                      onClick={() => verifyDoc(d.id, 'rejected')}
                      className="font-semibold text-red-700 cursor-pointer"
                    >
                      Reject
                    </button>
                  </td>
                </tr>
              ))}
              {documents.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-ink-muted">
                    No documents uploaded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* FINANCE */}
      {section === 'finance' && (
        <div className="space-y-6">
          <form
            onSubmit={addFinance}
            className="bg-surface border border-hairline rounded-2xl p-5 grid sm:grid-cols-5 gap-3 shadow-sm"
          >
            <select
              value={newFinance.type}
              onChange={(e) => setNewFinance({ ...newFinance, type: e.target.value })}
              className="px-3 py-2 text-sm border border-hairline rounded-lg bg-surface"
            >
              <option value="funding_request">Funding Request</option>
              <option value="disbursement">Disbursement</option>
              <option value="fee">Facility / Service Fee</option>
              <option value="exemption">Exemption</option>
              <option value="payment">Payment</option>
            </select>
            <input
              required
              placeholder="Category"
              value={newFinance.category}
              onChange={(e) => setNewFinance({ ...newFinance, category: e.target.value })}
              className="px-3 py-2 text-sm border border-hairline rounded-lg"
            />
            <input
              required
              type="number"
              min={0}
              placeholder="Amount (INR)"
              value={newFinance.amount}
              onChange={(e) => setNewFinance({ ...newFinance, amount: e.target.value })}
              className="px-3 py-2 text-sm border border-hairline rounded-lg"
            />
            <input
              required
              placeholder="Description"
              value={newFinance.description}
              onChange={(e) => setNewFinance({ ...newFinance, description: e.target.value })}
              className="px-3 py-2 text-sm border border-hairline rounded-lg"
            />
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold text-white bg-navy-900 rounded-lg cursor-pointer"
            >
              Add Entry
            </button>
          </form>

          <div className="bg-surface border border-hairline rounded-2xl overflow-x-auto shadow-sm">
            <table className="w-full text-sm text-left">
              <thead className="bg-surface-muted text-xs text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">Ref</th>
                  <th className="px-4 py-3">Type / Category</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {finance.map((f) => (
                  <tr key={f.id}>
                    <td className="px-4 py-3 font-mono text-xs">{f.referenceNo}</td>
                    <td className="px-4 py-3 text-xs">
                      {humanize(f.type)} · {f.category}
                      <span className="block text-ink-muted">{f.description}</span>
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums">{formatCurrency(f.amount)}</td>
                    <td className={`px-4 py-3 text-xs font-semibold ${statusColorClass(f.status)}`}>
                      {humanize(f.status)}
                    </td>
                    <td className="px-4 py-3 text-right space-x-2 text-xs">
                      <button
                        onClick={() => updateFinance(f.id, 'approved')}
                        className="font-semibold text-emerald-700 cursor-pointer"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => updateFinance(f.id, 'disbursed')}
                        className="font-semibold text-royal-600 cursor-pointer"
                      >
                        Disburse
                      </button>
                    </td>
                  </tr>
                ))}
                {finance.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-ink-muted">
                      No finance entries recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* REPORTS */}
      {section === 'reports' && (
        <div className="grid sm:grid-cols-2 gap-5">
          {[
            {
              key: 'users' as const,
              title: 'User Registrations Report',
              count: reportsData?.users?.length ?? 0,
            },
            {
              key: 'startups' as const,
              title: 'Startup Incubation Report',
              count: reportsData?.startups?.length ?? 0,
            },
            {
              key: 'visitors' as const,
              title: 'Visitor & Security Report',
              count: reportsData?.visitors?.length ?? 0,
            },
            {
              key: 'finance' as const,
              title: 'Finance & Funding Report',
              count: reportsData?.finance?.length ?? 0,
            },
            {
              key: 'agreements' as const,
              title: 'Agreements & Signatures Report',
              count: reportsData?.agreements?.length ?? 0,
            },
            {
              key: 'startupReports' as const,
              title: 'Startup Progress Reports',
              count: reportsData?.startupReports?.length ?? 0,
            },
          ].map((r) => (
            <div
              key={r.key}
              className="bg-surface border border-hairline rounded-2xl p-6 space-y-4 shadow-sm"
            >
              <div>
                <p className="font-mono text-xs text-royal-600 tabular-nums">
                  {r.count} database records
                </p>
                <h3 className="mt-1 font-display text-lg font-bold text-navy-900">{r.title}</h3>
              </div>
              <div className="flex flex-wrap gap-2">
                {(['csv', 'excel', 'pdf'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    onClick={() => downloadReport(r.key, fmt)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-navy-900 border border-hairline-strong hover:bg-surface-muted rounded-lg uppercase cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {fmt}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* NOTIFICATIONS */}
      {section === 'notifications' && (
        <div className="bg-surface border border-hairline rounded-2xl divide-y divide-hairline shadow-sm">
          {notifications.map((n) => (
            <div key={n.id} className="px-5 py-4 flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-navy-900">{n.title}</p>
                <p className="text-xs text-ink-secondary mt-0.5">{n.message}</p>
              </div>
              <span className="font-mono text-xs text-ink-muted whitespace-nowrap tabular-nums">
                {formatDateTime(n.createdAt)}
              </span>
            </div>
          ))}
          {notifications.length === 0 && (
            <p className="px-5 py-10 text-center text-sm text-ink-muted">
              No notifications yet.
            </p>
          )}
        </div>
      )}

      {/* SETTINGS & CMS */}
      {section === 'settings' && (
        <div className="space-y-6">
          <div className="bg-surface border border-hairline rounded-2xl p-6 space-y-5 shadow-sm">
            <h3 className="font-display text-base font-bold text-navy-900">
              Manage Public Website Content
            </h3>
            {settingsData.content.map((c) => (
              <div
                key={c.key}
                className="p-4 bg-canvas border border-hairline rounded-xl space-y-3"
              >
                <p className="text-xs font-semibold text-royal-600 capitalize">
                  {c.key} Section
                </p>
                <input
                  value={cmsDraft[c.key]?.title ?? ''}
                  onChange={(e) =>
                    setCmsDraft({
                      ...cmsDraft,
                      [c.key]: { ...cmsDraft[c.key], title: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-hairline rounded-lg bg-surface"
                />
                <input
                  value={cmsDraft[c.key]?.subtitle ?? ''}
                  onChange={(e) =>
                    setCmsDraft({
                      ...cmsDraft,
                      [c.key]: { ...cmsDraft[c.key], subtitle: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-hairline rounded-lg bg-surface"
                />
                <textarea
                  rows={3}
                  value={cmsDraft[c.key]?.body ?? ''}
                  onChange={(e) =>
                    setCmsDraft({
                      ...cmsDraft,
                      [c.key]: { ...cmsDraft[c.key], body: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-hairline rounded-lg bg-surface"
                />
                <button
                  onClick={() => saveCms(c.key)}
                  className="px-4 py-1.5 text-xs font-semibold text-white bg-navy-900 rounded-lg cursor-pointer"
                >
                  Save {c.key} Content
                </button>
              </div>
            ))}
          </div>
          <AdminAppConfigSection />
        </div>
      )}

      {/* AGREEMENTS & TEMPLATES */}
      {section === 'agreements' && <AdminAgreementsSection user={currentUser} />}

      {/* WEEKLY & MONTHLY PROGRESS REPORTS */}
      {section === 'progress_reports' && <AdminProgressReportsSection />}

      {/* HOMEPAGE GALLERY */}
      {section === 'gallery' && <AdminGallerySection />}

      {/* ANNOUNCEMENTS & RESOURCES */}
      {section === 'announcements' && <AdminAnnouncementsSection />}

      {/* AUDIT LOGS */}
      {section === 'audit' && (
        <div className="bg-surface border border-hairline rounded-2xl overflow-x-auto shadow-sm">
          <table className="w-full text-sm text-left">
            <thead className="bg-surface-muted text-xs text-ink-secondary">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Entity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {auditLogs.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-3 font-mono text-xs tabular-nums whitespace-nowrap">
                    {formatDateTime(l.createdAt)}
                  </td>
                  <td className="px-4 py-3 text-xs">{l.actorEmail}</td>
                  <td className="px-4 py-3 font-semibold text-navy-900 text-xs">
                    {humanize(l.action)}
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-muted">
                    {l.entityType} #{l.entityId}
                  </td>
                </tr>
              ))}
              {auditLogs.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-ink-muted">
                    No audit logs recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
