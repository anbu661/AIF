import type { ReactNode } from 'react';
import { Mail, MapPin } from 'lucide-react';
import { AIF_LOGO_PATH } from './LoadingScreen.tsx';

/**
 * Official Agni Incubation Foundation letterhead details extracted from
 * the institution's official letterhead, IP Worksheet, and Evaluation Report PDFs.
 */
export const AIF_INSTITUTION_META = {
  name: 'AGNI INCUBATION FOUNDATION',
  legalTag: '(A Section 8 Company under the Companies Act, 2013)',
  accreditation:
    'Accredited by NBA, NAAC with A+ Grade. Estd.2001. Approved by AICTE, New Delhi, Affiliated to Anna University,',
  contactLine:
    'OMR, Thalambur, Chennai - 600 130. Phone: 044 4997 2901  Mobile: 9445024081  www.act.edu.in',
  footerAddress: 'OMR, Thazhambur, Chennai – 600130',
  footerEmail: 'aif@act.edu.in',
  collegeName: 'Agni College of Technology',
  collegeBadge: '(An AUTONOMOUS Institution)',
} as const;

export const OFFICIAL_COMMITTEE_MEMBERS = [
  { sNo: 1, name: 'Dr Srinivasan Alavandar', designation: 'Principal', role: 'Convenor' },
  { sNo: 2, name: 'Dr Sankara Malliga G', designation: 'Head-Startup and Incubation', role: 'Member' },
  { sNo: 3, name: 'Dr Kalaimurugan A', designation: 'Dean – Administration', role: 'Member' },
  { sNo: 4, name: 'Dr Purushothaman P', designation: 'Head - IPD', role: 'Member' },
] as const;

export const OFFICIAL_EVAL_CRITERIA = [
  { key: 'innovation', label: 'Innovation and technical novelty', max: 15 },
  { key: 'team', label: 'Technical capability and credentials of the founding team', max: 15 },
  { key: 'market', label: 'Market potential and scalability', max: 10 },
  { key: 'strategic', label: 'Strategic relevance (defence, agriculture, Make in India)', max: 15 },
  { key: 'readiness', label: 'Stage of development and prototype readiness', max: 10 },
  { key: 'validation', label: 'External validation', max: 10 },
  { key: 'feasibility', label: 'Feasibility of requirements against AIF facilities', max: 10 },
  { key: 'collaboration', label: 'Scope for institutional collaboration (faculty, students, labs)', max: 15 },
] as const;

export const OFFICIAL_EVAL_DOCUMENTS = [
  'Application form (hard copy / digital)',
  'Certificate of Incorporation',
  'PAN of the company',
  'DPIIT Startup Recognition Certificate',
  'Company profile / pitch deck',
  'Founder and team details, ID proofs, CVs',
  'iDEX–HAL DRISHTI shortlisting proof',
  'Registered office address proof',
] as const;

export const OFFICIAL_IP_SUPPORTING_DOCS = [
  'IP application / registration certificates or filing acknowledgements',
  'Invention disclosure, design documents, software documentation or dated development records',
  'Contributor / inventor / author details and relevant agreements',
  'IP assignment, licence, NDA, MoU or collaboration agreements',
  'Third-party / open-source licence terms and permissions',
  'Funding sanction letters or terms relating to IP',
  'Evidence of public disclosure, if any',
  'Other supporting documentation',
] as const;

export function AifLetterheadHeader({ compact = false }: { compact?: boolean }) {
  return (
    <div className="border-b-2 border-[#1E5086] bg-white px-4 sm:px-6 py-3 sm:py-4">
      <div className="flex items-center justify-between gap-3 sm:gap-5">
        <div className="flex items-center gap-2 shrink-0">
          <img
            src={AIF_LOGO_PATH}
            alt="Agni Incubation Foundation"
            className={`${compact ? 'w-12 h-12' : 'w-14 h-14 sm:w-16 sm:h-16'} object-contain`}
          />
        </div>
        <div className="flex-1 text-center min-w-0">
          <h1
            className={`font-display font-extrabold tracking-tight text-[#1E5086] leading-tight ${
              compact ? 'text-base sm:text-lg' : 'text-lg sm:text-2xl'
            }`}
          >
            {AIF_INSTITUTION_META.name}
          </h1>
          <p className="text-[10px] sm:text-xs font-bold text-[#C8102E] mt-0.5">
            {AIF_INSTITUTION_META.legalTag}
          </p>
          <p className="text-[9px] sm:text-[10.5px] text-slate-700 leading-snug mt-0.5">
            {AIF_INSTITUTION_META.accreditation}
          </p>
          <p className="text-[9px] sm:text-[10.5px] font-semibold text-[#123458] leading-snug">
            {AIF_INSTITUTION_META.contactLine}
          </p>
        </div>
        <div className="hidden sm:flex flex-col items-center justify-center shrink-0 text-center w-28 leading-tight">
          <span className="font-display font-extrabold text-xl tracking-tight text-[#1E5086]">
            Agni
          </span>
          <span className="mt-0.5 px-1.5 py-0.5 text-[9px] font-bold bg-[#FFCC00] text-[#164473] rounded-sm whitespace-nowrap">
            College of Technology
          </span>
          <span className="text-[8px] font-bold text-[#C8102E] mt-0.5 whitespace-nowrap">
            {AIF_INSTITUTION_META.collegeBadge}
          </span>
        </div>
      </div>
    </div>
  );
}

export function AifLetterheadFooter() {
  return (
    <div className="border-t-4 border-[#FFCC00] bg-white">
      <div className="border-t-2 border-[#1E5086] px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[#1E5086]">
        <span className="inline-flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 shrink-0" />
          {AIF_INSTITUTION_META.footerAddress}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Mail className="w-3.5 h-3.5 shrink-0" />
          {AIF_INSTITUTION_META.footerEmail}
        </span>
      </div>
    </div>
  );
}

export function AifLetterheadSheet({
  children,
  docBadge,
  compact = false,
}: {
  children: ReactNode;
  docBadge?: string;
  compact?: boolean;
}) {
  return (
    <div className="bg-white border border-hairline rounded-xl overflow-hidden shadow-sm">
      <AifLetterheadHeader compact={compact} />
      {docBadge && (
        <div className="bg-[#1E5086] border-l-4 border-[#FFCC00] px-5 py-2 flex items-center justify-between">
          <span className="text-xs font-bold tracking-wide text-white uppercase">{docBadge}</span>
          <span className="text-[11px] font-semibold text-[#FFCC00]">Agni College of Technology (Autonomous)</span>
        </div>
      )}
      <div className="p-5 sm:p-7 text-[#123458]">{children}</div>
      <AifLetterheadFooter />
    </div>
  );
}
