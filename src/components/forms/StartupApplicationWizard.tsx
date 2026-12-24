import { useEffect, useState, type ChangeEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  CloudUpload,
  Copy,
  FileText,
  Grid2x2,
  Info,
  Plus,
  Printer,
  Rocket,
  Trash2,
  Users,
} from 'lucide-react';
import { authFetch } from '../../lib/firebase.ts';
import type { ApplicationConfig, UserProfile } from '../../lib/types.ts';
import { APPLICANT_TYPE_LABELS } from '../../lib/types.ts';
import {
  buildAnnexure1PrintHtml,
  buildIpWorksheetPrintHtml,
  printAifDocument,
} from '../../lib/aifPrint.ts';
import { AifLetterheadHeader, OFFICIAL_IP_SUPPORTING_DOCS } from '../ui/AifLetterhead.tsx';
import { AIF_LOGO_PATH } from '../ui/LoadingScreen.tsx';
import { useToast } from '../ui/Toast.tsx';

interface TeamMember {
  name: string;
  role: string;
  email: string;
  phone: string;
  background: string;
  experience: string;
}

interface ShareholderRow {
  nameAndDin: string;
  shares: string;
  percentage: string;
  isFounder: string;
  designation: string;
  workType: string;
}

interface CompetitorRow {
  feature: string;
  variant1: string;
  variant2: string;
  variant3: string;
}

interface IpDeclaredRow {
  description: string;
  type: string;
  creators: string;
  status: string;
  owner: string;
}

interface ContributorRow {
  name: string;
  affiliation: string;
  role: string;
  status: string;
  share: string;
}

interface ThirdPartyIpRow {
  material: string;
  owner: string;
  licence: string;
  use: string;
  evidence: string;
}

interface FundingRow {
  source: string;
  support: string;
  period: string;
  conditions: string;
}

interface StartupApplicationWizardProps {
  currentUser: UserProfile | null;
  onBack: () => void;
  onSignIn: () => void;
  onSubmitted: () => void;
}

const STEPS = [
  { num: 1, title: 'Annexure 1: Basics', desc: 'Startup details, registration, PAN, and capital / shareholding structure.' },
  { num: 2, title: 'Founders & Contacts', desc: 'Primary full-time founder contact and other founders (Annexure 1 §4).' },
  { num: 3, title: 'Innovation & Market', desc: 'Core offering, revenue model, turnover, competitors, and GTM (§6–§15).' },
  { num: 4, title: 'IP Worksheet', desc: 'Official AIF Intellectual Property Declaration Worksheet (all 10 sections).' },
  { num: 5, title: 'Review & Submit', desc: 'Preview, download official letterhead copies, and submit to AIF.' },
];

const FOCUS_DOMAINS = [
  'Assistive Technology',
  'Med.Tech Innovation',
  'Drone Technology',
  'Smart Agri Solutions',
  'AI & Emerging Technologies',
  'Robotics & Industry 4.0',
  'CleanTech & Sustainability',
  'Smart Mobility & EV',
  'Other High-Impact Sector',
];

const TECH_SOURCES = [
  'To be Developed',
  'Self Developed',
  'Acquired',
  'Licensed',
  'Off the Shelf',
];

