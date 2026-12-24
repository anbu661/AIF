import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Calendar, CheckCircle2, ClipboardCheck, FileText, Printer, ShieldCheck } from 'lucide-react';
import { authFetch } from '../../lib/firebase.ts';
import type { Agreement, UserProfile } from '../../lib/types.ts';
import { APP_STATUS_LABELS } from '../../lib/types.ts';
import { formatDate, humanize, statusColorClass } from '../../lib/utils.ts';
import {
  buildEvaluationReportHtml,
  printAifDocument,
  printApplicationAnnexure1,
  printApplicationIpWorksheet,
} from '../../lib/aifPrint.ts';
import {
  OFFICIAL_COMMITTEE_MEMBERS,
  OFFICIAL_EVAL_CRITERIA,
  OFFICIAL_EVAL_DOCUMENTS,
} from '../ui/AifLetterhead.tsx';
import { useToast } from '../ui/Toast.tsx';
import { AgreementModal } from './AgreementModal.tsx';

interface EvaluatorDashboardProps {
  user: UserProfile;
}

export function EvaluatorDashboard({ user }: EvaluatorDashboardProps) {
  const { notify } = useToast();
  const [tab, setTab] = useState<'applications' | 'reports' | 'agreements'>('applications');
  const [apps, setApps] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [agreements, setAgreements] = useState<Agreement[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeApp, setActiveApp] = useState<any>(null);
  const [previewAgreement, setPreviewAgreement] = useState<Agreement | null>(null);

  const [verifyForm, setVerifyForm] = useState({
    panVerifiedStatus: 'verified',
    docVerifiedStatus: 'verified',
    meetingScheduledAt: '',
    meetingNotes: '',
    correctionRequest: '',
  });
  const [scoreForm, setScoreForm] = useState({
    comments: '',
    strengths: '',
    concerns: '',
    conditions: '',
    proposedSupport: 'Incubation space, mentoring, AICTE-IDEA Lab & testing facilities',
    proposedPeriod: '2 Years (extendable by 6 months)',
    recommendation: 'approved',
  });
  const [criteriaMarks, setCriteriaMarks] = useState<Record<string, number>>(() =>
    Object.fromEntries(OFFICIAL_EVAL_CRITERIA.map((c) => [c.key, Math.round(c.max * 0.8)])),
  );
  const [criteriaRemarks, setCriteriaRemarks] = useState<Record<string, string>>({});
  const [docsChecklist, setDocsChecklist] = useState<Record<string, { status: string; remarks: string }>>(() =>
    Object.fromEntries(OFFICIAL_EVAL_DOCUMENTS.map((d) => [d, { status: 'NA', remarks: '' }])),
  );
  const [reportFeedback, setReportFeedback] = useState<Record<number, string>>({});

  const totalScore = OFFICIAL_EVAL_CRITERIA.reduce((sum, c) => sum + Number(criteriaMarks[c.key] ?? 0), 0);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [aRes, rRes, agRes] = await Promise.all([
        authFetch('/api/startup-applications'),
        authFetch('/api/startup-reports'),
        authFetch('/api/agreements'),
      ]);
      if (aRes.ok) {
        const d = await aRes.json();
        setApps(d.applications || []);
      }
      if (rRes.ok) {
        const d = await rRes.json();
        setReports(d.reports || []);
      }
      if (agRes.ok) {
        const d = await agRes.json();
        setAgreements(d.agreements || []);
      }
    } catch {
      notify('Could not load evaluator workspace.', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openApp = (app: any) => {
    setActiveApp(app);
    setVerifyForm({
      panVerifiedStatus: app.panVerifiedStatus || 'pending',
      docVerifiedStatus: app.docVerifiedStatus || 'pending',
      meetingScheduledAt: app.meetingScheduledAt || '',
      meetingNotes: app.meetingNotes || '',
      correctionRequest: app.correctionRequest || '',
    });
  };

  const saveVerification = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeApp) return;
    try {
      const res = await authFetch(`/api/startup-applications/${activeApp.id}/verify`, {
        method: 'PATCH',
        body: JSON.stringify(verifyForm),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error || 'Could not update verification.', 'error');
        return;
      }
      notify('Verification & meeting details updated.', 'success');
      setActiveApp(null);
      await loadData();
    } catch {
      notify('Network error updating verification.', 'error');
    }
  };

  const submitEvaluation = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeApp) return;
    const innovationScore = Math.min(25, Math.round((Number(criteriaMarks.innovation ?? 0) + Number(criteriaMarks.readiness ?? 0))));
    const marketScore = Math.min(25, Math.round((Number(criteriaMarks.market ?? 0) + Number(criteriaMarks.validation ?? 0) + 5)));
    const teamScore = Math.min(25, Math.round((Number(criteriaMarks.team ?? 0) + Number(criteriaMarks.collaboration ?? 0) * 0.6)));
    const feasibilityScore = Math.min(25, Math.max(0, totalScore - innovationScore - marketScore - teamScore));
    const breakdownText = OFFICIAL_EVAL_CRITERIA.map(
      (c) => `${c.label}: ${criteriaMarks[c.key] ?? 0}/${c.max}`,
    ).join(' | ');
    try {
      const res = await authFetch('/api/evaluations', {
        method: 'POST',
        body: JSON.stringify({
          applicationId: activeApp.id,
          innovationScore,
          marketScore,
          teamScore,
          feasibilityScore,
          recommendation: scoreForm.recommendation,
          comments: `Official Total: ${totalScore}/100 | ${breakdownText}${scoreForm.strengths ? ` | Strengths: ${scoreForm.strengths}` : ''}${scoreForm.concerns ? ` | Concerns: ${scoreForm.concerns}` : ''}${scoreForm.conditions ? ` | Conditions: ${scoreForm.conditions}` : ''}${scoreForm.comments ? ` | Notes: ${scoreForm.comments}` : ''}`,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error || 'Could not submit score.', 'error');
        return;
      }
      notify(`Official Evaluation Committee Report saved (${totalScore}/100).`, 'success');
      await loadData();
    } catch {
      notify('Network error recording evaluation.', 'error');
    }
  };

  const printCommitteeReport = () => {
    if (!activeApp) return;
    const recLabels: Record<string, string> = {
      approved: 'Admission to incubation (approved)',
      approved_conditions: 'Admission to incubation with conditions',
      deferred: 'Deferred pending submission of further documents',
      info_required: 'Deferred pending submission of further documents',
      rejected: 'Not recommended',
    };
    const [mDate, mTime] = (verifyForm.meetingScheduledAt || '').split(' ');
    const html = buildEvaluationReportHtml({
      applicationCode: activeApp.applicationCode,
      startupName: activeApp.step1Details?.startupName || 'Untitled Startup',
      representedBy: activeApp.applicantName || '',
      email: activeApp.applicantEmail || '',
      sector: activeApp.step1Details?.domain || '',
      dpiitStatus: activeApp.step1Details?.dpiitStatus || 'Yes / No / Applied',
      incorporationDate: activeApp.step1Details?.incorporationDate || '',
      meetingDate: mDate || new Date().toLocaleDateString(),
      meetingTime: mTime || '11:00 AM',
      venue: 'Agni Incubation Foundation',
      background: activeApp.step1Details?.description || '',
      supportNotes: scoreForm.proposedSupport,
      docsVerified: docsChecklist,
      criteriaScores: OFFICIAL_EVAL_CRITERIA.map((c) => ({
        label: c.label,
        max: c.max,
        awarded: Number(criteriaMarks[c.key] ?? 0),
        remarks: criteriaRemarks[c.key] || '',
      })),
      totalScore,
      strengths: scoreForm.strengths,
      concerns: scoreForm.concerns,
      recommendationLabel: recLabels[scoreForm.recommendation] || humanize(scoreForm.recommendation),
      conditions: scoreForm.conditions,
      proposedSupport: scoreForm.proposedSupport,
      proposedPeriod: scoreForm.proposedPeriod,
      committeeMembers: OFFICIAL_COMMITTEE_MEMBERS.map((m) => ({
        name: m.name,
        designation: m.designation,
        role: m.role,
      })),
    });
    printAifDocument('Evaluation Committee Report', html, activeApp.applicationCode);
  };

  const reviewReport = async (id: number, status: 'reviewed' | 'correction_required') => {
    try {
      const res = await authFetch(`/api/startup-reports/${id}/review`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          evaluatorFeedback: reportFeedback[id] || (status === 'reviewed' ? 'Progress verified.' : 'Please provide additional metrics.'),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error || 'Review failed.', 'error');
        return;
      }
      notify(`Report marked as ${humanize(status)}.`, 'success');
      await loadData();
    } catch {
      notify('Network error reviewing report.', 'error');
    }
  };

  const generateAgreement = async (applicationId: number) => {
    try {
      const res = await authFetch('/api/agreements/generate', {
        method: 'POST',
        body: JSON.stringify({ applicationId, status: 'pending_signature' }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error || 'Could not generate agreement.', 'error');
        return;
      }
      notify('Agreement generated and sent for founder signature.', 'success');
      await loadData();
    } catch {
      notify('Network error generating agreement.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-navy-950 via-navy-900 to-royal-700 text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-gold-400 inline-flex items-center gap-1.5">
            <ClipboardCheck className="w-4 h-4" /> Evaluator / Review Committee Portal
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold">{user.fullName}</h1>
          <p className="text-xs text-slate-200 mt-1">
            Scoped strictly to startup applications, agreements, and progress reports assigned to you.
          </p>
        </div>
        <div className="flex gap-4 text-center">
          <div className="px-4 py-2 rounded-xl bg-white/10">
            <p className="font-display text-xl font-bold tabular-nums">{apps.length}</p>
            <p className="text-[10px] text-slate-300">Assigned Apps</p>
          </div>
          <div className="px-4 py-2 rounded-xl bg-white/10">
            <p className="font-display text-xl font-bold tabular-nums">{reports.length}</p>
            <p className="text-[10px] text-slate-300">Reports</p>
          </div>
          <div className="px-4 py-2 rounded-xl bg-white/10">
            <p className="font-display text-xl font-bold tabular-nums">{agreements.length}</p>
            <p className="text-[10px] text-slate-300">Agreements</p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1 p-1 bg-surface border border-hairline rounded-xl w-fit">
        {[
          { key: 'applications', label: 'Assigned Applications' },
          { key: 'reports', label: 'Startup Progress Reports' },
          { key: 'agreements', label: 'Agreements' },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key as typeof tab)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
              tab === t.key ? 'bg-navy-900 text-white' : 'text-ink-secondary hover:text-navy-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="h-40 bg-surface border border-hairline rounded-2xl animate-pulse" />
      ) : tab === 'applications' ? (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className={`${activeApp ? 'lg:col-span-6' : 'lg:col-span-12'} bg-surface border border-hairline rounded-2xl overflow-hidden`}>
            <table className="w-full text-sm text-left">
              <thead className="bg-surface-muted text-xs text-ink-secondary">
                <tr>
                  <th className="px-4 py-2.5">Code / Startup</th>
                  <th className="px-4 py-2.5">PAN / Docs</th>
                  <th className="px-4 py-2.5">Stage</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {apps.map((app) => (
                  <tr key={app.id}>
                    <td className="px-4 py-3">
                      <p className="font-mono text-xs text-royal-600">{app.applicationCode}</p>
                      <p className="font-semibold text-navy-900">{app.step1Details?.startupName || 'Untitled'}</p>
                      <p className="text-xs text-ink-muted">{app.applicantName}</p>
                    </td>
                    <td className="px-4 py-3 text-xs space-y-0.5">
                      <p className="font-mono text-ink-secondary">{app.panNumberMasked || 'No PAN'}</p>
                      <p className={statusColorClass(app.panVerifiedStatus)}>PAN: {humanize(app.panVerifiedStatus)}</p>
                      <p className={statusColorClass(app.docVerifiedStatus)}>Docs: {humanize(app.docVerifiedStatus)}</p>
                    </td>
                    <td className={`px-4 py-3 text-xs font-semibold ${statusColorClass(app.status)}`}>
                      {APP_STATUS_LABELS[app.status] || humanize(app.status)}
                    </td>
                    <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                      <button
                        onClick={() => openApp(app)}
                        className="px-3 py-1.5 text-xs font-semibold bg-royal-600 text-white rounded-lg cursor-pointer"
                      >
                        Review
                      </button>
                      <button
                        onClick={() => generateAgreement(app.id)}
                        className="px-2.5 py-1.5 text-xs font-semibold border border-hairline rounded-lg text-navy-900 hover:bg-surface-muted cursor-pointer"
                      >
                        Agreement
                      </button>
                    </td>
                  </tr>
                ))}
                {apps.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-12 text-center text-ink-muted text-sm">
                      No applications are currently assigned to you.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {activeApp && (
            <div className="lg:col-span-6 space-y-5">
              <form onSubmit={saveVerification} className="bg-surface border border-hairline rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-navy-900 inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-royal-600" /> Verify &amp; Schedule ({activeApp.applicationCode})
                  </h3>
                  <button type="button" onClick={() => setActiveApp(null)} className="text-xs text-ink-muted hover:text-navy-900">Close</button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs font-semibold text-navy-900">
                    PAN Status
                    <select value={verifyForm.panVerifiedStatus} onChange={(e) => setVerifyForm({ ...verifyForm, panVerifiedStatus: e.target.value })} className="mt-1 w-full px-3 py-2 text-xs font-normal border border-hairline rounded-lg bg-surface">
                      <option value="pending">Pending</option>
                      <option value="verified">Verified</option>
                      <option value="correction_required">Correction Required</option>
                    </select>
                  </label>
                  <label className="text-xs font-semibold text-navy-900">
                    Document Status
                    <select value={verifyForm.docVerifiedStatus} onChange={(e) => setVerifyForm({ ...verifyForm, docVerifiedStatus: e.target.value })} className="mt-1 w-full px-3 py-2 text-xs font-normal border border-hairline rounded-lg bg-surface">
                      <option value="pending">Pending</option>
                      <option value="verified">Verified</option>
                      <option value="correction_required">Correction Required</option>
                    </select>
                  </label>
                </div>
                <label className="block text-xs font-semibold text-navy-900">
                  <span className="inline-flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> Meeting / Interview Schedule</span>
                  <input value={verifyForm.meetingScheduledAt} onChange={(e) => setVerifyForm({ ...verifyForm, meetingScheduledAt: e.target.value })} placeholder="e.g. 2027-01-15 11:00 AM (Conference Room A)" className="mt-1 w-full px-3 py-2 text-xs font-normal border border-hairline rounded-lg" />
                </label>
                <textarea rows={2} placeholder="Correction request / message to applicant" value={verifyForm.correctionRequest} onChange={(e) => setVerifyForm({ ...verifyForm, correctionRequest: e.target.value })} className="w-full px-3 py-2 text-xs border border-hairline rounded-lg" />
                <button type="submit" className="px-4 py-2 text-xs font-semibold text-white bg-navy-900 rounded-lg cursor-pointer">
                  Save Verification &amp; Notify
                </button>
              </form>

              <form onSubmit={submitEvaluation} className="bg-surface border border-hairline rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-navy-900">Official Evaluation Committee Report (100 Marks)</h3>
                    <p className="text-[11px] text-ink-muted">Board: {OFFICIAL_COMMITTEE_MEMBERS.map((m) => m.name).join(' · ')}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => printApplicationAnnexure1(activeApp)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-navy-900 border border-hairline rounded-lg hover:bg-surface-muted cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5 text-ink-secondary" /> Annexure 1 PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => printApplicationIpWorksheet(activeApp)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-navy-900 border border-hairline rounded-lg hover:bg-surface-muted cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5 text-ink-secondary" /> IP Worksheet PDF
                    </button>
                    <button
                      type="button"
                      onClick={printCommitteeReport}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-navy-900 border border-hairline rounded-lg hover:bg-surface-muted cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5 text-royal-600" /> Print Official Report PDF
                    </button>
                  </div>
                </div>

                {/* 6. Documents Verified Checklist */}
                <div className="p-3 bg-canvas border border-hairline rounded-xl space-y-2">
                  <p className="text-xs font-bold text-navy-900">6. Documents Verified (Yes / No / NA)</p>
                  <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                    {OFFICIAL_EVAL_DOCUMENTS.map((doc) => (
                      <div key={doc} className="flex items-center gap-2 text-[11px]">
                        <span className="flex-1 text-ink-secondary truncate">{doc}</span>
                        <select
                          value={docsChecklist[doc]?.status || 'NA'}
                          onChange={(e) =>
                            setDocsChecklist((prev) => ({
                              ...prev,
                              [doc]: { status: e.target.value, remarks: prev[doc]?.remarks || '' },
                            }))
                          }
                          className="px-2 py-1 border border-hairline rounded bg-surface"
                        >
                          <option value="Yes">Yes</option>
                          <option value="No">No</option>
                          <option value="NA">NA</option>
                        </select>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 7. Official 8-Criterion 100-Mark Rubric */}
                <div className="space-y-2">
                  <p className="text-xs font-bold text-navy-900">7. Official 8-Criterion Scoring Rubric</p>
                  <div className="space-y-1.5">
                    {OFFICIAL_EVAL_CRITERIA.map((c, idx) => (
                      <div key={c.key} className="grid grid-cols-12 items-center gap-2 text-[11px]">
                        <span className="col-span-6 text-ink-secondary">{idx + 1}. {c.label}</span>
                        <input
                          type="number"
                          min={0}
                          max={c.max}
                          value={criteriaMarks[c.key] ?? 0}
                          onChange={(e) =>
                            setCriteriaMarks((prev) => ({
                              ...prev,
                              [c.key]: Math.min(c.max, Math.max(0, Number(e.target.value))),
                            }))
                          }
                          className="col-span-2 px-2 py-1 font-mono text-center border border-hairline rounded"
                        />
                        <span className="col-span-1 text-ink-muted font-mono">/{c.max}</span>
                        <input
                          placeholder="Remarks"
                          value={criteriaRemarks[c.key] ?? ''}
                          onChange={(e) =>
                            setCriteriaRemarks((prev) => ({ ...prev, [c.key]: e.target.value }))
                          }
                          className="col-span-3 px-2 py-1 border border-hairline rounded"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* 8 & 9 Observations & Recommendation */}
                <div className="grid sm:grid-cols-2 gap-2.5">
                  <textarea rows={2} placeholder="8(a). Strengths observed..." value={scoreForm.strengths} onChange={(e) => setScoreForm({ ...scoreForm, strengths: e.target.value })} className="px-3 py-2 text-xs border border-hairline rounded-lg" />
                  <textarea rows={2} placeholder="8(b). Concerns / Points to be addressed..." value={scoreForm.concerns} onChange={(e) => setScoreForm({ ...scoreForm, concerns: e.target.value })} className="px-3 py-2 text-xs border border-hairline rounded-lg" />
                </div>
                <select value={scoreForm.recommendation} onChange={(e) => setScoreForm({ ...scoreForm, recommendation: e.target.value })} className="w-full px-3 py-2 text-xs border border-hairline rounded-lg bg-surface">
                  <option value="approved">Admission to incubation (approved)</option>
                  <option value="approved_conditions">Admission to incubation with conditions</option>
                  <option value="deferred">Deferred pending submission of further documents</option>
                  <option value="rejected">Not recommended</option>
                </select>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  <input placeholder="Conditions (if any)" value={scoreForm.conditions} onChange={(e) => setScoreForm({ ...scoreForm, conditions: e.target.value })} className="px-3 py-2 text-xs border border-hairline rounded-lg" />
                  <input placeholder="Proposed incubation period" value={scoreForm.proposedPeriod} onChange={(e) => setScoreForm({ ...scoreForm, proposedPeriod: e.target.value })} className="px-3 py-2 text-xs border border-hairline rounded-lg" />
                </div>
                <button type="submit" className="px-4 py-2 text-xs font-semibold text-navy-950 bg-gold-400 hover:bg-gold-500 rounded-lg cursor-pointer">
                  Submit Official Committee Report ({totalScore}/100)
                </button>
              </form>
            </div>
          )}
        </div>
      ) : tab === 'reports' ? (
        <div className="space-y-4">
          {reports.map((r) => (
            <div key={r.id} className="bg-surface border border-hairline rounded-2xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-navy-900">{r.startupName} — {r.period}</p>
                  <p className="text-xs text-ink-muted">{humanize(r.reportType || 'monthly')} · Submitted {formatDate(r.createdAt)}</p>
                </div>
                <span className={`text-xs font-semibold ${statusColorClass(r.status)}`}>{humanize(r.status)}</span>
              </div>
              <p className="text-xs text-ink-secondary">{r.activitySummary}</p>
              {r.achievements && <p className="text-xs text-emerald-800"><strong>Achievements:</strong> {r.achievements}</p>}
              {r.challenges && <p className="text-xs text-ink-muted"><strong>Challenges:</strong> {r.challenges}</p>}
              <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-hairline">
                <input
                  placeholder="Enter evaluator feedback or correction notes..."
                  value={reportFeedback[r.id] ?? r.evaluatorFeedback ?? ''}
                  onChange={(e) => setReportFeedback((prev) => ({ ...prev, [r.id]: e.target.value }))}
                  className="flex-1 px-3 py-1.5 text-xs border border-hairline rounded-lg"
                />
                <button
                  type="button"
                  onClick={() => reviewReport(r.id, 'reviewed')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-emerald-600 text-white rounded-lg cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                </button>
                <button
                  type="button"
                  onClick={() => reviewReport(r.id, 'correction_required')}
                  className="px-3 py-1.5 text-xs font-semibold bg-amber-100 text-amber-900 rounded-lg cursor-pointer"
                >
                  Request Correction
                </button>
              </div>
            </div>
          ))}
          {reports.length === 0 && (
            <div className="bg-surface border border-hairline rounded-2xl p-10 text-center text-sm text-ink-muted">
              No progress reports for your assigned startups yet.
            </div>
          )}
        </div>
      ) : (
        <div className="bg-surface border border-hairline rounded-2xl overflow-hidden">
          <table className="w-full text-sm text-left">
            <thead className="bg-surface-muted text-xs text-ink-secondary">
              <tr>
                <th className="px-4 py-2.5">Code</th>
                <th className="px-4 py-2.5">Agreement</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {agreements.map((ag) => (
                <tr key={ag.id}>
                  <td className="px-4 py-3 font-mono text-xs">{ag.agreementCode}</td>
                  <td className="px-4 py-3 text-sm font-medium text-navy-900">{ag.title}</td>
                  <td className={`px-4 py-3 text-xs font-semibold ${statusColorClass(ag.status)}`}>{humanize(ag.status)}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => setPreviewAgreement(ag)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-navy-900 text-white rounded-lg cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" /> Preview
                    </button>
                  </td>
                </tr>
              ))}
              {agreements.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-ink-muted text-sm">
                    No agreements assigned to you yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {previewAgreement && (
        <AgreementModal
          agreement={previewAgreement}
          signerDefaultName={user.fullName}
          signerDefaultEmail={user.email}
          canSign={false}
          onClose={() => setPreviewAgreement(null)}
        />
      )}
    </div>
  );
}
