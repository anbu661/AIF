import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, FileText, Image as ImageIcon, Megaphone, Pencil, Plus, Printer, Settings, Trash2 } from 'lucide-react';
import { printAifDocument } from '../../lib/aifPrint.ts';
import { authFetch } from '../../lib/firebase.ts';
import type {
  Agreement,
  AgreementTemplate,
  AnnouncementResource,
  ApplicationConfig,
  GalleryItem,
  UserProfile,
} from '../../lib/types.ts';
import { formatDate, humanize, statusColorClass } from '../../lib/utils.ts';
import { useToast } from '../ui/Toast.tsx';
import { AgreementModal } from './AgreementModal.tsx';

export function AdminAgreementsSection({ user }: { user: UserProfile }) {
  const { notify } = useToast();
  const [templates, setTemplates] = useState<AgreementTemplate[]>([]);
  const [agreements, setAgreements] = useState<Agreement[]>([]);
  const [apps, setApps] = useState<any[]>([]);
  const [previewAg, setPreviewAg] = useState<Agreement | null>(null);
  const [editingTplId, setEditingTplId] = useState<number | null>(null);
  const [tplForm, setTplForm] = useState({ name: '', version: '1.0', bodyTemplate: '', isActive: true });
  const [genAppId, setGenAppId] = useState('');
  const [genTplId, setGenTplId] = useState('');

  const load = useCallback(async () => {
    const [tRes, aRes, appRes] = await Promise.all([
      authFetch('/api/agreement-templates'),
      authFetch('/api/agreements'),
      authFetch('/api/startup-applications'),
    ]);
    if (tRes.ok) {
      const d = await tRes.json();
      setTemplates(d.templates || []);
      if (d.templates?.[0] && !genTplId) setGenTplId(String(d.templates[0].id));
    }
    if (aRes.ok) {
      const d = await aRes.json();
      setAgreements(d.agreements || []);
    }
    if (appRes.ok) {
      const d = await appRes.json();
      setApps(d.applications || []);
      if (d.applications?.[0] && !genAppId) setGenAppId(String(d.applications[0].id));
    }
  }, [genAppId, genTplId]);

  useEffect(() => {
    load();
  }, [load]);

  const saveTemplate = async (e: FormEvent) => {
    e.preventDefault();
    const isEdit = editingTplId !== null;
    const res = await authFetch(
      isEdit ? `/api/agreement-templates/${editingTplId}` : '/api/agreement-templates',
      {
        method: isEdit ? 'PUT' : 'POST',
        body: JSON.stringify(tplForm),
      },
    );
    if (!res.ok) {
      notify(isEdit ? 'Could not update agreement template.' : 'Could not create agreement template.', 'error');
      return;
    }
    setEditingTplId(null);
    setTplForm({ name: '', version: '1.0', bodyTemplate: '', isActive: true });
    notify(isEdit ? 'Agreement template updated.' : 'Agreement template saved.', 'success');
    await load();
  };

  const startEditTemplate = (t: AgreementTemplate) => {
    setEditingTplId(t.id);
    setTplForm({
      name: t.name || '',
      version: t.version || '1.0',
      bodyTemplate: t.bodyTemplate || '',
      isActive: t.isActive !== false,
    });
  };

  const toggleTemplateActive = async (t: AgreementTemplate) => {
    const res = await authFetch(`/api/agreement-templates/${t.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        name: t.name,
        version: t.version,
        bodyTemplate: t.bodyTemplate,
        isActive: !t.isActive,
      }),
    });
    if (!res.ok) {
      notify('Could not update template status.', 'error');
      return;
    }
    notify(`Template ${t.isActive ? 'deactivated' : 'activated'}.`, 'success');
    await load();
  };

  const generateAgreement = async (status: 'preview' | 'pending_signature') => {
    if (!genAppId) return;
    const res = await authFetch('/api/agreements/generate', {
      method: 'POST',
      body: JSON.stringify({
        applicationId: Number(genAppId),
        templateId: genTplId ? Number(genTplId) : undefined,
        status,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error || 'Could not generate agreement.', 'error');
      return;
    }
    notify(status === 'preview' ? 'Draft preview generated.' : 'Agreement issued to founder for signing.', 'success');
    setPreviewAg(json.agreement);
    await load();
  };

  const approveAgreement = async (id: number, onboardStartup: boolean) => {
    const res = await authFetch(`/api/agreements/${id}/approve`, {
      method: 'PATCH',
      body: JSON.stringify({ onboardStartup }),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error || 'Could not approve agreement.', 'error');
      return;
    }
    notify(onboardStartup ? 'Agreement approved & startup onboarded!' : 'Agreement approved.', 'success');
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-surface border border-hairline rounded-2xl p-5 space-y-4">
          <h3 className="text-sm font-bold text-navy-900 inline-flex items-center gap-2">
            <FileText className="w-4 h-4 text-royal-600" /> Generate Startup Agreement
          </h3>
          <select value={genAppId} onChange={(e) => setGenAppId(e.target.value)} className="w-full px-3 py-2 text-sm border border-hairline rounded-lg bg-surface">
            <option value="">Select Application</option>
            {apps.map((a) => (
              <option key={a.id} value={a.id}>
                {a.applicationCode} — {a.step1Details?.startupName || a.applicantName}
              </option>
            ))}
          </select>
          <select value={genTplId} onChange={(e) => setGenTplId(e.target.value)} className="w-full px-3 py-2 text-sm border border-hairline rounded-lg bg-surface">
            {templates.filter((t) => t.isActive !== false).map((t) => (
              <option key={t.id} value={t.id}>{t.name} (v{t.version})</option>
            ))}
          </select>
          <div className="flex gap-2">
            <button onClick={() => generateAgreement('preview')} className="flex-1 px-3 py-2 text-xs font-semibold border border-hairline rounded-lg text-navy-900 hover:bg-surface-muted cursor-pointer">
              Preview Draft
            </button>
            <button onClick={() => generateAgreement('pending_signature')} className="flex-1 px-3 py-2 text-xs font-semibold bg-royal-600 text-white rounded-lg hover:bg-royal-700 cursor-pointer">
              Send for Signature
            </button>
          </div>
          <p className="text-[11px] text-ink-muted">
            Supports placeholders: <code className="font-mono">{'{{startup_name}}, {{founder_name}}, {{email}}, {{domain}}, {{application_code}}, {{pan_masked}}, {{date}}, {{location}}, {{team_size}}'}</code>
          </p>
          <button
            type="button"
            onClick={() =>
              printAifDocument(
                'Agni Incubation Foundation — Official Letterhead',
                `<div style="min-height:680px;padding:18px 4px;font-family:Arial,sans-serif;font-size:11px;color:#475569;"><div style="display:flex;justify-content:space-between;margin-bottom:28px;"><span><strong>Ref:</strong> AIF/${new Date().getFullYear()}/________</span><span><strong>Date:</strong> ${new Date().toLocaleDateString()}</span></div></div>`,
              )
            }
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-navy-900 bg-surface-muted border border-hairline rounded-lg hover:bg-canvas cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-royal-600" /> Print Blank Official AIF Letterhead
          </button>
        </div>

        <form onSubmit={saveTemplate} className="lg:col-span-7 bg-surface border border-hairline rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-navy-900">
              {editingTplId !== null ? 'Edit Agreement Template' : 'Upload / Create Agreement Template'}
            </h3>
            {editingTplId !== null && (
              <button
                type="button"
                onClick={() => {
                  setEditingTplId(null);
                  setTplForm({ name: '', version: '1.0', bodyTemplate: '', isActive: true });
                }}
                className="text-xs font-semibold text-ink-muted hover:text-navy-900 cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
          </div>
          <div className="grid grid-cols-3 gap-3">
            <input required placeholder="Template Name" value={tplForm.name} onChange={(e) => setTplForm({ ...tplForm, name: e.target.value })} className="col-span-2 px-3 py-2 text-sm border border-hairline rounded-lg" />
            <input required placeholder="Version" value={tplForm.version} onChange={(e) => setTplForm({ ...tplForm, version: e.target.value })} className="px-3 py-2 text-sm border border-hairline rounded-lg" />
          </div>
          <textarea required rows={4} placeholder="Paste agreement contract body with {{placeholders}}..." value={tplForm.bodyTemplate} onChange={(e) => setTplForm({ ...tplForm, bodyTemplate: e.target.value })} className="w-full px-3 py-2 text-xs font-mono border border-hairline rounded-lg" />
          <div className="flex items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-ink-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={tplForm.isActive}
                onChange={(e) => setTplForm({ ...tplForm, isActive: e.target.checked })}
              />
              Active for new agreements
            </label>
            <button type="submit" className="px-4 py-2 text-xs font-semibold text-white bg-navy-900 rounded-lg cursor-pointer">
              {editingTplId !== null ? 'Update Template' : 'Save Template'}
            </button>
          </div>
        </form>
      </div>

      <div className="bg-surface border border-hairline rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-hairline">
          <h3 className="text-sm font-bold text-navy-900">Manage Existing Templates ({templates.length})</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-surface-muted text-xs text-ink-secondary">
              <tr>
                <th className="px-4 py-2.5">Template Name</th>
                <th className="px-4 py-2.5">Version</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {templates.map((t) => (
                <tr key={t.id}>
                  <td className="px-4 py-3 text-sm font-medium text-navy-900">{t.name}</td>
                  <td className="px-4 py-3 font-mono text-xs text-ink-secondary">v{t.version}</td>
                  <td className="px-4 py-3 text-xs font-semibold">
                    <span className={t.isActive === false ? 'text-red-700' : 'text-emerald-700'}>
                      {t.isActive === false ? 'Inactive' : 'Active'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => startEditTemplate(t)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold border border-hairline rounded-lg text-navy-900 hover:bg-surface-muted cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleTemplateActive(t)}
                      className={`px-2.5 py-1 text-xs font-semibold border border-hairline rounded-lg cursor-pointer ${
                        t.isActive === false ? 'text-emerald-700 hover:bg-emerald-50' : 'text-amber-700 hover:bg-amber-50'
                      }`}
                    >
                      {t.isActive === false ? 'Activate' : 'Deactivate'}
                    </button>
                  </td>
                </tr>
              ))}
              {templates.length === 0 && (
                <tr><td colSpan={4} className="px-4 py-6 text-center text-ink-muted text-xs">No templates saved yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-surface border border-hairline rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-hairline">
          <h3 className="text-sm font-bold text-navy-900">Generated Agreements ({agreements.length})</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-surface-muted text-xs text-ink-secondary">
              <tr>
                <th className="px-4 py-2.5">Code</th>
                <th className="px-4 py-2.5">Startup / Title</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Signed By</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {agreements.map((ag) => (
                <tr key={ag.id}>
                  <td className="px-4 py-3 font-mono text-xs">{ag.agreementCode}</td>
                  <td className="px-4 py-3 text-sm font-medium text-navy-900">{ag.title}</td>
                  <td className={`px-4 py-3 text-xs font-semibold ${statusColorClass(ag.status)}`}>{humanize(ag.status)}</td>
                  <td className="px-4 py-3 text-xs text-ink-secondary">
                    {ag.signerName ? `${ag.signerName} (${ag.signatureMethod})` : 'Pending'}
                  </td>
                  <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                    <button onClick={() => setPreviewAg(ag)} className="px-2.5 py-1 text-xs font-semibold border border-hairline rounded-lg cursor-pointer">
                      Preview / PDF
                    </button>
                    {ag.status === 'signed' && !ag.approvedAt && (
                      <button onClick={() => approveAgreement(ag.id, true)} className="px-2.5 py-1 text-xs font-semibold bg-emerald-600 text-white rounded-lg cursor-pointer">
                        Approve &amp; Onboard
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {agreements.length === 0 && (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-ink-muted">No agreements generated yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {previewAg && (
        <AgreementModal
          agreement={previewAg}
          signerDefaultName={user.fullName}
          signerDefaultEmail={user.email}
          canSign={previewAg.status !== 'signed'}
          onClose={() => setPreviewAg(null)}
          onSigned={load}
        />
      )}
    </div>
  );
}

export function AdminProgressReportsSection() {
  const { notify } = useToast();
  const [reports, setReports] = useState<any[]>([]);
  const [feedback, setFeedback] = useState<Record<number, string>>({});

  const load = useCallback(async () => {
    const res = await authFetch('/api/startup-reports');
    if (res.ok) {
      const d = await res.json();
      setReports(d.reports || []);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const review = async (id: number, status: 'reviewed' | 'correction_required') => {
    const res = await authFetch(`/api/startup-reports/${id}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ status, evaluatorFeedback: feedback[id] || '' }),
    });
    if (!res.ok) {
      notify('Could not update report.', 'error');
      return;
    }
    notify(`Report updated to ${humanize(status)}.`, 'success');
    await load();
  };

  return (
    <div className="space-y-4">
      {reports.map((r) => (
        <div key={r.id} className="bg-surface border border-hairline rounded-2xl p-5 space-y-2.5">
          <div className="flex flex-wrap justify-between gap-2">
            <div>
              <p className="font-display text-sm font-bold text-navy-900">{r.startupName} — {r.period}</p>
              <p className="text-xs text-ink-muted">{humanize(r.reportType || 'monthly')} · {formatDate(r.createdAt)}</p>
            </div>
            <span className={`text-xs font-semibold ${statusColorClass(r.status || 'submitted')}`}>
              {humanize(r.status || 'submitted')}
            </span>
          </div>
          <p className="text-xs text-ink-secondary">{r.activitySummary}</p>
          {r.achievements && <p className="text-xs text-emerald-800"><strong>Achievements:</strong> {r.achievements}</p>}
          {r.challenges && <p className="text-xs text-ink-muted"><strong>Challenges:</strong> {r.challenges}</p>}
          <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-hairline">
            <input
              placeholder="Feedback or correction note..."
              value={feedback[r.id] ?? r.evaluatorFeedback ?? ''}
              onChange={(e) => setFeedback((prev) => ({ ...prev, [r.id]: e.target.value }))}
              className="flex-1 px-3 py-1.5 text-xs border border-hairline rounded-lg"
            />
            <button onClick={() => review(r.id, 'reviewed')} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-emerald-600 text-white rounded-lg cursor-pointer">
              <CheckCircle2 className="w-3.5 h-3.5" /> Mark Reviewed
            </button>
            <button onClick={() => review(r.id, 'correction_required')} className="px-3 py-1.5 text-xs font-semibold bg-amber-100 text-amber-900 rounded-lg cursor-pointer">
              Request Correction
            </button>
          </div>
        </div>
      ))}
      {reports.length === 0 && (
        <div className="bg-surface border border-hairline rounded-2xl p-10 text-center text-sm text-ink-muted">
          No startup progress reports submitted yet.
        </div>
      )}
    </div>
  );
}

