import React from 'react';

interface PockoLogoProps {
  className?: string;
}

export const PockoLogo: React.FC<PockoLogoProps> = ({ className = 'text-xl' }) => {
  return (
    <span
      className={`font-extrabold tracking-tight select-none text-zinc-900 dark:text-white ${className}`}
      style={{ letterSpacing: '-0.04em' }}
    >
      pocko
    </span>
  );
};
