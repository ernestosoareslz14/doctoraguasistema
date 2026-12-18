import React from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'ocean';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: React.ReactNode;
  children?: React.ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[#006282] text-white hover:bg-[#004E68] border border-[#006282] shadow-[0_1px_2px_rgba(15,23,42,0.06)]',
  ocean:
    'bg-[#006282] text-white hover:bg-[#004E68] border border-[#006282] shadow-[0_1px_2px_rgba(15,23,42,0.06)]',
  secondary:
    'bg-white text-[#0F172A] hover:bg-[#F8FAFC] border border-[#DDE3EA] hover:border-[#CBD5E1] shadow-[0_1px_2px_rgba(15,23,42,0.03)]',
  outline:
    'bg-transparent text-[#006282] hover:bg-[#E6F4F8] border border-[#B3DCE8]',
  ghost:
    'bg-transparent text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] border border-transparent',
  danger:
    'bg-[#B91C1C] text-white hover:bg-[#991B1B] border border-[#B91C1C] shadow-[0_1px_2px_rgba(15,23,42,0.06)]',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-8 px-2.5 text-xs rounded-md gap-1.5',
  md: 'h-9 px-3.5 text-[13px] rounded-md gap-1.5',
  lg: 'h-10 px-4 text-sm rounded-md gap-2',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  children,
  className = '',
  disabled,
  type = 'button',
  ...props
}) => {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-semibold transition-colors duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      {...props}
    >
      {loading ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
      ) : icon ? (
        <span className="shrink-0 flex items-center">{icon}</span>
      ) : null}
      {children && <span>{children}</span>}
    </button>
  );
};
