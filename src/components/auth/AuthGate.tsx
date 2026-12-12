import { useEffect, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { isAuthError, isAuthRetryableFetchError } from '@supabase/supabase-js';
import type { Session } from '@supabase/supabase-js';
import { LogOut } from 'lucide-react';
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
    return 'Pocko belum bisa menghubungi Supabase. Periksa koneksi, lalu coba lagi.';
  }
  if (!isAuthError(error)) return 'Gagal masuk. Coba muat ulang halaman.';

  switch (error.code) {
    case 'invalid_credentials':
      return 'Kredensial ditolak. Gunakan kata sandi akun yang kamu buat di Supabase Authentication.';
    case 'email_not_confirmed':
      return 'Email akun belum dikonfirmasi di Supabase Authentication.';
    case 'email_provider_disabled':
      return 'Login dengan kata sandi belum diaktifkan di pengaturan Supabase Auth.';
    default:
      if (error.status === 429 || error.code === 'over_request_rate_limit') {
        return 'Terlalu banyak percobaan masuk. Coba lagi beberapa menit lagi.';
      }
      if (error.status === 401) {
        return 'Supabase menolak konfigurasi koneksi. Periksa URL proyek dan publishable key.';
      }
      return error.code ? `Gagal masuk (${error.code}).` : 'Gagal masuk. Coba muat ulang halaman.';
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
      setError('Kedua kata sandi harus sama.');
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
        ? 'Kata sandi belum memenuhi syarat. Coba buat kata sandi yang lebih panjang dan unik.'
        : 'Kata sandi belum bisa disimpan. Coba lagi atau buka tautan reset yang baru.');
    } finally {
      setPending(false);
    }
  }

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !loginEmail || pending) return;
    if (username.trim().toLowerCase() !== ownerUsername) {
      setError('Nama pengguna atau kata sandi salah.');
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
      setError('Gagal keluar. Coba lagi.');
    } finally {
      setPending(false);
    }
  }

  if (!supabase && import.meta.env.DEV) return children;

  if (!recovering && userId && access?.userId === userId && access.allowed) {
    return (
      <>
        <header className="flex min-h-10 items-center justify-end gap-3 border-b border-black/5 bg-[#F7F6F2] px-4 dark:border-white/8 dark:bg-[#0B151D]">
          {error && <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">{error}</p>}
          <button type="button" disabled={pending} onClick={() => void signOut()}
            className="flex cursor-pointer items-center gap-1.5 text-xs font-bold text-zinc-600 hover:text-zinc-950 disabled:opacity-60 dark:text-zinc-300 dark:hover:text-white">
            <LogOut className="h-3.5 w-3.5" /> Keluar
          </button>
        </header>
        {children}
      </>
    );
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-[#F7F6F2] p-4 text-zinc-900">
      <section className="w-full max-w-sm rounded-[28px] border border-black/5 bg-white p-6 shadow-sm">
        <PockoLogo />
        {!supabase ? (
          <p className="mt-5 text-sm text-zinc-600">Konfigurasi Supabase diperlukan untuk membuka Pocko.</p>
        ) : recovering ? (
          session === undefined ? (
            <p role="status" className="mt-5 text-sm text-zinc-600">Memeriksa tautan reset…</p>
          ) : session ? (
            <form onSubmit={updatePassword} className="mt-5 space-y-4">
              <h1 className="text-xl font-extrabold">Buat kata sandi baru</h1>
              <label className="block text-xs font-bold text-zinc-600">
                Kata sandi baru
                <input required type="password" autoComplete="new-password" value={password}
                  onChange={(event) => setPassword(event.target.value)} className={inputClass} />
              </label>
              <label className="block text-xs font-bold text-zinc-600">
                Ulangi kata sandi baru
                <input required type="password" autoComplete="new-password" value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)} className={inputClass} />
              </label>
              <button type="submit" disabled={pending}
                className="w-full cursor-pointer rounded-full bg-blue-600 py-3 text-sm font-bold text-white disabled:opacity-60">
                {pending ? 'Menyimpan…' : 'Simpan kata sandi'}
              </button>
            </form>
          ) : (
            <>
              <p role="alert" className="mt-5 text-sm text-zinc-600">Tautan reset sudah kedaluwarsa atau tidak valid.</p>
              <button type="button" onClick={leaveRecovery} className="mt-4 cursor-pointer text-sm font-bold text-blue-700">
                Kembali ke halaman masuk
              </button>
            </>
          )
        ) : session === undefined || (userId && access?.userId !== userId) ? (
          <p role="status" className="mt-5 text-sm text-zinc-600">Memeriksa akses…</p>
        ) : session ? (
          <>
            <p role="alert" className="mt-5 text-sm text-zinc-600">
              Akses workspace belum dapat diverifikasi. Periksa koneksi atau pengaturan pemilik di Supabase.
            </p>
            <div className="mt-4 flex gap-4 text-sm font-bold text-blue-700">
              <button type="button" onClick={() => {
                setAccess(undefined);
                setAccessAttempt((value) => value + 1);
              }} className="cursor-pointer">Coba lagi</button>
              <button type="button" disabled={pending} onClick={() => void signOut()}
                className="cursor-pointer disabled:opacity-60">Keluar</button>
            </div>
          </>
        ) : !loginEmail ? (
          <p role="status" className="mt-5 text-sm text-zinc-600">Pengaturan akun Pocko belum lengkap.</p>
        ) : (
          <form onSubmit={signIn} className="mt-5 space-y-4">
            <h1 className="text-xl font-extrabold">Masuk ke Pocko</h1>
            <label className="block text-xs font-bold text-zinc-600">
              Nama pengguna
              <input required autoComplete="username" autoCapitalize="none" spellCheck={false} value={username}
                onChange={(event) => setUsername(event.target.value)} className={inputClass} />
            </label>
            <label className="block text-xs font-bold text-zinc-600">
              Kata sandi
              <input required type="password" autoComplete="current-password" value={password}
                onChange={(event) => setPassword(event.target.value)} className={inputClass} />
            </label>
            <button type="submit" disabled={pending}
              className="w-full cursor-pointer rounded-full bg-blue-600 py-3 text-sm font-bold text-white disabled:opacity-60">
              {pending ? 'Memeriksa…' : 'Masuk'}
            </button>
          </form>
        )}
        {error && <p role="alert" className="mt-3 text-xs text-rose-700">{error}</p>}
      </section>
    </main>
  );
}