function wordCount(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

const DEFAULT_STEP1 = {
  startupName: '',
  domain: 'Assistive Technology',
  teamSize: '2–5 Members',
  registrationStatus: 'Registered',
  companyRegNumber: '',
  incorporationDate: '',
  dpiitStatus: 'Applied',
  authorizedCapital: '',
  paidUpCapital: '',
  location: 'Chennai, Tamil Nadu',
  website: '',
  description: '',
};

const DEFAULT_STEP3 = {
  endCustomers: '',
  problemStatement: '',
  proposedSolution: '',
  techSource: 'Self Developed',
  techProtectionDetails: '',
  coreOffering: '',
  turnoverY1: '',
  turnoverY2: '',
  turnoverY3: '',
  currentRevenue: '',
  anticipatedRevenue: '',
  acquiredTerms: '',
  offTheShelfInnovation: '',
  revenueModel: '',
  noveltyFeatures: '',
  measurableOutcomes: '',
  marketScope: 'Both',
  marketSize: '',
  gtmStrategies: '',
  payingCustomers: '',
  majorCustomers: '',
  businessPlanEnclosed: 'Yes',
  fundingRequirements: '',
  commercializationPlan: '',
};

const DEFAULT_STEP4 = {
  projectTitle: '',
  hasWrittenAssignment: 'No',
  assignmentDetails: '',
  hasLicenceRestrictions: 'No',
  restrictionDetails: '',
  usedAifResources: 'No',
  aifResourceDetails: '',
  hasCollaborators: 'No',
  collaboratorDetails: '',
  previousDisclosures: 'None',
  existingPatents: 'None',
  ipLegalStatus: 'Not yet filed',
  ndasInPlace: 'No',
  knownClaims: 'None',
  commercialRoute: 'Startup-owned product',
  potentialPartners: '',
  ftoReviewRequired: 'Yes',
  ownership: '100% Owned by Founding Team',
};

function sanitizeRecord<T extends Record<string, string>>(defaults: T, incoming: unknown): T {
  const merged = { ...defaults };
  if (incoming && typeof incoming === 'object') {
    const obj = incoming as Record<string, unknown>;
    for (const key of Object.keys(defaults) as (keyof T)[]) {
      if (obj[key as string] !== undefined && obj[key as string] !== null) {
        merged[key] = String(obj[key as string]) as T[keyof T];
      }
    }
  }
  return merged;
}

export function StartupApplicationWizard({
  currentUser,
  onBack,
  onSignIn,
  onSubmitted,
}: StartupApplicationWizardProps) {
  const { notify } = useToast();
  const [step, setStep] = useState(1);
  const [draftId, setDraftId] = useState<number | null>(null);
  const [appCode, setAppCode] = useState<string>('AIF/SIA/2026/DRAFT');
  const [saving, setSaving] = useState(false);
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);
  const [declarationAccepted, setDeclarationAccepted] = useState(false);
  const [logoPreview, setLogoPreview] = useState<string>('');
  const [applicantType, setApplicantType] = useState<
    'agni_student' | 'other_college_student' | 'existing_company' | 'new_founder' | 'existing_startup'
  >('agni_student');
  const [panNumber, setPanNumber] = useState('');
  const [supportingDocName, setSupportingDocName] = useState('');
  const [appConfig, setAppConfig] = useState<ApplicationConfig>({
    requirePan: true,
    requireIdDoc: true,
    requireCompanyRegForExisting: true,
    additionalFields: [],
  });
  const [customFields, setCustomFields] = useState<Record<string, string>>({});

  const [step1, setStep1] = useState(DEFAULT_STEP1);
  const [shareholders, setShareholders] = useState<ShareholderRow[]>([
    { nameAndDin: '', shares: '', percentage: '', isFounder: 'Y', designation: 'Director', workType: 'Full Time' },
  ]);
  const [team, setTeam] = useState<TeamMember[]>([
    {
      name: currentUser?.fullName || '',
      role: 'Founder & CEO',
      email: currentUser?.email || '',
      phone: currentUser?.phone || '',
      background: '',
      experience: '',
    },
  ]);
  const [step3, setStep3] = useState(DEFAULT_STEP3);
  const [competitors, setCompetitors] = useState<CompetitorRow[]>([
    { feature: '', variant1: '', variant2: '', variant3: '' },
  ]);
  const [step4, setStep4] = useState(DEFAULT_STEP4);
  const [ipItems, setIpItems] = useState<IpDeclaredRow[]>([
    { description: '', type: 'Patent / Invention', creators: '', status: 'Concept', owner: 'Startup' },
  ]);
  const [contributors, setContributors] = useState<ContributorRow[]>([
    { name: currentUser?.fullName || '', affiliation: 'Agni College of Technology', role: 'Lead Inventor', status: 'student', share: '100%' },
  ]);
  const [thirdPartyItems, setThirdPartyItems] = useState<ThirdPartyIpRow[]>([]);
  const [fundingItems, setFundingItems] = useState<FundingRow[]>([]);
  const [ipChecklist, setIpChecklist] = useState<string[]>([]);

  useEffect(() => {
    fetch('/api/public/application-config')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.config) {
          setAppConfig({
            requirePan: Boolean(j.config.requirePan ?? true),
            requireIdDoc: Boolean(j.config.requireIdDoc ?? true),
            requireCompanyRegForExisting: Boolean(j.config.requireCompanyRegForExisting ?? true),
            additionalFields: Array.isArray(j.config.additionalFields) ? j.config.additionalFields : [],
          });
        }
      })
      .catch(() => {});

    try {
      const saved = localStorage.getItem('aif_startup_app_draft');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.step1) setStep1(sanitizeRecord(DEFAULT_STEP1, parsed.step1));
        if (typeof parsed.applicantType === 'string' && parsed.applicantType in APPLICANT_TYPE_LABELS) {
          setApplicantType(parsed.applicantType as typeof applicantType);
        }
        if (Array.isArray(parsed.shareholders) && parsed.shareholders.length) {
          setShareholders(
            parsed.shareholders.map((s: Partial<ShareholderRow>) => ({
              nameAndDin: String(s?.nameAndDin ?? ''),
              shares: String(s?.shares ?? ''),
              percentage: String(s?.percentage ?? ''),
              isFounder: String(s?.isFounder ?? 'Y'),
              designation: String(s?.designation ?? ''),
              workType: String(s?.workType ?? 'Full Time'),
            })),
          );
        }
        if (Array.isArray(parsed.team) && parsed.team.length) {
          setTeam(
            parsed.team.map((m: Partial<TeamMember>) => ({
              name: String(m?.name ?? ''),
              role: String(m?.role ?? 'Co-Founder'),
              email: String(m?.email ?? ''),
              phone: String(m?.phone ?? ''),
              background: String(m?.background ?? ''),
              experience: String(m?.experience ?? ''),
            })),
          );
        }
        if (parsed.step3) setStep3(sanitizeRecord(DEFAULT_STEP3, parsed.step3));
        if (Array.isArray(parsed.competitors) && parsed.competitors.length) {
          setCompetitors(
            parsed.competitors.map((c: Partial<CompetitorRow>) => ({
              feature: String(c?.feature ?? ''),
              variant1: String(c?.variant1 ?? ''),
              variant2: String(c?.variant2 ?? ''),
              variant3: String(c?.variant3 ?? ''),
            })),
          );
        }
        if (parsed.step4) setStep4(sanitizeRecord(DEFAULT_STEP4, parsed.step4));
        if (Array.isArray(parsed.ipItems) && parsed.ipItems.length) {
          setIpItems(
            parsed.ipItems.map((r: Partial<IpDeclaredRow>) => ({
              description: String(r?.description ?? ''),
              type: String(r?.type ?? 'Patent / Invention'),
              creators: String(r?.creators ?? ''),
              status: String(r?.status ?? ''),
              owner: String(r?.owner ?? ''),
            })),
          );
        }
        if (Array.isArray(parsed.contributors) && parsed.contributors.length) {
          setContributors(
            parsed.contributors.map((r: Partial<ContributorRow>) => ({
              name: String(r?.name ?? ''),
              affiliation: String(r?.affiliation ?? ''),
              role: String(r?.role ?? ''),
              status: String(r?.status ?? 'student'),
              share: String(r?.share ?? ''),
            })),
          );
        }
        if (Array.isArray(parsed.ipChecklist)) {
          setIpChecklist(parsed.ipChecklist.map((x: unknown) => String(x ?? '')));
        }
        if (parsed.customFields && typeof parsed.customFields === 'object') {
          const sanitized: Record<string, string> = {};
          for (const [k, v] of Object.entries(parsed.customFields)) {
            sanitized[k] = v === undefined || v === null ? '' : String(v);
          }
          setCustomFields(sanitized);
        }
      }
    } catch {
      // ignore corrupted draft
    }
  }, []);

  useEffect(() => {
    if (submittedCode) return;
    try {
      localStorage.setItem(
        'aif_startup_app_draft',
        JSON.stringify({
          step1,
          shareholders,
          team,
          step3,
          competitors,
          step4,
          ipItems,
          contributors,
          ipChecklist,
          applicantType,
          customFields,
        }),
      );
    } catch {
      // ignore storage quota errors
    }
  }, [
    step1,
    shareholders,
    team,
    step3,
    competitors,
    step4,
    ipItems,
    contributors,
    ipChecklist,
    applicantType,
    customFields,
    submittedCode,
  ]);

  const handleLogoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      notify('Logo must be under 2 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setLogoPreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const panMaskedPreview =
    panNumber.length >= 5 ? `${panNumber.slice(0, 5)}****${panNumber.slice(-1)}` : panNumber ? 'ABCDE****F' : '';

  const printAnnexure1 = () => {
    const html = buildAnnexure1PrintHtml({
      appCode,
      startupName: step1.startupName || 'Untitled Startup',
      domain: step1.domain,
      teamSize: step1.teamSize,
      registrationStatus: step1.registrationStatus,
      companyRegNumber: step1.companyRegNumber,
      panMasked: panMaskedPreview,
      primaryContact: team[0] || { name: '', role: '', email: '', phone: '' },
      otherFounders: team.slice(1),
      endCustomers: step3.endCustomers,
      problemsSolved: step3.problemStatement,
      techSource: step3.techSource,
      techProtectionDetails: step3.techProtectionDetails,
      coreOffering: step3.coreOffering || step1.description,
      authorizedCapital: step1.authorizedCapital,
      paidUpCapital: step1.paidUpCapital,
      shareholders: shareholders.filter((s) => s.nameAndDin.trim()),
      turnover: { y1: step3.turnoverY1, y2: step3.turnoverY2, y3: step3.turnoverY3 },
      revenueModel: step3.revenueModel || step3.currentRevenue || step3.anticipatedRevenue,
      noveltyFeatures: step3.noveltyFeatures,
      measurableOutcomes: step3.measurableOutcomes,
      marketScope: step3.marketScope,
      marketSize: step3.marketSize,
      gtmStrategies: step3.gtmStrategies,
      payingCustomers: step3.payingCustomers,
      businessPlanEnclosed: step3.businessPlanEnclosed,
    });
    printAifDocument('ANNEXURE 1 — Startup Application Form', html);
  };

  const printIpWorksheet = () => {
    const primary = team[0] || { name: '', role: '', email: '', phone: '' };
    const html = buildIpWorksheetPrintHtml({
      appCode,
      startupName: step1.startupName || 'Untitled Startup',
      entityAndRegNo: `${step1.registrationStatus}${step1.companyRegNumber ? ` — ${step1.companyRegNumber}` : ''}`,
      location: step1.location,
      representative: `${primary.name}${primary.role ? `, ${primary.role}` : ''}`,
      contact: `${primary.email}${primary.phone ? ` / ${primary.phone}` : ''}`,
      projectTitle: step4.projectTitle || step1.startupName,
      ipItems: ipItems.filter((i) => i.description.trim()),
      contributors: contributors.filter((c) => c.name.trim()),
      hasWrittenAssignment: step4.hasWrittenAssignment,
      assignmentDetails: step4.assignmentDetails,
      thirdPartyItems: thirdPartyItems.filter((t) => t.material.trim()),
      hasRestrictions: step4.hasLicenceRestrictions,
      fundingItems: fundingItems.filter((f) => f.source.trim()),
      priorDisclosure: step4.previousDisclosures,
      existingPatents: step4.existingPatents,
      ipLegalStatus: step4.ipLegalStatus,
      ndasInPlace: step4.ndasInPlace,
      knownClaims: step4.knownClaims,
      commercialRoute: step4.commercialRoute,
      checklist: ipChecklist,
    });
    printAifDocument('Intellectual Property (IP) Declaration Worksheet', html, 'For Incubatees / Applicant Startups');
  };

  const persistApplication = async (status: 'draft' | 'submitted') => {
    if (!currentUser) {
      notify('Please sign in first to save or submit your application.', 'info');
      onSignIn();
      return;
    }
    if (status === 'submitted') {
      if (!step1.startupName.trim() || !step1.description.trim()) {
        notify('Complete Startup Name and Description in Step 1.', 'error');
        setStep(1);
        return;
      }
      if (!step3.problemStatement.trim() && !step3.coreOffering.trim()) {
        notify('Complete Problem Statement or Core Offering in Step 3.', 'error');
        setStep(3);
        return;
      }
      if (!declarationAccepted) {
        notify('Please accept the official Incubatee & IP declaration in Step 5.', 'error');
        return;
      }
    }

    setSaving(true);
    try {
      const payload = {
        currentStep: step,
        status,
        applicantType,
        panNumber,
        step1Details: {
          ...step1,
          teamSize: step1.teamSize,
          teamCount: team.length,
          shareholders,
          logoUrl: logoPreview,
          supportingDocName,
        },
        step2Team: team,
        step3BusinessPlan: {
          ...step3,
          proposedSolution: step3.proposedSolution || step3.coreOffering,
          competitors,
        },
        step4IpDeclaration: {
          ...step4,
          ipItems,
          contributors,
          thirdPartyItems,
          fundingItems,
          checklist: ipChecklist,
        },
        customFields,
        declarationAccepted,
      };
      const endpoint = draftId ? `/api/startup-applications/${draftId}` : '/api/startup-applications';
      const method = draftId ? 'PATCH' : 'POST';
      const res = await authFetch(endpoint, { method, body: JSON.stringify(payload) });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error || 'Could not save application.', 'error');
        return;
      }
      setDraftId(json.application.id);
      setAppCode(json.application.applicationCode);
      if (status === 'submitted') {
        localStorage.removeItem('aif_startup_app_draft');
        setSubmittedCode(json.application.applicationCode);
        notify(`Annexure 1 application ${json.application.applicationCode} submitted.`, 'success');
      } else {
        notify(`Draft ${json.application.applicationCode} saved.`, 'success');
      }
    } catch {
      notify('Network error while saving application.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (submittedCode) {
    return (
      <div className="min-h-screen bg-[#F4F7FC] py-14 px-5 flex items-center justify-center">
        <div className="max-w-xl w-full bg-surface border border-hairline rounded-2xl p-8 sm:p-10 text-center shadow-sm space-y-4">
          <CheckCircle2 className="w-12 h-12 text-emerald-700 mx-auto" />
          <h1 className="font-display text-2xl font-bold text-navy-900">
            Startup Application Submitted
          </h1>
          <p className="text-sm text-ink-secondary">
            Annexure 1 and the IP Declaration Worksheet have been recorded with AIF.
          </p>
          <div className="inline-block px-5 py-3 bg-canvas border border-hairline rounded-xl">
            <span className="text-xs text-ink-muted block">Application Reference Code</span>
            <span className="font-mono text-lg font-bold text-royal-600">{submittedCode}</span>
          </div>
          <div className="flex flex-wrap justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={printAnnexure1}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-navy-900 border border-hairline rounded-lg hover:bg-surface-muted cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Print Annexure 1 PDF
            </button>
            <button
              type="button"
              onClick={printIpWorksheet}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-navy-900 border border-hairline rounded-lg hover:bg-surface-muted cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Print IP Worksheet PDF
            </button>
          </div>
          <div className="pt-2">
            <button
              onClick={onSubmitted}
              className="px-6 py-2.5 text-sm font-semibold text-white bg-navy-900 hover:bg-navy-800 rounded-lg cursor-pointer"
            >
              Track in My Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  const coreOfferingWords = wordCount(step3.coreOffering);
  const outcomesWords = wordCount(step3.measurableOutcomes);

  return (
    <div className="min-h-screen bg-[#F4F7FC] flex flex-col">
      <header className="bg-surface border-b-2 border-royal-600 px-5 sm:px-8 h-16 flex items-center justify-between gap-4 sticky top-0 z-20">
        <div className="flex items-center gap-3 min-w-0">
          <img src={AIF_LOGO_PATH} alt="AIF" className="w-9 h-9 object-contain shrink-0" />
          <div className="min-w-0">
            <span className="font-display font-bold text-sm text-navy-900 block leading-tight truncate">
              Agni Incubation Foundation
            </span>
            <span className="text-[11px] text-ink-muted block leading-tight">
              Annexure 1 &amp; IP Declaration Worksheet
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => persistApplication('draft')}
            disabled={saving}
            className="hidden sm:inline-flex px-3.5 py-1.5 text-xs font-semibold text-royal-600 border border-royal-100 bg-royal-50 hover:bg-royal-100 rounded-lg cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Draft'}
          </button>
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-ink-secondary border border-hairline rounded-lg hover:bg-surface-muted cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5">
        <div className="bg-white border border-hairline rounded-2xl overflow-hidden shadow-sm">
          <AifLetterheadHeader compact />
          <div className="bg-navy-900 border-l-4 border-gold-400 px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-white">
            <div>
              <h1 className="font-display text-base sm:text-lg font-bold">
                ANNEXURE 1 — Application Form for Startups &amp; IP Worksheet
              </h1>
              <p className="text-xs text-slate-300">
                Official incubation intake form aligned with AIF Detailed Business Plan &amp; IP Policy.
              </p>
            </div>
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/10 text-xs font-mono shrink-0">
              <span>{appCode}</span>
              <button
                type="button"
                onClick={() =>
                  navigator.clipboard
                    ?.writeText(appCode)
                    .then(() => notify('Application ID copied.', 'info'))
                    .catch(() => {})
                }
                aria-label="Copy ID"
                className="text-gold-400 hover:text-white cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Stepper */}
        <div className="bg-surface border border-hairline rounded-2xl px-4 py-4 shadow-sm overflow-x-auto">
          <div className="flex items-center justify-between min-w-[600px]">
            {STEPS.map((s, idx) => {
              const active = step === s.num;
              const done = step > s.num;
              return (
                <div key={s.num} className="flex-1 flex items-center last:flex-none">
                  <button
                    type="button"
                    onClick={() => setStep(s.num)}
                    className="flex flex-col items-center gap-1.5 cursor-pointer group shrink-0"
                  >
                    <span
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                        active
                          ? 'bg-royal-600 text-white shadow-sm'
                          : done
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {done ? <Check className="w-4 h-4" /> : s.num}
                    </span>
                    <span
                      className={`text-[11px] font-semibold whitespace-nowrap ${
                        active ? 'text-navy-900' : done ? 'text-emerald-700' : 'text-ink-muted'
                      }`}
                    >
                      {s.title}
                    </span>
                  </button>
                  {idx < STEPS.length - 1 && (
                    <div className={`flex-1 h-0.5 mx-2 mb-5 ${step > s.num ? 'bg-emerald-500' : 'bg-slate-200'}`} />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Form Body */}
        <div className="bg-surface border border-hairline rounded-2xl p-5 sm:p-8 shadow-sm space-y-6">
          <div className="pb-4 border-b border-hairline">
            <h2 className="font-display text-lg font-bold text-navy-900">
              {step}. {STEPS[step - 1].title}
            </h2>
            <p className="text-xs text-ink-secondary mt-0.5">{STEPS[step - 1].desc}</p>
          </div>

          {step === 1 && (
            <div className="space-y-5">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-navy-900 mb-1.5">Applicant Category *</label>
                  <select
                    value={applicantType}
                    onChange={(e) => setApplicantType(e.target.value as typeof applicantType)}
                    className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg bg-surface"
                  >
                    {Object.entries(APPLICANT_TYPE_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-navy-900 mb-1.5">1. Name of Startup *</label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      value={step1.startupName}
                      onChange={(e) => setStep1({ ...step1, startupName: e.target.value })}
                      placeholder="Enter startup / entity name"
                      className="w-full pl-9 pr-3.5 py-2.5 text-sm border border-hairline rounded-lg"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-navy-900 mb-1.5">2. Focused Domain *</label>
                  <div className="relative">
                    <Grid2x2 className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
                    <select
                      value={step1.domain}
                      onChange={(e) => setStep1({ ...step1, domain: e.target.value })}
                      className="w-full pl-9 pr-3.5 py-2.5 text-sm border border-hairline rounded-lg bg-surface"
                    >
                      {FOCUS_DOMAINS.map((d) => (
                        <option key={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-navy-900 mb-1.5">3. Team Size of the Startup *</label>
                  <div className="relative">
                    <Users className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
                    <select
                      value={step1.teamSize}
                      onChange={(e) => setStep1({ ...step1, teamSize: e.target.value })}
                      className="w-full pl-9 pr-3.5 py-2.5 text-sm border border-hairline rounded-lg bg-surface"
                    >
                      <option>Solo Founder</option>
                      <option>2–5 Members</option>
                      <option>6–10 Members</option>
                      <option>10+ Members</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-navy-900 mb-2">5. Status of Registration *</label>
                  <div className="flex flex-wrap gap-4 pt-1">
                    {['Registered', 'In Progress', 'Not Registered'].map((opt) => (
                      <label key={opt} className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer">
                        <input
                          type="radio"
                          name="regStatus"
                          checked={step1.registrationStatus === opt}
                          onChange={() => setStep1({ ...step1, registrationStatus: opt })}
                          className="accent-royal-600"
                        />
                        {opt}
                      </label>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-navy-900 mb-1.5">
                    PAN Number {appConfig.requirePan ? '*' : '(Optional)'}
                  </label>
                  <input
                    value={panNumber}
                    onChange={(e) => setPanNumber(e.target.value.toUpperCase().slice(0, 12))}
                    placeholder="e.g. ABCDE1234F"
                    className="w-full px-3.5 py-2.5 text-sm font-mono border border-hairline rounded-lg"
                  />
                  <p className="text-[11px] text-ink-muted mt-1">
                    Masked as <span className="font-mono">{panMaskedPreview || 'ABCDE****F'}</span> on storage.
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-navy-900 mb-1.5">
                    CIN / LLPIN / Registration Details
                  </label>
                  <input
                    value={step1.companyRegNumber}
                    onChange={(e) => setStep1({ ...step1, companyRegNumber: e.target.value })}
                    placeholder="e.g. U72900TN2025PTC001234"
                    className="w-full px-3.5 py-2.5 text-sm font-mono border border-hairline rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-navy-900 mb-1.5">DPIIT Recognition Status</label>
                  <select
                    value={step1.dpiitStatus}
                    onChange={(e) => setStep1({ ...step1, dpiitStatus: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg bg-surface"
                  >
                    <option>Yes</option>
                    <option>Applied</option>
                    <option>No</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-navy-900 mb-1.5">Date of Incorporation (if registered)</label>
                  <input
                    type="date"
                    value={step1.incorporationDate}
                    onChange={(e) => setStep1({ ...step1, incorporationDate: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg"
                  />
                </div>
                {appConfig.additionalFields?.map((field) => (
                  <div key={field.key} className={field.type === 'textarea' ? 'sm:col-span-2' : ''}>
                    <label className="block text-xs font-semibold text-navy-900 mb-1.5">
                      {field.label} {field.required ? '*' : ''}
                    </label>
                    <input
                      type={field.type === 'number' ? 'number' : 'text'}
                      value={customFields[field.key] ?? ''}
                      placeholder={field.placeholder || ''}
                      onChange={(e) => setCustomFields((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg"
                    />
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-navy-900 mb-1.5">Short Executive Summary *</label>
                <textarea
                  rows={3}
                  value={step1.description}
                  onChange={(e) => setStep1({ ...step1, description: e.target.value })}
                  placeholder="Summarize what your startup builds and the societal or industry problem it addresses"
                  className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg"
                />
              </div>

              {/* Annexure 1 §8 — Capital & Shareholding Structure */}
              <div className="p-4 rounded-xl bg-canvas border border-hairline space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-navy-900">
                    8. Capital &amp; Shareholding Structure (if Pvt. Ltd. Company)
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setShareholders((prev) => [
                        ...prev,
                        { nameAndDin: '', shares: '', percentage: '', isFounder: 'N', designation: '', workType: 'Part Time' },
                      ])
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-royal-600 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Shareholder
                  </button>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <input
                    value={step1.authorizedCapital}
                    onChange={(e) => setStep1({ ...step1, authorizedCapital: e.target.value })}
                    placeholder="Authorized Capital (INR)"
                    className="px-3 py-2 text-xs border border-hairline rounded-lg bg-surface"
                  />
                  <input
                    value={step1.paidUpCapital}
                    onChange={(e) => setStep1({ ...step1, paidUpCapital: e.target.value })}
                    placeholder="Paid up Capital (INR)"
                    className="px-3 py-2 text-xs border border-hairline rounded-lg bg-surface"
                  />
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-navy-900 text-white text-left">
                        <th className="px-2.5 py-2">Name &amp; DIN</th>
                        <th className="px-2.5 py-2">No. of Shares</th>
                        <th className="px-2.5 py-2">% Holding</th>
                        <th className="px-2.5 py-2">Founder</th>
                        <th className="px-2.5 py-2">Role</th>
                        <th className="px-2.5 py-2">FT / PT</th>
                        <th className="px-2 py-2"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-hairline bg-surface">
                      {shareholders.map((sh, i) => (
                        <tr key={i}>
                          <td className="p-1.5">
                            <input
                              value={sh.nameAndDin}
                              onChange={(e) =>
                                setShareholders((prev) =>
                                  prev.map((r, idx) => (idx === i ? { ...r, nameAndDin: e.target.value } : r)),
                                )
                              }
                              className="w-full px-2 py-1 border border-hairline rounded"
                              placeholder="Name / DIN"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              value={sh.shares}
                              onChange={(e) =>
                                setShareholders((prev) =>
                                  prev.map((r, idx) => (idx === i ? { ...r, shares: e.target.value } : r)),
                                )
                              }
                              className="w-20 px-2 py-1 border border-hairline rounded"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              value={sh.percentage}
                              onChange={(e) =>
                                setShareholders((prev) =>
                                  prev.map((r, idx) => (idx === i ? { ...r, percentage: e.target.value } : r)),
                                )
                              }
                              className="w-16 px-2 py-1 border border-hairline rounded"
                              placeholder="%"
                            />
                          </td>
                          <td className="p-1.5">
                            <select
                              value={sh.isFounder}
                              onChange={(e) =>
                                setShareholders((prev) =>
                                  prev.map((r, idx) => (idx === i ? { ...r, isFounder: e.target.value } : r)),
                                )
                              }
                              className="px-2 py-1 border border-hairline rounded bg-surface"
                            >
                              <option value="Y">Y</option>
                              <option value="N">N</option>
                            </select>
                          </td>
                          <td className="p-1.5">
                            <input
                              value={sh.designation}
                              onChange={(e) =>
                                setShareholders((prev) =>
                                  prev.map((r, idx) => (idx === i ? { ...r, designation: e.target.value } : r)),
                                )
                              }
                              className="w-24 px-2 py-1 border border-hairline rounded"
                            />
                          </td>
                          <td className="p-1.5">
                            <select
                              value={sh.workType}
                              onChange={(e) =>
                                setShareholders((prev) =>
                                  prev.map((r, idx) => (idx === i ? { ...r, workType: e.target.value } : r)),
                                )
                              }
                              className="px-2 py-1 border border-hairline rounded bg-surface"
                            >
                              <option>Full Time</option>
                              <option>Part Time</option>
                            </select>
                          </td>
                          <td className="p-1.5 text-center">
                            {shareholders.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setShareholders((prev) => prev.filter((_, idx) => idx !== i))}
                                className="text-red-700 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Supporting doc & logo */}
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="p-4 bg-surface-muted border border-hairline rounded-xl flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-navy-900">Supporting ID / Incorporation / Deck</p>
                    <p className="text-[11px] text-ink-muted truncate">
                      {supportingDocName || 'PDF, JPG, or PNG'}
                    </p>
                  </div>
                  <label className="px-3 py-1.5 text-xs font-semibold text-royal-600 bg-surface border border-royal-100 rounded-lg cursor-pointer whitespace-nowrap">
                    Attach
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) setSupportingDocName(f.name);
                      }}
                    />
                  </label>
                </div>
                <div className="flex items-center gap-3 p-3 bg-surface-muted border border-hairline rounded-xl">
                  <label className="flex-1 flex items-center gap-2 cursor-pointer text-xs font-semibold text-navy-900">
                    <CloudUpload className="w-5 h-5 text-royal-600 shrink-0" />
                    <span>{logoPreview ? 'Change Startup Logo' : 'Upload Startup Logo (Max 2MB)'}</span>
                    <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                  </label>
                  <div className="w-12 h-12 rounded-lg border border-hairline bg-surface flex items-center justify-center overflow-hidden shrink-0">
                    {logoPreview ? (
                      <img src={logoPreview} alt="Logo preview" className="w-full h-full object-cover" />
                    ) : (
                      <Rocket className="w-5 h-5 text-slate-400" />
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              {team.map((member, idx) => (
                <div key={idx} className="p-4 bg-canvas border border-hairline rounded-xl space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-navy-900">
                      {idx === 0
                        ? '4(a). Primary Contact Person (Full-Time Founder)'
                        : `4(b). Other Founder #${idx}`}
                    </p>
                    {idx > 0 && (
                      <button
                        type="button"
                        onClick={() => setTeam((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-xs text-red-700 inline-flex items-center gap-1 hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    )}
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <input
                      placeholder="Name of the Person *"
                      value={member.name}
                      onChange={(e) => setTeam((prev) => prev.map((m, i) => (i === idx ? { ...m, name: e.target.value } : m)))}
                      className="px-3.5 py-2 text-sm border border-hairline rounded-lg bg-surface"
                    />
                    <input
                      placeholder="Designation *"
                      value={member.role}
                      onChange={(e) => setTeam((prev) => prev.map((m, i) => (i === idx ? { ...m, role: e.target.value } : m)))}
                      className="px-3.5 py-2 text-sm border border-hairline rounded-lg bg-surface"
                    />
                    <input
                      placeholder="Email *"
                      value={member.email}
                      onChange={(e) => setTeam((prev) => prev.map((m, i) => (i === idx ? { ...m, email: e.target.value } : m)))}
                      className="px-3.5 py-2 text-sm border border-hairline rounded-lg bg-surface"
                    />
                    <input
                      placeholder="Mobile Number *"
                      value={member.phone}
                      onChange={(e) => setTeam((prev) => prev.map((m, i) => (i === idx ? { ...m, phone: e.target.value } : m)))}
                      className="px-3.5 py-2 text-sm border border-hairline rounded-lg bg-surface"
                    />
                    <input
                      placeholder="Background / Qualification"
                      value={member.background}
                      onChange={(e) => setTeam((prev) => prev.map((m, i) => (i === idx ? { ...m, background: e.target.value } : m)))}
                      className="px-3.5 py-2 text-sm border border-hairline rounded-lg bg-surface"
                    />
                    <input
                      placeholder="Relevant Experience"
                      value={member.experience}
                      onChange={(e) => setTeam((prev) => prev.map((m, i) => (i === idx ? { ...m, experience: e.target.value } : m)))}
                      className="px-3.5 py-2 text-sm border border-hairline rounded-lg bg-surface"
                    />
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setTeam((prev) => [
                    ...prev,
                    { name: '', role: 'Co-Founder', email: '', phone: '', background: '', experience: '' },
                  ])
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-royal-600 bg-royal-50 border border-royal-100 rounded-lg cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Add Other Founder
              </button>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-navy-900 mb-1">6(a). Who are the END CUSTOMERS?</label>
                  <input
                    value={step3.endCustomers}
                    onChange={(e) => setStep3({ ...step3, endCustomers: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm border border-hairline rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-navy-900 mb-1">
                    6(b). What &ldquo;problems&rdquo; of Society / End Customers / Workflow are solved? *
                  </label>
                  <textarea
                    rows={3}
                    value={step3.problemStatement}
                    onChange={(e) => setStep3({ ...step3, problemStatement: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm border border-hairline rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-navy-900 mb-1">6(c). Technology Source</label>
                  <select
                    value={step3.techSource}
                    onChange={(e) => setStep3({ ...step3, techSource: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm border border-hairline rounded-lg bg-surface"
                  >
                    {TECH_SOURCES.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-navy-900 mb-1">13. Markets Addressed</label>
                  <select
                    value={step3.marketScope}
                    onChange={(e) => setStep3({ ...step3, marketScope: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm border border-hairline rounded-lg bg-surface"
                  >
                    <option>Domestic</option>
                    <option>Global</option>
                    <option>Both</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-navy-900 mb-1">
                    If Self Developed — development time, patentability, status &amp; protection strategy
                  </label>
                  <textarea
                    rows={2}
                    value={step3.techProtectionDetails}
                    onChange={(e) => setStep3({ ...step3, techProtectionDetails: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm border border-hairline rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-xs font-semibold text-navy-900">
                      7. Core Offering (Product / Service / Process) — Max 50 words *
                    </label>
                    <span className={`font-mono text-[11px] ${coreOfferingWords > 50 ? 'text-red-700 font-bold' : 'text-ink-muted'}`}>
                      {coreOfferingWords}/50 words
                    </span>
                  </div>
                  <textarea
                    rows={2}
                    value={step3.coreOffering}
                    onChange={(e) => setStep3({ ...step3, coreOffering: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm border border-hairline rounded-lg"
                  />
                </div>
              </div>

              {/* 9. Turnover Table */}
              <div className="p-4 rounded-xl bg-canvas border border-hairline">
                <p className="text-xs font-bold text-navy-900 mb-2">
                  9. Expected Annual Turnover (as per IT Returns, in INR Lakh)
                </p>
                <div className="grid grid-cols-3 gap-3">
                  <label className="text-[11px] font-semibold">
                    Year 1 (INR Lakh)
                    <input
                      value={step3.turnoverY1}
                      onChange={(e) => setStep3({ ...step3, turnoverY1: e.target.value })}
                      className="mt-1 w-full px-3 py-1.5 text-sm border border-hairline rounded-lg bg-surface"
                    />
                  </label>
                  <label className="text-[11px] font-semibold">
                    Year 2 (INR Lakh)
                    <input
                      value={step3.turnoverY2}
                      onChange={(e) => setStep3({ ...step3, turnoverY2: e.target.value })}
                      className="mt-1 w-full px-3 py-1.5 text-sm border border-hairline rounded-lg bg-surface"
                    />
                  </label>
                  <label className="text-[11px] font-semibold">
                    Year 3 (INR Lakh)
                    <input
                      value={step3.turnoverY3}
                      onChange={(e) => setStep3({ ...step3, turnoverY3: e.target.value })}
                      className="mt-1 w-full px-3 py-1.5 text-sm border border-hairline rounded-lg bg-surface"
                    />
                  </label>
                </div>
              </div>

              {/* 10–14 */}
              <div className="grid sm:grid-cols-2 gap-4">
                <textarea
                  rows={2}
                  placeholder="10. Proposed Revenue Model & Current/Anticipated Revenue"
                  value={step3.revenueModel}
                  onChange={(e) => setStep3({ ...step3, revenueModel: e.target.value })}
                  className="px-3.5 py-2 text-sm border border-hairline rounded-lg"
                />
                <textarea
                  rows={2}
                  placeholder="11. Innovative / Novelty Features & Improvements"
                  value={step3.noveltyFeatures}
                  onChange={(e) => setStep3({ ...step3, noveltyFeatures: e.target.value })}
                  className="px-3.5 py-2 text-sm border border-hairline rounded-lg"
                />
                <div className="sm:col-span-2">
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-xs font-semibold text-navy-900">
                      12. Measurable Outcomes vs Existing Scenario (Max 50 words)
                    </label>
                    <span className={`font-mono text-[11px] ${outcomesWords > 50 ? 'text-red-700 font-bold' : 'text-ink-muted'}`}>
                      {outcomesWords}/50 words
                    </span>
                  </div>
                  <textarea
                    rows={2}
                    value={step3.measurableOutcomes}
                    onChange={(e) => setStep3({ ...step3, measurableOutcomes: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm border border-hairline rounded-lg"
                  />
                </div>
                <input
                  placeholder="14. Addressable Market Size & Assumptions"
                  value={step3.marketSize}
                  onChange={(e) => setStep3({ ...step3, marketSize: e.target.value })}
                  className="px-3.5 py-2 text-sm border border-hairline rounded-lg"
                />
                <input
                  placeholder="Go-To-Market (GTM) Strategies"
                  value={step3.gtmStrategies}
                  onChange={(e) => setStep3({ ...step3, gtmStrategies: e.target.value })}
                  className="px-3.5 py-2 text-sm border border-hairline rounded-lg"
                />
                <input
                  placeholder="Paying Customers / Repeat % / Order Book Size"
                  value={step3.payingCustomers}
                  onChange={(e) => setStep3({ ...step3, payingCustomers: e.target.value })}
                  className="px-3.5 py-2 text-sm border border-hairline rounded-lg"
                />
                <select
                  value={step3.businessPlanEnclosed}
                  onChange={(e) => setStep3({ ...step3, businessPlanEnclosed: e.target.value })}
                  className="px-3.5 py-2 text-sm border border-hairline rounded-lg bg-surface"
                >
                  <option value="Yes">15. Business Plan Enclosed: Yes</option>
                  <option value="No">15. Business Plan Enclosed: No</option>
                </select>
              </div>

              {/* Competitor Comparison Table */}
              <div className="p-4 rounded-xl bg-canvas border border-hairline space-y-2">
                <div className="flex justify-between items-center">
                  <p className="text-xs font-bold text-navy-900">11(b). Competitor Feature Comparison</p>
                  <button
                    type="button"
                    onClick={() =>
                      setCompetitors((prev) => [...prev, { feature: '', variant1: '', variant2: '', variant3: '' }])
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-royal-600 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Row
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-navy-900 text-white text-left">
                        <th className="px-2.5 py-1.5">Features of your Product</th>
                        <th className="px-2.5 py-1.5">Variant 1</th>
                        <th className="px-2.5 py-1.5">Variant 2</th>
                        <th className="px-2.5 py-1.5">Variant 3</th>
                      </tr>
                    </thead>
                    <tbody className="bg-surface divide-y divide-hairline">
                      {competitors.map((c, idx) => (
                        <tr key={idx}>
                          {(['feature', 'variant1', 'variant2', 'variant3'] as const).map((k) => (
                            <td key={k} className="p-1.5">
                              <input
                                value={c[k]}
                                onChange={(e) =>
                                  setCompetitors((prev) =>
                                    prev.map((row, i) => (i === idx ? { ...row, [k]: e.target.value } : row)),
                                  )
                                }
                                className="w-full px-2 py-1 border border-hairline rounded"
                              />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <div className="grid sm:grid-cols-2 gap-4">
                <input
                  placeholder="Project / Product / Technology Title"
                  value={step4.projectTitle}
                  onChange={(e) => setStep4({ ...step4, projectTitle: e.target.value })}
                  className="px-3.5 py-2 text-sm border border-hairline rounded-lg"
                />
                <input
                  placeholder="Proposed Commercialisation Route (e.g. Licensing, Startup-owned)"
                  value={step4.commercialRoute}
                  onChange={(e) => setStep4({ ...step4, commercialRoute: e.target.value })}
                  className="px-3.5 py-2 text-sm border border-hairline rounded-lg"
                />
              </div>

              {/* IP Being Declared Table */}
              <div className="p-4 rounded-xl bg-canvas border border-hairline space-y-2">
                <div className="flex justify-between items-center">
                  <p className="text-xs font-bold text-navy-900">2. IP Being Declared</p>
                  <button
                    type="button"
                    onClick={() =>
                      setIpItems((prev) => [...prev, { description: '', type: 'Copyright / Software', creators: '', status: '', owner: '' }])
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-royal-600 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add IP Asset
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-slate-200 text-navy-900 text-left">
                        <th className="px-2 py-1.5">IP / Asset Description</th>
                        <th className="px-2 py-1.5">Type of IP</th>
                        <th className="px-2 py-1.5">Creator(s)</th>
                        <th className="px-2 py-1.5">Date / Status</th>
                        <th className="px-2 py-1.5">Owner</th>
                      </tr>
                    </thead>
                    <tbody className="bg-surface divide-y divide-hairline">
                      {ipItems.map((row, idx) => (
                        <tr key={idx}>
                          {(['description', 'type', 'creators', 'status', 'owner'] as const).map((k) => (
                            <td key={k} className="p-1.5">
                              <input
                                value={row[k]}
                                onChange={(e) =>
                                  setIpItems((prev) =>
                                    prev.map((r, i) => (i === idx ? { ...r, [k]: e.target.value } : r)),
                                  )
                                }
                                className="w-full px-2 py-1 border border-hairline rounded"
                              />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Contributors Table */}
              <div className="p-4 rounded-xl bg-canvas border border-hairline space-y-2">
                <div className="flex justify-between items-center">
                  <p className="text-xs font-bold text-navy-900">3. Ownership &amp; Contributors</p>
                  <button
                    type="button"
                    onClick={() =>
                      setContributors((prev) => [
                        ...prev,
                        { name: '', affiliation: '', role: '', status: 'student', share: '' },
                      ])
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-royal-600 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Contributor
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-slate-200 text-navy-900 text-left">
                        <th className="px-2 py-1.5">Name</th>
                        <th className="px-2 py-1.5">Affiliation</th>
                        <th className="px-2 py-1.5">Role / Contribution</th>
                        <th className="px-2 py-1.5">Status</th>
                        <th className="px-2 py-1.5">Share</th>
                      </tr>
                    </thead>
                    <tbody className="bg-surface divide-y divide-hairline">
                      {contributors.map((row, idx) => (
                        <tr key={idx}>
                          {(['name', 'affiliation', 'role', 'status', 'share'] as const).map((k) => (
                            <td key={k} className="p-1.5">
                              <input
                                value={row[k]}
                                onChange={(e) =>
                                  setContributors((prev) =>
                                    prev.map((r, i) => (i === idx ? { ...r, [k]: e.target.value } : r)),
                                  )
                                }
                                className="w-full px-2 py-1 border border-hairline rounded"
                              />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Section 4, 5, 6 rapid entries */}
              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                <label className="font-semibold text-navy-900">
                  Prior Disclosure / Demo / Publication
                  <input
                    value={step4.previousDisclosures}
                    onChange={(e) => setStep4({ ...step4, previousDisclosures: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm font-normal border border-hairline rounded-lg"
                  />
                </label>
                <label className="font-semibold text-navy-900">
                  Existing IP Applications / Patents
                  <input
                    value={step4.existingPatents}
                    onChange={(e) => setStep4({ ...step4, existingPatents: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm font-normal border border-hairline rounded-lg"
                  />
                </label>
                <label className="font-semibold text-navy-900">
                  NDAs / Confidentiality Agreements in Place
                  <select
                    value={step4.ndasInPlace}
                    onChange={(e) => setStep4({ ...step4, ndasInPlace: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm font-normal border border-hairline rounded-lg bg-surface"
                  >
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                  </select>
                </label>
                <label className="font-semibold text-navy-900">
                  ACT / AIF Facilities, Labs or Faculty Used?
                  <select
                    value={step4.usedAifResources}
                    onChange={(e) => setStep4({ ...step4, usedAifResources: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm font-normal border border-hairline rounded-lg bg-surface"
                  >
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                  </select>
                </label>
                <label className="sm:col-span-2 font-semibold text-navy-900">
                  Known Claims, Disputes or Encumbrances
                  <input
                    value={step4.knownClaims}
                    onChange={(e) => setStep4({ ...step4, knownClaims: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm font-normal border border-hairline rounded-lg"
                  />
                </label>
              </div>

              {/* Quick Add Third-Party IP & Funding buttons */}
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setThirdPartyItems((prev) => [...prev, { material: '', owner: '', licence: '', use: '', evidence: 'No' }])
                  }
                  className="text-xs font-semibold text-royal-600 border border-royal-100 bg-royal-50 px-3 py-1.5 rounded-lg cursor-pointer"
                >
                  + Disclose Third-Party IP ({thirdPartyItems.length})
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setFundingItems((prev) => [...prev, { source: '', support: '', period: '', conditions: '' }])
                  }
                  className="text-xs font-semibold text-royal-600 border border-royal-100 bg-royal-50 px-3 py-1.5 rounded-lg cursor-pointer"
                >
                  + Add Funding / Collaboration ({fundingItems.length})
                </button>
              </div>

              {/* 8. Official Supporting Documents Checklist */}
              <div className="p-4 rounded-xl bg-canvas border border-hairline space-y-2">
                <p className="text-xs font-bold text-navy-900">8. Supporting Documents Checklist</p>
                <div className="grid sm:grid-cols-2 gap-2">
                  {OFFICIAL_IP_SUPPORTING_DOCS.map((doc) => (
                    <label key={doc} className="inline-flex items-start gap-2 text-xs text-ink-secondary cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ipChecklist.includes(doc)}
                        onChange={(e) =>
                          setIpChecklist((prev) =>
                            e.target.checked ? [...prev, doc] : prev.filter((x) => x !== doc),
                          )
                        }
                        className="mt-0.5 accent-royal-600"
                      />
                      <span>{doc}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4 text-sm">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={printAnnexure1}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-navy-900 bg-surface border border-hairline rounded-lg hover:bg-surface-muted cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-royal-600" /> Preview / Print Annexure 1 (Official Letterhead)
                </button>
                <button
                  type="button"
                  onClick={printIpWorksheet}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-navy-900 bg-surface border border-hairline rounded-lg hover:bg-surface-muted cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-royal-600" /> Preview / Print IP Worksheet (Official Letterhead)
                </button>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="p-4 bg-canvas border border-hairline rounded-xl">
                  <div className="flex justify-between">
                    <strong className="text-navy-900">1. Annexure 1 Basics</strong>
                    <button onClick={() => setStep(1)} className="text-xs text-royal-600 font-medium cursor-pointer">Edit</button>
                  </div>
                  <p className="mt-1 text-xs text-ink-secondary">
                    {step1.startupName || '—'} · {step1.domain} · {step1.registrationStatus} · PAN {panMaskedPreview || '—'}
                  </p>
                </div>
                <div className="p-4 bg-canvas border border-hairline rounded-xl">
                  <div className="flex justify-between">
                    <strong className="text-navy-900">2. Founding Team ({team.length})</strong>
                    <button onClick={() => setStep(2)} className="text-xs text-royal-600 font-medium cursor-pointer">Edit</button>
                  </div>
                  <p className="mt-1 text-xs text-ink-secondary">{team.map((m) => m.name || 'Unnamed').join(', ')}</p>
                </div>
                <div className="p-4 bg-canvas border border-hairline rounded-xl">
                  <div className="flex justify-between">
                    <strong className="text-navy-900">3. Innovation &amp; Revenue</strong>
                    <button onClick={() => setStep(3)} className="text-xs text-royal-600 font-medium cursor-pointer">Edit</button>
                  </div>
                  <p className="mt-1 text-xs text-ink-secondary">
                    {step3.techSource} · {step3.marketScope} · Y1–Y3: {step3.turnoverY1 || '0'} / {step3.turnoverY2 || '0'} / {step3.turnoverY3 || '0'} L
                  </p>
                </div>
                <div className="p-4 bg-canvas border border-hairline rounded-xl">
                  <div className="flex justify-between">
                    <strong className="text-navy-900">4. IP Worksheet</strong>
                    <button onClick={() => setStep(4)} className="text-xs text-royal-600 font-medium cursor-pointer">Edit</button>
                  </div>
                  <p className="mt-1 text-xs text-ink-secondary">
                    {ipItems.filter((i) => i.description.trim()).length} IP asset(s) · {ipChecklist.length} checklist doc(s) ticked
                  </p>
                </div>
              </div>
              <label className="flex items-start gap-3 p-4 border border-hairline rounded-xl bg-royal-50/40 cursor-pointer">
                <input
                  type="checkbox"
                  checked={declarationAccepted}
                  onChange={(e) => setDeclarationAccepted(e.target.checked)}
                  className="mt-0.5 accent-royal-600"
                />
                <span className="text-xs text-ink-secondary leading-relaxed">
                  <strong>Incubatee &amp; IP Declaration:</strong> I / We declare that all information in Annexure 1 and the IP Declaration Worksheet is true, complete, and accurate, and agree to abide by Agni Incubation Foundation&apos;s Incubation, Confidentiality, and IP Policies.
                </span>
              </label>
            </div>
          )}

          <div className="flex items-center gap-2.5 px-4 py-3 rounded-lg bg-[#EEF4FC] border border-royal-100 text-xs text-royal-700">
            <Info className="w-4 h-4 shrink-0" />
            <span>Your draft auto-saves locally. Click &ldquo;Save Draft&rdquo; to sync to your AIF account at any time.</span>
          </div>

          <div className="pt-4 border-t border-hairline flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={step === 1}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              className="px-4 py-2 text-sm font-medium text-ink-secondary border border-hairline rounded-lg hover:bg-surface-muted disabled:opacity-40 cursor-pointer"
            >
              Previous
            </button>
            {step < 5 ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(5, s + 1))}
                className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-royal-600 hover:bg-royal-700 rounded-lg cursor-pointer"
              >
                Save &amp; Next <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={() => persistApplication('submitted')}
                className="px-6 py-2.5 text-sm font-semibold text-navy-950 bg-gold-400 hover:bg-gold-500 rounded-lg disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Submitting...' : 'Submit Official Application'}
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
