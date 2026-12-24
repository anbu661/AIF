import { useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Box,
  Building2,
  Calendar,
  ClipboardCheck,
  Clock,
  FileText,
  Home,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  Lock,
  LogOut,
  Megaphone,
  Menu,
  QrCode,
  Rocket,
  Scale,
  Settings,
  ShieldCheck,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { ADMIN_ROLE_LIST, ROLE_LABELS, type UserProfile } from '../../lib/types.ts';
import { AIF_LOGO_PATH } from '../ui/LoadingScreen.tsx';
import { AdminSections, type AdminSectionKey } from './AdminSections.tsx';
import { EvaluatorDashboard } from './EvaluatorDashboard.tsx';
import { QrScannerPanel } from './QrScannerPanel.tsx';
import { UserDashboard } from './UserDashboard.tsx';

interface PortalShellProps {
  user: UserProfile;
  initialMode?: 'admin' | 'security' | 'member';
  onProfileUpdated: (u: UserProfile) => void;
  onBackHome: () => void;
  onSignOut: () => void;
  onOpenStartupApply: () => void;
}

const ADMIN_NAV: { key: AdminSectionKey; label: string; icon: typeof LayoutDashboard }[] = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'users', label: 'User Management', icon: Users },
  { key: 'registrations', label: 'Registration Management', icon: ClipboardCheck },
  { key: 'startups', label: 'Startup Management', icon: Building2 },
  { key: 'applications', label: 'Startup Applications', icon: Rocket },
  { key: 'committee', label: 'Evaluation Committee', icon: Scale },
  { key: 'agreements', label: 'Agreements & Templates', icon: FileText },
  { key: 'progress_reports', label: 'Progress Reports', icon: BarChart3 },
  { key: 'incubation', label: 'Incubation Management', icon: Layers },
  { key: 'mentors', label: 'Mentor Management', icon: UserCheck },
  { key: 'attendance', label: 'Attendance Management', icon: Clock },
  { key: 'entry_exit', label: 'Campus Entry / Exit', icon: QrCode },
  { key: 'visitors', label: 'Visitor Management', icon: ShieldCheck },
  { key: 'events', label: 'Events Management', icon: Calendar },
  { key: 'gallery', label: 'Homepage Gallery', icon: ImageIcon },
  { key: 'announcements', label: 'Announcements & Resources', icon: Megaphone },
  { key: 'facilities', label: 'Facilities Management', icon: Building2 },
  { key: 'assets', label: 'Asset Management', icon: Box },
  { key: 'documents', label: 'Documents and IP', icon: FileText },
  { key: 'finance', label: 'Finance and Funding', icon: Wallet },
  { key: 'reports', label: 'Reports and Analytics', icon: BarChart3 },
  { key: 'notifications', label: 'Notifications', icon: Bell },
  { key: 'roles', label: 'Roles and Permissions', icon: Lock },
  { key: 'settings', label: 'Settings', icon: Settings },
  { key: 'audit', label: 'Audit Logs', icon: Activity },
];

