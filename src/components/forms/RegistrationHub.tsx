import { useEffect, useState, type ChangeEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Briefcase,
  Check,
  CheckCircle2,
  GraduationCap,
  Handshake,
  Lightbulb,
  Rocket,
  Upload,
  UserCheck,
  Users,
} from 'lucide-react';
import { authFetch } from '../../lib/firebase.ts';
import type { UserProfile } from '../../lib/types.ts';
import { AIF_LOGO_PATH } from '../ui/LoadingScreen.tsx';
import { QrCodeCard } from '../ui/QrCodeCard.tsx';
import { useToast } from '../ui/Toast.tsx';

export type RegCategory =
  | 'agni_student'
  | 'other_college_student'
  | 'faculty'
  | 'staff'
  | 'startup_founder'
  | 'existing_company'
  | 'innovator'
  | 'mentor'
  | 'industry_partner'
  | 'visitor';

interface RegistrationHubProps {
  initialCategory?: string;
  currentUser: UserProfile | null;
  onBack: () => void;
  onSignIn: () => void;
  onSuccessPortal: () => void;
}

const VALID_CATEGORIES: RegCategory[] = [
  'agni_student',
  'other_college_student',
  'faculty',
  'staff',
  'startup_founder',
  'existing_company',
  'innovator',
  'mentor',
  'industry_partner',
  'visitor',
];

const CATEGORIES: {
  id: RegCategory;
  title: string;
  cardTitle: string;
  subtitle: string;
  icon: typeof GraduationCap;
}[] = [
  { id: 'agni_student', title: 'Agni College Student Registration', cardTitle: 'Agni Student', subtitle: 'Agni College of Technology', icon: GraduationCap },
  { id: 'other_college_student', title: 'Other College Student Registration', cardTitle: 'Other College', subtitle: 'External University Students', icon: GraduationCap },
  { id: 'faculty', title: 'Faculty Registration', cardTitle: 'Faculty', subtitle: 'Professors & Academic Staff', icon: BookOpen },
  { id: 'staff', title: 'Staff Registration', cardTitle: 'Staff', subtitle: 'Admin & Support Employees', icon: Briefcase },
  { id: 'startup_founder', title: 'New Startup / Founder Registration', cardTitle: 'New Startup', subtitle: 'Early-Stage Founders', icon: Rocket },
  { id: 'existing_company', title: 'Existing Company Registration', cardTitle: 'Existing Company', subtitle: 'Registered Ventures & SMEs', icon: Briefcase },
  { id: 'innovator', title: 'Individual Innovator Registration', cardTitle: 'Innovator', subtitle: 'Researchers & Makers', icon: Lightbulb },
  { id: 'mentor', title: 'Mentor Registration', cardTitle: 'Mentor', subtitle: 'Domain Advisors & Jury', icon: UserCheck },
  { id: 'industry_partner', title: 'Industry Partner Registration', cardTitle: 'Industry Partner', subtitle: 'Corporates & Ecosystem', icon: Handshake },
  { id: 'visitor', title: 'Visitor Registration', cardTitle: 'Visitor', subtitle: 'Guests & Pre-Reg QR', icon: Users },
];

const HERO_IMG = '/src/assets/images/hero_aif_innovation_1798017279528.jpg';

const STEP_MAP: Record<RegCategory, string[]> = {
  agni_student: ['Personal Info', 'Academic Info', 'Contact Details', 'Photo & Docs', 'Review & Submit'],
  other_college_student: ['Personal Info', 'College Info', 'Contact Details', 'ID & Docs', 'Review & Submit'],
  faculty: ['Personal Info', 'Employee Info', 'Dept & Research', 'Photo & Docs', 'Review & Submit'],
  staff: ['Personal Info', 'Employee Info', 'Office & Shift', 'Photo & Docs', 'Review & Submit'],
  startup_founder: ['Founder Info', 'Startup Details', 'Business Plan', 'Documents', 'Review & Submit'],
  existing_company: ['Founder / Rep', 'Company Details', 'Growth & Goals', 'Reg Docs', 'Review & Submit'],
  innovator: ['Personal Info', 'Innovation Info', 'Problem & Solution', 'Documents', 'Review & Submit'],
  mentor: ['Personal Info', 'Experience', 'Expertise Areas', 'Availability & Docs', 'Review & Submit'],
  industry_partner: ['Organization', 'Representative', 'Partnership Scope', 'Documents', 'Review & Submit'],
  visitor: ['Visitor Info', 'Organization', 'Visit Purpose', 'Host & Schedule', 'Review & Submit'],
};

