import { useCallback, useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, CameraOff, LogIn, LogOut, QrCode, Search, ShieldCheck } from 'lucide-react';
import { authFetch } from '../../lib/firebase.ts';
import { formatDateTime, humanize, statusColorClass } from '../../lib/utils.ts';
import { useToast } from '../ui/Toast.tsx';

interface LookupResult {
  type: 'member' | 'visitor';
  person?: {
    id: number;
    fullName: string;
    email: string;
    phone: string;
    photoUrl: string;
    category: string;
    department: string;
    registerNumber: string;
    employeeId: string;
    status: string;
    qrToken: string;
  };
  activeEntry?: { id: number; gate: string; entryTime: string } | null;
  visitor?: {
    id: number;
    name: string;
    organization: string;
    phone: string;
    purpose: string;
    hostName: string;
    expectedDate: string;
    expectedTime: string;
    status: string;
    passToken: string;
    passExpiresAt?: string | null;
  };
}

interface InsideRow {
  id: number;
  userId: number;
  fullName: string;
  category: string;
  department: string;
  registerNumber: string;
  gate: string;
  method: string;
  entryTime: string;
}

interface LogRow {
  id: number;
  userId: number;
  fullName: string;
  category: string;
  department: string;
  gate: string;
  method: string;
  entryTime: string;
  exitTime: string | null;
  status: string;
  correctionReason: string;
}

