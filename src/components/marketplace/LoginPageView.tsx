import React, { useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Lock,
  ShieldCheck,
  Truck,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { PublicUserProfile } from '../../marketplace/types';

interface LoginPageViewProps {
  currentUser: PublicUserProfile | null;
  onAuthSuccess: (user: PublicUserProfile, token: string, adminNowConfigured?: boolean) => void;
  onCompleteRedirect: () => void;
  onOpenAccountDetails: () => void;
}

export const LoginPageView: React.FC<LoginPageViewProps> = ({
  currentUser,
  onAuthSuccess,
  onCompleteRedirect,
  onOpenAccountDetails,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [siteName, setSiteName] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleDemoSession = async () => {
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
        throw new Error(data.error || 'Could not sign into demo account.');
      }
      onAuthSuccess(data.user, data.token);
      onCompleteRedirect();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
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
        throw new Error(data.error || 'Invalid email or password.');
      }
      onAuthSuccess(data.user, data.token);
      onCompleteRedirect();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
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
          role: 'both',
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
      onCompleteRedirect();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  if (currentUser) {
    return (
      <section className="mx-auto max-w-2xl rounded-2xl border border-[#e4e9ec] bg-white p-8 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#eaf5f0] text-[#1b9b72]">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <p className="text-[10px] font-bold tracking-[0.14em] text-[#a17d45] uppercase">
              SIGNED IN TO SAVER
            </p>
            <h1 className="font-display text-2xl font-extrabold text-[#16283a]">
              Welcome back, {currentUser.name}
            </h1>
          </div>
        </div>

        <p className="mt-3 text-sm text-[#5c6b78]">
          Active site: <strong className="text-[#16283a]">{currentUser.siteName}</strong>
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onCompleteRedirect}
            className="inline-flex items-center gap-2 rounded-lg bg-[#14283a] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#1f3b56]"
          >
            <span>Return to Marketplace</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onOpenAccountDetails}
            className="rounded-lg border border-[#e4e9ec] bg-white px-4 py-2.5 text-xs font-bold text-[#39495a] hover:bg-slate-50"
          >
            Edit Profile &amp; Sign Out
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="SAVER site login and registration"
      className="mx-auto grid max-w-5xl overflow-hidden rounded-2xl border border-[#e4e9ec] bg-white shadow-sm lg:grid-cols-[1fr_1.15fr]"
    >
      {/* Left Navy Value Proposition Panel */}
      <div className="flex flex-col justify-between bg-[#101d2b] p-7 text-white sm:p-9">
        <div>
          <div className="flex items-center gap-2.5">
            <img
              src="/assets/aistudio/image_4d237331.png"
              alt="SAVER logo"
              className="h-10 w-10 shrink-0 rounded-xl bg-white object-contain p-0.5 shadow-md"
            />
            <div>
              <strong className="block font-display text-base font-extrabold tracking-[2px]">
                SAVER
              </strong>
              <small className="block text-[9px] tracking-[1.4px] text-[#9ba9b6] uppercase">
                INDIA SURPLUS NETWORK
              </small>
            </div>
          </div>

          <h1 className="mt-8 font-display text-2xl leading-tight font-extrabold tracking-tight sm:text-3xl">
            Verify your site.
            <br />
            <span className="text-[#d9b875]">Trade surplus in ₹ faster.</span>
          </h1>
          <p className="mt-3 text-xs leading-relaxed text-[#b5c1cb]">
            Sign in to deploy excess project inventory with AI scanning, reserve pickup gate
            passes, and track material reuse savings across active Indian sites.
          </p>

          <ul className="mt-7 space-y-3.5 text-xs text-[#d6e0e8]">
            <li className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#46c88c]" aria-hidden="true" />
              <span>GST &amp; dealer invoice-backed verification badges</span>
            </li>
            <li className="flex items-start gap-2.5">
              <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-[#d9b875]" aria-hidden="true" />
              <span>Direct contractor-to-contractor ₹ offer negotiation &amp; site chat</span>
            </li>
            <li className="flex items-start gap-2.5">
              <Truck className="mt-0.5 h-4 w-4 shrink-0 text-[#46c88c]" aria-hidden="true" />
              <span>Instant pickup gate passes &amp; Tata Ace haul estimator</span>
            </li>
          </ul>
        </div>

        <div className="mt-8 rounded-xl border border-[#2a3c4d] bg-[#1a2b3c] p-4">
          <p className="text-[11px] font-semibold text-[#d9b875]">Instant Site Preview</p>
          <p className="mt-1 text-[11px] text-[#9eacb9]">
            Test listing, reserving, and messaging right away with our verified sample contractor.
          </p>
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleDemoSession()}
            className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#d9b875] px-4 py-2 text-xs font-bold text-[#142333] hover:bg-[#e8c98e] disabled:opacity-60"
          >
            <UserCheck className="h-4 w-4" aria-hidden="true" />
            <span>Continue as Demo Contractor (Arjun Menon)</span>
          </button>
        </div>
      </div>

      {/* Right Authentication Form Panel */}
      <div className="p-7 sm:p-9">
        <div
          className="flex gap-2 rounded-lg bg-[#f4f6f8] p-1"
          role="tablist"
          aria-label="Account authentication mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            onClick={() => {
              setMode('login');
              setErrorMsg(null);
            }}
            className={`flex-1 rounded-md py-2 text-xs font-bold transition-colors ${
              mode === 'login'
                ? 'bg-white text-[#16283a] shadow-xs'
                : 'text-[#64717c] hover:text-[#16283a]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            onClick={() => {
              setMode('register');
              setErrorMsg(null);
            }}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-md py-2 text-xs font-bold transition-colors ${
              mode === 'register'
                ? 'bg-white text-[#16283a] shadow-xs'
                : 'text-[#64717c] hover:text-[#16283a]'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Create Site Account</span>
          </button>
        </div>

        {mode === 'login' ? (
          <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
            <div>
              <h2 className="font-display text-xl font-extrabold text-[#16283a]">
                Sign in to your workspace
              </h2>
              <p className="mt-1 text-xs text-[#64717c]">
                Enter your SAVER site credentials to manage listings and gate passes.
              </p>
            </div>

            <div>
              <label htmlFor="page-login-email" className="block text-xs font-semibold text-[#39495a]">
                Work or Site Email
              </label>
              <input
                id="page-login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="arjun@oakridgebuilders.in"
                className="mt-1.5 w-full rounded-lg border border-[#dde3e8] bg-white px-3.5 py-2.5 text-xs text-[#172536] placeholder:text-[#9ba5ae] focus:border-[#1b9b72] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="page-login-password" className="block text-xs font-semibold text-[#39495a]">
                Password
              </label>
              <input
                id="page-login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="mt-1.5 w-full rounded-lg border border-[#dde3e8] bg-white px-3.5 py-2.5 text-xs text-[#172536] placeholder:text-[#9ba5ae] focus:border-[#1b9b72] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#14283a] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1f3b56] disabled:opacity-60"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{loading ? 'Signing In...' : 'Sign In to SAVER'}</span>
            </button>

            <p className="text-center text-[11px] text-[#7a8793]">
              Need an account?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setErrorMsg(null);
                }}
                className="font-bold text-[#1b9b72] hover:underline"
              >
                Register your build site
              </button>
            </p>
          </form>
        ) : (
          <form onSubmit={handleRegisterSubmit} className="mt-6 space-y-3.5">
            <div>
              <h2 className="font-display text-xl font-extrabold text-[#16283a]">
                Create a construction site profile
              </h2>
              <p className="mt-1 text-xs text-[#64717c]">
                List surplus inventory or buy discounted nearby materials in ₹.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="page-reg-name" className="block text-xs font-semibold text-[#39495a]">
                  Full Name / Contractor
                </label>
                <input
                  id="page-reg-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Rohan Kulkarni"
                  className="mt-1 w-full rounded-lg border border-[#dde3e8] bg-white px-3 py-2 text-xs text-[#172536] placeholder:text-[#9ba5ae] focus:border-[#1b9b72] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="page-reg-email" className="block text-xs font-semibold text-[#39495a]">
                  Email Address
                </label>
                <input
                  id="page-reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="rohan@buildsite.in"
                  className="mt-1 w-full rounded-lg border border-[#dde3e8] bg-white px-3 py-2 text-xs text-[#172536] placeholder:text-[#9ba5ae] focus:border-[#1b9b72] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="page-reg-phone" className="block text-xs font-semibold text-[#39495a]">
                  Site Contact Number
                </label>
                <input
                  id="page-reg-phone"
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98..."
                  className="mt-1 w-full rounded-lg border border-[#dde3e8] bg-white px-3 py-2 text-xs text-[#172536] placeholder:text-[#9ba5ae] focus:border-[#1b9b72] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="page-reg-site" className="block text-xs font-semibold text-[#39495a]">
                  Project / Site Name
                </label>
                <input
                  id="page-reg-site"
                  type="text"
                  value={siteName}
                  onChange={(e) => setSiteName(e.target.value)}
                  placeholder="Veranda Studio Loft"
                  className="mt-1 w-full rounded-lg border border-[#dde3e8] bg-white px-3 py-2 text-xs text-[#172536] placeholder:text-[#9ba5ae] focus:border-[#1b9b72] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="page-reg-password" className="block text-xs font-semibold text-[#39495a]">
                  Password (min 6 chars)
                </label>
                <input
                  id="page-reg-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#dde3e8] bg-white px-3 py-2 text-xs text-[#172536] focus:border-[#1b9b72] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1b9b72] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#16845f] disabled:opacity-60"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              <span>{loading ? 'Creating Site Account...' : 'Create Account & Continue'}</span>
            </button>
          </form>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
          >
            {errorMsg}
          </div>
        )}
      </div>
    </section>
  );
};
