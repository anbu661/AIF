import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Briefcase,
  Camera,
  CameraOff,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Handshake,
  KeyRound,
  Lightbulb,
  Lock,
  Mail,
  QrCode,
  Rocket,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { authFetch, resetPassword, signInWithEmail, signInWithGoogle } from '../../lib/firebase.ts';
import { ADMIN_ROLE_LIST, type UserProfile } from '../../lib/types.ts';
import { formatDate, humanize, statusColorClass } from '../../lib/utils.ts';
import { AIF_LOGO_PATH } from '../ui/LoadingScreen.tsx';
import { useToast } from '../ui/Toast.tsx';

interface LoginPortalProps {
  currentUser: UserProfile | null;
  onAuthenticated: () => Promise<UserProfile | null>;
  onOpenRegister: (category?: string) => void;
  onOpenAdminLogin: () => void;
  onOpenPortal: () => void;
  onBack: () => void;
}

interface VerifiedVisitorPass {
  id: number;
  name: string;
  organization: string;
  purpose: string;
  hostName: string;
  expectedDate: string;
  expectedTime: string;
  status: string;
  passToken: string;
  passExpiresAt?: string | null;
  isExpired?: boolean;
  groupSize: number;
}

const PORTAL_CATEGORIES = [
  { id: 'student', label: 'Student', icon: GraduationCap, desc: 'Register / Track ID' },
  { id: 'faculty', label: 'Faculty', icon: BookOpen, desc: 'Academic Members' },
  { id: 'staff', label: 'Staff', icon: Briefcase, desc: 'Campus Staff' },
  { id: 'startup_founder', label: 'Startup / Founder', icon: Rocket, desc: 'Incubated Ventures' },
  { id: 'innovator', label: 'Innovator', icon: Lightbulb, desc: 'Individual Ideas' },
  { id: 'mentor', label: 'Mentor', icon: UserCheck, desc: 'Advisors & Experts' },
  { id: 'industry_partner', label: 'Industry Partner', icon: Handshake, desc: 'Corporate Partners' },
  { id: 'visitor', label: 'Visitor', icon: Users, desc: 'Pre-Register & QR' },
];

