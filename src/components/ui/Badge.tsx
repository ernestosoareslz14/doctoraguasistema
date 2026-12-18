import React from 'react';

export type BadgeVariant = 'neutral' | 'ocean' | 'turquoise' | 'success' | 'warning' | 'danger' | 'info';

interface BadgeProps {
  variant?: BadgeVariant;
  dot?: boolean;
  children: React.ReactNode;
  className?: string;
}

const badgeStyles: Record<BadgeVariant, string> = {
  neutral: 'bg-[#F1F5F9] text-[#475569] border-[#DDE3EA]',
  ocean: 'bg-[#E6F4F8] text-[#006282] border-[#B3DCE8]',
  turquoise: 'bg-[#ECFEFF] text-[#0E7490] border-[#A5F3FC]',
  success: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
  warning: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  danger: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
  info: 'bg-[#E6F4F8] text-[#006282] border-[#B3DCE8]',
};

const dotColors: Record<BadgeVariant, string> = {
  neutral: 'bg-[#64748B]',
  ocean: 'bg-[#006282]',
  turquoise: 'bg-[#0891B2]',
  success: 'bg-[#059669]',
  warning: 'bg-[#D97706]',
  danger: 'bg-[#DC2626]',
  info: 'bg-[#006282]',
};

export const Badge: React.FC<BadgeProps> = ({
  variant = 'neutral',
  dot = false,
  children,
  className = '',
}) => {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[11px] font-semibold leading-4 whitespace-nowrap ${badgeStyles[variant]} ${className}`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColors[variant]}`} />}
      {children}
    </span>
  );
};
