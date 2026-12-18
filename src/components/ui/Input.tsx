import React from 'react';
import { Search, X } from 'lucide-react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  leftIcon?: React.ReactNode;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  hint,
  leftIcon,
  className = '',
  id,
  ...props
}) => {
  const inputId = id || React.useId();
  return (
    <div className="space-y-1 w-full">
      {label && (
        <label htmlFor={inputId} className="block text-[12px] font-semibold text-[#334155]">
          {label}
        </label>
      )}
      <div className="relative">
        {leftIcon && (
          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#64748B] pointer-events-none">
            {leftIcon}
          </span>
        )}
        <input
          id={inputId}
          className={`w-full h-8.5 rounded-md border bg-white text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] transition-colors focus:outline-none focus:ring-2 focus:ring-[#006282]/20 focus:border-[#006282] ${
            leftIcon ? 'pl-8 pr-2.5' : 'px-2.5'
          } ${error ? 'border-[#DC2626]' : 'border-[#CBD5E1]'} ${className}`}
          {...props}
        />
      </div>
      {error && <p className="text-[11px] text-[#B91C1C] font-medium">{error}</p>}
      {hint && !error && <p className="text-[11px] text-[#64748B]">{hint}</p>}
    </div>
  );
};

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Textarea: React.FC<TextareaProps> = ({
  label,
  error,
  hint,
  className = '',
  id,
  ...props
}) => {
  const textareaId = id || React.useId();
  return (
    <div className="space-y-1 w-full">
      {label && (
        <label htmlFor={textareaId} className="block text-[12px] font-semibold text-[#334155]">
          {label}
        </label>
      )}
      <textarea
        id={textareaId}
        className={`w-full px-2.5 py-2 rounded-md border bg-white text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] transition-colors focus:outline-none focus:ring-2 focus:ring-[#006282]/20 focus:border-[#006282] ${
          error ? 'border-[#DC2626]' : 'border-[#CBD5E1]'
        } ${className}`}
        {...props}
      />
      {error && <p className="text-[11px] text-[#B91C1C] font-medium">{error}</p>}
      {hint && !error && <p className="text-[11px] text-[#64748B]">{hint}</p>}
    </div>
  );
};

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
}

export const Select: React.FC<SelectProps> = ({
  label,
  error,
  className = '',
  children,
  id,
  ...props
}) => {
  const selectId = id || React.useId();
  return (
    <div className="space-y-1">
      {label && (
        <label htmlFor={selectId} className="block text-[12px] font-semibold text-[#334155]">
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={`w-full h-8.5 px-2.5 rounded-md border bg-white text-[13px] text-[#0F172A] transition-colors focus:outline-none focus:ring-2 focus:ring-[#006282]/20 focus:border-[#006282] cursor-pointer ${
          error ? 'border-[#DC2626]' : 'border-[#CBD5E1]'
        } ${className}`}
        {...props}
      >
        {children}
      </select>
      {error && <p className="text-[11px] text-[#B91C1C] font-medium">{error}</p>}
    </div>
  );
};

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export const SearchInput: React.FC<SearchInputProps> = ({
  value,
  onChange,
  placeholder = 'Buscar...',
  className = '',
}) => (
  <div className={`relative ${className}`}>
    <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full h-8.5 pl-8 pr-7 rounded-md border border-[#CBD5E1] bg-white text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] transition-colors focus:outline-none focus:ring-2 focus:ring-[#006282]/20 focus:border-[#006282]"
    />
    {value && (
      <button
        type="button"
        onClick={() => onChange('')}
        aria-label="Limpar busca"
        className="absolute right-2 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#0F172A] p-0.5 rounded cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    )}
  </div>
);

export const FilterBar: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div
    className={`bg-white rounded-lg border border-[#DDE3EA] px-3.5 py-2.5 flex flex-wrap items-center gap-2.5 ${className}`}
  >
    {children}
  </div>
);
