import React from 'react';
import { Loader2 } from 'lucide-react';

export const Skeleton: React.FC<{ className?: string }> = ({ className = 'h-4 w-full' }) => (
  <div className={`animate-pulse rounded bg-[#DDE3EA]/70 ${className}`} />
);

export const LoadingState: React.FC<{
  message?: string;
  className?: string;
}> = ({ message = 'Carregando dados...', className = '' }) => (
  <div className={`py-8 px-4 flex flex-col items-center justify-center gap-2 text-[#64748B] ${className}`}>
    <Loader2 className="w-5 h-5 animate-spin text-[#006282]" />
    <span className="text-[12px] font-medium">{message}</span>
  </div>
);

export const EmptyState: React.FC<{
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="py-9 px-4 text-center flex flex-col items-center justify-center gap-2.5">
    {icon && (
      <div className="w-10 h-10 rounded-lg bg-[#F4F6F8] border border-[#DDE3EA] text-[#64748B] flex items-center justify-center">
        {icon}
      </div>
    )}
    <div className="space-y-0.5 max-w-md">
      <h3 className="text-[13px] font-semibold text-[#0F172A]">{title}</h3>
      {description && <p className="text-[12px] text-[#64748B] leading-relaxed">{description}</p>}
    </div>
    {action && <div className="pt-1">{action}</div>}
  </div>
);
