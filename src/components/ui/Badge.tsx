import React from 'react';

export type BadgeVariant = 'neutral' | 'ocean' | 'turquoise' | 'success' | 'warning' | 'danger' | 'info';

interface BadgeProps {
  variant?: BadgeVariant;
  dot?: boolean;
  children: React.ReactNode;
  className?: string;
}

const badgeStyles: Record<BadgeVariant, string> = {
  neutral: 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]',
  ocean: 'bg-[#E6F4F8] text-[#006282] border-[#B3DCE8]',
  turquoise: 'bg-[#ECFEFF] text-[#0E7490] border-[#A5F3FC]',
  success: 'bg-[#ECFDF5] text-[#059669] border-[#A7F3D0]',
  warning: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  danger: 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]',
  info: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
};

const dotColors: Record<BadgeVariant, string> = {
  neutral: 'bg-[#64748B]',
  ocean: 'bg-[#006282]',
  turquoise: 'bg-[#06B6D4]',
  success: 'bg-[#059669]',
  warning: 'bg-[#D97706]',
  danger: 'bg-[#DC2626]',
  info: 'bg-[#2563EB]',
};

export const Badge: React.FC<BadgeProps> = ({
  variant = 'neutral',
  dot = false,
  children,
  className = '',
}) => {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg border text-[12px] font-semibold leading-5 whitespace-nowrap ${badgeStyles[variant]} ${className}`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColors[variant]}`} />}
      {children}
    </span>
  );
};
