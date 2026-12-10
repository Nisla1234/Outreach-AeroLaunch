import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Eye, EyeOff, Lock, LogIn, User } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';

interface SignInScreenProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  defaultUsername: string;
  needsInitialSetup: boolean;
  onSubmitCredentials: (username: string, password: string) => Promise<void>;
  loading: boolean;
  error: string | null;
}

export function SignInScreen({
  theme,
  onToggleTheme,
  defaultUsername,
  needsInitialSetup,
  onSubmitCredentials,
  loading,
  error,
}: SignInScreenProps) {
  const [username, setUsername] = useState(defaultUsername);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (defaultUsername && !username) {
      setUsername(defaultUsername);
    }
  }, [defaultUsername, username]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await onSubmitCredentials(username.trim(), password);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <header className="w-full px-4 sm:px-6 py-4 flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <img
            src="/assets/aistudio/image_316af0df.png"
            alt="Aero Launch logo"
            className="w-9 h-9 rounded-full object-cover shrink-0"
          />
          <span className="font-display text-base sm:text-lg font-bold tracking-tight truncate">
            Aero Launch Outreach Tracker
          </span>
        </div>
        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col items-center text-center space-y-4">
            <img
              src="/assets/aistudio/image_316af0df.png"
              alt="Aero Launch emblem"
              className="w-20 h-20 rounded-full object-cover ring-2 ring-[#6A428C]/20 dark:ring-[#F9A638]/30"
            />
            <div className="space-y-2">
              <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
                Aero Launch Outreach Tracker
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Shared daily workspace for aviation university and{' '}
                <span className="whitespace-nowrap">Part-147</span> school partnerships.
              </p>
            </div>
          </div>

          {needsInitialSetup && (
            <div className="rounded-xl border border-purple-200 dark:border-purple-800 bg-purple-50/70 dark:bg-purple-950/40 p-3.5 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
              First-time setup: enter your chosen password for{' '}
              <span className="font-semibold">{defaultUsername}</span> to activate the Admin workspace login.
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/50 p-3.5 flex items-start gap-2.5 text-sm text-red-800 dark:text-red-300"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="signin-username"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Username
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="signin-username"
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="AeroLaunch"
                  className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-2 focus:outline-[#6A428C]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="signin-password"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="signin-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete={needsInitialSetup ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full pl-9 pr-10 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-2 focus:outline-[#6A428C]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !username.trim() || !password}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#6A428C] hover:bg-[#583576] disabled:opacity-60 rounded-lg transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6A428C]"
            >
              <LogIn className="w-4 h-4 text-[#F9A638]" />
              {loading
                ? 'Signing in...'
                : needsInitialSetup
                  ? 'Set Password & Open Workspace'
                  : 'Sign In'}
            </button>
          </form>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Civilian institutions only</span>
            <span aria-hidden="true">·</span>
            <span>Approved team access</span>
          </div>
        </div>
      </main>
    </div>
  );
}
