import { Settings } from 'lucide-react';
import { usePockoStore } from '../../store/usePockoStore';

export function SettingsButton() {
  const open = usePockoStore((state) => state.setSettingsOpen);
  return (
    <button type="button" aria-label="Settings" onClick={() => open(true)}
      className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full bg-white/85 shadow-sm hover:bg-white dark:bg-white/10">
      <Settings aria-hidden className="h-4 w-4" />
    </button>
  );
}