const EMPTY_FORM: Record<string, string> = {
  fullName: '',
  email: '',
  phone: '',
  city: 'Chennai',
  registerNumber: '',
  department: 'CSE',
  academicYear: '3rd Year',
  college: 'Agni College of Technology',
  employeeId: '',
  designation: '',
  researchArea: '',
  officeSection: 'Incubation & Admin',
  shiftTiming: '09:00 AM – 04:30 PM',
  startupName: '',
  founderCount: '2',
  domain: 'AI & Emerging Technologies',
  companyRegStatus: 'Pre-Incorporation',
  website: '',
  companyLinkedinUrl: '',
  companyLogoUrl: '',
  founderLinkedinUrl: '',
  founderPortfolioUrl: '',
  description: '',
  problemStatement: '',
  proposedSolution: '',
  fundingReq: '',
  targetMarket: '',
  ideaTitle: '',
  trlLevel: 'Concept / Ideation',
  organization: '',
  sector: 'Manufacturing & Deep-Tech',
  experience: '10',
  expertise: '',
  mentoringAreas: '',
  availability: 'Weekdays 2–5 PM',
  linkedinUrl: '',
  representativeName: '',
  partnershipInterests: 'R&D & Pilot Projects',
  collaborationDetails: '',
  visitPurpose: '',
  personToMeet: 'AIF Incubation Manager',
  expectedDate: new Date().toISOString().slice(0, 10),
  expectedTime: '10:30',
  groupSize: '1',
};

