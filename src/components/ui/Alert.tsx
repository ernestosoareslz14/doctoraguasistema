import React from 'react';
import { Info, CheckCircle2, AlertTriangle, AlertCircle, X } from 'lucide-react';

export type AlertVariant = 'info' | 'success' | 'warning' | 'danger';

interface AlertProps {
  variant?: AlertVariant;
  title?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  onDismiss?: () => void;
  className?: string;
}

const variantStyles: Record<AlertVariant, { box: string; icon: React.ReactNode; titleColor: string }> = {
  info: {
    box: 'bg-[#E6F4F8] border-[#B3DCE8] text-[#003B4F]',
    icon: <Info className="w-4 h-4 text-[#006282] shrink-0" />,
    titleColor: 'text-[#003B4F]',
  },
  success: {
    box: 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]',
    icon: <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />,
    titleColor: 'text-[#065F46]',
  },
  warning: {
    box: 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]',
    icon: <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0" />,
    titleColor: 'text-[#92400E]',
  },
  danger: {
    box: 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]',
    icon: <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0" />,
    titleColor: 'text-[#991B1B]',
  },
};

export const Alert: React.FC<AlertProps> = ({
  variant = 'info',
  title,
  children,
  action,
  onDismiss,
  className = '',
}) => {
  const style = variantStyles[variant];
  return (
    <div
      role="alert"
      className={`rounded-md border px-3.5 py-2.5 flex items-start justify-between gap-3 text-[13px] ${style.box} ${className}`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <span className="mt-0.5">{style.icon}</span>
        <div className="min-w-0 space-y-0.5">
          {title && <div className={`font-semibold text-[13px] ${style.titleColor}`}>{title}</div>}
          <div className="text-[12px] leading-relaxed">{children}</div>
        </div>
      </div>
      {(action || onDismiss) && (
        <div className="flex items-center gap-2 shrink-0">
          {action}
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Fechar alerta"
              className="p-1 rounded hover:bg-black/5 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};
