import React from 'react';

interface BrandMarkProps {
  className?: string;
}

export const BrandMark: React.FC<BrandMarkProps> = ({ className = 'w-7 h-7' }) => {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect width="64" height="64" rx="16" className="fill-stone-900 dark:fill-stone-800" />
      <circle
        cx="32"
        cy="32"
        r="19"
        className="stroke-emerald-400"
        strokeWidth="2.5"
        strokeOpacity="0.9"
      />
      <path
        d="M16 34 C22 25, 29 25, 32 32 C35 39, 42 39, 48 30"
        className="stroke-stone-50"
        strokeWidth="2.75"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="32" cy="32" r="3" className="fill-emerald-400" />
    </svg>
  );
};
