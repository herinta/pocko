import { usePockoStore } from '../../store/usePockoStore';
import { PockoLogo } from '../shared/PockoLogo';
import { ScenicBackdrop } from '../shared/ScenicBackdrop';

export function OnboardingScreen() {
  const completeOnboarding = usePockoStore((state) => state.completeOnboarding);
  const darkMode = usePockoStore((state) => state.darkMode);

  return (
    <main className="grid min-h-dvh place-items-center bg-[#F7F6F2] p-4 dark:bg-[#0B151D]">
      <section className="relative w-full max-w-sm overflow-hidden rounded-[32px] border border-zinc-900/8 bg-white p-6 dark:border-white/10 dark:bg-[#0B151D]">
        <ScenicBackdrop variant="onboarding" darkMode={darkMode} />
        <div className="relative z-10">
          <PockoLogo />
          <h1 className="mt-6 text-2xl font-extrabold dark:text-white">Atur uangmu di Pocko</h1>
          <p className="mt-2 text-sm text-zinc-700 dark:text-zinc-200">Tambahkan akun, catat pengeluaran, dan siapkan budget untuk siklus gajianmu.</p>
          <button type="button" onClick={completeOnboarding}
            className="mt-6 w-full cursor-pointer rounded-full bg-blue-600 py-3 text-sm font-bold text-white">Mulai</button>
        </div>
      </section>
    </main>
  );
}
