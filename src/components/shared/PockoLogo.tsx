import React from 'react';

interface PockoLogoProps {
  className?: string;
}

export const PockoLogo: React.FC<PockoLogoProps> = ({ className = 'text-xl' }) => {
  return (
    <span
      className={`inline-flex items-center gap-1.5 font-extrabold tracking-tight select-none text-zinc-900 dark:text-white ${className}`}
      style={{ letterSpacing: '-0.04em' }}
    >
      <img src={`${import.meta.env.BASE_URL}pocko-192.png`} alt="" className="h-[1.12em] w-[1.12em] rounded-[0.28em]" />
      <span>pocko</span>
    </span>
  );
};
