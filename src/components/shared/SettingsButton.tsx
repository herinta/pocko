import { Settings } from 'lucide-react';
import { usePockoStore } from '../../store/usePockoStore';

export function SettingsButton() {
  const open = usePockoStore((state) => state.setSettingsOpen);
  return (
    <button type="button" aria-label="Settings" onClick={() => open(true)}
      className="icon-btn">
      <Settings aria-hidden className="h-4 w-4" />
    </button>
  );
}
