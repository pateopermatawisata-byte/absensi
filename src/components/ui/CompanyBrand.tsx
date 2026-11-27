import React from 'react';

interface CompanyBrandProps {
  companyName: string;
  logoUrl?: string | null;
  subtitle?: string;
}

export const CompanyBrand: React.FC<CompanyBrandProps> = ({
  companyName,
  logoUrl,
  subtitle,
}) => {
  const initials = companyName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div className="flex items-center gap-3 select-none">
      {logoUrl ? (
        <img
          src={logoUrl}
          alt={`Logo ${companyName}`}
          className="h-9 w-9 rounded-xl border border-neutral-200 bg-white object-contain p-1"
        />
      ) : (
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-neutral-900 text-xs font-semibold text-white">
          {initials || 'CO'}
        </div>
      )}
      <div className="min-w-0">
        <div className="truncate text-sm font-semibold tracking-tight text-neutral-900">
          {companyName}
        </div>
        {subtitle && <div className="truncate text-xs text-neutral-500">{subtitle}</div>}
      </div>
    </div>
  );
};