export function PortalShell({
  user,
  initialMode,
  onProfileUpdated,
  onBackHome,
  onSignOut,
  onOpenStartupApply,
}: PortalShellProps) {
  const isAdmin = user.roles.some((r) => ADMIN_ROLE_LIST.includes(r));
  const isSecurity = user.roles.includes('security');
  const isEvaluator = user.roles.includes('committee_member');
  const [viewMode, setViewMode] = useState<'admin' | 'security' | 'evaluator' | 'member'>(
    initialMode === 'admin' && isAdmin
      ? 'admin'
      : initialMode === 'security' && (isAdmin || isSecurity)
        ? 'security'
        : initialMode === 'member'
          ? 'member'
          : isAdmin
            ? 'admin'
            : isEvaluator
              ? 'evaluator'
              : isSecurity
                ? 'security'
                : 'member',
  );
  const [adminSection, setAdminSection] = useState<AdminSectionKey>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen flex bg-[#F4F7FC] text-ink">
      {/* Deep Navy Sidebar matching Screenshot 1 */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-navy-900 text-slate-200 flex flex-col transform transition-transform lg:translate-x-0 lg:static shadow-xl lg:shadow-none ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 border-b border-white/10 flex items-center justify-between gap-2">
          <button onClick={onBackHome} className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer">
            <img
              src={AIF_LOGO_PATH}
              alt="AIF"
              referrerPolicy="no-referrer"
              className="w-8 h-8 object-contain bg-white rounded-md p-0.5 shrink-0"
            />
            <span className="font-display font-bold text-base text-white tracking-tight truncate">
              AIF
            </span>
          </button>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {(isAdmin || isSecurity || isEvaluator) && (
          <div className="px-3 pt-4 pb-2 flex flex-wrap gap-1">
            {isAdmin && (
              <button
                onClick={() => setViewMode('admin')}
                className={`flex-1 py-1.5 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                  viewMode === 'admin' ? 'bg-royal-600 text-white' : 'bg-navy-950/60 text-slate-300 hover:text-white'
                }`}
              >
                Admin
              </button>
            )}
            {(isAdmin || isEvaluator) && (
              <button
                onClick={() => setViewMode('evaluator')}
                className={`flex-1 py-1.5 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                  viewMode === 'evaluator' ? 'bg-royal-600 text-white' : 'bg-navy-950/60 text-slate-300 hover:text-white'
                }`}
              >
                Eval
              </button>
            )}
            {(isAdmin || isSecurity) && (
              <button
                onClick={() => setViewMode('security')}
                className={`flex-1 py-1.5 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                  viewMode === 'security' ? 'bg-royal-600 text-white' : 'bg-navy-950/60 text-slate-300 hover:text-white'
                }`}
              >
                Gate QR
              </button>
            )}
            <button
              onClick={() => setViewMode('member')}
              className={`flex-1 py-1.5 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                viewMode === 'member' ? 'bg-royal-600 text-white' : 'bg-navy-950/60 text-slate-300 hover:text-white'
              }`}
            >
              My Desk
            </button>
          </div>
        )}

        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
          {viewMode === 'admin' && isAdmin ? (
            ADMIN_NAV.map((item) => {
              const Icon = item.icon;
              const active = adminSection === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => {
                    setAdminSection(item.key);
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs transition-colors text-left cursor-pointer ${
                    active
                      ? 'bg-gold-400 text-navy-950 font-semibold shadow-sm'
                      : 'text-slate-200/90 hover:bg-white/10 hover:text-white font-medium'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })
          ) : (
            <>
              <button
                onClick={() => {
                  setViewMode('member');
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs transition-colors cursor-pointer ${
                  viewMode === 'member' ? 'bg-gold-400 text-navy-950 font-semibold' : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                <LayoutDashboard className="w-4 h-4" /> Dashboard
              </button>
              {(isAdmin || isSecurity) && (
                <button
                  onClick={() => {
                    setViewMode('security');
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs transition-colors cursor-pointer ${
                    viewMode === 'security' ? 'bg-gold-400 text-navy-950 font-semibold' : 'text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <QrCode className="w-4 h-4" /> Security Portal
                </button>
              )}
              <button
                onClick={onOpenStartupApply}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium text-slate-200 hover:bg-white/10 cursor-pointer"
              >
                <Rocket className="w-4 h-4" /> Startup Application
              </button>
              <button
                onClick={onBackHome}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium text-slate-200 hover:bg-white/10 cursor-pointer"
              >
                <Home className="w-4 h-4" /> Public Website
              </button>
            </>
          )}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3">
          <div className="bg-navy-950/60 border border-white/10 rounded-xl p-3 text-center">
            <p className="text-[11px] font-semibold text-gold-400">Innovate · Incubate · Grow</p>
            <p className="text-[10px] text-slate-400 mt-0.5">Agni College of Technology</p>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">{user.fullName}</p>
              <p className="text-[11px] text-slate-400 truncate">
                {ROLE_LABELS[user.roles[0]] || user.roles[0]}
              </p>
            </div>
            <button
              onClick={onSignOut}
              aria-label="Logout"
              className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-300 bg-white/10 hover:text-red-300 rounded-md shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-surface border-b border-hairline px-5 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 -ml-2 text-navy-900 rounded-lg hover:bg-surface-muted"
            >
              <Menu className="w-5 h-5" />
            </button>
            <p className="text-sm font-medium text-ink-secondary truncate">
              Agni Incubation Foundation /{' '}
              <span className="text-navy-900 font-semibold capitalize">
                {viewMode === 'admin'
                  ? adminSection.replace('_', ' ')
                  : viewMode === 'security'
                    ? 'Security Portal'
                    : 'My Dashboard'}
              </span>
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={onBackHome}
              className="text-xs font-semibold text-royal-600 hover:text-navy-900 whitespace-nowrap"
            >
              Public Site
            </button>
            <div className="w-8 h-8 rounded-full bg-navy-900 text-gold-400 flex items-center justify-center text-xs font-bold">
              {user.fullName.charAt(0).toUpperCase()}
            </div>
          </div>
        </header>

        <main className="flex-1 p-5 sm:p-8 max-w-[1440px] w-full mx-auto">
          {viewMode === 'admin' && isAdmin ? (
            <AdminSections section={adminSection} currentUser={user} />
          ) : viewMode === 'evaluator' && (isAdmin || isEvaluator) ? (
            <EvaluatorDashboard user={user} />
          ) : viewMode === 'security' && (isAdmin || isSecurity) ? (
            <QrScannerPanel isAdmin={isAdmin} />
          ) : (
            <UserDashboard
              user={user}
              onProfileUpdated={onProfileUpdated}
              onOpenStartupApply={onOpenStartupApply}
              onOpenScanner={isAdmin || isSecurity ? () => setViewMode('security') : undefined}
            />
          )}
        </main>
      </div>
    </div>
  );
}
