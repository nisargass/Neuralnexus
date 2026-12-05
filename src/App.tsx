import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertOctagon,
  BarChart3,
  Bell,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  HandHeart,
  LayoutDashboard,
  LifeBuoy,
  ListChecks,
  LogOut,
  Map as MapIcon,
  Megaphone,
  Menu,
  PlusCircle,
  Radio,
  Settings,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import {
  RequestReliefModal,
  ViewLocationModal,
  VolunteerModal,
} from './components/ActionModals';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AdminDashboardPage, AuthoritySection } from './pages/AdminDashboardPage';
import { AdminIncidentDetailPage } from './pages/AdminIncidentDetailPage';
import { CitizenMyReportsPage } from './pages/CitizenMyReportsPage';
import { CitizenNotificationsPage } from './pages/CitizenNotificationsPage';
import { CitizenReliefPage } from './pages/CitizenReliefPage';
import { CitizenVolunteersPage } from './pages/CitizenVolunteersPage';
import { HomeDashboard } from './pages/HomeDashboard';
import { IncidentDetailPage } from './pages/IncidentDetailPage';
import { LiveAlertsPage } from './pages/LiveAlertsPage';
import { LoginPage } from './pages/LoginPage';
import { ProfilePage } from './pages/ProfilePage';
import { ReportIssuePage } from './pages/ReportIssuePage';
import { api } from './services/api';
import { DashboardStatsResponse, Incident } from './types';

type CitizenSection =
  | 'overview'
  | 'report'
  | 'alerts'
  | 'my_reports'
  | 'volunteers'
  | 'relief'
  | 'notifications'
  | 'profile';

const CITIZEN_NAV: Array<{
  key: CitizenSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'report', label: 'Report an Issue', icon: PlusCircle },
  { key: 'alerts', label: 'City-wide Live Alerts', icon: Radio },
  { key: 'my_reports', label: 'My Reports & Tracking', icon: FileText },
  { key: 'volunteers', label: 'Volunteer Activities', icon: HandHeart },
  { key: 'relief', label: 'Relief Requests', icon: LifeBuoy },
  { key: 'notifications', label: 'Notifications', icon: Bell },
  { key: 'profile', label: 'Profile', icon: UserIcon },
];

const AUTHORITY_NAV: Array<{
  key: AuthoritySection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: 'overview', label: 'Overview / Analytics', icon: BarChart3 },
  { key: 'gis_map', label: 'City Incident Map', icon: MapIcon },
  { key: 'all_incidents', label: 'All Environmental Incidents', icon: ListChecks },
  { key: 'pending_verification', label: 'Pending Verification', icon: ClipboardCheck },
  { key: 'critical_high', label: 'Critical & High Priority', icon: AlertOctagon },
  { key: 'offices', label: 'Office Management', icon: Building2 },
  { key: 'volunteers', label: 'Volunteer Management', icon: HandHeart },
  { key: 'relief', label: 'Relief Request Management', icon: LifeBuoy },
  { key: 'notifications', label: 'Notifications', icon: Bell },
  { key: 'broadcast', label: 'Emergency Broadcast', icon: Megaphone },
  { key: 'resolved', label: 'Resolved Incidents', icon: CheckCircle2 },
  { key: 'profile', label: 'Profile / Settings', icon: Settings },
];

