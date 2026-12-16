import { useRef, type ReactNode } from 'react';
import { Ellipsis, Pencil, Trash2 } from 'lucide-react';

interface SwipeRowProps {
  label: string;
  children: ReactNode;
  onEdit?: () => void;
  onDelete?: () => void;
  disabled?: boolean;
}

export function SwipeRow({ label, children, onEdit, onDelete, disabled }: SwipeRowProps) {
  const track = useRef<HTMLDivElement>(null);
  if (!onEdit && !onDelete) return children;
  function toggle() {
    const row = track.current;
    if (row) row.scrollTo({ left: row.scrollLeft > 1 ? 0 : row.scrollWidth, behavior: 'smooth' });
  }
  function run(action: () => void) {
    track.current?.scrollTo(0, 0);
    action();
  }
  return (
    <div ref={track} className="swipe-row flex w-full min-w-0 snap-x snap-mandatory overflow-x-auto overscroll-x-contain">
      <div className="flex w-full shrink-0 snap-start items-center gap-1">
        <div className="min-w-0 flex-1">{children}</div>
        <button type="button" aria-label={`Actions for ${label}`} onClick={toggle}
          className="grid h-10 w-7 shrink-0 cursor-pointer place-items-center rounded-full text-zinc-400 hover:text-blue-600">
          <Ellipsis aria-hidden className="h-4 w-4" />
        </button>
      </div>
      <div className="flex shrink-0 snap-end items-center gap-2 pl-2">
        {onEdit && <button type="button" disabled={disabled} aria-label={`Edit ${label}`} onClick={() => run(onEdit)}
          className="grid h-10 w-10 cursor-pointer place-items-center rounded-xl bg-blue-600 text-white">
          <Pencil aria-hidden className="h-4 w-4" />
        </button>}
        {onDelete && <button type="button" disabled={disabled} aria-label={`Delete ${label}`} onClick={() => run(onDelete)}
          className="grid h-10 w-10 cursor-pointer place-items-center rounded-xl bg-rose-600 text-white">
          <Trash2 aria-hidden className="h-4 w-4" />
        </button>}
      </div>
    </div>
  );
}
