import React from 'react';

export interface TabOption<T extends string> {
  id: T;
  label: string;
  count?: number;
  icon?: React.ReactNode;
}

interface TabsProps<T extends string> {
  options: TabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

export function Tabs<T extends string>({
  options,
  value,
  onChange,
  className = '',
}: TabsProps<T>) {
  return (
    <div
      role="tablist"
      className={`inline-flex flex-wrap items-center gap-0.5 p-0.5 bg-[#F1F5F9] border border-[#DDE3EA] rounded-md ${className}`}
    >
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.id)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[12px] transition-colors cursor-pointer ${
              active
                ? 'bg-white text-[#006282] font-semibold shadow-[0_1px_2px_rgba(15,23,42,0.05)] border border-[#DDE3EA]'
                : 'text-[#64748B] font-medium hover:text-[#0F172A] border border-transparent'
            }`}
          >
            {opt.icon && <span className="shrink-0">{opt.icon}</span>}
            <span>{opt.label}</span>
            {typeof opt.count === 'number' && (
              <span
                className={`px-1.5 py-0 rounded text-[11px] font-semibold da-tabular ${
                  active ? 'bg-[#E6F4F8] text-[#006282]' : 'bg-[#DDE3EA] text-[#475569]'
                }`}
              >
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
