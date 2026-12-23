import { useEffect, useState, type ChangeEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  CloudUpload,
  Copy,
  Grid2x2,
  Info,
  Plus,
  Rocket,
  Trash2,
  Users,
} from 'lucide-react';
import { authFetch } from '../../lib/firebase.ts';
import type { UserProfile } from '../../lib/types.ts';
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

interface StartupApplicationWizardProps {
  currentUser: UserProfile | null;
  onBack: () => void;
  onSignIn: () => void;
  onSubmitted: () => void;
}

const STEPS = [
  { num: 1, title: 'Startup Details', desc: 'Provide basic information about your startup.' },
  { num: 2, title: 'Team Information', desc: 'Add founder and co-founder details.' },
  { num: 3, title: 'Business Plan', desc: 'Describe the problem, solution, market, and revenue.' },
  { num: 4, title: 'IP Declaration', desc: 'Confirm ownership, contributors, and prior disclosures.' },
  { num: 5, title: 'Review & Submit', desc: 'Verify all entries before submitting.' },
];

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

  const [step1, setStep1] = useState({
    startupName: '',
    domain: 'AI & Emerging Technologies',
    teamSize: '2–5 Members',
    registrationStatus: 'Registered',
    location: 'Chennai, Tamil Nadu',
    website: '',
    description: '',
  });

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

  const [step3, setStep3] = useState({
    problemStatement: '',
    proposedSolution: '',
    productDescription: '',
    innovationUniqueness: '',
    targetCustomers: '',
    marketOpportunity: '',
    competitorAnalysis: '',
    revenueModel: '',
    developmentStage: 'Prototype',
    fundingRequirements: '',
    commercializationPlan: '',
  });

  const [step4, setStep4] = useState({
    ownership: '100% Owned by Founding Team',
    contributors: '',
    thirdPartyResources: '',
    institutionalResources: 'AICTE-IDEA Lab / Faculty Guidance',
    existingPatents: 'None',
    previousDisclosures: 'None',
    fundingConditions: 'No restricting external grants',
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem('aif_startup_app_draft');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.step1) setStep1(parsed.step1);
        if (Array.isArray(parsed.team) && parsed.team.length) setTeam(parsed.team);
        if (parsed.step3) setStep3(parsed.step3);
        if (parsed.step4) setStep4(parsed.step4);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (submittedCode) return;
    try {
      localStorage.setItem('aif_startup_app_draft', JSON.stringify({ step1, team, step3, step4 }));
    } catch {
      // ignore
    }
  }, [step1, team, step3, step4, submittedCode]);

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

  const copyAppCode = () => {
    navigator.clipboard?.writeText(appCode).then(() => notify('Application ID copied.', 'info')).catch(() => {});
  };

  const addFounder = () => {
    setTeam((prev) => [...prev, { name: '', role: 'Co-Founder', email: '', phone: '', background: '', experience: '' }]);
  };

  const removeFounder = (idx: number) => {
    setTeam((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  };

  const updateMember = (idx: number, key: keyof TeamMember, value: string) => {
    setTeam((prev) => prev.map((m, i) => (i === idx ? { ...m, [key]: value } : m)));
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
      if (!step3.problemStatement.trim() || !step3.proposedSolution.trim()) {
        notify('Complete Problem Statement and Proposed Solution in Step 3.', 'error');
        setStep(3);
        return;
      }
      if (!declarationAccepted) {
        notify('Please accept the final IP and governance declaration.', 'error');
        return;
      }
    }

    setSaving(true);
    try {
      const payload = {
        currentStep: step,
        status,
        step1Details: { ...step1, teamSize: team.length, logoUrl: logoPreview },
        step2Team: team,
        step3BusinessPlan: step3,
        step4IpDeclaration: step4,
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
        notify(`Startup application ${json.application.applicationCode} submitted.`, 'success');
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
        <div className="max-w-xl w-full bg-surface border border-hairline rounded-2xl p-8 sm:p-10 text-center shadow-sm">
          <CheckCircle2 className="w-12 h-12 text-emerald-700 mx-auto" />
          <h1 className="mt-4 font-display text-2xl font-bold text-navy-900">
            Startup Application Submitted
          </h1>
          <p className="mt-2 text-sm text-ink-secondary">
            Submission → Verification → Initial Screening → Committee Evaluation → Decision.
          </p>
          <p className="mt-4 font-mono text-base font-semibold text-royal-600 tabular-nums bg-royal-50 border border-royal-100 rounded-lg py-2 px-4 inline-block">
            {submittedCode}
          </p>
          <div className="mt-8 flex justify-center gap-3">
            <button onClick={onSubmitted} className="px-5 py-2.5 text-sm font-semibold text-white bg-royal-600 hover:bg-royal-700 rounded-lg">
              Track in Dashboard
            </button>
            <button onClick={onBack} className="px-5 py-2.5 text-sm font-medium text-navy-900 border border-hairline-strong rounded-lg">
              Return Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F7FC] flex flex-col">
      {/* Top Bar matching Screenshot 2 */}
      <header className="h-16 bg-surface border-b-2 border-royal-600 px-5 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
        <button onClick={onBack} className="flex items-center gap-2.5 cursor-pointer">
          <img src={AIF_LOGO_PATH} alt="AIF" referrerPolicy="no-referrer" className="w-8 h-8 object-contain" />
          <span className="font-display text-base font-bold text-navy-900 whitespace-nowrap">
            Agni Incubation Foundation
          </span>
        </button>
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={saving}
            onClick={() => persistApplication('draft')}
            className="px-3.5 py-1.5 text-xs font-semibold text-navy-900 border border-hairline-strong rounded-lg hover:bg-surface-muted whitespace-nowrap"
          >
            {saving ? 'Saving...' : 'Save Draft'}
          </button>
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-navy-900 whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Exit
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-5 sm:px-8 py-8 space-y-6">
        {/* Application Header Card with Application ID Copy Pill */}
        <div className="bg-gradient-to-r from-[#EAF1FC] to-[#F5F8FD] border border-hairline rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-royal-600 text-white flex items-center justify-center shrink-0">
              <Rocket className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-navy-900">
                Startup Incubation Application
              </h1>
              <p className="text-xs sm:text-sm text-ink-secondary mt-0.5">
                Turn your innovative idea into a successful startup with AIF
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={copyAppCode}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-surface border border-hairline-strong text-xs font-mono font-semibold text-navy-900 shadow-sm hover:border-royal-500 self-start sm:self-auto"
          >
            Application ID: {appCode}
            <Copy className="w-3.5 h-3.5 text-royal-600" />
          </button>
        </div>

        {/* Horizontal 5-Circle Stepper */}
        <div className="px-2 sm:px-6">
          <div className="flex items-center justify-between gap-2 overflow-x-auto pb-2">
            {STEPS.map((s, idx) => {
              const done = s.num < step;
              const active = s.num === step;
              return (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => setStep(s.num)}
                  className="flex-1 min-w-[105px] flex flex-col items-center cursor-pointer"
                >
                  <div className="flex items-center w-full">
                    <div className={`h-0.5 flex-1 ${idx === 0 ? 'bg-transparent' : s.num <= step ? 'bg-royal-600' : 'bg-hairline-strong'}`} />
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold transition-colors shrink-0 ${
                        done
                          ? 'bg-emerald-600 text-white'
                          : active
                            ? 'bg-royal-600 text-white ring-4 ring-royal-100'
                            : 'bg-slate-200 text-slate-500'
                      }`}
                    >
                      {done ? <Check className="w-4 h-4" /> : s.num}
                    </div>
                    <div className={`h-0.5 flex-1 ${idx === STEPS.length - 1 ? 'bg-transparent' : s.num < step ? 'bg-royal-600' : 'bg-hairline-strong'}`} />
                  </div>
                  <span className={`mt-2 text-xs text-center ${active ? 'font-bold text-navy-900' : 'text-ink-muted'}`}>
                    {s.title}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Two-Column Card matching Screenshot 2 */}
        <div className="bg-surface border border-hairline rounded-2xl p-6 sm:p-8 shadow-sm grid lg:grid-cols-12 gap-8">
          {/* Left Institutional Accent Card */}
          <div className="hidden lg:flex lg:col-span-3 flex-col items-center justify-center text-center bg-[#EEF4FC] border border-royal-100 rounded-2xl p-6">
            <div className="w-20 h-20 rounded-full bg-white shadow-sm flex items-center justify-center text-royal-600 mb-5">
              <Rocket className="w-10 h-10" />
            </div>
            <h2 className="font-display text-lg font-bold text-navy-900 leading-snug">
              Agni Incubation Foundation
            </h2>
            <p className="mt-3 text-sm italic text-ink-secondary">
              “Where Ideas Take Flight”
            </p>
            <div className="mt-6 pt-5 border-t border-royal-200/60 w-full text-[11px] text-ink-muted space-y-1">
              <p>Innovate · Incubate · Grow</p>
              <p>Agni College of Technology</p>
            </div>
          </div>

          {/* Right Form Fields */}
          <div className="lg:col-span-9 flex flex-col">
            <div className="pb-5 border-b border-hairline">
              <h2 className="font-display text-xl font-bold text-navy-900">
                {step}. {STEPS[step - 1].title}
              </h2>
              <p className="text-sm text-ink-secondary mt-1">{STEPS[step - 1].desc}</p>
            </div>

            <div className="py-6 flex-1 space-y-5">
              {step === 1 && (
                <>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Startup Name *</label>
                      <div className="relative">
                        <Building2 className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          placeholder="Enter startup name"
                          value={step1.startupName}
                          onChange={(e) => setStep1({ ...step1, startupName: e.target.value })}
                          className="w-full pl-9 pr-3.5 py-2.5 text-sm border border-hairline rounded-lg"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Focused Domain *</label>
                      <div className="relative">
                        <Grid2x2 className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
                        <select
                          value={step1.domain}
                          onChange={(e) => setStep1({ ...step1, domain: e.target.value })}
                          className="w-full pl-9 pr-3.5 py-2.5 text-sm border border-hairline rounded-lg bg-surface"
                        >
                          <option>AI & Emerging Technologies</option>
                          <option>HealthTech & MedTech</option>
                          <option>AgriTech & Sustainability</option>
                          <option>Robotics & Industry 4.0</option>
                          <option>CleanTech & Energy</option>
                          <option>Smart Mobility & EV</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 mb-1.5">Team Size *</label>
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
                      <label className="block text-xs font-semibold text-navy-900 mb-2">Company Status *</label>
                      <div className="flex flex-wrap items-center gap-4 pt-1">
                        {['Registered', 'In Progress', 'Not Registered'].map((opt) => (
                          <label key={opt} className="inline-flex items-center gap-1.5 text-xs font-medium text-ink cursor-pointer">
                            <input
                              type="radio"
                              name="companyStatus"
                              checked={step1.registrationStatus === opt}
                              onChange={() => setStep1({ ...step1, registrationStatus: opt })}
                              className="accent-royal-600"
                            />
                            {opt}
                          </label>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-navy-900 mb-1.5">Short Description *</label>
                    <textarea
                      rows={3}
                      placeholder="Summarize what your startup builds and the problem it addresses"
                      value={step1.description}
                      onChange={(e) => setStep1({ ...step1, description: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg"
                    />
                  </div>

                  {/* Drag & Drop Startup Logo Uploader + Preview */}
                  <div>
                    <label className="block text-xs font-semibold text-navy-900 mb-1.5">Startup Logo</label>
                    <div className="flex flex-col sm:flex-row gap-4">
                      <label className="flex-1 flex flex-col items-center justify-center p-5 border-2 border-dashed border-royal-500/45 bg-royal-50/40 rounded-xl cursor-pointer hover:border-royal-600 transition-colors text-center">
                        <CloudUpload className="w-6 h-6 text-royal-600 mb-1.5" />
                        <span className="text-xs font-semibold text-navy-900">Drag & drop your logo here or click to upload</span>
                        <span className="text-[11px] text-ink-muted mt-0.5">PNG, JPG (Max 2MB)</span>
                        <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                      </label>
                      <div className="w-full sm:w-28 h-28 rounded-xl border border-hairline bg-surface-muted flex items-center justify-center overflow-hidden shrink-0">
                        {logoPreview ? (
                          <img src={logoPreview} alt="Startup Logo Preview" className="w-full h-full object-cover" />
                        ) : (
                          <Rocket className="w-8 h-8 text-slate-400" />
                        )}
                      </div>
                    </div>
                  </div>
                </>
              )}

              {step === 2 && (
                <div className="space-y-4">
                  {team.map((member, idx) => (
                    <div key={idx} className="p-4 bg-canvas border border-hairline rounded-xl space-y-3">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-semibold text-navy-900">
                          {idx === 0 ? 'Lead Founder' : `Co-Founder #${idx}`}
                        </p>
                        {idx > 0 && (
                          <button type="button" onClick={() => removeFounder(idx)} className="text-xs text-red-700 inline-flex items-center gap-1 hover:underline">
                            <Trash2 className="w-3.5 h-3.5" /> Remove
                          </button>
                        )}
                      </div>
                      <div className="grid sm:grid-cols-2 gap-3">
                        <input placeholder="Full Name *" value={member.name} onChange={(e) => updateMember(idx, 'name', e.target.value)} className="px-3.5 py-2 text-sm border border-hairline rounded-lg bg-surface" />
                        <input placeholder="Role *" value={member.role} onChange={(e) => updateMember(idx, 'role', e.target.value)} className="px-3.5 py-2 text-sm border border-hairline rounded-lg bg-surface" />
                        <input placeholder="Email *" value={member.email} onChange={(e) => updateMember(idx, 'email', e.target.value)} className="px-3.5 py-2 text-sm border border-hairline rounded-lg bg-surface" />
                        <input placeholder="Mobile Number" value={member.phone} onChange={(e) => updateMember(idx, 'phone', e.target.value)} className="px-3.5 py-2 text-sm border border-hairline rounded-lg bg-surface" />
                        <input placeholder="Background / Qualification" value={member.background} onChange={(e) => updateMember(idx, 'background', e.target.value)} className="px-3.5 py-2 text-sm border border-hairline rounded-lg bg-surface" />
                        <input placeholder="Relevant Experience" value={member.experience} onChange={(e) => updateMember(idx, 'experience', e.target.value)} className="px-3.5 py-2 text-sm border border-hairline rounded-lg bg-surface" />
                      </div>
                    </div>
                  ))}
                  <button type="button" onClick={addFounder} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-royal-600 bg-royal-50 border border-royal-100 rounded-lg hover:bg-royal-100">
                    <Plus className="w-4 h-4" /> Add Co-Founder
                  </button>
                </div>
              )}

              {step === 3 && (
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-navy-900 mb-1.5">Problem Statement *</label>
                    <textarea rows={3} value={step3.problemStatement} onChange={(e) => setStep3({ ...step3, problemStatement: e.target.value })} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-navy-900 mb-1.5">Proposed Solution *</label>
                    <textarea rows={3} value={step3.proposedSolution} onChange={(e) => setStep3({ ...step3, proposedSolution: e.target.value })} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                  </div>
                  <input placeholder="Target Customers" value={step3.targetCustomers} onChange={(e) => setStep3({ ...step3, targetCustomers: e.target.value })} className="px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                  <input placeholder="Revenue Model" value={step3.revenueModel} onChange={(e) => setStep3({ ...step3, revenueModel: e.target.value })} className="px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                  <input placeholder="Market Opportunity" value={step3.marketOpportunity} onChange={(e) => setStep3({ ...step3, marketOpportunity: e.target.value })} className="px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                  <input placeholder="Funding Requirement (INR)" value={step3.fundingRequirements} onChange={(e) => setStep3({ ...step3, fundingRequirements: e.target.value })} className="px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-navy-900 mb-1.5">Commercialization Plan</label>
                    <textarea rows={2} value={step3.commercializationPlan} onChange={(e) => setStep3({ ...step3, commercializationPlan: e.target.value })} className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg" />
                  </div>
                </div>
              )}

              {step === 4 && (
                <div className="grid sm:grid-cols-2 gap-4">
                  <label className="text-xs font-semibold text-navy-900">Ownership of Innovation<input value={step4.ownership} onChange={(e) => setStep4({ ...step4, ownership: e.target.value })} className="mt-1.5 w-full px-3.5 py-2.5 text-sm font-normal border border-hairline rounded-lg" /></label>
                  <label className="text-xs font-semibold text-navy-900">List of Contributors<input value={step4.contributors} onChange={(e) => setStep4({ ...step4, contributors: e.target.value })} className="mt-1.5 w-full px-3.5 py-2.5 text-sm font-normal border border-hairline rounded-lg" /></label>
                  <label className="text-xs font-semibold text-navy-900">Third-Party Resources<input value={step4.thirdPartyResources} onChange={(e) => setStep4({ ...step4, thirdPartyResources: e.target.value })} className="mt-1.5 w-full px-3.5 py-2.5 text-sm font-normal border border-hairline rounded-lg" /></label>
                  <label className="text-xs font-semibold text-navy-900">Institutional Resources<input value={step4.institutionalResources} onChange={(e) => setStep4({ ...step4, institutionalResources: e.target.value })} className="mt-1.5 w-full px-3.5 py-2.5 text-sm font-normal border border-hairline rounded-lg" /></label>
                  <label className="text-xs font-semibold text-navy-900">Existing Patents / IP<input value={step4.existingPatents} onChange={(e) => setStep4({ ...step4, existingPatents: e.target.value })} className="mt-1.5 w-full px-3.5 py-2.5 text-sm font-normal border border-hairline rounded-lg" /></label>
                  <label className="text-xs font-semibold text-navy-900">Prior Disclosures<input value={step4.previousDisclosures} onChange={(e) => setStep4({ ...step4, previousDisclosures: e.target.value })} className="mt-1.5 w-full px-3.5 py-2.5 text-sm font-normal border border-hairline rounded-lg" /></label>
                </div>
              )}

              {step === 5 && (
                <div className="space-y-4 text-sm">
                  <div className="p-4 bg-canvas border border-hairline rounded-xl">
                    <div className="flex justify-between"><strong className="text-navy-900">1. Startup Details</strong><button onClick={() => setStep(1)} className="text-xs text-royal-600 font-medium">Edit</button></div>
                    <p className="mt-1 text-ink-secondary">{step1.startupName || '—'} · {step1.domain} · {step1.registrationStatus}</p>
                  </div>
                  <div className="p-4 bg-canvas border border-hairline rounded-xl">
                    <div className="flex justify-between"><strong className="text-navy-900">2. Team ({team.length})</strong><button onClick={() => setStep(2)} className="text-xs text-royal-600 font-medium">Edit</button></div>
                    <p className="mt-1 text-ink-secondary">{team.map((m) => m.name || 'Unnamed').join(', ')}</p>
                  </div>
                  <div className="p-4 bg-canvas border border-hairline rounded-xl">
                    <div className="flex justify-between"><strong className="text-navy-900">3. Business Plan</strong><button onClick={() => setStep(3)} className="text-xs text-royal-600 font-medium">Edit</button></div>
                    <p className="mt-1 text-ink-secondary">{step3.problemStatement || '—'}</p>
                  </div>
                  <label className="flex items-start gap-3 p-4 border border-hairline rounded-xl bg-surface cursor-pointer">
                    <input type="checkbox" checked={declarationAccepted} onChange={(e) => setDeclarationAccepted(e.target.checked)} className="mt-0.5 accent-royal-600" />
                    <span className="text-xs text-ink-secondary leading-relaxed">
                      I declare that all startup details and IP disclosures submitted here are accurate and subject to AIF evaluation committee review.
                    </span>
                  </label>
                </div>
              )}

              {/* Subtle Info Banner matching Screenshot 2 */}
              <div className="flex items-center gap-2.5 px-4 py-3 rounded-lg bg-[#EEF4FC] border border-royal-100 text-xs text-royal-700">
                <Info className="w-4 h-4 shrink-0" />
                <span>You can save your progress and complete the form later.</span>
              </div>
            </div>

            <div className="pt-5 border-t border-hairline flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={step === 1}
                onClick={() => setStep((s) => Math.max(1, s - 1))}
                className="px-4 py-2 text-sm font-medium text-ink-secondary border border-hairline rounded-lg hover:bg-surface-muted disabled:opacity-40"
              >
                Previous
              </button>
              {step < 5 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.min(5, s + 1))}
                  className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-royal-600 hover:bg-royal-700 rounded-lg transition-colors cursor-pointer"
                >
                  Save & Next
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => persistApplication('submitted')}
                  className="px-6 py-2.5 text-sm font-semibold text-navy-950 bg-gold-400 hover:bg-gold-500 rounded-lg disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Submitting...' : 'Submit Application'}
                </button>
              )}
            </div>
          </div>
        </div>
      </main>

      <footer className="bg-surface border-t border-hairline py-4 px-5 sm:px-8 text-xs text-ink-muted flex flex-col sm:flex-row justify-between items-center gap-2">
        <span>© {new Date().getFullYear()} Agni Incubation Foundation. All rights reserved.</span>
        <span>Agni College of Technology · Innovation for a Better Tomorrow</span>
      </footer>
    </div>
  );
}
