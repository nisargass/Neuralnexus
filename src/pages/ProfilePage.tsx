import React, { useState } from 'react';
import { Bell, CheckCircle2, LogOut, ShieldCheck, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function ProfilePage() {
  const {
    user,
    isAdmin,
    updateProfile,
    logout,
    browserNotifPermission,
    requestBrowserNotificationPermission,
  } = useAuth();

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [locality, setLocality] = useState(user?.locality || '');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!user) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    setError(null);
    try {
      await updateProfile({
        name: name.trim(),
        phone: phone.trim(),
        locality: locality.trim(),
      });
      setSavedMsg('Profile settings saved to database.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0D2818]">
          {isAdmin ? 'Authority Profile & Settings' : 'Citizen Profile & Settings'}
        </h1>
        <p className="text-xs text-[#4B5E52] mt-1">
          Manage your account details, locality assignment, and notification preferences.
        </p>
      </div>

      {/* Role & Identity Summary */}
      <div className="bg-white rounded-xl border border-[#DCE4DD] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center ${
              isAdmin ? 'bg-[#0D2818] text-white' : 'bg-[#EAF5EE] text-[#156C3B]'
            }`}
          >
            {isAdmin ? <ShieldCheck className="w-5 h-5" /> : <UserIcon className="w-5 h-5" />}
          </div>
          <div>
            <p className="font-display text-base font-bold text-[#0D2818]">{user.name}</p>
            <p className="text-xs text-[#4B5E52]">{user.email}</p>
            <p className="text-[11px] font-mono-tabular text-[#156C3B] font-semibold mt-0.5 uppercase">
              Role: {isAdmin ? 'Municipal Authority' : 'Verified Citizen'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2 text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2] cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>

      {/* Editable Contact & Locality Form */}
      <form
        onSubmit={handleSave}
        className="bg-white rounded-xl border border-[#DCE4DD] p-6 space-y-4"
      >
        <h2 className="font-display text-base font-bold text-[#0D2818]">Account Information</h2>

        {savedMsg && (
          <div className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-3.5 py-2.5 text-xs text-[#166534] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{savedMsg}</span>
          </div>
        )}
        {error && (
          <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-[#2F4136] mb-1">Full Name</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-[#CBD6CD] px-3 py-2 text-sm text-[#111C15]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#2F4136] mb-1">Phone Number</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full rounded-lg border border-[#CBD6CD] px-3 py-2 text-sm text-[#111C15]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#2F4136] mb-1">
              {isAdmin ? 'Department / Zone' : 'Ward / Locality'}
            </label>
            <input
              type="text"
              value={locality}
              onChange={(e) => setLocality(e.target.value)}
              className="w-full rounded-lg border border-[#CBD6CD] px-3 py-2 text-sm text-[#111C15]"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-[#156C3B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#10572F] disabled:opacity-60 cursor-pointer"
        >
          {saving ? 'Saving...' : 'Save Profile Changes'}
        </button>
      </form>

      {/* Browser Notification Preference */}
      <div className="bg-white rounded-xl border border-[#DCE4DD] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Bell className="w-4 h-4 text-[#156C3B] mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-[#0D2818]">Browser Desktop Notifications</p>
            <p className="text-xs text-[#4B5E52] mt-0.5">
              Current status:{' '}
              <strong className="uppercase font-mono-tabular">{browserNotifPermission}</strong>
            </p>
          </div>
        </div>
        {browserNotifPermission === 'default' && (
          <button
            type="button"
            onClick={requestBrowserNotificationPermission}
            className="rounded-lg border border-[#CBD6CD] bg-[#F8FAF8] px-3.5 py-2 text-xs font-semibold text-[#0D2818] hover:border-[#0D2818] cursor-pointer"
          >
            Enable Browser Alerts
          </button>
        )}
      </div>
    </div>
  );
}
