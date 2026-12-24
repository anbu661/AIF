import { useState, type ChangeEvent } from 'react';
import { CheckCircle2, FileText, Printer, Upload, X } from 'lucide-react';
import { authFetch } from '../../lib/firebase.ts';
import type { Agreement } from '../../lib/types.ts';
import { useToast } from '../ui/Toast.tsx';
import { AifLetterheadSheet } from '../ui/AifLetterhead.tsx';
import { buildAgreementPrintHtml, printAifDocument } from '../../lib/aifPrint.ts';

interface AgreementModalProps {
  agreement: Agreement;
  signerDefaultName: string;
  signerDefaultEmail: string;
  canSign: boolean;
  onClose: () => void;
  onSigned?: () => void;
}

export function AgreementModal({
  agreement,
  signerDefaultName,
  signerDefaultEmail,
  canSign,
  onClose,
  onSigned,
}: AgreementModalProps) {
  const { notify } = useToast();
  const [method, setMethod] = useState<'electronic' | 'hardcopy_upload'>('electronic');
  const [signerName, setSignerName] = useState(signerDefaultName);
  const [typedSignature, setTypedSignature] = useState('');
  const [hardcopyData, setHardcopyData] = useState('');
  const [hardcopyName, setHardcopyName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const evidence = method === 'electronic' ? typedSignature.trim() : hardcopyData.trim();
  const isReadyToSign = signerName.trim().length >= 2 && evidence.length >= 3;

  const handleHardcopyUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      notify('Signed copy must be under 2 MB.', 'error');
      return;
    }
    setHardcopyName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setHardcopyData(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePrint = () => {
    const html = buildAgreementPrintHtml({
      title: agreement.title,
      agreementCode: agreement.agreementCode,
      templateVersion: agreement.templateVersion,
      populatedBody: agreement.populatedBody,
      status: agreement.status,
      signerName: agreement.signerName,
      signerEmail: agreement.signerEmail,
      signatureMethod: agreement.signatureMethod,
      signedAt: agreement.signedAt,
      approvedAt: agreement.approvedAt,
    });
    printAifDocument(agreement.title, html, `Ref: ${agreement.agreementCode}`);
  };

  const handleSign = async () => {
    if (!isReadyToSign) return;
    setSubmitting(true);
    try {
      const res = await authFetch(`/api/agreements/${agreement.id}/sign`, {
        method: 'POST',
        body: JSON.stringify({
          signerName: signerName.trim(),
          signerEmail: signerDefaultEmail,
          signatureMethod: method,
          signatureEvidence: method === 'electronic' ? `E-SIGNED:${typedSignature.trim()}` : `${hardcopyName}::${hardcopyData.slice(0, 600000)}`,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error || 'Could not sign agreement.', 'error');
        return;
      }
      notify('Agreement signed and recorded successfully.', 'success');
      onSigned?.();
      onClose();
    } catch {
      notify('Network error while signing agreement.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-surface border border-hairline rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 bg-navy-900 text-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <FileText className="w-5 h-5 text-gold-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold truncate">{agreement.title}</h2>
              <p className="text-xs text-slate-300 font-mono">
                {agreement.agreementCode} · v{agreement.templateVersion} · {agreement.status.replace(/_/g, ' ').toUpperCase()}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white/10 hover:bg-white/20 rounded-lg cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Print / PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-canvas">
          <AifLetterheadSheet docBadge={`${agreement.agreementCode} · Template v${agreement.templateVersion}`} compact>
            <div className="text-[13px] text-slate-900 leading-relaxed whitespace-pre-wrap font-serif">
              {agreement.populatedBody}
            </div>
            <div className="mt-8 pt-6 border-t border-slate-200 grid sm:grid-cols-2 gap-6 text-xs">
              <div>
                <p className="font-semibold text-navy-900">For Agni Incubation Foundation (AIF)</p>
                <p className="text-ink-muted mt-6 border-t border-slate-400 pt-1.5">
                  CEO / Authorised Signatory · Official Seal
                </p>
              </div>
              <div>
                <p className="font-semibold text-navy-900">For Incubatee Startup</p>
                <p className="text-ink-muted mt-6 border-t border-slate-400 pt-1.5">
                  {agreement.signerName || signerDefaultName || 'Authorised Founder / Director'}
                </p>
              </div>
            </div>
          </AifLetterheadSheet>

          {agreement.status === 'signed' ? (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div className="text-xs text-emerald-900 space-y-1">
                <p className="font-semibold text-sm">Agreement Signed &amp; Verified Evidence Attached</p>
                <p>Signed by: <strong>{agreement.signerName}</strong> ({agreement.signerEmail})</p>
                <p>Method: {agreement.signatureMethod === 'hardcopy_upload' ? 'Signed Hardcopy Upload' : 'Electronic Signature'}</p>
                {agreement.signedAt && <p>Signed On: {new Date(agreement.signedAt).toLocaleString()}</p>}
                {agreement.approvedAt && (
                  <p className="font-semibold text-emerald-800">
                    Approved by AIF Administration on {new Date(agreement.approvedAt).toLocaleDateString()}
                  </p>
                )}
              </div>
            </div>
          ) : canSign ? (
            <div className="bg-surface border border-hairline rounded-xl p-5 space-y-4">
              <h3 className="font-display text-sm font-bold text-navy-900">Execute &amp; Sign Agreement</h3>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setMethod('electronic')}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                    method === 'electronic'
                      ? 'bg-royal-600 text-white border-royal-600'
                      : 'bg-surface text-ink-secondary border-hairline'
                  }`}
                >
                  Electronic Signature
                </button>
                <button
                  type="button"
                  onClick={() => setMethod('hardcopy_upload')}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                    method === 'hardcopy_upload'
                      ? 'bg-royal-600 text-white border-royal-600'
                      : 'bg-surface text-ink-secondary border-hairline'
                  }`}
                >
                  Upload Signed Hardcopy
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-navy-900 mb-1">Full Legal Name of Signer *</label>
                <input
                  value={signerName}
                  onChange={(e) => setSignerName(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-hairline rounded-lg bg-surface"
                  placeholder="Enter full name"
                />
              </div>

              {method === 'electronic' ? (
                <div>
                  <label className="block text-xs font-semibold text-navy-900 mb-1">
                    Type Your Full Signature to Execute *
                  </label>
                  <input
                    value={typedSignature}
                    onChange={(e) => setTypedSignature(e.target.value)}
                    placeholder="Type full name as electronic signature"
                    className="w-full px-3.5 py-2.5 text-base font-serif italic border border-hairline rounded-lg bg-royal-50/40"
                  />
                  <p className="text-[11px] text-ink-muted mt-1">
                    Required before submission. This records your electronic consent with timestamp and audit log.
                  </p>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center p-5 border-2 border-dashed border-royal-500/40 bg-royal-50/40 rounded-xl cursor-pointer hover:border-royal-600">
                  <Upload className="w-5 h-5 text-royal-600 mb-1" />
                  <span className="text-xs font-semibold text-navy-900">
                    {hardcopyName ? `Attached: ${hardcopyName}` : 'Upload Signed PDF or Scan (Max 2MB)'}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg"
                    onChange={handleHardcopyUpload}
                    className="hidden"
                  />
                </label>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-medium text-ink-secondary border border-hairline rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!isReadyToSign || submitting}
                  onClick={handleSign}
                  className="px-5 py-2 text-xs font-semibold text-navy-950 bg-gold-400 hover:bg-gold-500 rounded-lg disabled:opacity-40 cursor-pointer"
                >
                  {submitting ? 'Recording...' : 'Submit Signed Agreement'}
                </button>
              </div>
            </div>
          ) : (
            <p className="text-xs text-ink-muted italic">
              Awaiting founder signature with valid evidence before final approval.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