export function RegistrationHub({
  initialCategory,
  currentUser,
  onBack,
  onSignIn,
  onSuccessPortal,
}: RegistrationHubProps) {
  const { notify } = useToast();
  const mappedInitial =
    initialCategory === 'student' ? 'agni_student' : initialCategory;
  const [selectedCategory, setSelectedCategory] = useState<RegCategory | null>(
    mappedInitial && VALID_CATEGORIES.includes(mappedInitial as RegCategory)
      ? (mappedInitial as RegCategory)
      : null,
  );
  const [step, setStep] = useState<number>(1);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [photoPreview, setPhotoPreview] = useState<string>('');
  const [docName, setDocName] = useState<string>('');
  const [confirmation, setConfirmation] = useState<{
    referenceCode: string;
    category: RegCategory;
    visitorPass?: { passToken: string; status: string } | null;
  } | null>(null);

  const [form, setForm] = useState<Record<string, string>>({
    ...EMPTY_FORM,
    fullName: currentUser?.fullName || '',
    email: currentUser?.email || '',
    phone: currentUser?.phone || '',
  });

  // Restore saved draft when switching into a category
  useEffect(() => {
    if (!selectedCategory) return;
    try {
      const saved = localStorage.getItem(`aif_reg_draft_${selectedCategory}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          const sanitized: Record<string, string> = { ...EMPTY_FORM };
          for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
            if (v !== undefined && v !== null) {
              sanitized[k] = String(v);
            }
          }
          setForm({
            ...sanitized,
            fullName: sanitized.fullName || currentUser?.fullName || '',
            email: sanitized.email || currentUser?.email || '',
          });
          notify('Restored your saved draft.', 'info');
          return;
        }
      }
    } catch {
      // ignore corrupted draft
    }
    setForm({
      ...EMPTY_FORM,
      fullName: currentUser?.fullName || '',
      email: currentUser?.email || '',
      phone: currentUser?.phone || '',
    });
  }, [selectedCategory, currentUser?.email, currentUser?.fullName, currentUser?.phone, notify]);

  const stepLabels = selectedCategory ? STEP_MAP[selectedCategory] : [];

  const setField = (key: string, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleFilePreview = (e: ChangeEvent<HTMLInputElement>, kind: 'photo' | 'doc') => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (kind === 'doc') {
      setDocName(file.name);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPhotoPreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const validateCurrentStep = (): boolean => {
    if (!selectedCategory) return false;
    const errs: Record<string, string> = {};
    if (step === 1) {
      if (selectedCategory === 'industry_partner') {
        if (!form.organization.trim()) errs.organization = 'Organization name is required.';
      } else if (!form.fullName.trim()) {
        errs.fullName = 'Full name is required.';
      }
      if (!form.email.trim() || !form.email.includes('@')) errs.email = 'Valid email address is required.';
    }
    if (step === 2) {
      if ((selectedCategory === 'agni_student' || selectedCategory === 'other_college_student') && !form.registerNumber.trim()) {
        errs.registerNumber = 'Register / Roll number is required.';
      }
      if ((selectedCategory === 'faculty' || selectedCategory === 'staff') && !form.employeeId.trim()) {
        errs.employeeId = 'Employee ID is required.';
      }
      if ((selectedCategory === 'startup_founder' || selectedCategory === 'existing_company') && !form.startupName.trim()) {
        errs.startupName = selectedCategory === 'existing_company' ? 'Company name is required.' : 'Startup name is required.';
      }
      if (selectedCategory === 'innovator' && !form.ideaTitle.trim()) {
        errs.ideaTitle = 'Innovation / idea title is required.';
      }
      if (selectedCategory === 'industry_partner' && !form.representativeName.trim()) {
        errs.representativeName = 'Representative name is required.';
      }
      if (selectedCategory === 'mentor' && !form.organization.trim()) {
        errs.organization = 'Organization / company is required.';
      }
      if ((selectedCategory === 'startup_founder' || selectedCategory === 'existing_company')) {
        const isHttp = (v: string) => {
          const t = v.trim();
          if (!t) return true;
          try {
            const u = new URL(t);
            return u.protocol === 'http:' || u.protocol === 'https:';
          } catch {
            return false;
          }
        };
        if (!isHttp(form.website)) errs.website = 'Must start with https:// or http://';
        if (!isHttp(form.companyLinkedinUrl)) errs.companyLinkedinUrl = 'Must be a valid https:// URL';
        if (!isHttp(form.companyLogoUrl)) errs.companyLogoUrl = 'Must be a valid https:// image URL';
        if (!isHttp(form.founderLinkedinUrl)) errs.founderLinkedinUrl = 'Must be a valid https:// URL';
        if (!isHttp(form.founderPortfolioUrl)) errs.founderPortfolioUrl = 'Must be a valid https:// URL';
      }
    }
    if (step === 3 && selectedCategory === 'visitor' && !form.visitPurpose.trim()) {
      errs.visitPurpose = 'Visit purpose is required.';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const saveDraftLocal = () => {
    if (!selectedCategory) return;
    try {
      localStorage.setItem(`aif_reg_draft_${selectedCategory}`, JSON.stringify(form));
      notify('Progress saved as draft.', 'info');
    } catch {
      notify('Could not save draft locally.', 'error');
    }
  };

  const handleSubmit = async () => {
    if (!selectedCategory) return;
    setSubmitting(true);
    try {
      const payload = {
        category: selectedCategory,
        applicantName:
          selectedCategory === 'industry_partner'
            ? form.representativeName || form.organization
            : form.fullName,
        applicantEmail: form.email,
        applicantPhone: form.phone,
        department: selectedCategory === 'staff' ? form.officeSection : form.department,
        organization: form.organization || form.startupName || form.college,
        formData: { ...form, documentName: docName, hasPhoto: Boolean(photoPreview) },
      };

      const res = currentUser
        ? await authFetch('/api/public/registrations', {
            method: 'POST',
            body: JSON.stringify(payload),
          })
        : await fetch('/api/public/registrations', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error || 'Submission failed.', 'error');
        return;
      }
      localStorage.removeItem(`aif_reg_draft_${selectedCategory}`);
      setConfirmation({
        referenceCode: json.registration.referenceCode,
        category: selectedCategory,
        visitorPass: json.visitorPass,
      });
      notify('Registration submitted successfully.', 'success');
    } catch {
      notify('Network error submitting registration.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmation) {
    return (
      <div className="min-h-screen bg-[#F4F7FC] py-14 px-5 sm:px-8 flex items-center justify-center">
        <div className="max-w-xl w-full bg-surface border border-hairline rounded-2xl p-8 sm:p-10 text-center shadow-sm">
          <CheckCircle2 className="w-12 h-12 text-emerald-700 mx-auto" />
          <h1 className="mt-4 font-display text-2xl font-bold text-navy-900">
            Registration Submitted
          </h1>
          <p className="mt-2 text-sm text-ink-secondary">
            Your {CATEGORIES.find((c) => c.id === confirmation.category)?.cardTitle} registration has been saved and queued for AIF verification.
          </p>
          <p className="mt-4 font-mono text-sm font-semibold text-royal-600 tabular-nums bg-royal-50 border border-royal-100 rounded-lg py-2 px-4 inline-block">
            Application ID: {confirmation.referenceCode}
          </p>

          {confirmation.visitorPass && (
            <div className="mt-6 flex justify-center">
              <QrCodeCard
                value={confirmation.visitorPass.passToken}
                title="Temporary Visitor QR Pass"
                subtitle="Present at campus reception or scan on the User Portal"
              />
            </div>
          )}

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {currentUser ? (
              <button
                onClick={onSuccessPortal}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-navy-900 hover:bg-royal-600 rounded-lg cursor-pointer"
              >
                Go to Dashboard
              </button>
            ) : (
              <button
                onClick={onSignIn}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-navy-900 hover:bg-royal-600 rounded-lg cursor-pointer"
              >
                Open Common Login Portal
              </button>
            )}
            <button
              onClick={onBack}
              className="px-5 py-2.5 text-sm font-medium text-navy-900 border border-hairline-strong rounded-lg hover:bg-surface-muted cursor-pointer"
            >
              Return Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Split-screen "Register with AIF" hub showing ALL 8 categories
  if (!selectedCategory) {
    return (
      <div className="min-h-screen bg-[#F4F7FC] flex flex-col lg:flex-row relative overflow-hidden">
        {/* Left: All 8 Category Cards */}
        <div className="flex-1 flex flex-col justify-between p-6 sm:p-10 lg:p-12 z-10">
          <div className="flex items-center justify-between gap-4">
            <button onClick={onBack} className="flex items-center gap-2.5 text-left cursor-pointer">
              <img
                src={AIF_LOGO_PATH}
                alt="AIF"
                referrerPolicy="no-referrer"
                className="w-9 h-9 object-contain"
              />
              <div>
                <span className="font-display text-lg font-bold text-navy-900 block leading-tight">
                  AIF
                </span>
                <span className="text-[11px] font-medium text-ink-secondary block">
                  Agni Incubation Foundation
                </span>
              </div>
            </button>
            <button
              onClick={onSignIn}
              className="lg:hidden px-4 py-1.5 text-xs font-semibold text-navy-900 border border-hairline-strong rounded-lg bg-surface"
            >
              Login
            </button>
          </div>

          <div className="my-8 max-w-3xl">
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-navy-900 tracking-tight">
              Register with AIF
            </h1>
            <p className="mt-2 text-sm sm:text-base text-ink-secondary">
              Choose your category below to complete its dedicated multi-step registration form.
            </p>

            <div className="mt-7 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
              {CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(cat.id);
                      setStep(1);
                      setErrors({});
                    }}
                    className="group bg-surface border border-hairline rounded-2xl p-5 text-center flex flex-col items-center justify-between hover:border-royal-500 hover:shadow-md transition-all cursor-pointer"
                  >
                    <div className="flex flex-col items-center">
                      <div className="w-11 h-11 rounded-xl bg-royal-50 text-royal-600 flex items-center justify-center mb-3 group-hover:bg-royal-600 group-hover:text-white transition-colors">
                        <Icon className="w-5 h-5" />
                      </div>
                      <h2 className="font-display text-xs font-bold text-navy-900 leading-snug">
                        {cat.cardTitle}
                      </h2>
                      <p className="mt-1 text-[11px] text-ink-muted leading-tight">{cat.subtitle}</p>
                    </div>
                    <div className="mt-3.5 w-6 h-6 rounded-full bg-royal-50 text-royal-600 flex items-center justify-center group-hover:bg-royal-600 group-hover:text-white transition-colors">
                      <ArrowRight className="w-3 h-3" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 max-w-3xl">
            <button
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-navy-900 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Home
            </button>
            <button
              onClick={onSignIn}
              className="text-sm font-semibold text-royal-600 hover:underline cursor-pointer"
            >
              Already registered? Common Login →
            </button>
          </div>
        </div>

        {/* Right: Curved Deep Navy Arc Panel */}
        <div className="hidden lg:flex relative w-[34%] xl:w-[36%] bg-navy-950 text-white flex-col justify-between p-12 overflow-hidden border-l-[6px] border-gold-400 rounded-l-[170px] shadow-2xl">
          <div className="absolute inset-0 opacity-25">
            <img src={HERO_IMG} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
          </div>
          <div className="relative z-10 flex justify-end">
            <button
              onClick={onSignIn}
              className="px-5 py-2 text-xs font-semibold text-white border border-white/40 hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
            >
              Common Login
            </button>
          </div>
          <div className="relative z-10 pl-8 my-auto">
            <div className="w-16 h-16 rounded-2xl bg-gold-400/15 border border-gold-400/40 flex items-center justify-center mb-6">
              <Lightbulb className="w-8 h-8 text-gold-400" />
            </div>
            <h2 className="font-display text-4xl font-bold leading-tight tracking-tight">
              Dream.<br />
              <span className="text-gold-400">Build.</span><br />
              Innovate.
            </h2>
            <p className="mt-4 text-sm text-slate-300 max-w-xs leading-relaxed">
              Every category has its own tailored registration form. After approval, one unified login connects you straight to your role dashboard.
            </p>
          </div>
          <div className="relative z-10 pl-8 text-xs text-slate-400">
            Agni College of Technology · Chennai
          </div>
        </div>
      </div>
    );
  }

  // Dedicated 5-Step Category Registration Form Wizard
  return (
    <div className="min-h-screen bg-[#F4F7FC] py-8 px-5 sm:px-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <button
            onClick={() => {
              if (step === 1) setSelectedCategory(null);
              else setStep((s) => s - 1);
            }}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-navy-900 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            {step === 1 ? 'Change Category' : 'Previous Step'}
          </button>
          <button
            type="button"
            onClick={saveDraftLocal}
            className="px-3.5 py-1.5 text-xs font-semibold text-navy-900 bg-surface border border-hairline rounded-lg hover:bg-surface-muted cursor-pointer"
          >
            Save Draft
          </button>
        </div>

        <div className="bg-surface border border-hairline rounded-2xl shadow-sm overflow-hidden">
          <div className="bg-royal-50/70 border-b border-hairline px-6 sm:px-8 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-royal-600">
                Step {step} of {stepLabels.length}
              </p>
              <h1 className="font-display text-2xl font-bold text-navy-900 mt-0.5">
                {CATEGORIES.find((c) => c.id === selectedCategory)?.title}
              </h1>
            </div>
            <button
              onClick={onSignIn}
              className="text-xs font-semibold text-royal-600 hover:underline self-start sm:self-auto cursor-pointer"
            >
              Already registered? Login
            </button>
          </div>

          {/* Stepper */}
          <div className="px-6 sm:px-8 pt-6 pb-2">
            <div className="flex items-center justify-between gap-2 overflow-x-auto pb-2">
              {stepLabels.map((label, idx) => {
                const n = idx + 1;
                const done = n < step;
                const active = n === step;
                return (
                  <div key={label} className="flex items-center flex-1 min-w-[90px]">
                    <div className="flex flex-col items-center gap-1.5 w-full">
                      <div className="flex items-center w-full">
                        <div className={`h-0.5 flex-1 ${idx === 0 ? 'bg-transparent' : n <= step ? 'bg-royal-600' : 'bg-hairline'}`} />
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                            done
                              ? 'bg-emerald-600 text-white'
                              : active
                                ? 'bg-royal-600 text-white ring-4 ring-royal-100'
                                : 'bg-surface-muted text-ink-muted border border-hairline'
                          }`}
                        >
                          {done ? <Check className="w-4 h-4" /> : n}
                        </div>
                        <div className={`h-0.5 flex-1 ${idx === stepLabels.length - 1 ? 'bg-transparent' : n < step ? 'bg-royal-600' : 'bg-hairline'}`} />
                      </div>
                      <span className={`text-[11px] font-medium text-center truncate max-w-full ${active ? 'text-navy-900 font-semibold' : 'text-ink-muted'}`}>
                        {label}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Form Body */}
          <div className="px-6 sm:px-8 py-6 space-y-5">
            {step === 1 && (
              <div className="grid sm:grid-cols-2 gap-4">
                {selectedCategory === 'industry_partner' ? (
                  <>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Organization / Company Name *</label>
                      <input value={form.organization} onChange={(e) => setField('organization', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                      {errors.organization && <p className="text-xs text-red-700 mt-1">{errors.organization}</p>}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Industry Sector</label>
                      <input value={form.sector} onChange={(e) => setField('sector', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Website</label>
                      <input placeholder="https://..." value={form.website} onChange={(e) => setField('website', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                    </div>
                  </>
                ) : (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-navy-900 mb-1.5">Full Name *</label>
                    <input value={form.fullName} onChange={(e) => setField('fullName', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                    {errors.fullName && <p className="text-xs text-red-700 mt-1">{errors.fullName}</p>}
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold text-navy-900 mb-1.5">Email Address *</label>
                  <input type="email" value={form.email} onChange={(e) => setField('email', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                  {errors.email && <p className="text-xs text-red-700 mt-1">{errors.email}</p>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-navy-900 mb-1.5">Mobile Number *</label>
                  <input type="tel" value={form.phone} onChange={(e) => setField('phone', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="grid sm:grid-cols-2 gap-4">
                {(selectedCategory === 'agni_student' || selectedCategory === 'other_college_student') && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Register / Roll Number *</label>
                      <input value={form.registerNumber} onChange={(e) => setField('registerNumber', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                      {errors.registerNumber && <p className="text-xs text-red-700 mt-1">{errors.registerNumber}</p>}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Department</label>
                      <select value={form.department} onChange={(e) => setField('department', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg bg-surface">
                        <option>CSE</option><option>ECE</option><option>EEE</option><option>Mechanical</option><option>Mechatronics</option><option>IT</option><option>AI &amp; Data Science</option><option>Biomedical</option><option>Civil</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Academic Year</label>
                      <select value={form.academicYear} onChange={(e) => setField('academicYear', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg bg-surface">
                        <option>1st Year</option><option>2nd Year</option><option>3rd Year</option><option>4th Year</option><option>PG / Research</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">College / Institution</label>
                      <input
                        value={selectedCategory === 'agni_student' ? 'Agni College of Technology' : form.college === 'Agni College of Technology' ? '' : form.college}
                        placeholder={selectedCategory === 'other_college_student' ? 'Enter your college name' : undefined}
                        readOnly={selectedCategory === 'agni_student'}
                        onChange={(e) => setField('college', e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg"
                      />
                    </div>
                  </>
                )}

                {selectedCategory === 'faculty' && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Faculty Employee ID *</label>
                      <input value={form.employeeId} onChange={(e) => setField('employeeId', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                      {errors.employeeId && <p className="text-xs text-red-700 mt-1">{errors.employeeId}</p>}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Academic Designation</label>
                      <select value={form.designation} onChange={(e) => setField('designation', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg bg-surface">
                        <option value="">Select designation</option><option>Assistant Professor</option><option>Associate Professor</option><option>Professor</option><option>Head of Department</option><option>Research Supervisor</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Department</label>
                      <input value={form.department} onChange={(e) => setField('department', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                    </div>
                  </>
                )}

                {selectedCategory === 'staff' && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Staff Employee ID *</label>
                      <input value={form.employeeId} onChange={(e) => setField('employeeId', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                      {errors.employeeId && <p className="text-xs text-red-700 mt-1">{errors.employeeId}</p>}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Role / Designation</label>
                      <input placeholder="e.g. Lab Technician, Office Executive" value={form.designation} onChange={(e) => setField('designation', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                    </div>
                  </>
                )}

                {(selectedCategory === 'startup_founder' || selectedCategory === 'existing_company') && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">
                        {selectedCategory === 'existing_company' ? 'Registered Company Name *' : 'Startup Name *'}
                      </label>
                      <input value={form.startupName} onChange={(e) => setField('startupName', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                      {errors.startupName && <p className="text-xs text-red-700 mt-1">{errors.startupName}</p>}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Domain / Industry</label>
                      <select value={form.domain} onChange={(e) => setField('domain', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg bg-surface">
                        <option>AI &amp; Emerging Technologies</option><option>HealthTech &amp; MedTech</option><option>AgriTech &amp; Sustainability</option><option>Robotics &amp; Industry 4.0</option><option>CleanTech &amp; Energy</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Team / Founders Count</label>
                      <input type="number" min={1} value={form.founderCount} onChange={(e) => setField('founderCount', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Company Registration Status</label>
                      <select value={form.companyRegStatus} onChange={(e) => setField('companyRegStatus', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg bg-surface">
                        <option>Pre-Incorporation</option><option>LLP</option><option>Private Limited</option><option>Proprietorship</option><option>OPC / Section 8</option>
                      </select>
                    </div>
                    {selectedCategory === 'existing_company' && (
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-navy-900 mb-1.5">CIN / LLPIN / Registration No.</label>
                        <input placeholder="e.g. U72900TN2024PTC123456" value={form.organization} onChange={(e) => setField('organization', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg font-mono" />
                      </div>
                    )}
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Company Website URL</label>
                      <input type="url" placeholder="https://yourcompany.com" value={form.website} onChange={(e) => setField('website', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                      {errors.website && <p className="text-xs text-red-700 mt-1">{errors.website}</p>}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Company LinkedIn URL</label>
                      <input type="url" placeholder="https://linkedin.com/company/..." value={form.companyLinkedinUrl} onChange={(e) => setField('companyLinkedinUrl', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                      {errors.companyLinkedinUrl && <p className="text-xs text-red-700 mt-1">{errors.companyLinkedinUrl}</p>}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Founder LinkedIn URL</label>
                      <input type="url" placeholder="https://linkedin.com/in/..." value={form.founderLinkedinUrl} onChange={(e) => setField('founderLinkedinUrl', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                      {errors.founderLinkedinUrl && <p className="text-xs text-red-700 mt-1">{errors.founderLinkedinUrl}</p>}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Founder Portfolio / Website</label>
                      <input type="url" placeholder="https://..." value={form.founderPortfolioUrl} onChange={(e) => setField('founderPortfolioUrl', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                      {errors.founderPortfolioUrl && <p className="text-xs text-red-700 mt-1">{errors.founderPortfolioUrl}</p>}
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Company Logo URL (optional)</label>
                      <input type="url" placeholder="https://.../logo.png" value={form.companyLogoUrl} onChange={(e) => setField('companyLogoUrl', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                      {errors.companyLogoUrl && <p className="text-xs text-red-700 mt-1">{errors.companyLogoUrl}</p>}
                    </div>
                  </>
                )}

                {selectedCategory === 'innovator' && (
                  <>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Innovation / Idea Title *</label>
                      <input value={form.ideaTitle} onChange={(e) => setField('ideaTitle', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                      {errors.ideaTitle && <p className="text-xs text-red-700 mt-1">{errors.ideaTitle}</p>}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Domain</label>
                      <input value={form.domain} onChange={(e) => setField('domain', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Readiness Level</label>
                      <select value={form.trlLevel} onChange={(e) => setField('trlLevel', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg bg-surface">
                        <option>Concept / Ideation</option><option>Proof of Concept</option><option>Lab Prototype</option><option>Field Pilot</option>
                      </select>
                    </div>
                  </>
                )}

                {selectedCategory === 'mentor' && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Organization / Company *</label>
                      <input value={form.organization} onChange={(e) => setField('organization', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                      {errors.organization && <p className="text-xs text-red-700 mt-1">{errors.organization}</p>}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Designation</label>
                      <input value={form.designation} onChange={(e) => setField('designation', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">LinkedIn / Profile URL</label>
                      <input placeholder="https://linkedin.com/in/..." value={form.linkedinUrl} onChange={(e) => setField('linkedinUrl', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                    </div>
                  </>
                )}

                {selectedCategory === 'industry_partner' && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Representative Name *</label>
                      <input value={form.representativeName} onChange={(e) => setField('representativeName', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                      {errors.representativeName && <p className="text-xs text-red-700 mt-1">{errors.representativeName}</p>}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Designation</label>
                      <input value={form.designation} onChange={(e) => setField('designation', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                    </div>
                  </>
                )}

                {selectedCategory === 'visitor' && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Organization / Institution</label>
                      <input value={form.organization} onChange={(e) => setField('organization', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">City</label>
                      <input value={form.city} onChange={(e) => setField('city', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                    </div>
                  </>
                )}
              </div>
            )}

            {step === 3 && (
              <div className="grid sm:grid-cols-2 gap-4">
                {selectedCategory === 'visitor' ? (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-navy-900 mb-1.5">Purpose of Visit *</label>
                    <textarea rows={3} value={form.visitPurpose} onChange={(e) => setField('visitPurpose', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                    {errors.visitPurpose && <p className="text-xs text-red-700 mt-1">{errors.visitPurpose}</p>}
                  </div>
                ) : selectedCategory === 'startup_founder' || selectedCategory === 'innovator' ? (
                  <>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Problem Statement</label>
                      <textarea rows={3} value={form.problemStatement} onChange={(e) => setField('problemStatement', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Proposed Solution</label>
                      <textarea rows={3} value={form.proposedSolution} onChange={(e) => setField('proposedSolution', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                    </div>
                  </>
                ) : selectedCategory === 'mentor' ? (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Years of Experience</label>
                      <input type="number" min={0} value={form.experience} onChange={(e) => setField('experience', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Expertise Areas</label>
                      <input placeholder="e.g. GTM, Fundraising, IoT" value={form.expertise} onChange={(e) => setField('expertise', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Availability Schedule</label>
                      <input value={form.availability} onChange={(e) => setField('availability', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                    </div>
                  </>
                ) : selectedCategory === 'industry_partner' ? (
                  <>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Partnership Interest</label>
                      <select value={form.partnershipInterests} onChange={(e) => setField('partnershipInterests', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg bg-surface">
                        <option>R&amp;D &amp; Pilot Projects</option><option>Mentorship &amp; Jury</option><option>Lab Sponsorship</option><option>Internships &amp; Hiring</option><option>CSR / Seed Grants</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Collaboration Details</label>
                      <textarea rows={3} value={form.collaborationDetails} onChange={(e) => setField('collaborationDetails', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                    </div>
                  </>
                ) : selectedCategory === 'faculty' ? (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Research Focus / Specialization</label>
                      <input value={form.researchArea} onChange={(e) => setField('researchArea', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Phone</label>
                      <input value={form.phone} onChange={(e) => setField('phone', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                    </div>
                  </>
                ) : selectedCategory === 'staff' ? (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Office / Lab Section</label>
                      <input value={form.officeSection} onChange={(e) => setField('officeSection', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Shift Timing</label>
                      <input value={form.shiftTiming} onChange={(e) => setField('shiftTiming', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Department</label>
                      <input value={form.department} onChange={(e) => setField('department', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">City</label>
                      <input value={form.city} onChange={(e) => setField('city', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                    </div>
                  </>
                )}
              </div>
            )}

            {step === 4 && (
              <div className="space-y-4">
                {selectedCategory === 'visitor' ? (
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Host / Person to Meet</label>
                      <input value={form.personToMeet} onChange={(e) => setField('personToMeet', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Group Size</label>
                      <input type="number" min={1} max={50} value={form.groupSize} onChange={(e) => setField('groupSize', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Expected Date</label>
                      <input type="date" value={form.expectedDate} onChange={(e) => setField('expectedDate', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Expected Time</label>
                      <input type="time" value={form.expectedTime} onChange={(e) => setField('expectedTime', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                    </div>
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-4">
                    <label className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-royal-500/40 bg-royal-50/40 rounded-xl cursor-pointer hover:border-royal-600 transition-colors">
                      <Upload className="w-6 h-6 text-royal-600 mb-2" />
                      <span className="text-xs font-semibold text-navy-900">Upload Profile Photo</span>
                      <span className="text-[11px] text-ink-muted mt-0.5">PNG, JPG (Max 2MB)</span>
                      <input type="file" accept="image/*" onChange={(e) => handleFilePreview(e, 'photo')} className="hidden" />
                      {photoPreview && (
                        <img src={photoPreview} alt="Preview" className="mt-3 w-14 h-14 rounded-lg object-cover border border-hairline" />
                      )}
                    </label>
                    <label className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-hairline-strong bg-canvas rounded-xl cursor-pointer hover:border-royal-600 transition-colors">
                      <Upload className="w-6 h-6 text-ink-muted mb-2" />
                      <span className="text-xs font-semibold text-navy-900">Supporting Document</span>
                      <span className="text-[11px] text-ink-muted mt-0.5">{docName || 'ID card, pitch deck, or proposal (optional)'}</span>
                      <input type="file" onChange={(e) => handleFilePreview(e, 'doc')} className="hidden" />
                    </label>
                  </div>
                )}
              </div>
            )}

            {step === 5 && (
              <div className="p-5 bg-canvas border border-hairline rounded-xl text-sm space-y-2.5">
                <div className="flex justify-between gap-4"><span className="text-ink-muted">Category</span><span className="font-semibold text-navy-900">{CATEGORIES.find((c) => c.id === selectedCategory)?.cardTitle}</span></div>
                <div className="flex justify-between gap-4"><span className="text-ink-muted">Name</span><span className="font-medium text-ink">{selectedCategory === 'industry_partner' ? form.representativeName || form.organization : form.fullName}</span></div>
                <div className="flex justify-between gap-4"><span className="text-ink-muted">Email</span><span className="font-medium text-ink">{form.email}</span></div>
                <div className="flex justify-between gap-4"><span className="text-ink-muted">Phone</span><span className="font-mono text-ink tabular-nums">{form.phone || '—'}</span></div>
                {form.registerNumber && <div className="flex justify-between gap-4"><span className="text-ink-muted">Register Number</span><span className="font-mono text-ink">{form.registerNumber}</span></div>}
                {form.employeeId && <div className="flex justify-between gap-4"><span className="text-ink-muted">Employee ID</span><span className="font-mono text-ink">{form.employeeId}</span></div>}
                {form.startupName && <div className="flex justify-between gap-4"><span className="text-ink-muted">Startup</span><span className="font-medium text-ink">{form.startupName}</span></div>}
                {form.ideaTitle && <div className="flex justify-between gap-4"><span className="text-ink-muted">Idea Title</span><span className="font-medium text-ink">{form.ideaTitle}</span></div>}
                {form.visitPurpose && <div className="flex justify-between gap-4"><span className="text-ink-muted">Visit Purpose</span><span className="font-medium text-ink">{form.visitPurpose}</span></div>}
                {docName && <div className="flex justify-between gap-4"><span className="text-ink-muted">Attached File</span><span className="font-medium text-emerald-700">{docName}</span></div>}
              </div>
            )}
          </div>

          <div className="px-6 sm:px-8 py-4 bg-canvas border-t border-hairline flex items-center justify-between">
            <button
              type="button"
              disabled={step === 1}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              className="px-4 py-2 text-sm font-medium text-ink-secondary bg-surface border border-hairline rounded-lg hover:bg-surface-muted disabled:opacity-40 cursor-pointer"
            >
              Previous
            </button>
            {step < 5 ? (
              <button
                type="button"
                onClick={() => {
                  if (validateCurrentStep()) setStep((s) => s + 1);
                }}
                className="inline-flex items-center gap-1.5 px-6 py-2.5 text-sm font-semibold text-white bg-royal-600 hover:bg-royal-700 rounded-lg cursor-pointer"
              >
                Save &amp; Next
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className="px-6 py-2.5 text-sm font-semibold text-navy-950 bg-gold-400 hover:bg-gold-500 rounded-lg disabled:opacity-60 cursor-pointer"
              >
                {submitting ? 'Submitting...' : 'Submit Registration'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
