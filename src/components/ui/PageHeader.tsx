import React from 'react';

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
  meta?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  eyebrow,
  title,
  description,
  actions,
  meta,
}) => {
  return (
    <div className="bg-white rounded-lg border border-[#DDE3EA] px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
      <div className="space-y-0.5 min-w-0">
        {eyebrow && (
          <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#006282]">
            {eyebrow}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="da-title-main">{title}</h1>
          {meta}
        </div>
        {description && (
          <p className="text-[13px] text-[#64748B] max-w-3xl leading-snug">
            {description}
          </p>
        )}
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
};