export function QrScannerPanel({ isAdmin }: { isAdmin: boolean }) {
  const { notify } = useToast();
  const [query, setQuery] = useState('');
  const [gate, setGate] = useState('Main Incubation Gate');
  const [method, setMethod] = useState<'qr' | 'manual'>('manual');
  const [scanning, setScanning] = useState(false);
  const [lookup, setLookup] = useState<LookupResult | null>(null);
  const [inside, setInside] = useState<InsideRow[]>([]);
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [loading, setLoading] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);

  const refreshData = useCallback(async () => {
    try {
      const [inRes, logRes] = await Promise.all([
        authFetch('/api/security/inside'),
        authFetch('/api/security/logs'),
      ]);
      if (inRes.ok) setInside((await inRes.json()).inside || []);
      if (logRes.ok) setLogs((await logRes.json()).logs || []);
    } catch {
      // handled silently on refresh
    }
  }, []);

  useEffect(() => {
    refreshData();
    return () => {
      if (scannerRef.current) scannerRef.current.stop().catch(() => {});
    };
  }, [refreshData]);

  const performLookup = useCallback(
    async (value: string, via: 'qr' | 'manual') => {
      const trimmed = value.trim();
      if (!trimmed) return;
      setLoading(true);
      setMethod(via);
      try {
        const res = await authFetch(`/api/security/lookup?q=${encodeURIComponent(trimmed)}`);
        const json = await res.json();
        if (!res.ok) {
          setLookup(null);
          notify(json.error || 'No match found.', 'error');
          return;
        }
        setLookup(json);
      } catch {
        notify('Lookup failed. Check connection.', 'error');
      } finally {
        setLoading(false);
      }
    },
    [notify],
  );

  const startCamera = async () => {
    try {
      const qr = new Html5Qrcode('aif-qr-reader');
      scannerRef.current = qr;
      setScanning(true);
      await qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          setQuery(decodedText);
          performLookup(decodedText, 'qr');
          qr.stop().catch(() => {});
          setScanning(false);
        },
        () => {},
      );
    } catch {
      setScanning(false);
      notify('Camera unavailable. Use manual ID or QR token search below.', 'info');
    }
  };

  const stopCamera = async () => {
    if (scannerRef.current) {
      await scannerRef.current.stop().catch(() => {});
      scannerRef.current = null;
    }
    setScanning(false);
  };

  const recordEntry = async (userId: number) => {
    try {
      const res = await authFetch('/api/security/entry', {
        method: 'POST',
        body: JSON.stringify({ userId, gate, method }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error || 'Entry denied.', 'error');
        return;
      }
      notify('Campus entry recorded.', 'success');
      await refreshData();
      if (lookup?.person) await performLookup(lookup.person.qrToken, method);
    } catch {
      notify('Error recording entry.', 'error');
    }
  };

  const recordExit = async (userId: number) => {
    try {
      const res = await authFetch('/api/security/exit', {
        method: 'POST',
        body: JSON.stringify({ userId }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error || 'Checkout denied.', 'error');
        return;
      }
      notify('Campus exit recorded.', 'success');
      await refreshData();
      if (lookup?.person) await performLookup(lookup.person.qrToken, method);
    } catch {
      notify('Error recording exit.', 'error');
    }
  };

  const updateVisitorStatus = async (id: number, status: 'approved' | 'checked_in' | 'checked_out') => {
    const res = await authFetch(`/api/visitors/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, gate }),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error || 'Failed to update visitor.', 'error');
      return;
    }
    notify(
      status === 'approved'
        ? 'Visitor pass approved.'
        : `Visitor ${status === 'checked_in' ? 'checked in' : 'checked out'} at ${gate}.`,
      'success',
    );
    if (lookup?.visitor) setLookup({ ...lookup, visitor: json.visitor });
  };

  const correctMissingCheckout = async (logId: number) => {
    const reason = window.prompt('Enter authorized correction reason for closing this entry:');
    if (!reason || reason.trim().length < 4) return;
    const res = await authFetch(`/api/security/logs/${logId}/correct`, {
      method: 'PATCH',
      body: JSON.stringify({ reason }),
    });
    if (res.ok) {
      notify('Entry closed with correction reason.', 'success');
      await refreshData();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-navy-900">
            Security Portal — Campus Entry / Exit
          </h2>
          <p className="text-sm text-ink-secondary mt-0.5">
            Optimized for desktop and tablet reception desks.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={gate}
            onChange={(e) => setGate(e.target.value)}
            className="px-3 py-2 text-sm border border-hairline rounded-lg bg-surface"
          >
            <option>Main Incubation Gate</option>
            <option>AICTE-IDEA Lab Entry</option>
            <option>Co-Working Reception</option>
          </select>
          <span className="font-mono text-sm font-semibold text-navy-900 tabular-nums px-3 py-2 bg-surface border border-hairline rounded-lg">
            Inside: {inside.length}
          </span>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Dark Navy QR Scanner Terminal matching Screenshot 1 bottom-right */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-navy-950 rounded-2xl p-6 text-white shadow-md">
            <div className="relative rounded-xl overflow-hidden bg-navy-900/90 border border-white/10 min-h-[250px] flex flex-col items-center justify-center p-4">
              {/* Emerald corner scanner brackets */}
              <div className="absolute top-3 left-3 w-7 h-7 border-t-4 border-l-4 border-emerald-400 rounded-tl-lg pointer-events-none" />
              <div className="absolute top-3 right-3 w-7 h-7 border-t-4 border-r-4 border-emerald-400 rounded-tr-lg pointer-events-none" />
              <div className="absolute bottom-3 left-3 w-7 h-7 border-b-4 border-l-4 border-emerald-400 rounded-bl-lg pointer-events-none" />
              <div className="absolute bottom-3 right-3 w-7 h-7 border-b-4 border-r-4 border-emerald-400 rounded-br-lg pointer-events-none" />

              <div
                id="aif-qr-reader"
                className={`w-full rounded-lg overflow-hidden ${scanning ? 'min-h-[210px]' : 'hidden'}`}
              />

              {!scanning && (
                <div className="flex flex-col items-center text-center py-4">
                  <div className="w-24 h-24 rounded-2xl bg-white text-navy-950 flex items-center justify-center shadow-lg mb-4">
                    <QrCode className="w-16 h-16" />
                  </div>
                  <p className="font-display text-base font-semibold text-white">Scan QR Code</p>
                  <p className="text-xs text-slate-300 mt-1">or use manual search below</p>
                </div>
              )}
            </div>

            <div className="mt-4 flex gap-2">
              <button
                onClick={scanning ? stopCamera : startCamera}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 text-sm font-semibold text-navy-950 bg-gold-400 hover:bg-gold-500 rounded-xl transition-colors cursor-pointer"
              >
                {scanning ? <CameraOff className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
                {scanning ? 'Stop Camera' : 'Start QR Camera'}
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                performLookup(query, 'manual');
              }}
              className="mt-3 flex gap-2"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="ID, Reg No, Phone, or Email"
                  className="w-full pl-9 pr-3 py-2.5 text-sm bg-navy-900 border border-white/15 text-white placeholder:text-slate-400 rounded-xl"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="px-4 py-2.5 text-sm font-semibold text-white bg-royal-600 hover:bg-royal-500 rounded-xl disabled:opacity-50"
              >
                Find
              </button>
            </form>
          </div>

          {/* Person Verification Card with Giant Tablet Check In / Check Out Buttons */}
          <div className="bg-surface border border-hairline rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-navy-900">Person Details</h3>

            {lookup && lookup.type === 'member' && lookup.person ? (
              <div className="space-y-4">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-full bg-royal-50 text-royal-600 font-display text-xl font-bold flex items-center justify-center shrink-0 overflow-hidden border border-hairline">
                    {lookup.person.photoUrl ? (
                      <img src={lookup.person.photoUrl} alt={lookup.person.fullName} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    ) : (
                      lookup.person.fullName.charAt(0).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-base font-bold text-navy-900 truncate">{lookup.person.fullName}</p>
                    <p className="text-xs text-royal-600 font-medium">
                      {humanize(lookup.person.category)} · {lookup.person.department || 'AIF'}
                    </p>
                    <p className="text-xs font-mono text-ink-muted tabular-nums">
                      {lookup.person.registerNumber || lookup.person.employeeId || lookup.person.qrToken}
                    </p>
                    <p className={`text-xs font-semibold mt-0.5 ${statusColorClass(lookup.person.status)}`}>
                      Account: {humanize(lookup.person.status)}
                    </p>
                  </div>
                </div>

                {lookup.activeEntry && (
                  <p className="text-xs text-emerald-700 font-medium bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                    Currently inside via {lookup.activeEntry.gate} since {formatDateTime(lookup.activeEntry.entryTime)}
                  </p>
                )}

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <button
                    onClick={() => recordEntry(lookup.person!.id)}
                    disabled={Boolean(lookup.activeEntry) || lookup.person.status !== 'active'}
                    className="inline-flex items-center justify-center gap-2 py-3.5 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors disabled:opacity-40 cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    Check In
                  </button>
                  <button
                    onClick={() => recordExit(lookup.person!.id)}
                    disabled={!lookup.activeEntry}
                    className="inline-flex items-center justify-center gap-2 py-3.5 text-sm font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl transition-colors disabled:opacity-40 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    Check Out
                  </button>
                </div>
              </div>
            ) : lookup && lookup.type === 'visitor' && lookup.visitor ? (
              (() => {
                const isExpired = Boolean(
                  lookup.visitor.passExpiresAt &&
                    new Date(lookup.visitor.passExpiresAt).getTime() < Date.now(),
                );
                return (
                  <div className="space-y-4">
                    <div>
                      <p className="text-xs font-semibold text-royal-600">Temporary One-Time Visitor Pass</p>
                      <p className="text-base font-bold text-navy-900 mt-0.5">{lookup.visitor.name}</p>
                      <p className="text-xs text-ink-secondary">
                        {lookup.visitor.organization} · Host: {lookup.visitor.hostName}
                      </p>
                      <p className="text-xs text-ink-muted mt-1">{lookup.visitor.purpose}</p>
                      <p className="text-[11px] font-mono text-ink-muted mt-1">
                        Token: {lookup.visitor.passToken}
                        {lookup.visitor.passExpiresAt
                          ? ` · Valid until ${formatDateTime(lookup.visitor.passExpiresAt)}`
                          : ''}
                      </p>
                      <p className={`text-xs font-semibold mt-1 ${isExpired ? 'text-red-700' : statusColorClass(lookup.visitor.status)}`}>
                        Status: {isExpired ? 'Expired (Entry Blocked)' : humanize(lookup.visitor.status)}
                      </p>
                      {lookup.visitor.status === 'checked_out' && (
                        <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 mt-2">
                          One-time pass already completed check-in and check-out. Reuse is blocked.
                        </p>
                      )}
                    </div>
                    {lookup.visitor.status === 'pending' && !isExpired && (
                      <button
                        type="button"
                        onClick={() => updateVisitorStatus(lookup.visitor!.id, 'approved')}
                        className="w-full py-2.5 text-xs font-bold text-navy-950 bg-gold-400 hover:bg-gold-500 rounded-xl cursor-pointer"
                      >
                        Approve Visitor Pass Now
                      </button>
                    )}
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        onClick={() => updateVisitorStatus(lookup.visitor!.id, 'checked_in')}
                        disabled={lookup.visitor.status !== 'approved' || isExpired}
                        className="py-3 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl disabled:opacity-40 cursor-pointer"
                      >
                        Check In
                      </button>
                      <button
                        onClick={() => updateVisitorStatus(lookup.visitor!.id, 'checked_out')}
                        disabled={lookup.visitor.status !== 'checked_in'}
                        className="py-3 text-sm font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl disabled:opacity-40 cursor-pointer"
                      >
                        Check Out
                      </button>
                    </div>
                  </div>
                );
              })()
            ) : (
              <p className="text-xs text-ink-muted py-6 text-center bg-canvas rounded-xl border border-hairline">
                Scan a QR code or search by ID, register number, phone, or email to verify a person before check-in.
              </p>
            )}
          </div>
        </div>

        {/* Right: Live Campus Occupancy + History */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-surface border border-hairline rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-hairline flex items-center justify-between">
              <h3 className="text-sm font-bold text-navy-900 inline-flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-700" />
                Currently Inside Campus ({inside.length})
              </h3>
              <button onClick={refreshData} className="text-xs font-semibold text-royal-600 hover:text-navy-900">
                Refresh
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-surface-muted text-xs text-ink-secondary">
                  <tr>
                    <th className="px-4 py-2.5">Member</th>
                    <th className="px-4 py-2.5">Category</th>
                    <th className="px-4 py-2.5">Gate</th>
                    <th className="px-4 py-2.5">Entered</th>
                    <th className="px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {inside.map((row) => (
                    <tr key={row.id} className="hover:bg-canvas/60">
                      <td className="px-4 py-3 font-medium text-navy-900">{row.fullName}</td>
                      <td className="px-4 py-3 text-ink-secondary text-xs">{humanize(row.category)}</td>
                      <td className="px-4 py-3 text-ink-secondary text-xs">{row.gate}</td>
                      <td className="px-4 py-3 font-mono text-xs text-ink-muted tabular-nums">{formatDateTime(row.entryTime)}</td>
                      <td className="px-4 py-3 text-right">
                        <button onClick={() => recordExit(row.userId)} className="text-xs font-semibold text-red-700 hover:underline">
                          Check Out
                        </button>
                      </td>
                    </tr>
                  ))}
                  {inside.length === 0 && (
                    <tr><td colSpan={5} className="px-4 py-10 text-center text-sm text-ink-muted">No members currently checked in.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-surface border border-hairline rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-hairline">
              <h3 className="text-sm font-bold text-navy-900">Recent Entry / Exit History</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-surface-muted text-xs text-ink-secondary">
                  <tr>
                    <th className="px-4 py-2.5">Member</th>
                    <th className="px-4 py-2.5">Gate</th>
                    <th className="px-4 py-2.5">Entry</th>
                    <th className="px-4 py-2.5">Exit</th>
                    <th className="px-4 py-2.5">Status</th>
                    {isAdmin && <th className="px-4 py-2.5 text-right">Fix</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {logs.map((row) => (
                    <tr key={row.id} className="hover:bg-canvas/60">
                      <td className="px-4 py-3 font-medium text-navy-900">{row.fullName}</td>
                      <td className="px-4 py-3 text-xs text-ink-secondary">{row.gate} · {row.method.toUpperCase()}</td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums">{formatDateTime(row.entryTime)}</td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums">{formatDateTime(row.exitTime)}</td>
                      <td className={`px-4 py-3 text-xs font-semibold ${statusColorClass(row.status)}`}>{humanize(row.status)}</td>
                      {isAdmin && (
                        <td className="px-4 py-3 text-right">
                          {row.status === 'open' && (
                            <button onClick={() => correctMissingCheckout(row.id)} className="text-xs font-medium text-amber-700 hover:underline">
                              Close
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                  {logs.length === 0 && (
                    <tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-ink-muted">No entry/exit logs recorded yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