export function AdminGallerySection() {
  const { notify } = useToast();
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [form, setForm] = useState({
    title: '',
    caption: '',
    category: 'Events',
    imageUrl: '/src/assets/images/event_pitch_day_1798017279849.jpg',
    eventDate: new Date().toISOString().slice(0, 10),
    sortOrder: 0,
  });

  const load = useCallback(async () => {
    const res = await authFetch('/api/gallery');
    if (res.ok) {
      const d = await res.json();
      setItems(d.items || []);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const addItem = async (e: FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/gallery', { method: 'POST', body: JSON.stringify(form) });
    if (!res.ok) {
      notify('Could not add gallery photo.', 'error');
      return;
    }
    notify('Gallery item published to homepage carousel.', 'success');
    setForm({ title: '', caption: '', category: 'Events', imageUrl: '/src/assets/images/event_pitch_day_1798017279849.jpg', eventDate: new Date().toISOString().slice(0, 10), sortOrder: 0 });
    await load();
  };

  const toggleActive = async (item: GalleryItem) => {
    await authFetch(`/api/gallery/${item.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !item.isActive }),
    });
    await load();
  };

  const removeItem = async (id: number) => {
    await authFetch(`/api/gallery/${id}`, { method: 'DELETE' });
    notify('Gallery item removed.', 'info');
    await load();
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6">
      <form onSubmit={addItem} className="lg:col-span-4 bg-surface border border-hairline rounded-2xl p-5 space-y-3 h-fit">
        <h3 className="text-sm font-bold text-navy-900 inline-flex items-center gap-2">
          <ImageIcon className="w-4 h-4 text-royal-600" /> Add Gallery Photo
        </h3>
        <input required placeholder="Title *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 text-sm border border-hairline rounded-lg" />
        <input placeholder="Category (Events, Labs, Pitch Day)" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full px-3 py-2 text-sm border border-hairline rounded-lg" />
        <input required placeholder="Image URL" value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} className="w-full px-3 py-2 text-xs font-mono border border-hairline rounded-lg" />
        <input type="date" value={form.eventDate} onChange={(e) => setForm({ ...form, eventDate: e.target.value })} className="w-full px-3 py-2 text-sm border border-hairline rounded-lg" />
        <textarea rows={2} placeholder="Short caption" value={form.caption} onChange={(e) => setForm({ ...form, caption: e.target.value })} className="w-full px-3 py-2 text-sm border border-hairline rounded-lg" />
        <button type="submit" className="w-full px-4 py-2 text-xs font-semibold text-white bg-navy-900 rounded-lg cursor-pointer">
          Publish to Gallery
        </button>
      </form>
      <div className="lg:col-span-8 grid sm:grid-cols-2 gap-4">
        {items.map((item) => (
          <div key={item.id} className="bg-surface border border-hairline rounded-2xl overflow-hidden flex flex-col">
            <img src={item.imageUrl} alt={item.title} className="h-36 w-full object-cover" />
            <div className="p-4 flex-1 flex flex-col justify-between gap-2">
              <div>
                <p className="text-[11px] text-royal-600 font-medium">{item.category} · {item.eventDate}</p>
                <p className="text-sm font-bold text-navy-900">{item.title}</p>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-hairline">
                <button onClick={() => toggleActive(item)} className={`text-xs font-semibold cursor-pointer ${item.isActive ? 'text-emerald-700' : 'text-ink-muted'}`}>
                  {item.isActive ? 'Active on Home' : 'Hidden'}
                </button>
                <button onClick={() => removeItem(item.id)} className="text-xs text-red-700 inline-flex items-center gap-1 cursor-pointer">
                  <Trash2 className="w-3.5 h-3.5" /> Remove
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminAnnouncementsSection() {
  const { notify } = useToast();
  const [items, setItems] = useState<AnnouncementResource[]>([]);
  const [form, setForm] = useState({
    title: '',
    category: 'guideline',
    targetAudience: 'all',
    body: '',
    fileName: '',
    fileUrl: '',
  });

  const load = useCallback(async () => {
    const res = await authFetch('/api/announcements');
    if (res.ok) {
      const d = await res.json();
      setItems(d.items || []);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const addItem = async (e: FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/announcements', { method: 'POST', body: JSON.stringify(form) });
    if (!res.ok) {
      notify('Could not publish announcement.', 'error');
      return;
    }
    notify('Announcement published to member dashboards.', 'success');
    setForm({ title: '', category: 'guideline', targetAudience: 'all', body: '', fileName: '', fileUrl: '' });
    await load();
  };

  const remove = async (id: number) => {
    await authFetch(`/api/announcements/${id}`, { method: 'DELETE' });
    await load();
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6">
      <form onSubmit={addItem} className="lg:col-span-5 bg-surface border border-hairline rounded-2xl p-5 space-y-3 h-fit">
        <h3 className="text-sm font-bold text-navy-900 inline-flex items-center gap-2">
          <Megaphone className="w-4 h-4 text-royal-600" /> Publish Announcement / Resource
        </h3>
        <input required placeholder="Title *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 text-sm border border-hairline rounded-lg" />
        <div className="grid grid-cols-2 gap-3">
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="px-3 py-2 text-sm border border-hairline rounded-lg bg-surface">
            <option value="instruction">Instruction</option>
            <option value="guideline">Guideline</option>
            <option value="procedure">Procedure</option>
            <option value="rules">Rules</option>
            <option value="document_req">Document Requirement</option>
            <option value="competition">Competition Info</option>
            <option value="training">Training Material</option>
            <option value="resource">Downloadable Resource</option>
          </select>
          <select value={form.targetAudience} onChange={(e) => setForm({ ...form, targetAudience: e.target.value })} className="px-3 py-2 text-sm border border-hairline rounded-lg bg-surface">
            <option value="all">All Users</option>
            <option value="students">Students</option>
            <option value="startups">Startups</option>
            <option value="mentors">Mentors</option>
            <option value="evaluators">Evaluators</option>
          </select>
        </div>
        <textarea required rows={3} placeholder="Content / instructions *" value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} className="w-full px-3 py-2 text-sm border border-hairline rounded-lg" />
        <input placeholder="Resource File Name (optional)" value={form.fileName} onChange={(e) => setForm({ ...form, fileName: e.target.value })} className="w-full px-3 py-2 text-sm border border-hairline rounded-lg" />
        <input placeholder="Download URL (optional)" value={form.fileUrl} onChange={(e) => setForm({ ...form, fileUrl: e.target.value })} className="w-full px-3 py-2 text-xs font-mono border border-hairline rounded-lg" />
        <button type="submit" className="w-full px-4 py-2 text-xs font-semibold text-white bg-navy-900 rounded-lg cursor-pointer">
          Publish
        </button>
      </form>
      <div className="lg:col-span-7 space-y-3">
        {items.map((item) => (
          <div key={item.id} className="bg-surface border border-hairline rounded-2xl p-4 flex items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold text-royal-600 uppercase">{humanize(item.category)} · {humanize(item.targetAudience)}</p>
              <p className="text-sm font-bold text-navy-900 mt-0.5">{item.title}</p>
              <p className="text-xs text-ink-secondary mt-1">{item.body}</p>
            </div>
            <button onClick={() => remove(item.id)} className="text-xs text-red-700 shrink-0 cursor-pointer">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminAppConfigSection() {
  const { notify } = useToast();
  const [config, setConfig] = useState<ApplicationConfig>({
    requirePan: true,
    requireIdDoc: true,
    requireCompanyRegForExisting: true,
    additionalFields: [],
  });
  const [newLabel, setNewLabel] = useState('');

  useEffect(() => {
    fetch('/api/public/application-config')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.config) {
          setConfig({
            requirePan: Boolean(j.config.requirePan ?? true),
            requireIdDoc: Boolean(j.config.requireIdDoc ?? true),
            requireCompanyRegForExisting: Boolean(j.config.requireCompanyRegForExisting ?? true),
            additionalFields: Array.isArray(j.config.additionalFields) ? j.config.additionalFields : [],
          });
        }
      })
      .catch(() => {});
  }, []);

  const save = async () => {
    const res = await authFetch('/api/admin/settings/application_config', {
      method: 'PUT',
      body: JSON.stringify({ value: config }),
    });
    if (!res.ok) {
      notify('Could not save application form config.', 'error');
      return;
    }
    notify('Startup application form fields updated live.', 'success');
  };

  const addField = () => {
    const label = newLabel.trim();
    if (!label) return;
    const key = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    setConfig((prev) => ({
      ...prev,
      additionalFields: [...(prev.additionalFields || []), { key, label, type: 'text', required: false, placeholder: '' }],
    }));
    setNewLabel('');
  };

  return (
    <div className="bg-surface border border-hairline rounded-2xl p-6 space-y-4">
      <h3 className="text-sm font-bold text-navy-900 inline-flex items-center gap-2">
        <Settings className="w-4 h-4 text-royal-600" /> Configurable Startup Application Fields
      </h3>
      <div className="flex flex-wrap gap-5 text-xs">
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" checked={config.requirePan} onChange={(e) => setConfig({ ...config, requirePan: e.target.checked })} />
          Require PAN (masked)
        </label>
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" checked={config.requireIdDoc} onChange={(e) => setConfig({ ...config, requireIdDoc: e.target.checked })} />
          Require Founder ID Document
        </label>
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" checked={config.requireCompanyRegForExisting} onChange={(e) => setConfig({ ...config, requireCompanyRegForExisting: e.target.checked })} />
          Require Company Reg No. for Existing Companies
        </label>
      </div>
      <div className="space-y-2">
        {(config.additionalFields || []).map((f, idx) => (
          <div key={f.key} className="flex items-center justify-between gap-2 px-3 py-2 bg-canvas border border-hairline rounded-lg text-xs">
            <span><strong>{f.label}</strong> ({f.type})</span>
            <button
              type="button"
              onClick={() =>
                setConfig((prev) => ({
                  ...prev,
                  additionalFields: prev.additionalFields.filter((_, i) => i !== idx),
                }))
              }
              className="text-red-700 cursor-pointer"
            >
              Remove
            </button>
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        <input value={newLabel} onChange={(e) => setNewLabel(e.target.value)} placeholder="Add new custom field label (e.g. DPIIT Certificate No.)" className="flex-1 px-3 py-2 text-xs border border-hairline rounded-lg" />
        <button type="button" onClick={addField} className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold bg-royal-50 text-royal-600 border border-royal-100 rounded-lg cursor-pointer">
          <Plus className="w-3.5 h-3.5" /> Add
        </button>
        <button type="button" onClick={save} className="px-4 py-2 text-xs font-semibold bg-navy-900 text-white rounded-lg cursor-pointer">
          Save Live Form
        </button>
      </div>
    </div>
  );
}
