import { useEffect, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { isAuthError, isAuthRetryableFetchError } from '@supabase/supabase-js';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../../../utils/supabase';
import { WORKSPACE_ID } from '../../lib/pockoSupabase';
import { usePockoStore } from '../../store/usePockoStore';
import { PockoLogo } from '../shared/PockoLogo';

const loginEmail = import.meta.env.VITE_POCKO_OWNER_EMAIL?.trim();
const ownerUsername = 'rinta';
const recoveryParam = 'pocko-reset';
const inputClass = 'mt-1 w-full rounded-2xl border border-zinc-900/10 bg-zinc-50 px-4 py-3 text-sm outline-none focus:border-blue-500';

function signInErrorMessage(error: unknown) {
  if (isAuthRetryableFetchError(error) || error instanceof TypeError) {
    return 'Check your connection and try again.';
  }
  if (!isAuthError(error)) return 'Sign-in failed. Refresh the page and try again.';

  switch (error.code) {
    case 'invalid_credentials':
      return 'Sign-in failed. Use your Supabase account password.';
    case 'email_not_confirmed':
      return 'Verify your email in Supabase Authentication.';
    case 'email_provider_disabled':
      return 'Enable password sign-in in Supabase Auth.';
    default:
      if (error.status === 429 || error.code === 'over_request_rate_limit') {
        return 'Too many attempts. Try again in a few minutes.';
      }
      if (error.status === 401) {
        return 'Check your Supabase project URL and publishable key.';
      }
      return error.code ? `Sign-in failed (${error.code}).` : 'Sign-in failed. Refresh the page and try again.';
  }
}

export function AuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [recovering, setRecovering] = useState(() =>
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).has(recoveryParam)
  );
  const [confirmPassword, setConfirmPassword] = useState('');
  const [access, setAccess] = useState<{ userId: string; allowed: boolean }>();
  const [accessAttempt, setAccessAttempt] = useState(0);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const userId = session?.user.id;

  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === 'PASSWORD_RECOVERY') {
        const url = new URL(window.location.href);
        url.searchParams.set(recoveryParam, '1');
        window.history.replaceState(window.history.state, '', url);
        setError('');
        setPassword('');
        setRecovering(true);
      }
      if (event === 'SIGNED_OUT') {
        usePockoStore.setState(usePockoStore.getInitialState(), true);
        document.documentElement.classList.remove('dark');
        setAccess(undefined);
      }
      setSession(nextSession);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!supabase || !userId || recovering) return;
    const request = new AbortController();
    void supabase.from('pocko_workspaces').select('id')
      .eq('id', WORKSPACE_ID).eq('owner_user_id', userId)
      .abortSignal(request.signal).maybeSingle().then(({ data, error: accessError }) => {
        if (!request.signal.aborted) setAccess({ userId, allowed: !accessError && Boolean(data) });
      });
    return () => request.abort();
  }, [userId, accessAttempt, recovering]);

  function leaveRecovery() {
    const url = new URL(window.location.href);
    url.searchParams.delete(recoveryParam);
    window.history.replaceState(window.history.state, '', url);
    setError('');
    setPassword('');
    setConfirmPassword('');
    setRecovering(false);
  }

  async function updatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !session || pending) return;
    if (password !== confirmPassword) {
      setError('Passwords must match.');
      return;
    }
    setError('');
    setPending(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      leaveRecovery();
    } catch (failure) {
      setError(isAuthError(failure) && failure.code === 'weak_password'
        ? 'Choose a longer, unique password.'
        : 'Could not save your password. Try a new reset link.');
    } finally {
      setPending(false);
    }
  }

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !loginEmail || pending) return;
    if (username.trim().toLowerCase() !== ownerUsername) {
      setError('Incorrect username or password.');
      return;
    }
    setError('');
    setPending(true);
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({ email: loginEmail, password });
      if (authError) throw authError;
      setPassword('');
    } catch (failure) {
      setError(signInErrorMessage(failure));
    } finally {
      setPending(false);
    }
  }

  async function signOut() {
    if (!supabase || pending) return;
    setPending(true);
    setError('');
    try {
      const { error: authError } = await supabase.auth.signOut({ scope: 'local' });
      if (authError) throw authError;
    } catch {
      setError('Could not sign out. Try again.');
    } finally {
      setPending(false);
    }
  }

  const checking = Boolean(supabase && (session === undefined ||
    (!recovering && userId && access?.userId !== userId)));

  if (checking) return null;
  if (!supabase && import.meta.env.DEV) return children;

  if (!recovering && userId && access?.userId === userId && access.allowed) {
    return children;
  }

  return (
    <main className="grid min-h-dvh place-items-center p-4 text-zinc-900">
      <section className="w-full max-w-sm rounded-[28px] pocko-card p-6">
        <PockoLogo />
        {!supabase ? (
          <p className="mt-5 text-sm text-zinc-600">Connect Supabase to open Pocko.</p>
        ) : recovering ? (
          session ? (
            <form onSubmit={updatePassword} className="mt-5 space-y-4">
              <h1 className="text-xl font-extrabold">Set a new password</h1>
              <label className="block text-xs font-bold text-zinc-600">
                New password
                <input required type="password" autoComplete="new-password" value={password}
                  onChange={(event) => setPassword(event.target.value)} className={inputClass} />
              </label>
              <label className="block text-xs font-bold text-zinc-600">
                Confirm new password
                <input required type="password" autoComplete="new-password" value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)} className={inputClass} />
              </label>
              <button type="submit" disabled={pending}
                className="w-full cursor-pointer rounded-full bg-blue-600 py-3 text-sm font-bold text-white disabled:opacity-60">
                {pending ? 'Saving…' : 'Save password'}
              </button>
            </form>
          ) : (
            <>
              <p role="alert" className="mt-5 text-sm text-zinc-600">This reset link has expired or is invalid.</p>
              <button type="button" onClick={leaveRecovery} className="mt-4 cursor-pointer text-sm font-bold text-blue-700">
                Back to sign in
              </button>
            </>
          )
        ) : session ? (
          <>
            <p role="alert" className="mt-5 text-sm text-zinc-600">
              Could not verify access. Check your connection and Supabase owner settings.
            </p>
            <div className="mt-4 flex gap-4 text-sm font-bold text-blue-700">
              <button type="button" onClick={() => {
                setAccess(undefined);
                setAccessAttempt((value) => value + 1);
              }} className="cursor-pointer">Try again</button>
              <button type="button" disabled={pending} onClick={() => void signOut()}
                className="cursor-pointer disabled:opacity-60">Sign out</button>
            </div>
          </>
        ) : !loginEmail ? (
          <p role="status" className="mt-5 text-sm text-zinc-600">Finish setting up your Pocko account.</p>
        ) : (
          <form onSubmit={signIn} className="mt-5 space-y-4">
            <h1 className="text-xl font-extrabold">Sign in to Pocko</h1>
            <label className="block text-xs font-bold text-zinc-600">
              Username
              <input required autoComplete="username" autoCapitalize="none" spellCheck={false} value={username}
                onChange={(event) => setUsername(event.target.value)} className={inputClass} />
            </label>
            <label className="block text-xs font-bold text-zinc-600">
              Password
              <input required type="password" autoComplete="current-password" value={password}
                onChange={(event) => setPassword(event.target.value)} className={inputClass} />
            </label>
            <button type="submit" disabled={pending}
              className="w-full cursor-pointer rounded-full bg-blue-600 py-3 text-sm font-bold text-white disabled:opacity-60">
              {pending ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        )}
        {error && <p role="alert" className="mt-3 text-xs text-rose-700">{error}</p>}
      </section>
    </main>
  );
}
