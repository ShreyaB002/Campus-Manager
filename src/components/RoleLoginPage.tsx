import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Eye,
  EyeOff,
  Lock,
  Mail,
  QrCode,
  ScanLine,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { HERO_BG_IMAGE } from '../data/initialData';
import type { UserRole } from '../types';

interface Props {
  role: UserRole;
  onLogin: (identifier: string, password: string, expectedRole: UserRole) => void;
  onBack: () => void;
  onStartRegistration?: () => void;
}

const ROLE_META: Record<
  UserRole,
  {
    title: string;
    subtitle: string;
    description: string;
    accentText: string;
    accentBorder: string;
    iconBg: string;
    buttonBg: string;
    focusBorder: string;
    label: string;
    Icon: React.FC<{ className?: string }>;
  }
> = {
  admin: {
    title: 'Admin Login',
    subtitle: 'Organization Organizer',
    description:
      'Sign in with your administrator account to manage workshops, participants, gate assignments, and check-in reports.',
    accentText: 'text-violet-300',
    accentBorder: 'border-violet-500/40',
    iconBg: 'bg-violet-500/15 text-violet-300 border-violet-500/35',
    buttonBg: 'bg-violet-600 hover:bg-violet-500',
    focusBorder: 'focus:border-violet-500',
    label: 'Email or Username',
    Icon: ShieldCheck,
  },
  organizer: {
    title: 'Gate Login',
    subtitle: 'Entry Verification',
    description:
      'Sign in with your gate organizer account to open the camera QR scanner for your assigned workshop.',
    accentText: 'text-cyan-300',
    accentBorder: 'border-cyan-500/40',
    iconBg: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35',
    buttonBg: 'bg-cyan-600 hover:bg-cyan-500',
    focusBorder: 'focus:border-cyan-500',
    label: 'Email or Username',
    Icon: ScanLine,
  },
  student: {
    title: 'Participant Login',
    subtitle: 'Student Portal',
    description:
      'Sign in to view your registered workshops and digital QR pass, or create a new participant account.',
    accentText: 'text-blue-300',
    accentBorder: 'border-blue-500/40',
    iconBg: 'bg-blue-500/15 text-blue-300 border-blue-500/35',
    buttonBg: 'bg-blue-600 hover:bg-blue-500',
    focusBorder: 'focus:border-blue-500',
    label: 'Email or Username',
    Icon: QrCode,
  },
};

export const RoleLoginPage: React.FC<Props> = ({
  role,
  onLogin,
  onBack,
  onStartRegistration,
}) => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const meta = ROLE_META[role];
  const Icon = meta.Icon;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      onLogin(identifier, password, role);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    }
  };

  return (
    <div className="relative min-h-[calc(100vh-4rem)] flex items-center justify-center overflow-hidden px-6 py-12">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <img
          src={HERO_BG_IMAGE}
          alt=""
          className="h-full w-full object-cover opacity-15 mix-blend-screen"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#060913]/75 via-[#060913]/90 to-[#060913]" />
      </div>

      <div className="relative w-full max-w-md space-y-5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-[#0b1224]/80 px-3.5 py-2 text-xs font-medium text-slate-300 hover:border-slate-600 hover:text-white transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Login Selection
        </button>

        <div
          className={`rounded-2xl border ${meta.accentBorder} bg-[#0b1224]/95 p-7 sm:p-8 backdrop-blur-md shadow-2xl`}
        >
          <div className="flex items-center gap-3.5">
            <div
              className={`flex h-12 w-12 items-center justify-center rounded-xl border ${meta.iconBg}`}
            >
              <Icon className="h-6 w-6" />
            </div>
            <div>
              <p className={`text-[11px] font-semibold uppercase tracking-wider ${meta.accentText}`}>
                {meta.subtitle}
              </p>
              <h1 className="text-2xl font-bold text-white">{meta.title}</h1>
            </div>
          </div>

          <p className="mt-4 text-xs leading-relaxed text-slate-400">{meta.description}</p>

          {error && (
            <div className="mt-5 flex items-start gap-2 rounded-lg border border-red-500/45 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} autoComplete="off" className="mt-6 space-y-4">
            <label className="block text-xs font-medium text-slate-300">
              {meta.label}
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  required
                  autoFocus
                  type="text"
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Enter your email or username"
                  className={`w-full rounded-lg border border-slate-700 bg-slate-900/90 py-2.5 pl-9 pr-3.5 text-sm text-white ${meta.focusBorder} focus:outline-none`}
                />
              </div>
            </label>

            <label className="block text-xs font-medium text-slate-300">
              Password
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  required
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className={`w-full rounded-lg border border-slate-700 bg-slate-900/90 py-2.5 pl-9 pr-10 text-sm text-white ${meta.focusBorder} focus:outline-none`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </label>

            <button
              type="submit"
              className={`w-full rounded-lg py-3 text-sm font-semibold text-white transition-colors ${meta.buttonBg}`}
            >
              Sign In
            </button>
          </form>

          {role === 'student' && onStartRegistration && (
            <div className="mt-6 border-t border-slate-800 pt-5 text-center space-y-2.5">
              <p className="text-xs text-slate-400">New participant without an account?</p>
              <button
                type="button"
                onClick={onStartRegistration}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-blue-500/40 bg-blue-500/10 py-2.5 text-xs font-semibold text-blue-200 hover:bg-blue-500/20 transition-colors"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Create Account &amp; Register for Workshops
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
