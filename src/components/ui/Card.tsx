import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  padding?: 'none' | 'sm' | 'md' | 'lg';
  interactive?: boolean;
}

const paddingMap = {
  none: '',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6',
};

export const Card: React.FC<CardProps> = ({
  padding = 'md',
  interactive = false,
  className = '',
  children,
  ...props
}) => {
  return (
    <div
      className={`bg-white rounded-xl border border-[#E2E8F0] transition-all duration-150 ${
        interactive ? 'hover:border-[#06B6D4] hover:shadow-sm cursor-pointer' : ''
      } ${paddingMap[padding]} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};

export const CardHeader: React.FC<{
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}> = ({ title, subtitle, action, icon, className = '' }) => (
  <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#E2E8F0]/80 ${className}`}>
    <div className="flex items-center gap-3 min-w-0">
      {icon && (
        <div className="w-9 h-9 rounded-lg bg-[#F0F9FF] border border-[#BAE6FD]/60 text-[#0369A1] flex items-center justify-center shrink-0">
          {icon}
        </div>
      )}
      <div className="min-w-0">
        <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-[#0F172A] leading-snug truncate">
          {title}
        </h2>
        {subtitle && <p className="text-[13px] text-[#64748B] mt-0.5">{subtitle}</p>}
      </div>
    </div>
    {action && <div className="shrink-0 flex items-center gap-2">{action}</div>}
  </div>
);

export interface KpiCardProps {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: React.ReactNode;
  tone?: 'default' | 'ocean' | 'success' | 'warning' | 'danger';
  trend?: { value: string; positive?: boolean };
  onClick?: () => void;
  className?: string;
}

const toneIconStyles: Record<NonNullable<KpiCardProps['tone']>, string> = {
  default: 'bg-[#F1F5F9] text-[#0F172A] border-[#E2E8F0]',
  ocean: 'bg-[#F0F9FF] text-[#0369A1] border-[#BAE6FD]',
  success: 'bg-[#ECFDF5] text-[#059669] border-[#A7F3D0]',
  warning: 'bg-[#FFFBEB] text-[#D97706] border-[#FDE68A]',
  danger: 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]',
};

const toneCardBorder: Record<NonNullable<KpiCardProps['tone']>, string> = {
  default: 'border-[#E2E8F0]',
  ocean: 'border-[#E2E8F0]',
  success: 'border-[#E2E8F0]',
  warning: 'border-[#FDE68A]',
  danger: 'border-[#FECACA] bg-[#FEF2F2]/30',
};

export const KpiCard: React.FC<KpiCardProps> = ({
  label,
  value,
  hint,
  icon,
  tone = 'default',
  trend,
  onClick,
  className = '',
}) => {
  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={`bg-white rounded-xl border p-5 flex flex-col justify-between gap-3 transition-all duration-150 ${
        toneCardBorder[tone]
      } ${onClick ? 'hover:border-[#06B6D4] hover:shadow-sm cursor-pointer' : ''} ${className}`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[13px] font-medium text-[#64748B] leading-snug">{label}</span>
        {icon && (
          <div className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${toneIconStyles[tone]}`}>
            {icon}
          </div>
        )}
      </div>

      <div className="space-y-1">
        <div className="flex items-baseline justify-between gap-2">
          <div className="text-[28px] sm:text-[32px] font-bold tracking-[-0.03em] text-[#0F172A] leading-none da-tabular">
            {value}
          </div>
          {trend && (
            <span
              className={`text-[12px] font-semibold px-2 py-0.5 rounded-md da-tabular ${
                trend.positive ? 'bg-[#ECFDF5] text-[#059669]' : 'bg-[#FEF2F2] text-[#DC2626]'
              }`}
            >
              {trend.value}
            </span>
          )}
        </div>
        {hint && <div className="text-[12px] text-[#64748B] pt-0.5">{hint}</div>}
      </div>
    </div>
  );
};
