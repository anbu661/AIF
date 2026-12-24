import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { logOut, resetPassword, signInWithEmail, signInWithGoogle } from '../../lib/firebase.ts';
import { ADMIN_ROLE_LIST, type UserProfile } from '../../lib/types.ts';
import { AIF_LOGO_PATH } from '../ui/LoadingScreen.tsx';
import { useToast } from '../ui/Toast.tsx';

interface AdminLoginProps {
  onAuthenticated: () => Promise<UserProfile | null>;
  onAdminApproved: () => void;
  onGoUserPortal: () => void;
  onBackHome: () => void;
}

export function AdminLogin({
  onAuthenticated,
  onAdminApproved,
  onGoUserPortal,
  onBackHome,
}: AdminLoginProps) {
  const { notify } = useToast();
  const [mode, setMode] = useState<'login' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [deniedUser, setDeniedUser] = useState<UserProfile | null>(null);
  const [resetSent, setResetSent] = useState(false);

  const verifyAdminRole = (user: UserProfile | null) => {
    if (!user) return;
    const isAdmin = user.roles.some((r) => ADMIN_ROLE_LIST.includes(r));
    if (isAdmin) {
      notify(`Admin access verified for ${user.fullName}.`, 'success');
      onAdminApproved();
    } else {
      setDeniedUser(user);
      setErrorMsg(
        'This account does not have Administrator privileges. Admin accounts can only be created by authorized AIF Super Administrators.',
      );
    }
  };

  const handleEmailLogin = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setDeniedUser(null);
    setBusy(true);
    try {
      await signInWithEmail(email, password);
      const user = await onAuthenticated();
      verifyAdminRole(user);
    } catch (error: any) {
      const code = error?.code || '';
      if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        setErrorMsg('Invalid administrator credentials.');
      } else {
        setErrorMsg('Authentication failed. Use your authorized Google account or valid credentials.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg('');
    setDeniedUser(null);
    setBusy(true);
    try {
      await signInWithGoogle();
      const user = await onAuthenticated();
      verifyAdminRole(user);
    } catch (error: any) {
      if (error?.code !== 'auth/popup-closed-by-user') {
        setErrorMsg('Google sign-in was interrupted.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setBusy(true);
    try {
      await resetPassword(email);
      setResetSent(true);
      notify('Password reset link sent.', 'success');
    } catch {
      setErrorMsg('Could not send password reset email.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-navy-900 via-navy-800 to-navy-950 text-white flex flex-col justify-between relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,204,0,0.18),transparent_42%),radial-gradient(circle_at_bottom_left,rgba(255,255,255,0.1),transparent_45%)] pointer-events-none" />

      <header className="relative z-10 max-w-6xl w-full mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
        <button onClick={onBackHome} className="flex items-center gap-2.5 text-left cursor-pointer">
          <img
            src={AIF_LOGO_PATH}
            alt="AIF"
            referrerPolicy="no-referrer"
            className="w-8 h-8 object-contain bg-white rounded-md p-0.5"
          />
          <span className="font-display font-bold text-sm text-white">Agni Incubation Foundation</span>
        </button>
        <button
          onClick={onGoUserPortal}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/90 hover:text-gold-400 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Common User Portal
        </button>
      </header>

      <main className="relative z-10 flex-1 flex items-center justify-center px-5 py-10">
        <div className="max-w-md w-full bg-surface text-ink rounded-2xl shadow-2xl overflow-hidden border border-white/20">
          <div className="bg-navy-900 text-white px-7 py-6 border-b-4 border-gold-400">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-surface text-agni-red-600 text-[11px] font-bold mb-3">
              <Lock className="w-3.5 h-3.5" />
              Restricted Access · Admin Portal
            </div>
            <h1 className="font-display text-2xl font-bold">
              {mode === 'login' ? 'Administrator Sign In' : 'Admin Password Reset'}
            </h1>
            <p className="text-xs text-white/85 mt-1">
              Centralized management console for AIF authorized officers.
            </p>
          </div>

          <div className="p-7 space-y-5">
            {errorMsg && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 space-y-2">
                <div className="flex items-start gap-2 font-semibold">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
                {deniedUser && (
                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={onGoUserPortal}
                      className="px-3 py-1.5 bg-navy-900 text-white rounded-md font-semibold cursor-pointer"
                    >
                      Open User Portal
                    </button>
                    <button
                      onClick={async () => {
                        await logOut();
                        setDeniedUser(null);
                        setErrorMsg('');
                      }}
                      className="px-3 py-1.5 border border-red-300 text-red-800 rounded-md font-semibold cursor-pointer"
                    >
                      Switch Account
                    </button>
                  </div>
                )}
              </div>
            )}

            {mode === 'login' ? (
              <>
                <form onSubmit={handleEmailLogin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-navy-900 mb-1.5">
                      Administrator Email
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="admin@act.edu.in"
                        className="w-full pl-9 pr-3.5 py-2.5 text-sm border border-hairline rounded-lg bg-surface"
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
                        placeholder="Enter admin password"
                        className="w-full pl-9 pr-10 py-2.5 text-sm border border-hairline rounded-lg bg-surface"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-2.5 text-sm font-semibold text-white bg-navy-900 hover:bg-royal-600 rounded-lg disabled:opacity-60 cursor-pointer"
                  >
                    {busy ? 'Verifying...' : 'Sign In to Admin Console'}
                  </button>
                </form>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGoogleLogin}
                  className="w-full py-2.5 text-sm font-semibold text-navy-900 border border-hairline-strong hover:bg-surface-muted rounded-lg flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-royal-600" />
                  Verify with Authorized Google Account
                </button>
              </>
            ) : (
              <form onSubmit={handleReset} className="space-y-4">
                {resetSent && (
                  <p className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                    Password reset link sent. Check your inbox.
                  </p>
                )}
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Administrator email"
                  className="w-full px-3.5 py-2.5 text-sm border border-hairline rounded-lg"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 text-sm font-semibold text-white bg-navy-900 rounded-lg cursor-pointer"
                >
                  Send Reset Link
                </button>
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="w-full text-xs font-semibold text-ink-secondary cursor-pointer"
                >
                  ← Back to Admin Login
                </button>
              </form>
            )}

            <div className="p-3.5 rounded-xl bg-canvas border border-hairline text-[11px] text-ink-secondary leading-relaxed">
              <strong className="text-navy-900">No public admin signup.</strong> Administrator accounts are created and assigned exclusively by an authorized AIF Super Administrator.
            </div>
          </div>
        </div>
      </main>

      <footer className="relative z-10 text-center py-4 text-xs text-slate-400">
        Agni Incubation Foundation · Agni College of Technology · Server-Enforced RBAC
      </footer>
    </div>
  );
}