function EcoTrackProtectedApp() {
  const { user, isAdmin, unreadCount, logout, refreshNotifications } = useAuth();

  // Separate role-locked navigation states
  const [citizenSection, setCitizenSection] = useState<CitizenSection>('overview');
  const [authoritySection, setAuthoritySection] = useState<AuthoritySection>('overview');
  const [activeIncidentId, setActiveIncidentId] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Citizen live-alert action modals
  const [locationIncident, setLocationIncident] = useState<Incident | null>(null);
  const [reliefIncident, setReliefIncident] = useState<Incident | null>(null);
  const [volunteerIncident, setVolunteerIncident] = useState<Incident | null>(null);

  // Authenticated live backend data (NEVER fetched before login)
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [statsData, setStatsData] = useState<DashboardStatsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fetchAuthenticatedData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [incRes, statsRes] = await Promise.all([
        api.listIncidents(user.role === 'admin' ? { sortBy: 'newest' } : undefined),
        api.getDashboardStats(),
      ]);
      setIncidents(incRes.incidents);
      setStatsData(statsRes);
      setLoadError(null);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Unable to load environmental data from server.'
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  // Reset portal state cleanly on role login / logout
  useEffect(() => {
    if (!user) {
      setIncidents([]);
      setStatsData(null);
      setActiveIncidentId(null);
      setCitizenSection('overview');
      setAuthoritySection('overview');
      setMobileNavOpen(false);
      return;
    }
    setActiveIncidentId(null);
    if (user.role === 'admin') {
      setAuthoritySection('overview');
    } else {
      setCitizenSection('overview');
    }
    fetchAuthenticatedData();
  }, [user, fetchAuthenticatedData]);

  // STRICT PRIVATE LOGIN GATE: Render ONLY LoginPage when unauthenticated
  if (!user) {
    return <LoginPage />;
  }

  const refreshAll = async () => {
    await Promise.all([fetchAuthenticatedData(), refreshNotifications()]);
  };

  // =========================================================================
  // ROLE 1: AUTHORITY PORTAL (11 Navigation Sections + Admin Incident Details)
  // =========================================================================
  if (isAdmin) {
    const goAuthority = (sec: AuthoritySection) => {
      setActiveIncidentId(null);
      setAuthoritySection(sec);
      setMobileNavOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const openAdminIncident = (id: string) => {
      setActiveIncidentId(id);
      setMobileNavOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    return (
      <div className="min-h-screen bg-[#F4F7F4] text-[#111C15] flex">
        {/* Desktop Authority Sidebar */}
        <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#0D2818] text-white border-r border-[#1F452E] z-30">
          <div className="px-5 py-5 border-b border-[#1F452E]">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#156C3B] flex items-center justify-center font-display font-bold text-sm">
                ET
              </div>
              <div>
                <span className="font-display font-bold text-base block leading-none">
                  EcoTrack AI
                </span>
                <span className="text-[10px] text-[#9CC4AA] uppercase tracking-wider">
                  Authority Portal
                </span>
              </div>
            </div>
          </div>

          <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Authority navigation">
            {AUTHORITY_NAV.map((item) => {
              const Icon = item.icon;
              const active = !activeIncidentId && authoritySection === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => goAuthority(item.key)}
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#156C3B] text-white'
                      : 'text-[#C6DFCF] hover:bg-[#163C26] hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.key === 'notifications' && unreadCount > 0 && (
                    <span className="font-mono-tabular text-[10px] font-bold bg-[#DC2626] text-white px-1.5 py-0.5 rounded-full">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="p-4 border-t border-[#1F452E] space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#163C26] flex items-center justify-center text-[#4ADE80] shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">{user.name}</p>
                <p className="text-[11px] text-[#9CC4AA] truncate">{user.locality || 'Authority Desk'}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#2C5A3F] py-2 text-xs font-semibold text-[#D9ECE0] hover:bg-[#163C26] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </aside>

        {/* Mobile Authority Top Bar + Drawer */}
        <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
          <header className="sticky top-0 z-20 bg-white border-b border-[#DCE4DD] px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen((v) => !v)}
                className="lg:hidden p-1.5 rounded-lg text-[#0D2818] hover:bg-[#EEF3EF]"
                aria-label="Toggle authority menu"
              >
                {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
              <span className="font-display font-bold text-sm text-[#0D2818] truncate">
                {activeIncidentId
                  ? 'Authority Incident Full Details'
                  : AUTHORITY_NAV.find((n) => n.key === authoritySection)?.label}
              </span>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => goAuthority('gis_map')}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[#CBD6CD] px-3 py-1.5 text-xs font-semibold text-[#0D2818] hover:border-[#0D2818] cursor-pointer"
              >
                <MapIcon className="w-3.5 h-3.5 text-[#156C3B]" />
                GIS Map
              </button>
              <button
                type="button"
                onClick={() => goAuthority('notifications')}
                className="relative p-2 rounded-lg text-[#2F4136] hover:bg-[#EEF3EF] cursor-pointer"
                aria-label="Authority notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-mono-tabular font-bold flex items-center justify-center">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>
            </div>
          </header>

          {mobileNavOpen && (
            <div className="lg:hidden bg-[#0D2818] text-white px-4 py-3 space-y-1 border-b border-[#1F452E]">
              {AUTHORITY_NAV.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => goAuthority(item.key)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold ${
                      authoritySection === item.key && !activeIncidentId
                        ? 'bg-[#156C3B] text-white'
                        : 'text-[#C6DFCF]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </span>
                    {item.key === 'notifications' && unreadCount > 0 && (
                      <span className="font-mono-tabular text-[10px] bg-[#DC2626] px-1.5 py-0.5 rounded-full">
                        {unreadCount}
                      </span>
                    )}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={logout}
                className="w-full mt-2 flex items-center justify-center gap-1.5 rounded-lg border border-[#2C5A3F] py-2 text-xs font-semibold text-white"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          )}

          <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1440px] w-full mx-auto">
            {loadError && (
              <div className="mb-5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B] flex items-center justify-between gap-3">
                <span>{loadError}</span>
                <button
                  type="button"
                  onClick={fetchAuthenticatedData}
                  className="font-semibold underline cursor-pointer"
                >
                  Retry
                </button>
              </div>
            )}

            {activeIncidentId ? (
              <AdminIncidentDetailPage
                incidentId={activeIncidentId}
                onBack={() => setActiveIncidentId(null)}
                onMutated={refreshAll}
              />
            ) : (
              <AdminDashboardPage
                section={authoritySection}
                statsData={statsData}
                incidents={incidents}
                loading={loading}
                onNavigateSection={goAuthority}
                onRefreshGlobal={refreshAll}
                onOpenIncident={openAdminIncident}
              />
            )}
          </main>
        </div>
      </div>
    );
  }

  // =========================================================================
  // ROLE 2: CITIZEN PORTAL (8 Navigation Sections + Live Incident Details)
  // =========================================================================
  const goCitizen = (sec: CitizenSection) => {
    setActiveIncidentId(null);
    setCitizenSection(sec);
    setMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openCitizenIncident = (id: string) => {
    setActiveIncidentId(id);
    setMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#F4F7F4] text-[#111C15] flex">
      {/* Desktop Citizen Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-[#DCE4DD] z-30">
        <div className="px-5 py-5 border-b border-[#E7EDE8]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#156C3B] text-white flex items-center justify-center font-display font-bold text-sm">
              ET
            </div>
            <div>
              <span className="font-display font-bold text-base text-[#0D2818] block leading-none">
                EcoTrack AI
              </span>
              <span className="text-[10px] text-[#5E7266] uppercase tracking-wider">
                Citizen Portal
              </span>
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Citizen navigation">
          {CITIZEN_NAV.map((item) => {
            const Icon = item.icon;
            const active = !activeIncidentId && citizenSection === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => goCitizen(item.key)}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#EAF5EE] text-[#0D2818]'
                    : 'text-[#4B5E52] hover:bg-[#F4F7F4] hover:text-[#0D2818]'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#156C3B]' : ''}`} />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.key === 'notifications' && unreadCount > 0 && (
                  <span className="font-mono-tabular text-[10px] font-bold bg-[#DC2626] text-white px-1.5 py-0.5 rounded-full">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E7EDE8] space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#EAF5EE] text-[#156C3B] flex items-center justify-center shrink-0">
              <UserIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#0D2818] truncate">{user.name}</p>
              <p className="text-[11px] text-[#5E7266] truncate">{user.locality || 'Citizen'}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#CBD6CD] py-2 text-xs font-semibold text-[#2F4136] hover:border-[#0D2818] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Citizen Content Column */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-white border-b border-[#DCE4DD] px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              className="lg:hidden p-1.5 rounded-lg text-[#0D2818] hover:bg-[#EEF3EF]"
              aria-label="Toggle citizen menu"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <span className="font-display font-bold text-sm text-[#0D2818] truncate">
              {activeIncidentId
                ? 'Incident Details & Live Progress'
                : CITIZEN_NAV.find((n) => n.key === citizenSection)?.label}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => goCitizen('report')}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-[#156C3B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#10572F] cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              Report Issue
            </button>
            <button
              type="button"
              onClick={() => goCitizen('notifications')}
              className="relative p-2 rounded-lg text-[#2F4136] hover:bg-[#EEF3EF] cursor-pointer"
              aria-label="Citizen notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-mono-tabular font-bold flex items-center justify-center">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>
          </div>
        </header>

        {mobileNavOpen && (
          <div className="lg:hidden bg-white border-b border-[#DCE4DD] px-4 py-3 space-y-1">
            {CITIZEN_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => goCitizen(item.key)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold ${
                    citizenSection === item.key && !activeIncidentId
                      ? 'bg-[#EAF5EE] text-[#156C3B]'
                      : 'text-[#2F4136]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </span>
                  {item.key === 'notifications' && unreadCount > 0 && (
                    <span className="font-mono-tabular text-[10px] bg-[#DC2626] text-white px-1.5 py-0.5 rounded-full">
                      {unreadCount}
                    </span>
                  )}
                </button>
              );
            })}
            <button
              type="button"
              onClick={logout}
              className="w-full mt-2 flex items-center justify-center gap-1.5 rounded-lg border border-[#CBD6CD] py-2 text-xs font-semibold text-[#2F4136]"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {loadError && (
            <div className="mb-5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B] flex items-center justify-between gap-3">
              <span>{loadError}</span>
              <button
                type="button"
                onClick={fetchAuthenticatedData}
                className="font-semibold underline cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {activeIncidentId ? (
            <IncidentDetailPage
              incidentId={activeIncidentId}
              onBack={() => setActiveIncidentId(null)}
              onRequireAuth={() => {}}
              onViewLocation={setLocationIncident}
              onRequestRelief={setReliefIncident}
              onVolunteer={setVolunteerIncident}
            />
          ) : (
            <>
              {citizenSection === 'overview' && (
                <HomeDashboard
                  statsData={statsData}
                  incidents={incidents}
                  loading={loading}
                  onNavigate={(target) => goCitizen(target)}
                  onOpenIncident={openCitizenIncident}
                  onViewLocation={setLocationIncident}
                  onRequestRelief={setReliefIncident}
                  onVolunteer={setVolunteerIncident}
                />
              )}

              {citizenSection === 'report' && (
                <ReportIssuePage
                  onRequireAuth={() => {}}
                  onReportCreated={refreshAll}
                  onOpenIncident={openCitizenIncident}
                  onRequestRelief={setReliefIncident}
                  onVolunteer={setVolunteerIncident}
                />
              )}

              {citizenSection === 'alerts' && (
                <LiveAlertsPage
                  incidents={incidents}
                  loading={loading}
                  onRefresh={refreshAll}
                  onOpenIncident={openCitizenIncident}
                  onViewLocation={setLocationIncident}
                  onRequestRelief={setReliefIncident}
                  onVolunteer={setVolunteerIncident}
                />
              )}

              {citizenSection === 'my_reports' && (
                <CitizenMyReportsPage
                  onOpenIncident={openCitizenIncident}
                  onReportNew={() => goCitizen('report')}
                />
              )}

              {citizenSection === 'volunteers' && (
                <CitizenVolunteersPage
                  incidents={incidents}
                  onOpenIncident={openCitizenIncident}
                  onVolunteer={setVolunteerIncident}
                />
              )}

              {citizenSection === 'relief' && (
                <CitizenReliefPage
                  incidents={incidents}
                  onOpenIncident={openCitizenIncident}
                  onRequestRelief={setReliefIncident}
                />
              )}

              {citizenSection === 'notifications' && (
                <CitizenNotificationsPage onOpenIncident={openCitizenIncident} />
              )}

              {citizenSection === 'profile' && <ProfilePage />}
            </>
          )}
        </main>
      </div>

      {/* Citizen Action Modals (Request Relief, View Location, Volunteer) */}
      <ViewLocationModal
        incident={locationIncident}
        onClose={() => setLocationIncident(null)}
      />

      <RequestReliefModal
        incident={reliefIncident}
        onClose={() => setReliefIncident(null)}
        onRequireAuth={() => {}}
        onSuccess={refreshAll}
      />

      <VolunteerModal
        incident={volunteerIncident}
        onClose={() => setVolunteerIncident(null)}
        onRequireAuth={() => {}}
        onSuccess={refreshAll}
      />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <EcoTrackProtectedApp />
    </AuthProvider>
  );
}