export function LoginPortal({
  currentUser,
  onAuthenticated,
  onOpenRegister,
  onOpenAdminLogin,
  onOpenPortal,
  onBack,
}: LoginPortalProps) {
  const { notify } = useToast();
  const [mode, setMode] = useState<'login' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [resetSent, setResetSent] = useState(false);

  // Visitor QR Scanner Modal directly inside the Common User Portal
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [tokenInput, setTokenInput] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [verifiedPass, setVerifiedPass] = useState<VerifiedVisitorPass | null>(null);
  const [scanError, setScanError] = useState('');
  const scannerRef = useRef<Html5Qrcode | null>(null);

  const canCheckIn = Boolean(
    currentUser?.roles.some((r) => [...ADMIN_ROLE_LIST, 'security'].includes(r)),
  );

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
        scannerRef.current = null;
      }
    };
  }, []);

  const stopCamera = async () => {
    if (scannerRef.current) {
      await scannerRef.current.stop().catch(() => {});
      scannerRef.current = null;
    }
    setScanning(false);
  };

  const closeScanner = async () => {
    await stopCamera();
    setScannerOpen(false);
    setVerifiedPass(null);
    setScanError('');
    setTokenInput('');
  };

  const verifyVisitorToken = async (rawToken: string) => {
    const trimmed = rawToken.trim().toUpperCase();
    if (!trimmed) return;
    setLookingUp(true);
    setScanError('');
    setVerifiedPass(null);
    try {
      const res = await fetch(`/api/public/visitor-pass?token=${encodeURIComponent(trimmed)}`);
      const json = await res.json();
      if (!res.ok) {
        setScanError(json.error || 'Visitor pass not found.');
        return;
      }
      setVerifiedPass(json.visitor);
      notify(`Visitor pass verified for ${json.visitor.name}.`, 'success');
    } catch {
      setScanError('Unable to verify visitor pass. Check connection.');
    } finally {
      setLookingUp(false);
    }
  };

  const startCamera = async () => {
    setScanError('');
    try {
      const qr = new Html5Qrcode('portal-visitor-qr-reader');
      scannerRef.current = qr;
      setScanning(true);
      await qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          setTokenInput(decodedText);
          verifyVisitorToken(decodedText);
          qr.stop().catch(() => {});
          scannerRef.current = null;
          setScanning(false);
        },
        () => {},
      );
    } catch {
      setScanning(false);
      setScanError('Camera unavailable. Enter the visitor pass token (e.g. VIS-...) manually below.');
    }
  };

  const handleVisitorCheckAction = async (status: 'checked_in' | 'checked_out') => {
    if (!verifiedPass) return;
    try {
      const res = await authFetch(`/api/visitors/${verifiedPass.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error || 'Permission required to update visitor check-in.', 'error');
        return;
      }
      setVerifiedPass((prev) => (prev ? { ...prev, status: json.visitor.status } : prev));
      notify(
        status === 'checked_in' ? 'Visitor checked in successfully.' : 'Visitor checked out successfully.',
        'success',
      );
    } catch {
      notify('Sign in as authorized security or staff to check visitors in.', 'error');
    }
  };

  const handleEmailLogin = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setBusy(true);
    try {
      await signInWithEmail(email, password);
      const user = await onAuthenticated();
      if (user) {
        notify(`Welcome back, ${user.fullName}.`, 'success');
      }
    } catch (error: any) {
      const code = error?.code || '';
      if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        setErrorMsg('Invalid email or password. Try again, reset your password, or sign in with Google.');
      } else if (code === 'auth/too-many-requests') {
        setErrorMsg('Too many failed attempts. Please wait a moment and try again.');
      } else {
        setErrorMsg('Could not sign in with email and password. Use Google Sign-In or verify credentials.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg('');
    setBusy(true);
    try {
      await signInWithGoogle();
      const user = await onAuthenticated();
      if (user) {
        notify(`Signed in as ${user.fullName}.`, 'success');
      }
    } catch (error: any) {
      if (error?.code !== 'auth/popup-closed-by-user') {
        setErrorMsg('Google sign-in was interrupted. Please try again.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleForgotSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setResetSent(false);
    setBusy(true);
    try {
      await resetPassword(email);
      setResetSent(true);
      notify('Password reset link sent to your email address.', 'success');
    } catch {
      setErrorMsg('Could not send reset email. Check the email address and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7FC] flex flex-col">
      {/* Slim Top Bar */}
      <header className="bg-surface border-b border-hairline">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <button
            onClick={onBack}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <img
              src={AIF_LOGO_PATH}
              alt="Agni Incubation Foundation"
              referrerPolicy="no-referrer"
              className="w-8 h-8 object-contain"
            />
            <div>
              <span className="font-display text-base font-bold text-navy-900 block leading-tight">
                Agni Incubation Foundation
              </span>
              <span className="text-[11px] text-ink-muted block">Common User Portal</span>
            </div>
          </button>
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setScannerOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-navy-950 bg-gold-400 hover:bg-gold-500 rounded-lg transition-colors cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5" />
              Scan Visitor QR
            </button>
            <button
              onClick={onBack}
              className="hidden sm:inline-flex items-center gap-1 text-xs font-medium text-ink-secondary hover:text-navy-900 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Home
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-5 sm:px-8 py-10 grid lg:grid-cols-12 gap-8 items-start">
        {/* LEFT: Unified Common Login Card */}
        <section className="lg:col-span-5 bg-surface border border-hairline rounded-2xl shadow-sm overflow-hidden">
          <div className="bg-navy-900 px-7 py-6 text-white border-b-4 border-gold-400">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-gold-400">Unified Access</p>
              <span className="text-[11px] text-slate-300">Single Login · All Roles</span>
            </div>
            <h1 className="font-display text-2xl font-bold mt-1">
              {mode === 'login' ? 'Sign In to AIF Portal' : 'Reset Your Password'}
            </h1>
            <p className="text-xs text-slate-300 mt-1">
              Students, Faculty, Staff, Founders, Innovators, Mentors, Partners &amp; Visitors
            </p>
          </div>

          <div className="p-7 space-y-5">
            {currentUser && mode === 'login' && (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-emerald-800">Already signed in</p>
                  <p className="text-sm font-bold text-navy-900 truncate">{currentUser.fullName}</p>
                </div>
                <button
                  onClick={onOpenPortal}
                  className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg shrink-0 cursor-pointer"
                >
                  Open Dashboard
                </button>
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                {errorMsg}
              </div>
            )}

            {mode === 'login' ? (
              <>
                <form onSubmit={handleEmailLogin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-navy-900 mb-1.5">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@act.edu.in"
                        className="w-full pl-9 pr-3.5 py-2.5 text-sm border border-hairline rounded-lg bg-surface focus:outline-none focus:ring-2 focus:ring-royal-600/30"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-semibold text-navy-900">Password</label>
                      <button
                        type="button"
                        onClick={() => {
                          setMode('forgot');
                          setErrorMsg('');
                          setResetSent(false);
                        }}
                        className="text-xs font-semibold text-royal-600 hover:underline cursor-pointer"
                      >
                        Forgot Password?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full pl-9 pr-10 py-2.5 text-sm border border-hairline rounded-lg bg-surface focus:outline-none focus:ring-2 focus:ring-royal-600/30"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label="Toggle password visibility"
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-navy-900"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-2.5 text-sm font-semibold text-white bg-royal-600 hover:bg-royal-700 rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {busy ? 'Signing in...' : 'Sign In'}
                  </button>
                </form>

                <div className="flex items-center gap-3 text-xs text-ink-muted">
                  <div className="h-px flex-1 bg-hairline" />
                  <span>or continue with</span>
                  <div className="h-px flex-1 bg-hairline" />
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGoogleLogin}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-navy-900 bg-surface hover:bg-surface-muted border border-hairline-strong rounded-lg flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-royal-600" />
                  Continue with Google Account
                </button>

                <div className="pt-4 border-t border-hairline flex flex-col gap-2 text-xs text-center">
                  <p className="text-ink-secondary">
                    New to Agni Incubation Foundation?{' '}
                    <button
                      type="button"
                      onClick={() => onOpenRegister()}
                      className="font-semibold text-royal-600 hover:underline cursor-pointer"
                    >
                      Register New Account
                    </button>
                  </p>
                  <button
                    type="button"
                    onClick={onOpenAdminLogin}
                    className="inline-flex items-center justify-center gap-1.5 text-navy-900 font-semibold hover:text-royal-600 cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-gold-500" />
                    Authorized Administrator? Go to Admin Login →
                  </button>
                </div>
              </>
            ) : (
              <form onSubmit={handleForgotSubmit} className="space-y-4">
                <p className="text-xs text-ink-secondary leading-relaxed">
                  Enter the email address associated with your AIF portal account and we will send a secure password reset link.
                </p>
                {resetSent && (
                  <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    Reset email sent! Check your inbox and spam folder.
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold text-navy-900 mb-1.5">
                    Registered Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@act.edu.in"
                    className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg bg-surface"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 text-sm font-semibold text-white bg-royal-600 hover:bg-royal-700 rounded-lg disabled:opacity-60 cursor-pointer"
                >
                  {busy ? 'Sending link...' : 'Send Reset Link'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg('');
                  }}
                  className="w-full py-2 text-xs font-semibold text-ink-secondary hover:text-navy-900 cursor-pointer"
                >
                  ← Back to Common Login
                </button>
              </form>
            )}
          </div>
        </section>

        {/* RIGHT: Category Registration Hub + Scan Visitor QR Card */}
        <section className="lg:col-span-7 space-y-6">
          {/* Highlighted Visitor QR Scanner Card directly inside User Portal */}
          <div className="bg-navy-900 text-white rounded-2xl p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5 shadow-md border-l-4 border-gold-400">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-surface text-agni-red-600 text-[11px] font-bold">
                <QrCode className="w-3.5 h-3.5" />
                Gate &amp; Reception Verification
              </div>
              <h2 className="font-display text-xl font-bold">Scan Visitor QR Pass</h2>
              <p className="text-xs text-white/90 max-w-md leading-relaxed">
                Verify pre-registered visitor passes instantaneously with your camera or pass token. Authorized security staff can check visitors in and out directly.
              </p>
            </div>
            <button
              onClick={() => setScannerOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-navy-950 bg-gold-400 hover:bg-gold-500 rounded-xl transition-colors shrink-0 cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              Open QR Scanner
            </button>
          </div>

          {/* All 8 Separate Category Registrations */}
          <div className="bg-surface border border-hairline rounded-2xl p-6 sm:p-7 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-5">
              <div>
                <h2 className="font-display text-xl font-bold text-navy-900">
                  Category Registration Forms
                </h2>
                <p className="text-xs text-ink-secondary mt-0.5">
                  Choose your category to open its dedicated multi-step registration form. After approval, sign in on the left to access your role dashboard.
                </p>
              </div>
              <button
                onClick={() => onOpenRegister()}
                className="text-xs font-semibold text-royal-600 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                View Full Hub →
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {PORTAL_CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onOpenRegister(cat.id)}
                    className="group p-4 rounded-xl bg-canvas border border-hairline hover:border-royal-500 hover:bg-royal-50/40 text-left flex flex-col justify-between gap-3 transition-all cursor-pointer"
                  >
                    <div className="w-10 h-10 rounded-lg bg-surface border border-hairline text-royal-600 flex items-center justify-center group-hover:bg-royal-600 group-hover:text-white transition-colors">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-navy-900 leading-tight">{cat.label}</p>
                      <p className="text-[11px] text-ink-muted mt-0.5 flex items-center gap-1">
                        {cat.desc}
                        <ArrowRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-surface border border-hairline rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 text-xs text-ink-secondary">
            <span>One unified account automatically routes you to your approved role dashboard after login.</span>
            <button
              onClick={onOpenAdminLogin}
              className="px-4 py-2 font-semibold text-navy-900 bg-surface-muted hover:bg-gold-100 border border-hairline rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Admin Portal Login
            </button>
          </div>
        </section>
      </main>

      {/* Integrated Visitor QR Scanner Modal */}
      {scannerOpen && (
        <div className="fixed inset-0 z-[100] bg-navy-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-surface border border-hairline rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl">
            <div className="bg-navy-900 text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <QrCode className="w-5 h-5 text-emerald-400" />
                <h3 className="font-display text-base font-bold">Scan Visitor QR Pass</h3>
              </div>
              <button
                onClick={closeScanner}
                aria-label="Close scanner"
                className="text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Camera Viewfinder */}
              <div className="bg-navy-950 rounded-xl p-4 relative overflow-hidden min-h-[220px] flex flex-col items-center justify-center">
                <div className="absolute top-3 left-3 w-6 h-6 border-t-4 border-l-4 border-emerald-400 rounded-tl-md pointer-events-none" />
                <div className="absolute top-3 right-3 w-6 h-6 border-t-4 border-r-4 border-emerald-400 rounded-tr-md pointer-events-none" />
                <div className="absolute bottom-3 left-3 w-6 h-6 border-b-4 border-l-4 border-emerald-400 rounded-bl-md pointer-events-none" />
                <div className="absolute bottom-3 right-3 w-6 h-6 border-b-4 border-r-4 border-emerald-400 rounded-br-md pointer-events-none" />

                <div
                  id="portal-visitor-qr-reader"
                  className={`w-full rounded-lg overflow-hidden ${scanning ? 'min-h-[190px]' : 'hidden'}`}
                />

                {!scanning && (
                  <div className="text-center text-white py-3">
                    <div className="w-16 h-16 rounded-xl bg-white text-navy-950 flex items-center justify-center mx-auto mb-3">
                      <QrCode className="w-10 h-10" />
                    </div>
                    <p className="text-xs text-slate-300">
                      Use camera or enter the visitor token below
                    </p>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={scanning ? stopCamera : startCamera}
                className="w-full py-2.5 text-sm font-semibold text-navy-950 bg-gold-400 hover:bg-gold-500 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {scanning ? <CameraOff className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
                {scanning ? 'Stop Camera' : 'Start Camera Scan'}
              </button>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  verifyVisitorToken(tokenInput);
                }}
                className="flex gap-2"
              >
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={tokenInput}
                    onChange={(e) => setTokenInput(e.target.value)}
                    placeholder="Enter pass token (e.g. VIS-...)"
                    className="w-full pl-9 pr-3 py-2.5 text-sm border border-hairline rounded-lg font-mono uppercase"
                  />
                </div>
                <button
                  type="submit"
                  disabled={lookingUp}
                  className="px-4 py-2.5 text-sm font-semibold text-white bg-royal-600 hover:bg-royal-700 rounded-lg disabled:opacity-50 cursor-pointer"
                >
                  {lookingUp ? '...' : 'Verify'}
                </button>
              </form>

              {scanError && (
                <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
                  {scanError}
                </p>
              )}

              {verifiedPass && (
                <div className="p-4 rounded-xl bg-canvas border border-hairline space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-[11px] font-semibold text-royal-600">
                        {verifiedPass.passToken}
                      </p>
                      <h4 className="font-display text-base font-bold text-navy-900">
                        {verifiedPass.name}
                      </h4>
                      <p className="text-xs text-ink-secondary">
                        {verifiedPass.organization || 'Individual Visitor'} · Group of {verifiedPass.groupSize}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-bold px-2.5 py-1 rounded-md bg-surface border border-hairline ${
                        verifiedPass.isExpired ? 'text-red-700' : statusColorClass(verifiedPass.status)
                      }`}
                    >
                      {verifiedPass.isExpired ? 'Expired' : humanize(verifiedPass.status)}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs text-ink-secondary pt-2 border-t border-hairline">
                    <p><strong className="text-navy-900">Host:</strong> {verifiedPass.hostName}</p>
                    <p><strong className="text-navy-900">Date:</strong> {formatDate(verifiedPass.expectedDate)} {verifiedPass.expectedTime}</p>
                    <p className="col-span-2"><strong className="text-navy-900">Purpose:</strong> {verifiedPass.purpose}</p>
                  </div>

                  {canCheckIn ? (
                    <div className="grid grid-cols-2 gap-2.5 pt-2">
                      <button
                        type="button"
                        disabled={verifiedPass.status !== 'approved' || Boolean(verifiedPass.isExpired)}
                        onClick={() => handleVisitorCheckAction('checked_in')}
                        className="py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg disabled:opacity-40 cursor-pointer"
                      >
                        Check In Visitor
                      </button>
                      <button
                        type="button"
                        disabled={verifiedPass.status !== 'checked_in'}
                        onClick={() => handleVisitorCheckAction('checked_out')}
                        className="py-2.5 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-lg disabled:opacity-40 cursor-pointer"
                      >
                        Check Out Visitor
                      </button>
                    </div>
                  ) : (
                    <p className="text-[11px] text-ink-muted pt-1">
                      Pass status verified. Sign in with an authorized Security or Admin account to check this visitor in or out.
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
