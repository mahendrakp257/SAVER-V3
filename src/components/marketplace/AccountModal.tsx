import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  LogOut,
  Shield,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { MaterialListing, PublicUserProfile, UserRole } from '../../marketplace/types';

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: PublicUserProfile | null;
  authToken: string | null;
  savedListings: MaterialListing[];
  myListingsCount: number;
  onAuthSuccess: (user: PublicUserProfile, token: string) => void;
  onProfileUpdated: (user: PublicUserProfile, token: string) => void;
  onSignOut: () => void;
  onJumpToSaved: () => void;
  onJumpToMyListings: () => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  authToken,
  savedListings,
  myListingsCount,
  onAuthSuccess,
  onProfileUpdated,
  onSignOut,
  onJumpToSaved,
  onJumpToMyListings,
}) => {
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [siteName, setSiteName] = useState('');
  const [role, setRole] = useState<UserRole>('both');

  // Edit profile state when signed in
  const [editName, setEditName] = useState(currentUser?.name ?? '');
  const [editPhone, setEditPhone] = useState(currentUser?.phone ?? '');
  const [editSiteName, setEditSiteName] = useState(currentUser?.siteName ?? '');
  const [editRole, setEditRole] = useState<UserRole>(
    currentUser && currentUser.role !== 'admin' ? currentUser.role : 'both'
  );

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    setEditName(currentUser?.name ?? '');
    setEditPhone(currentUser?.phone ?? '');
    setEditSiteName(currentUser?.siteName ?? '');
    setEditRole(currentUser && currentUser.role !== 'admin' ? currentUser.role : 'both');
  }, [currentUser]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleDemoLogin = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/auth/demo-session', { method: 'POST' });
      const data = (await res.json()) as {
        user?: PublicUserProfile;
        token?: string;
        error?: string;
      };
      if (!res.ok || !data.user || !data.token) {
        throw new Error(data.error || 'Could not start demo session.');
      }
      onAuthSuccess(data.user, data.token);
      setStatusMsg(`Signed in as ${data.user.name}.`);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as {
        user?: PublicUserProfile;
        token?: string;
        error?: string;
      };
      if (!res.ok || !data.user || !data.token) {
        throw new Error(data.error || 'Sign in failed.');
      }
      onAuthSuccess(data.user, data.token);
      setPassword('');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email,
          password,
          phone,
          siteName,
          role,
        }),
      });
      const data = (await res.json()) as {
        user?: PublicUserProfile;
        token?: string;
        error?: string;
      };
      if (!res.ok || !data.user || !data.token) {
        throw new Error(data.error || 'Registration failed.');
      }
      onAuthSuccess(data.user, data.token);
      setPassword('');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setLoading(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          name: editName,
          phone: editPhone,
          siteName: editSiteName,
          role: editRole,
        }),
      });
      const data = (await res.json()) as {
        user?: PublicUserProfile;
        token?: string;
        error?: string;
      };
      if (!res.ok || !data.user || !data.token) {
        throw new Error(data.error || 'Could not update profile.');
      }
      onProfileUpdated(data.user, data.token);
      setStatusMsg('Profile & active marketplace role saved.');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Profile update failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-xs"
    >
      <div className="my-auto w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <p className="text-xs font-semibold text-[#15803d]">
              SAVER Account &amp; Profile
            </p>
            <h2 id="account-modal-title" className="mt-1 text-xl font-bold text-slate-900">
              {currentUser ? currentUser.name : 'Sign In or Create Site Profile'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {currentUser ? (
          <div className="mt-4 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
              <div>
                <p className="font-semibold text-slate-900">{currentUser.email}</p>
                <p className="mt-0.5 text-slate-600">
                  Role:{' '}
                  <span className="font-medium text-[#15803d] capitalize">
                    {currentUser.role === 'both' ? 'Buyer & Seller' : currentUser.role}
                  </span>{' '}
                  · {myListingsCount} active {myListingsCount === 1 ? 'lot' : 'lots'}
                </p>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>

            {currentUser.role !== 'admin' ? (
              <form onSubmit={handleSaveProfile} className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="profile-name" className="block text-xs font-medium text-slate-700">
                      Full Name / Contractor
                    </label>
                    <input
                      id="profile-name"
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#15803d] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="profile-phone" className="block text-xs font-medium text-slate-700">
                      Contact Number
                    </label>
                    <input
                      id="profile-phone"
                      type="text"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#15803d] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="profile-site" className="block text-xs font-medium text-slate-700">
                      Primary Build Site
                    </label>
                    <input
                      id="profile-site"
                      type="text"
                      value={editSiteName}
                      onChange={(e) => setEditSiteName(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#15803d] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="profile-role" className="block text-xs font-medium text-slate-700">
                      Active Marketplace Mode
                    </label>
                    <select
                      id="profile-role"
                      value={editRole}
                      onChange={(e) => setEditRole(e.target.value as UserRole)}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#15803d] focus:outline-none"
                    >
                      <option value="both">Both Buyer &amp; Seller</option>
                      <option value="buyer">Buyer Only</option>
                      <option value="seller">Seller Only</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onJumpToMyListings();
                    }}
                    className="rounded-lg border border-emerald-200 bg-[#eef7f1] px-3.5 py-2 text-xs font-semibold text-[#15803d] hover:bg-emerald-100"
                  >
                    Manage My Listings ({myListingsCount})
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="rounded-lg bg-[#15803d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-60"
                  >
                    {loading ? 'Saving...' : 'Save Profile'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-[#eef7f1] p-3.5 text-xs text-emerald-950">
                <Shield className="h-4 w-4 shrink-0 text-[#15803d]" aria-hidden="true" />
                <span>
                  Signed in with Moderator permissions. Use Dashboard &rarr; Admin Moderation to inspect flagged listings and reviews.
                </span>
              </div>
            )}

            <div className="border-t border-slate-200 pt-4">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                  <Bookmark className="h-3.5 w-3.5 text-[#15803d]" aria-hidden="true" />
                  <span>Saved Wishlist ({savedListings.length})</span>
                </span>
                {savedListings.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onJumpToSaved();
                    }}
                    className="font-semibold text-[#15803d] hover:text-[#166534]"
                  >
                    Filter Grid to Saved
                  </button>
                )}
              </div>
              {savedListings.length === 0 ? (
                <p className="mt-1.5 text-xs text-slate-500">
                  No saved lots yet. Click Save on any marketplace card to bookmark it here.
                </p>
              ) : (
                <ul className="mt-2 max-h-32 space-y-1.5 overflow-y-auto text-xs">
                  {savedListings.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5"
                    >
                      <span className="truncate font-medium text-slate-900">{item.title}</span>
                      <span className="ml-2 shrink-0 font-semibold text-[#15803d] tabular-nums">
                        ${item.sellingPricePerUnit.toFixed(2)}/{item.unit}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="rounded-xl border border-emerald-200 bg-[#eef7f1] p-3.5">
              <p className="text-xs text-emerald-950">
                Preview SAVER right away as a verified site owner &amp; buyer, or register your own account below.
              </p>
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleDemoLogin()}
                className="mt-2.5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#15803d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-60"
              >
                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign In as Demo Buyer &amp; Seller (Arjun Menon)</span>
              </button>
            </div>

            <div className="flex gap-2 border-b border-slate-200 pb-3" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={authTab === 'login'}
                onClick={() => {
                  setAuthTab('login');
                  setErrorMsg(null);
                }}
                className={`rounded-lg border px-3.5 py-1.5 text-xs font-semibold ${
                  authTab === 'login'
                    ? 'border-[#15803d] bg-[#eef7f1] text-[#15803d]'
                    : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In with Email
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authTab === 'register'}
                onClick={() => {
                  setAuthTab('register');
                  setErrorMsg(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-semibold ${
                  authTab === 'register'
                    ? 'border-[#15803d] bg-[#eef7f1] text-[#15803d]'
                    : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Create Account</span>
              </button>
            </div>

            {authTab === 'login' ? (
              <form onSubmit={handleLogin} className="space-y-3">
                <div>
                  <label htmlFor="login-email" className="block text-xs font-medium text-slate-700">
                    Email
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@sitebuilder.com"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#15803d] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="login-password" className="block text-xs font-medium text-slate-700">
                    Password
                  </label>
                  <input
                    id="login-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#15803d] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-lg bg-[#15803d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-60"
                >
                  {loading ? 'Signing In...' : 'Sign In'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-name" className="block text-xs font-medium text-slate-700">
                      Full Name
                    </label>
                    <input
                      id="reg-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Rohan Kulkarni"
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#15803d] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-email" className="block text-xs font-medium text-slate-700">
                      Email
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="rohan@buildsite.com"
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#15803d] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-phone" className="block text-xs font-medium text-slate-700">
                      Contact Phone
                    </label>
                    <input
                      id="reg-phone"
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98..."
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#15803d] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-site" className="block text-xs font-medium text-slate-700">
                      Project / Site Name
                    </label>
                    <input
                      id="reg-site"
                      type="text"
                      value={siteName}
                      onChange={(e) => setSiteName(e.target.value)}
                      placeholder="Veranda Studio Loft"
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#15803d] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-role" className="block text-xs font-medium text-slate-700">
                      Account Role
                    </label>
                    <select
                      id="reg-role"
                      value={role}
                      onChange={(e) => setRole(e.target.value as UserRole)}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#15803d] focus:outline-none"
                    >
                      <option value="both">Both Buyer &amp; Seller</option>
                      <option value="seller">Seller (Completed Builds)</option>
                      <option value="buyer">Buyer (Active Builds)</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="reg-password" className="block text-xs font-medium text-slate-700">
                      Password (min 6 chars)
                    </label>
                    <input
                      id="reg-password"
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#15803d] focus:outline-none"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-lg bg-[#15803d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-60"
                >
                  {loading ? 'Creating Profile...' : 'Register & Sign In'}
                </button>
              </form>
            )}
          </div>
        )}

        {statusMsg && (
          <div
            role="status"
            className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-[#eef7f1] px-3 py-2 text-xs text-emerald-950"
          >
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#15803d]" aria-hidden="true" />
            <span>{statusMsg}</span>
          </div>
        )}
        {errorMsg && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
          >
            {errorMsg}
          </div>
        )}
      </div>
    </div>
  );
};
