import React, { useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface AuthModalProps {
  open: boolean;
  initialMode?: 'login' | 'register' | 'admin-setup';
  onClose: () => void;
  onSuccess?: () => void;
}

export function AuthModal({
  open,
  initialMode = 'login',
  onClose,
  onSuccess,
}: AuthModalProps) {
  const { login, register, hasAdminAccount, passcodeConfigured } = useAuth();
  const [mode, setMode] = useState<'login' | 'register' | 'admin-setup'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [locality, setLocality] = useState('');
  const [adminPasscode, setAdminPasscode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register({
          name,
          email,
          password,
          phone,
          locality,
          role: mode === 'admin-setup' ? 'admin' : 'citizen',
          adminPasscode: mode === 'admin-setup' ? adminPasscode : undefined,
        });
      }
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D2818]/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-[#DCE4DD] bg-white shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#DCE4DD]">
          <h2 id="auth-modal-title" className="text-lg font-semibold text-[#111C15]">
            {mode === 'login'
              ? 'Sign in to EcoTrack AI'
              : mode === 'admin-setup'
              ? hasAdminAccount
                ? 'Authority Account Registration'
                : 'First-Run Authority Setup'
              : 'Create Citizen Account'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#4B5E52] hover:text-[#111C15] rounded-md transition-colors"
            aria-label="Close sign in dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 pt-4">
          <div className="flex items-center gap-1 p-1 bg-[#EEF3EE] rounded-lg">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-white text-[#111C15] shadow-xs'
                  : 'text-[#4B5E52] hover:text-[#111C15]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-white text-[#111C15] shadow-xs'
                  : 'text-[#4B5E52] hover:text-[#111C15]'
              }`}
            >
              Citizen Sign Up
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('admin-setup');
                setError(null);
              }}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'admin-setup'
                  ? 'bg-white text-[#111C15] shadow-xs'
                  : 'text-[#4B5E52] hover:text-[#111C15]'
              }`}
            >
              Authority
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {mode === 'admin-setup' && !hasAdminAccount && (
            <div className="rounded-lg border border-[#BCE0C9] bg-[#F0F9F3] p-3.5 text-xs text-[#114226] leading-relaxed flex gap-2.5">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#156C3B]" />
              <span>
                No authority account exists yet. Create the primary Authority/Admin account below
                with your own credentials to unlock the incident control center.
              </span>
            </div>
          )}

          {mode === 'admin-setup' && hasAdminAccount && (
            <div className="rounded-lg border border-[#DCE4DD] bg-[#F6F8F6] p-3.5 text-xs text-[#4B5E52] leading-relaxed">
              An Authority/Admin account is already registered. Sign in with your existing authority
              credentials
              {passcodeConfigured
                ? ', or enter the configured authority passcode to register another officer.'
                : ', or configure ADMIN_BOOTSTRAP_PASSCODE on the server to onboard additional officers.'}
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]">
              {error}
            </div>
          )}

          {mode !== 'login' && (
            <div>
              <label className="block text-xs font-medium text-[#2F4136] mb-1">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Priya Nair"
                className="w-full rounded-lg border border-[#CBD6CD] px-3 py-2 text-sm text-[#111C15] focus:border-[#156C3B] focus:outline-none focus:ring-2 focus:ring-[#156C3B]/20"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#2F4136] mb-1">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full rounded-lg border border-[#CBD6CD] px-3 py-2 text-sm text-[#111C15] focus:border-[#156C3B] focus:outline-none focus:ring-2 focus:ring-[#156C3B]/20"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2F4136] mb-1">Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full rounded-lg border border-[#CBD6CD] px-3 py-2 text-sm text-[#111C15] focus:border-[#156C3B] focus:outline-none focus:ring-2 focus:ring-[#156C3B]/20"
            />
          </div>

          {mode !== 'login' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#2F4136] mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-lg border border-[#CBD6CD] px-3 py-2 text-sm text-[#111C15] focus:border-[#156C3B] focus:outline-none focus:ring-2 focus:ring-[#156C3B]/20"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#2F4136] mb-1">
                  Locality / Ward
                </label>
                <input
                  type="text"
                  value={locality}
                  onChange={(e) => setLocality(e.target.value)}
                  placeholder="Indiranagar"
                  className="w-full rounded-lg border border-[#CBD6CD] px-3 py-2 text-sm text-[#111C15] focus:border-[#156C3B] focus:outline-none focus:ring-2 focus:ring-[#156C3B]/20"
                />
              </div>
            </div>
          )}

          {mode === 'admin-setup' && hasAdminAccount && (
            <div>
              <label className="block text-xs font-medium text-[#2F4136] mb-1">
                Authority Passcode
              </label>
              <input
                type="password"
                required
                value={adminPasscode}
                onChange={(e) => setAdminPasscode(e.target.value)}
                placeholder="Enter authority onboarding passcode"
                className="w-full rounded-lg border border-[#CBD6CD] px-3 py-2 text-sm text-[#111C15] focus:border-[#156C3B] focus:outline-none focus:ring-2 focus:ring-[#156C3B]/20"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-[#156C3B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#10572F] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {submitting
              ? 'Processing...'
              : mode === 'login'
              ? 'Sign In'
              : mode === 'admin-setup'
              ? hasAdminAccount
                ? 'Register Authority Officer'
                : 'Claim Authority Admin Account'
              : 'Create Citizen Account'}
          </button>
        </form>
      </div>
    </div>
  );
}
