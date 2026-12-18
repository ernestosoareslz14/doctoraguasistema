import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  padding?: 'none' | 'sm' | 'md' | 'lg';
  interactive?: boolean;
}

const paddingMap = {
  none: '',
  sm: 'p-3',
  md: 'p-4',
  lg: 'p-5',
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
      className={`bg-white rounded-lg border border-[#DDE3EA] transition-colors duration-150 ${
        interactive ? 'hover:border-[#006282] cursor-pointer' : ''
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
  <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#DDE3EA] ${className}`}>
    <div className="flex items-center gap-2.5 min-w-0">
      {icon && (
        <div className="w-7 h-7 rounded-md bg-[#E6F4F8] border border-[#B3DCE8] text-[#006282] flex items-center justify-center shrink-0">
          {icon}
        </div>
      )}
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#0F172A] leading-snug truncate">
          {title}
        </h2>
        {subtitle && <p className="text-[12px] text-[#64748B] mt-0.5 truncate">{subtitle}</p>}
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
  default: 'bg-[#F1F5F9] text-[#475569] border-[#DDE3EA]',
  ocean: 'bg-[#E6F4F8] text-[#006282] border-[#B3DCE8]',
  success: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
  warning: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  danger: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
};

const toneCardBorder: Record<NonNullable<KpiCardProps['tone']>, string> = {
  default: 'border-[#DDE3EA]',
  ocean: 'border-[#DDE3EA] border-l-[3px] border-l-[#006282]',
  success: 'border-[#DDE3EA] border-l-[3px] border-l-[#059669]',
  warning: 'border-[#FDE68A] border-l-[3px] border-l-[#D97706]',
  danger: 'border-[#FECACA] border-l-[3px] border-l-[#DC2626] bg-[#FEF2F2]/25',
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
      className={`bg-white rounded-lg border px-4 py-3.5 flex flex-col justify-between gap-2 transition-colors duration-150 ${
        toneCardBorder[tone]
      } ${onClick ? 'hover:border-[#006282] cursor-pointer' : ''} ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] font-medium text-[#64748B] leading-snug truncate">{label}</span>
        {icon && (
          <div className={`w-7 h-7 rounded-md border flex items-center justify-center shrink-0 ${toneIconStyles[tone]}`}>
            {icon}
          </div>
        )}
      </div>

      <div className="space-y-0.5">
        <div className="flex items-baseline justify-between gap-2">
          <div className="text-[22px] sm:text-[24px] font-bold tracking-[-0.025em] text-[#0F172A] leading-tight da-tabular">
            {value}
          </div>
          {trend && (
            <span
              className={`text-[11px] font-semibold px-1.5 py-0.5 rounded da-tabular ${
                trend.positive ? 'bg-[#ECFDF5] text-[#047857]' : 'bg-[#FEF2F2] text-[#B91C1C]'
              }`}
            >
              {trend.value}
            </span>
          )}
        </div>
        {hint && <div className="text-[11px] text-[#64748B] truncate">{hint}</div>}
      </div>
    </div>
  );
};
