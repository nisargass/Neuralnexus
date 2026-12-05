import React, { useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

type LoginPortalTab = 'citizen' | 'authority';
type CitizenMode = 'login' | 'register';
type AuthorityMode = 'login' | 'setup';

export function LoginPage() {
  const { login, register, demoLogin, hasAdminAccount, passcodeConfigured, demoLoginEnabled } =
    useAuth();

  const [portalTab, setPortalTab] = useState<LoginPortalTab>('citizen');
  const [citizenMode, setCitizenMode] = useState<CitizenMode>('login');
  const [authorityMode, setAuthorityMode] = useState<AuthorityMode>('login');
  const [showDemoView, setShowDemoView] = useState(false);

  // Shared form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [phone, setPhone] = useState('');
  const [locality, setLocality] = useState('');
  const [adminPasscode, setAdminPasscode] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState<'citizen' | 'admin' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const resetMessages = () => {
    setError(null);
  };

  const handlePortalSwitch = (tab: LoginPortalTab) => {
    setPortalTab(tab);
    setShowDemoView(false);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (portalTab === 'citizen') {
        if (citizenMode === 'login') {
          await login(email.trim(), password, 'citizen');
        } else {
          await register({
            name: name.trim(),
            email: email.trim(),
            password,
            phone: phone.trim(),
            locality: locality.trim(),
            role: 'citizen',
          });
        }
      } else {
        if (authorityMode === 'login') {
          await login(email.trim(), password, 'admin');
        } else {
          await register({
            name: name.trim(),
            email: email.trim(),
            password,
            phone: phone.trim(),
            locality: locality.trim(),
            role: 'admin',
            adminPasscode: adminPasscode.trim() || undefined,
          });
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (role: 'citizen' | 'admin') => {
    setError(null);
    setDemoLoading(role);
    try {
      await demoLogin(role);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start demo session.');
    } finally {
      setDemoLoading(null);
    }
  };

  const canRegisterAuthority = !hasAdminAccount || passcodeConfigured;

  return (
    <div className="min-h-screen bg-[#F4F7F4] text-[#111C15] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Brand & Environmental Mandate Panel */}
      <aside className="lg:col-span-5 bg-[#0D2818] text-white px-8 py-10 sm:px-12 lg:py-14 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#156C3B] border border-[#2D8B55] flex items-center justify-center font-display font-bold text-base">
              ET
            </div>
            <div>
              <span className="font-display text-xl font-bold tracking-tight block leading-none">
                EcoTrack AI
              </span>
              <span className="text-[11px] text-[#9CC4AA] tracking-wide uppercase">
                Environmental Incident Intelligence
              </span>
            </div>
          </div>

          <h1 className="mt-12 font-display text-3xl sm:text-4xl font-bold leading-tight tracking-tight text-white">
            Private environmental reporting, GIS mapping, and municipal response.
          </h1>
          <p className="mt-4 text-sm text-[#B8D4C2] leading-relaxed max-w-md">
            EcoTrack AI is a role-protected platform for verified citizens and municipal
            environmental authorities to detect, map, and resolve ecological hazards with AI
            verification and full audit trails.
          </p>

          <div className="mt-10 space-y-4 border-t border-[#1F452E] pt-8">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-4 h-4 text-[#4ADE80] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-white">Citizen Environmental Portal</p>
                <p className="text-xs text-[#9CC4AA] mt-0.5">
                  Report pollution with GPS &amp; photos, track live city-wide alerts, join cleanup
                  drives, and request community relief.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-4 h-4 text-[#4ADE80] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-white">Authority GIS &amp; Command Desk</p>
                <p className="text-xs text-[#9CC4AA] mt-0.5">
                  Interactive GIS severity map, incident verification, volunteer &amp; relief
                  dispatch, before-and-after proof, and emergency broadcasts.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Lock className="w-4 h-4 text-[#4ADE80] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-white">Strict Role-Based Access</p>
                <p className="text-xs text-[#9CC4AA] mt-0.5">
                  All environmental maps, citizen reports, and operational tools require verified
                  sign-in before access.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-[#1F452E] text-xs text-[#8BB49A] flex flex-wrap items-center justify-between gap-2">
          <span>Strictly Environmental Focus · 8 Ecological Categories</span>
          <span className="font-mono-tabular">JWT + RBAC Protected</span>
        </div>
      </aside>

      {/* Right Authentication Workspace */}
      <main className="lg:col-span-7 flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-lg">
          <div className="bg-white rounded-2xl border border-[#DCE4DD] shadow-sm overflow-hidden">
            {/* Top Mode Switcher: Standard Two-Role Auth vs Demo Access Page */}
            <div className="px-6 pt-6 pb-4 border-b border-[#E7EDE8] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-[#0D2818]">
                  {showDemoView ? 'Demo Preview Access' : 'Sign In to EcoTrack AI'}
                </h2>
                <p className="text-xs text-[#5E7266] mt-0.5">
                  {showDemoView
                    ? 'Test both role-protected portals immediately with live database records.'
                    : 'Choose your access portal below. Only authorized users may enter.'}
                </p>
              </div>
              {demoLoginEnabled && (
                <button
                  type="button"
                  onClick={() => {
                    setShowDemoView((v) => !v);
                    resetMessages();
                  }}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    showDemoView
                      ? 'border-[#156C3B] bg-[#F0F9F3] text-[#156C3B]'
                      : 'border-[#CBD6CD] text-[#2F4136] hover:border-[#156C3B] hover:text-[#156C3B]'
                  }`}
                >
                  {showDemoView ? 'Back to Standard Login' : 'Demo Login Page'}
                </button>
              )}
            </div>

            {showDemoView && demoLoginEnabled ? (
              /* Dedicated Demo Login View for Citizen & Authority */
              <div className="p-6 space-y-5">
                <div className="rounded-xl border border-[#DCE4DD] bg-[#F8FAF8] p-4 text-xs text-[#2F4136] leading-relaxed">
                  Use one-click demo sessions below to inspect the live Citizen Portal and the
                  Authority Control Center (including the GIS Map, real-time notifications, and
                  emergency broadcasts). Every action writes directly to the backend database.
                </div>

                {error && (
                  <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]">
                    {error}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Citizen Demo Card */}
                  <div className="rounded-xl border border-[#DCE4DD] p-5 flex flex-col justify-between bg-white hover:border-[#156C3B] transition-colors">
                    <div>
                      <div className="w-10 h-10 rounded-lg bg-[#EAF5EE] text-[#156C3B] flex items-center justify-center mb-3">
                        <Users className="w-5 h-5" />
                      </div>
                      <h3 className="font-display text-base font-bold text-[#0D2818]">
                        Citizen Portal Demo
                      </h3>
                      <p className="text-xs text-[#4B5E52] mt-1.5 leading-relaxed">
                        Report environmental issues with AI classification &amp; duplicate
                        detection, view all city-wide alerts, volunteer, request relief, and track
                        notifications.
                      </p>
                      <p className="mt-3 text-[11px] font-mono-tabular text-[#5E7266]">
                        Role: citizen · Indiranagar Ward
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={demoLoading !== null}
                      onClick={() => handleDemoLogin('citizen')}
                      className="mt-5 w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#156C3B] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#10572F] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {demoLoading === 'citizen'
                        ? 'Signing in as Citizen...'
                        : 'Enter Citizen Demo'}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Authority Demo Card */}
                  <div className="rounded-xl border border-[#DCE4DD] p-5 flex flex-col justify-between bg-white hover:border-[#0D2818] transition-colors">
                    <div>
                      <div className="w-10 h-10 rounded-lg bg-[#0D2818] text-white flex items-center justify-center mb-3">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <h3 className="font-display text-base font-bold text-[#0D2818]">
                        Authority Portal Demo
                      </h3>
                      <p className="text-xs text-[#4B5E52] mt-1.5 leading-relaxed">
                        Open the interactive GIS Incident Map, verify reports, override severity,
                        manage volunteers &amp; relief, upload proof, and issue Emergency
                        Broadcasts.
                      </p>
                      <p className="mt-3 text-[11px] font-mono-tabular text-[#5E7266]">
                        Role: authority · Municipal Desk
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={demoLoading !== null}
                      onClick={() => handleDemoLogin('admin')}
                      className="mt-5 w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0D2818] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#163C26] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {demoLoading === 'admin'
                        ? 'Signing in as Authority...'
                        : 'Enter Authority Demo'}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              /* Standard Strictly TWO-Option Login Screen */
              <div className="p-6">
                {/* Exactly Two Role Options */}
                <div
                  className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#EEF3EF] border border-[#DCE4DD]"
                  role="tablist"
                  aria-label="Login Portal Options"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={portalTab === 'citizen'}
                    onClick={() => handlePortalSwitch('citizen')}
                    className={`flex items-center justify-center gap-2 rounded-lg py-2.5 px-3 text-xs font-semibold transition-all cursor-pointer ${
                      portalTab === 'citizen'
                        ? 'bg-white text-[#0D2818] shadow-xs border border-[#DCE4DD]'
                        : 'text-[#4B5E52] hover:text-[#0D2818]'
                    }`}
                  >
                    <UserCheck className="w-4 h-4 text-[#156C3B]" />
                    <span>Citizen Login</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={portalTab === 'authority'}
                    onClick={() => handlePortalSwitch('authority')}
                    className={`flex items-center justify-center gap-2 rounded-lg py-2.5 px-3 text-xs font-semibold transition-all cursor-pointer ${
                      portalTab === 'authority'
                        ? 'bg-[#0D2818] text-white shadow-xs'
                        : 'text-[#4B5E52] hover:text-[#0D2818]'
                    }`}
                  >
                    <Building2 className="w-4 h-4" />
                    <span>Authority Login</span>
                  </button>
                </div>

                {/* Inner Mode Toggle */}
                {portalTab === 'citizen' ? (
                  <div className="mt-5 flex items-center justify-between border-b border-[#E7EDE8] pb-3">
                    <span className="text-xs font-semibold text-[#2F4136]">
                      {citizenMode === 'login'
                        ? 'Citizen Account Sign In'
                        : 'New Citizen Registration'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setCitizenMode((m) => (m === 'login' ? 'register' : 'login'));
                        resetMessages();
                      }}
                      className="text-xs font-semibold text-[#156C3B] hover:underline cursor-pointer"
                    >
                      {citizenMode === 'login'
                        ? 'Create Citizen Account'
                        : 'Already registered? Sign In'}
                    </button>
                  </div>
                ) : (
                  <div className="mt-5 flex items-center justify-between border-b border-[#E7EDE8] pb-3">
                    <span className="text-xs font-semibold text-[#2F4136]">
                      {authorityMode === 'login'
                        ? 'Municipal Environmental Authority Sign In'
                        : !hasAdminAccount
                        ? 'Initial Authority Account Setup'
                        : 'Register Authority Account (Passcode)'}
                    </span>
                    {canRegisterAuthority && (
                      <button
                        type="button"
                        onClick={() => {
                          setAuthorityMode((m) => (m === 'login' ? 'setup' : 'login'));
                          resetMessages();
                        }}
                        className="text-xs font-semibold text-[#156C3B] hover:underline cursor-pointer"
                      >
                        {authorityMode === 'login'
                          ? !hasAdminAccount
                            ? 'First-Time Authority Setup'
                            : 'Register with Passcode'
                          : 'Back to Authority Sign In'}
                      </button>
                    )}
                  </div>
                )}

                {error && (
                  <div className="mt-4 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]">
                    {error}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
                  {((portalTab === 'citizen' && citizenMode === 'register') ||
                    (portalTab === 'authority' && authorityMode === 'setup')) && (
                    <div>
                      <label className="block text-xs font-semibold text-[#2F4136] mb-1">
                        Full Name
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder={
                          portalTab === 'authority'
                            ? 'Officer Priya Menon'
                            : 'Aarav Sharma'
                        }
                        className="w-full rounded-lg border border-[#CBD6CD] px-3 py-2 text-sm text-[#111C15] focus:border-[#156C3B] focus:outline-none"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-[#2F4136] mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={
                        portalTab === 'authority'
                          ? 'officer@municipality.gov'
                          : 'citizen@example.com'
                      }
                      className="w-full rounded-lg border border-[#CBD6CD] px-3 py-2 text-sm text-[#111C15] focus:border-[#156C3B] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#2F4136] mb-1">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimum 8 characters"
                        className="w-full rounded-lg border border-[#CBD6CD] pl-3 pr-10 py-2 text-sm text-[#111C15] focus:border-[#156C3B] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5E7266] hover:text-[#111C15] cursor-pointer"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {((portalTab === 'citizen' && citizenMode === 'register') ||
                    (portalTab === 'authority' && authorityMode === 'setup')) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#2F4136] mb-1">
                          Phone Number
                        </label>
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+91 98765 43210"
                          className="w-full rounded-lg border border-[#CBD6CD] px-3 py-2 text-sm text-[#111C15] focus:border-[#156C3B] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#2F4136] mb-1">
                          Ward / Locality
                        </label>
                        <input
                          type="text"
                          value={locality}
                          onChange={(e) => setLocality(e.target.value)}
                          placeholder={
                            portalTab === 'authority'
                              ? 'Central Environmental Desk'
                              : 'Indiranagar'
                          }
                          className="w-full rounded-lg border border-[#CBD6CD] px-3 py-2 text-sm text-[#111C15] focus:border-[#156C3B] focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {portalTab === 'authority' &&
                    authorityMode === 'setup' &&
                    hasAdminAccount &&
                    passcodeConfigured && (
                      <div>
                        <label className="block text-xs font-semibold text-[#2F4136] mb-1">
                          Authority Bootstrap Passcode
                        </label>
                        <input
                          type="password"
                          required
                          value={adminPasscode}
                          onChange={(e) => setAdminPasscode(e.target.value)}
                          placeholder="Enter configured authority passcode"
                          className="w-full rounded-lg border border-[#CBD6CD] px-3 py-2 text-sm text-[#111C15] focus:border-[#156C3B] focus:outline-none"
                        />
                      </div>
                    )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className={`w-full mt-2 rounded-lg py-2.5 px-4 text-sm font-semibold text-white transition-colors disabled:opacity-60 cursor-pointer ${
                      portalTab === 'authority'
                        ? 'bg-[#0D2818] hover:bg-[#163C26]'
                        : 'bg-[#156C3B] hover:bg-[#10572F]'
                    }`}
                  >
                    {submitting
                      ? 'Authenticating...'
                      : portalTab === 'citizen'
                      ? citizenMode === 'login'
                        ? 'Sign In to Citizen Portal'
                        : 'Create Citizen Account'
                      : authorityMode === 'login'
                      ? 'Sign In to Authority Portal'
                      : 'Create Authority Account'}
                  </button>
                </form>

                {/* Quick Demo Login Strip right below Standard Login */}
                {demoLoginEnabled && (
                  <div className="mt-6 pt-5 border-t border-[#E7EDE8]">
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5E7266]">
                        Quick Demo Preview
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowDemoView(true)}
                        className="text-[11px] font-semibold text-[#156C3B] hover:underline cursor-pointer"
                      >
                        Open Demo Details
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        disabled={demoLoading !== null}
                        onClick={() => handleDemoLogin('citizen')}
                        className="rounded-lg border border-[#CBD6CD] bg-[#F8FAF8] px-3 py-2 text-xs font-semibold text-[#111C15] hover:border-[#156C3B] hover:bg-[#F0F9F3] transition-colors disabled:opacity-60 cursor-pointer"
                      >
                        {demoLoading === 'citizen' ? 'Loading...' : 'Demo Citizen Login'}
                      </button>
                      <button
                        type="button"
                        disabled={demoLoading !== null}
                        onClick={() => handleDemoLogin('admin')}
                        className="rounded-lg border border-[#CBD6CD] bg-[#F8FAF8] px-3 py-2 text-xs font-semibold text-[#111C15] hover:border-[#0D2818] hover:bg-[#EEF3EF] transition-colors disabled:opacity-60 cursor-pointer"
                      >
                        {demoLoading === 'admin' ? 'Loading...' : 'Demo Authority Login'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <p className="mt-4 text-center text-[11px] text-[#5E7266]">
            EcoTrack AI · Protected Environmental Intelligence Platform · Citizens &amp;
            Authorities Only
          </p>
        </div>
      </main>
    </div>
  );
}
