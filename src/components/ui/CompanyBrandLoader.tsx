import React, { useEffect, useState } from 'react';
import { getCompanyAndOffice } from '../../services/company.service';
import { CompanyBrand } from './CompanyBrand';

interface CompanyBrandLoaderProps {
  pageTitle: string;
}

export const CompanyBrandLoader: React.FC<CompanyBrandLoaderProps> = ({ pageTitle }) => {
  const [companyName, setCompanyName] = useState('Absensi Kantor');
  const [logoUrl, setLogoUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getCompanyAndOffice()
      .then(({ company }) => {
        if (!active || !company) return;
        setCompanyName(company.company_name);
        setLogoUrl(company.logo_url);
        document.title = `${pageTitle} — ${company.company_name}`;
      })
      .catch((err) => {
        console.error('Gagal memuat branding perusahaan:', err);
      });

    return () => {
      active = false;
    };
  }, [pageTitle]);

  return <CompanyBrand companyName={companyName} logoUrl={logoUrl} />;
};
