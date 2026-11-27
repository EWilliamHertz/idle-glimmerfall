import React from 'react';

interface GlimmerCrystalIconProps {
  size?: number;
  className?: string;
}

/**
 * Canonical pulsing faceted cyan-gold Glimmer crystal currency icon.
 */
export const GlimmerCrystalIcon: React.FC<GlimmerCrystalIconProps> = ({
  size = 20,
  className = '',
}) => {
  const gradId = React.useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`inline-block shrink-0 drop-shadow-[0_0_6px_rgba(6,182,212,0.75)] ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${gradId}-core`} x1="4" y1="2" x2="28" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#67E8F9" />
          <stop offset="48%" stopColor="#06B6D4" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
        <linearGradient id={`${gradId}-facet`} x1="16" y1="3" x2="24" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FEF3C7" stopOpacity="0.95" />
          <stop offset="55%" stopColor="#22D3EE" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.9" />
        </linearGradient>
      </defs>
      <polygon
        points="16,2 27,11 23,29 9,29 5,11"
        fill={`url(#${gradId}-core)`}
        stroke="#CFFAFE"
        strokeWidth="1.3"
      />
      <polygon points="16,2 27,11 16,15" fill={`url(#${gradId}-facet)`} />
      <polygon points="16,15 27,11 23,29" fill="#0891B2" fillOpacity="0.55" />
      <polygon points="16,2 16,15 5,11" fill="#E0F2FE" fillOpacity="0.5" />
      <polygon points="16,15 23,29 9,29" fill="#F59E0B" fillOpacity="0.65" />
      <circle cx="16" cy="14" r="2.4" fill="#FEF9C3" className="animate-pulse" />
    </svg>
  );
};
