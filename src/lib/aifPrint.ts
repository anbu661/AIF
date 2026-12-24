import { AIF_INSTITUTION_META } from '../components/ui/AifLetterhead.tsx';
import { AIF_LOGO_PATH } from '../components/ui/LoadingScreen.tsx';

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getLogoAbsoluteUrl(): string {
  try {
    return new URL(AIF_LOGO_PATH, window.location.origin).href;
  } catch {
    return AIF_LOGO_PATH;
  }
}

/**
 * Safely prints an official AIF HTML document using a hidden iframe
 * (never relies on window.open, so it works reliably inside embedded preview iframes).
 */
export function printAifDocument(title: string, innerHtml: string, subtitle?: string): void {
  const logoUrl = esc(getLogoAbsoluteUrl());
  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${esc(title)}</title>
  <style>
    @page { size: A4; margin: 14mm 14mm 16mm 14mm; }
    * { box-sizing: border-box; }
    body {
      font-family: Arial, Helvetica, sans-serif;
      color: #123458;
      margin: 0;
      padding: 0;
      line-height: 1.5;
      font-size: 11.5px;
    }
    .sheet { width: 100%; }
    .lh-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      padding-bottom: 10px;
      border-bottom: 2.5px solid #1e5086;
      margin-bottom: 14px;
      font-family: Arial, Helvetica, sans-serif;
    }
    .lh-logo { width: 108px; height: 64px; object-fit: contain; }
    .lh-center { flex: 1; text-align: center; }
    .lh-title { font-size: 19px; font-weight: 800; color: #1e5086; margin: 0; letter-spacing: 0.3px; }
    .lh-legal { font-size: 10.5px; font-weight: 700; color: #c8102e; margin: 2px 0; }
    .lh-sub { font-size: 8.8px; color: #37577a; margin: 1px 0; }
    .lh-contact { font-size: 9px; font-weight: 700; color: #123458; margin: 1px 0; }
    .lh-act { width: 106px; text-align: center; }
    .lh-act-name { font-size: 20px; font-weight: 800; color: #1e5086; line-height: 1; }
    .lh-act-bar { background: #ffcc00; color: #164473; font-size: 8.5px; font-weight: 700; padding: 2px 4px; margin-top: 2px; display: inline-block; }
    .lh-act-auto { font-size: 7.5px; font-weight: 700; color: #c8102e; margin-top: 2px; }
    .doc-banner {
      background: #1e5086;
      color: #fff;
      padding: 6px 12px;
      font-family: Arial, Helvetica, sans-serif;
      font-weight: 700;
      font-size: 12px;
      letter-spacing: 0.5px;
      text-transform: uppercase;
      border-left: 4px solid #ffcc00;
      margin-bottom: 12px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .doc-gold-bar {
      background: #ffcc00;
      color: #164473;
      text-align: center;
      font-family: Arial, Helvetica, sans-serif;
      font-weight: 700;
      font-size: 13px;
      padding: 5px;
      border: 1px solid #1e5086;
      margin-bottom: 4px;
    }
    .doc-outline-bar {
      border: 1px solid #1e5086;
      text-align: center;
      font-family: Arial, Helvetica, sans-serif;
      font-weight: 700;
      font-size: 12px;
      color: #1e5086;
      padding: 4px;
      margin-bottom: 14px;
    }
    h2 {
      font-family: Arial, Helvetica, sans-serif;
      font-size: 11.5px;
      font-weight: 700;
      color: #1e5086;
      margin: 14px 0 6px;
      padding-bottom: 3px;
      border-bottom: 1px solid #cbd5e1;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 6px 0 12px;
      font-family: Arial, Helvetica, sans-serif;
      font-size: 10px;
    }
    th {
      background: #1e5086;
      color: #ffffff;
      text-align: left;
      padding: 6px 7px;
      border: 1px solid #1e5086;
      font-weight: 700;
    }
    th.soft {
      background: #edf3f9;
      color: #123458;
      border: 1px solid #7d98b5;
    }
    td {
      padding: 5px 7px;
      border: 1px solid #9db3ca;
      vertical-align: top;
    }
    .body-text {
      white-space: pre-wrap;
      font-size: 11px;
      line-height: 1.65;
      text-align: justify;
    }
    .sig-box {
      margin-top: 22px;
      padding: 12px;
      border: 1.5px solid #16a34a;
      background: #f0fdf4;
      border-radius: 6px;
      font-family: Arial, Helvetica, sans-serif;
      font-size: 10.5px;
    }
    .sig-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 24px;
      margin-top: 26px;
      page-break-inside: avoid;
      font-family: Arial, Helvetica, sans-serif;
      font-size: 10px;
    }
    .sig-line { border-top: 1px solid #123458; padding-top: 5px; margin-top: 34px; }
    .lh-footer {
      margin-top: 24px;
      padding-top: 6px;
      border-top: 3px solid #ffcc00;
      font-family: Arial, Helvetica, sans-serif;
    }
    .lh-footer-inner {
      border-top: 2px solid #1e5086;
      padding-top: 6px;
      display: flex;
      justify-content: space-between;
      font-size: 10px;
      font-weight: 700;
      color: #1e5086;
    }
    .note { font-size: 9px; color: #37577a; font-style: italic; margin-top: 10px; }
    .badge { display: inline-block; padding: 1px 6px; border: 1px solid #1e5086; border-radius: 3px; font-size: 9.5px; color: #c8102e; }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="lh-header">
      <img class="lh-logo" src="${logoUrl}" alt="AIF Logo" />
      <div class="lh-center">
        <p class="lh-title">${esc(AIF_INSTITUTION_META.name)}</p>
        <p class="lh-legal">${esc(AIF_INSTITUTION_META.legalTag)}</p>
        <p class="lh-sub">${esc(AIF_INSTITUTION_META.accreditation)}</p>
        <p class="lh-contact">${esc(AIF_INSTITUTION_META.contactLine)}</p>
      </div>
      <div class="lh-act">
        <div class="lh-act-name">Agni</div>
        <div class="lh-act-bar">College of Technology</div>
        <div class="lh-act-auto">${esc(AIF_INSTITUTION_META.collegeBadge)}</div>
      </div>
    </div>
    ${
      subtitle
        ? `<div class="doc-banner"><span>${esc(title)}</span><span>${esc(subtitle)}</span></div>`
        : ''
    }
    ${innerHtml}
    <div class="lh-footer">
      <div class="lh-footer-inner">
        <span>&#x1F4CD; ${esc(AIF_INSTITUTION_META.footerAddress)}</span>
        <span>&#x2709; ${esc(AIF_INSTITUTION_META.footerEmail)}</span>
      </div>
    </div>
  </div>
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const cleanup = () => {
    setTimeout(() => {
      try {
        document.body.removeChild(iframe);
      } catch {
        // ignore
      }
    }, 1000);
  };

  iframe.onload = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch {
      window.print();
    } finally {
      cleanup();
    }
  };
  iframe.srcdoc = html;
}

export function buildAgreementPrintHtml(params: {
  title: string;
  agreementCode: string;
  templateVersion: string;
  populatedBody: string;
  status: string;
  signerName?: string | null;
  signerEmail?: string | null;
  signatureMethod?: string | null;
  signedAt?: string | null;
  approvedAt?: string | null;
}): string {
  const safeBody = esc(params.populatedBody);
  const sigBlock =
    params.status === 'signed'
      ? `<div class="sig-box">
          <strong>Executed &amp; Recorded on AIF Digital Platform</strong><br/>
          Authorised Signer: <strong>${esc(params.signerName || '—')}</strong> (${esc(params.signerEmail || '—')})<br/>
          Execution Method: ${params.signatureMethod === 'hardcopy_upload' ? 'Signed Hardcopy Upload' : 'Electronic Signature'}<br/>
          Date &amp; Time: ${params.signedAt ? esc(new Date(params.signedAt).toLocaleString()) : '—'}
          ${params.approvedAt ? `<br/>Approved by AIF Administration: ${esc(new Date(params.approvedAt).toLocaleDateString())}` : ''}
        </div>`
      : '';

  return `
    <div style="display:flex;justify-content:space-between;font-family:Arial,sans-serif;font-size:10px;color:#475569;margin-bottom:10px;">
      <span><strong>Agreement Ref:</strong> ${esc(params.agreementCode)}</span>
      <span><strong>Template Version:</strong> v${esc(params.templateVersion)}</span>
      <span><strong>Status:</strong> ${esc(params.status.replace(/_/g, ' ').toUpperCase())}</span>
    </div>
    <div class="body-text">${safeBody}</div>
    ${sigBlock}
    <div class="sig-grid">
      <div>
        <div class="sig-line"><strong>For Agni Incubation Foundation (AIF)</strong><br/>CEO / Authorised Signatory<br/>Date &amp; Official Seal</div>
      </div>
      <div>
        <div class="sig-line"><strong>For Incubatee Startup</strong><br/>${esc(params.signerName || 'Authorised Founder / Director')}<br/>Date &amp; Company Seal</div>
      </div>
    </div>
  `;
}

export function buildEvaluationReportHtml(params: {
  applicationCode: string;
  startupName: string;
  representedBy: string;
  email: string;
  sector: string;
  dpiitStatus: string;
  incorporationDate: string;
  meetingDate: string;
  meetingTime: string;
  venue: string;
  background: string;
  supportNotes: string;
  docsVerified: Record<string, { status: string; remarks: string }>;
  criteriaScores: { label: string; max: number; awarded: number; remarks: string }[];
  totalScore: number;
  strengths: string;
  concerns: string;
  recommendationLabel: string;
  conditions: string;
  proposedSupport: string;
  proposedPeriod: string;
  committeeMembers: { name: string; designation: string; role: string }[];
}): string {
  const docRows = Object.entries(params.docsVerified)
    .map(
      ([doc, v], i) =>
        `<tr><td>${i + 1}</td><td>${esc(doc)}</td><td><strong>${esc(v.status || 'NA')}</strong></td><td>${esc(v.remarks || '')}</td></tr>`,
    )
    .join('');

  const scoreRows = params.criteriaScores
    .map(
      (c, i) =>
        `<tr><td>${i + 1}</td><td>${esc(c.label)}</td><td style="text-align:center;">${c.max}</td><td style="text-align:center;"><strong>${c.awarded}</strong></td><td>${esc(c.remarks)}</td></tr>`,
    )
    .join('');

  const memberRows = params.committeeMembers
    .map(
      (m, i) =>
        `<tr><td>${i + 1}</td><td>${esc(m.name)}</td><td>${esc(m.designation)}</td><td>${esc(m.role)}</td></tr>`,
    )
    .join('');

  const sigRows = params.committeeMembers
    .map(
      (m, i) =>
        `<tr><td>${i + 1}</td><td>${esc(m.name)}</td><td>${esc(m.designation)}</td><td style="height:28px;"></td></tr>`,
    )
    .join('');

  return `
    <h2>1. Meeting Details</h2>
    <table>
      <tr><th class="soft" style="width:32%;">Item</th><th class="soft">Details</th></tr>
      <tr><td>Date</td><td>${esc(params.meetingDate || '—')}</td></tr>
      <tr><td>Time</td><td>${esc(params.meetingTime || '—')}</td></tr>
      <tr><td>Venue</td><td>${esc(params.venue || 'Agni Incubation Foundation')}</td></tr>
      <tr><td>Purpose</td><td>Evaluation on the incubation application</td></tr>
      <tr><td>Application Received</td><td>${esc(params.applicationCode)} — Acknowledged by AIF</td></tr>
    </table>

    <h2>2. Evaluation Committee Members</h2>
    <table>
      <tr><th>S.No.</th><th>Name</th><th>Designation / Organisation</th><th>Role on Board</th></tr>
      ${memberRows}
    </table>

    <h2>3. Applicant Details</h2>
    <table>
      <tr><th class="soft" style="width:32%;">Item</th><th class="soft">Details</th></tr>
      <tr><td>Name of startup</td><td><strong>${esc(params.startupName)}</strong></td></tr>
      <tr><td>Represented by</td><td>${esc(params.representedBy)}</td></tr>
      <tr><td>Email</td><td>${esc(params.email)}</td></tr>
      <tr><td>Sector</td><td>${esc(params.sector)}</td></tr>
      <tr><td>DPIIT recognition</td><td>${esc(params.dpiitStatus)}</td></tr>
      <tr><td>Date of incorporation</td><td>${esc(params.incorporationDate || '—')}</td></tr>
    </table>

    <h2>4. Background of the Startup</h2>
    <p class="body-text">${esc(params.background || '—')}</p>

    <h2>5. Support Requested by the Startup</h2>
    <p class="body-text">${esc(params.supportNotes || 'Space, mentoring, prototyping facilities, testing, and institutional collaboration.')}</p>

    <h2>6. Documents Verified</h2>
    <table>
      <tr><th>S.No.</th><th>Document</th><th>Verified (Yes / No / NA)</th><th>Remarks</th></tr>
      ${docRows}
    </table>

    <h2>7. Evaluation of the Startup (100 Marks)</h2>
    <table>
      <tr><th>S.No.</th><th>Criterion</th><th style="text-align:center;">Max Marks</th><th style="text-align:center;">Marks Awarded</th><th>Remarks</th></tr>
      ${scoreRows}
      <tr><td colspan="2"><strong>Total</strong></td><td style="text-align:center;"><strong>100</strong></td><td style="text-align:center;"><strong>${params.totalScore}</strong></td><td></td></tr>
    </table>

    <h2>8. Observations of the Committee</h2>
    <p><strong>Strengths:</strong> ${esc(params.strengths || '—')}</p>
    <p><strong>Concerns / Points to be addressed:</strong> ${esc(params.concerns || '—')}</p>

    <h2>9. Recommendation</h2>
    <p><span class="badge"><strong>${esc(params.recommendationLabel)}</strong></span></p>
    <p><strong>Conditions (if any):</strong> ${esc(params.conditions || 'Nil')}</p>
    <p><strong>Proposed support from AIF:</strong> ${esc(params.proposedSupport || 'Incubation space, mentoring, IDEA Lab access')}</p>
    <p><strong>Proposed incubation period:</strong> ${esc(params.proposedPeriod || '2 Years (extendable by 6 months)')}</p>

    <h2>10. Signatures of Committee Members</h2>
    <table>
      <tr><th>S.No.</th><th>Name</th><th>Designation / Organisation</th><th>Signature</th></tr>
      ${sigRows}
    </table>
  `;
}

export function buildAnnexure1PrintHtml(params: {
  appCode: string;
  startupName: string;
  domain: string;
  teamSize: string;
  registrationStatus: string;
  companyRegNumber: string;
  panMasked: string;
  primaryContact: { name: string; role: string; email: string; phone: string };
  otherFounders: { name: string; role: string; email: string; phone: string }[];
  endCustomers: string;
  problemsSolved: string;
  techSource: string;
  techProtectionDetails: string;
  coreOffering: string;
  authorizedCapital: string;
  paidUpCapital: string;
  shareholders: { nameAndDin: string; shares: string; percentage: string; isFounder: string; designation: string; workType: string }[];
  turnover: { y1: string; y2: string; y3: string };
  revenueModel: string;
  noveltyFeatures: string;
  measurableOutcomes: string;
  marketScope: string;
  marketSize: string;
  gtmStrategies: string;
  payingCustomers: string;
  businessPlanEnclosed: string;
}): string {
  const founderRows = params.otherFounders
    .map(
      (f, i) =>
        `<tr><td>${i + 1}</td><td>${esc(f.name)}</td><td>${esc(f.role)}</td><td>${esc(f.email)}</td><td>${esc(f.phone)}</td></tr>`,
    )
    .join('') || '<tr><td colspan="5">No additional co-founders listed</td></tr>';

  const shareRows = params.shareholders
    .map(
      (s) =>
        `<tr><td>${esc(s.nameAndDin)}</td><td>${esc(s.shares)}</td><td>${esc(s.percentage)}</td><td>${esc(s.isFounder)}</td><td>${esc(s.designation)}</td><td>${esc(s.workType)}</td></tr>`,
    )
    .join('') || '<tr><td colspan="6">Not applicable / Pre-incorporation</td></tr>';

  return `
    <div class="doc-banner"><span>ANNEXURE 1</span><span>Ref: ${esc(params.appCode)}</span></div>
    <div class="doc-gold-bar">AGNI INCUBATION FOUNDATION</div>
    <div class="doc-outline-bar">APPLICATION FORM FOR STARTUPS</div>

    <table>
      <tr><th class="soft" style="width:36%;">1. Name of Startup</th><td><strong>${esc(params.startupName)}</strong></td></tr>
      <tr><th class="soft">2. Focused Domain</th><td>${esc(params.domain)}</td></tr>
      <tr><th class="soft">3. Team Size</th><td>${esc(params.teamSize)}</td></tr>
      <tr><th class="soft">5. Status of Registration</th><td>${esc(params.registrationStatus)} ${params.companyRegNumber ? `— ${esc(params.companyRegNumber)}` : ''} (PAN: ${esc(params.panMasked || 'Not provided')})</td></tr>
    </table>

    <h2>4. Contact Details — Primary Contact Person</h2>
    <table>
      <tr><th class="soft" style="width:32%;">Name</th><td>${esc(params.primaryContact.name)}</td></tr>
      <tr><th class="soft">Designation</th><td>${esc(params.primaryContact.role)}</td></tr>
      <tr><th class="soft">Email</th><td>${esc(params.primaryContact.email)}</td></tr>
      <tr><th class="soft">Mobile Number</th><td>${esc(params.primaryContact.phone)}</td></tr>
    </table>

    <h2>4(b). Other Founders</h2>
    <table>
      <tr><th>Sl. No.</th><th>Name of the Person</th><th>Designation</th><th>Email</th><th>Mobile Number</th></tr>
      ${founderRows}
    </table>

    <h2>6. Startup India Innovation Details</h2>
    <p><strong>a) End Customers:</strong> ${esc(params.endCustomers || '—')}</p>
    <p><strong>b) Problems Solved:</strong> ${esc(params.problemsSolved || '—')}</p>
    <p><strong>c) Technology Behind Core Offering:</strong> ${esc(params.techSource || '—')}</p>
    ${params.techProtectionDetails ? `<p><strong>Protection / Patent Strategy:</strong> ${esc(params.techProtectionDetails)}</p>` : ''}

    <h2>7. Core Offering (Max 50 words)</h2>
    <p class="body-text">${esc(params.coreOffering || '—')}</p>

    <h2>8. Capital &amp; Shareholding Structure (if Pvt. Ltd.)</h2>
    <p><strong>Authorized Capital:</strong> ${esc(params.authorizedCapital || '—')} &nbsp; | &nbsp; <strong>Paid up Capital:</strong> ${esc(params.paidUpCapital || '—')}</p>
    <table>
      <tr><th>Name of Shareholders &amp; DIN</th><th>No. of Shares</th><th>% Holding</th><th>Founder (Y/N)</th><th>Designation / Role</th><th>FT / PT</th></tr>
      ${shareRows}
    </table>

    <h2>9. Expected Annual Turnover (INR Lakh)</h2>
    <table>
      <tr><th>Year</th><th>Year 1</th><th>Year 2</th><th>Year 3</th></tr>
      <tr><td>Turnover in INR lakh</td><td>${esc(params.turnover.y1 || '—')}</td><td>${esc(params.turnover.y2 || '—')}</td><td>${esc(params.turnover.y3 || '—')}</td></tr>
    </table>

    <h2>10–14. Revenue Model, Novelty &amp; Market Strategy</h2>
    <p><strong>Revenue Model:</strong> ${esc(params.revenueModel || '—')}</p>
    <p><strong>Innovative / Novelty Features:</strong> ${esc(params.noveltyFeatures || '—')}</p>
    <p><strong>Measurable Outcomes:</strong> ${esc(params.measurableOutcomes || '—')}</p>
    <p><strong>Markets Addressed:</strong> ${esc(params.marketScope || '—')}</p>
    <p><strong>Addressable Market Size &amp; Assumptions:</strong> ${esc(params.marketSize || '—')}</p>
    <p><strong>Go-To-Market Strategies:</strong> ${esc(params.gtmStrategies || '—')}</p>
    <p><strong>Paying Customers / Order Book:</strong> ${esc(params.payingCustomers || '—')}</p>
    <p><strong>15. Enclosed Business Plan:</strong> ${esc(params.businessPlanEnclosed || 'No')}</p>

    <div class="sig-grid">
      <div></div>
      <div class="sig-line" style="text-align:right;"><strong>Signature of the Applicant(s)</strong><br/>Date: ${esc(new Date().toLocaleDateString())}</div>
    </div>
  `;
}

export function buildIpWorksheetPrintHtml(params: {
  appCode: string;
  startupName: string;
  entityAndRegNo: string;
  location: string;
  representative: string;
  contact: string;
  projectTitle: string;
  ipItems: { description: string; type: string; creators: string; status: string; owner: string }[];
  contributors: { name: string; affiliation: string; role: string; status: string; share: string }[];
  hasWrittenAssignment: string;
  assignmentDetails: string;
  thirdPartyItems: { material: string; owner: string; licence: string; use: string; evidence: string }[];
  hasRestrictions: string;
  fundingItems: { source: string; support: string; period: string; conditions: string }[];
  priorDisclosure: string;
  existingPatents: string;
  ipLegalStatus: string;
  ndasInPlace: string;
  knownClaims: string;
  commercialRoute: string;
  checklist: string[];
}): string {
  const ipRows =
    params.ipItems
      .map(
        (r, i) =>
          `<tr><td>${i + 1}</td><td>${esc(r.description)}</td><td>${esc(r.type)}</td><td>${esc(r.creators)}</td><td>${esc(r.status)}</td><td>${esc(r.owner)}</td></tr>`,
      )
      .join('') || '<tr><td colspan="6">None declared</td></tr>';

  const contribRows =
    params.contributors
      .map(
        (r) =>
          `<tr><td>${esc(r.name)}</td><td>${esc(r.affiliation)}</td><td>${esc(r.role)}</td><td>${esc(r.status)}</td><td>${esc(r.share)}</td></tr>`,
      )
      .join('') || '<tr><td colspan="5">—</td></tr>';

  const tpRows =
    params.thirdPartyItems
      .map(
        (r) =>
          `<tr><td>${esc(r.material)}</td><td>${esc(r.owner)}</td><td>${esc(r.licence)}</td><td>${esc(r.use)}</td><td>${esc(r.evidence)}</td></tr>`,
      )
      .join('') || '<tr><td colspan="5">None</td></tr>';

  const fundRows =
    params.fundingItems
      .map(
        (r) =>
          `<tr><td>${esc(r.source)}</td><td>${esc(r.support)}</td><td>${esc(r.period)}</td><td>${esc(r.conditions)}</td></tr>`,
      )
      .join('') || '<tr><td colspan="4">None</td></tr>';

  return `
    <p class="note" style="margin-top:0;">Purpose: To disclose intellectual property (IP) owned, created, used or proposed to be developed by the incubatee in connection with its startup and/or activities at AIF.</p>
    <h2>1. Incubatee and Project Details</h2>
    <table>
      <tr><th class="soft" style="width:36%;">Particulars</th><th class="soft">Details</th></tr>
      <tr><td>Startup / incubatee name</td><td><strong>${esc(params.startupName)}</strong></td></tr>
      <tr><td>Registered entity &amp; reg. no.</td><td>${esc(params.entityAndRegNo || '—')}</td></tr>
      <tr><td>Address</td><td>${esc(params.location || '—')}</td></tr>
      <tr><td>Authorised representative</td><td>${esc(params.representative || '—')}</td></tr>
      <tr><td>Email &amp; phone</td><td>${esc(params.contact || '—')}</td></tr>
      <tr><td>Project / product title</td><td>${esc(params.projectTitle || params.startupName)}</td></tr>
      <tr><td>AIF reference</td><td>${esc(params.appCode)}</td></tr>
      <tr><td>Date of submission</td><td>${esc(new Date().toLocaleDateString())}</td></tr>
    </table>

    <h2>2. IP Being Declared</h2>
    <table>
      <tr><th>No.</th><th>IP / Asset Description</th><th>Type of IP*</th><th>Creator(s)</th><th>Date / Status</th><th>Owner / Applicant</th></tr>
      ${ipRows}
    </table>

    <h2>3. Ownership and Contributors</h2>
    <table>
      <tr><th>Name</th><th>Organisation / Affiliation</th><th>Role &amp; Contribution</th><th>Status</th><th>Ownership Share</th></tr>
      ${contribRows}
    </table>
    <p><strong>Written assignment / agreement governing ownership:</strong> ${esc(params.hasWrittenAssignment)} ${params.assignmentDetails ? `— ${esc(params.assignmentDetails)}` : ''}</p>

    <h2>4. Third-Party IP, Materials and Dependencies</h2>
    <table>
      <tr><th>Material / IP</th><th>Owner / Source</th><th>Licence / Terms</th><th>Use in Project</th><th>Evidence Attached</th></tr>
      ${tpRows}
    </table>
    <p><strong>Licence restrictions / attribution obligations apply:</strong> ${esc(params.hasRestrictions)}</p>

    <h2>5. Funding, Institutional Resources and Collaborations</h2>
    <table>
      <tr><th>Source / Organisation</th><th>Support Provided</th><th>Period / Project</th><th>Agreement / Conditions</th></tr>
      ${fundRows}
    </table>

    <h2>6. Prior Disclosure, Protection and Legal Status</h2>
    <table>
      <tr><th class="soft" style="width:45%;">Question</th><th class="soft">Response / Details</th></tr>
      <tr><td>Has the IP been publicly disclosed, demonstrated, published or sold?</td><td>${esc(params.priorDisclosure || '—')}</td></tr>
      <tr><td>Have IP applications been filed?</td><td>${esc(params.existingPatents || '—')}</td></tr>
      <tr><td>Registered / granted / pending / opposed / licensed status</td><td>${esc(params.ipLegalStatus || '—')}</td></tr>
      <tr><td>Are NDAs / confidentiality agreements in place?</td><td>${esc(params.ndasInPlace || '—')}</td></tr>
      <tr><td>Known claims, disputes or encumbrances</td><td>${esc(params.knownClaims || '—')}</td></tr>
    </table>

    <h2>7. Commercialisation &amp; 8. Supporting Documents Checklist</h2>
    <p><strong>Proposed Commercialisation Route:</strong> ${esc(params.commercialRoute || '—')}</p>
    <p><strong>Documents Enclosed:</strong> ${params.checklist.length ? params.checklist.map(esc).join('; ') : 'None ticked'}</p>

    <h2>9. Incubatee Declaration</h2>
    <p class="body-text">I / We declare, to the best of my / our knowledge and belief, that the information in this worksheet and its attachments is true, complete and accurate. I / We have disclosed all known creators, contributors, owners, third-party materials, funding sources, institutional resources, collaborations, prior disclosures, applications, agreements and restrictions relevant to the IP described.</p>
    <div class="sig-grid">
      <div><strong>For (startup / entity):</strong> ${esc(params.startupName)}<br/>Date &amp; Place: ${esc(new Date().toLocaleDateString())}, Chennai</div>
      <div class="sig-line"><strong>Authorised Signatory &amp; Company Seal</strong></div>
    </div>

    <h2>10. For AIF Office Use Only</h2>
    <table>
      <tr><th class="soft" style="width:36%;">Review Item</th><th class="soft">Remarks / Status</th></tr>
      <tr><td>Date received / reviewed by</td><td></td></tr>
      <tr><td>Disclosure completeness</td><td>&#9744; Complete &nbsp;&nbsp; &#9744; Clarification required</td></tr>
      <tr><td>Supporting documents verified</td><td>&#9744; Yes &nbsp;&nbsp; &#9744; No &nbsp;&nbsp; &#9744; Pending</td></tr>
      <tr><td>Potential ownership / conflict issues</td><td></td></tr>
      <tr><td>Review status and date</td><td></td></tr>
    </table>
    <p class="note">CONFIDENTIALITY: Handle this worksheet and attachments in accordance with AIF's applicable confidentiality, data-handling and IP policies.</p>
  `;
}

export function printApplicationAnnexure1(app: any): void {
  const s1 = app?.step1Details || {};
  const team = Array.isArray(app?.step2Team) ? app.step2Team : [];
  const s3 = app?.step3BusinessPlan || {};
  const primary = team[0] || {
    name: app?.applicantName || '',
    role: 'Founder',
    email: app?.applicantEmail || '',
    phone: '',
  };
  const html = buildAnnexure1PrintHtml({
    appCode: app?.applicationCode || 'AIF/SIA',
    startupName: s1.startupName || 'Untitled Startup',
    domain: s1.domain || '',
    teamSize: String(s1.teamSize || team.length || ''),
    registrationStatus: s1.registrationStatus || '',
    companyRegNumber: s1.companyRegNumber || '',
    panMasked: app?.panNumberMasked || '',
    primaryContact: {
      name: primary.name || '',
      role: primary.role || '',
      email: primary.email || '',
      phone: primary.phone || '',
    },
    otherFounders: team.slice(1).map((f: any) => ({
      name: f?.name || '',
      role: f?.role || '',
      email: f?.email || '',
      phone: f?.phone || '',
    })),
    endCustomers: s3.endCustomers || '',
    problemsSolved: s3.problemStatement || '',
    techSource: s3.techSource || '',
    techProtectionDetails: s3.techProtectionDetails || '',
    coreOffering: s3.coreOffering || s3.proposedSolution || '',
    authorizedCapital: s1.authorizedCapital || '',
    paidUpCapital: s1.paidUpCapital || '',
    shareholders: Array.isArray(s1.shareholders) ? s1.shareholders : [],
    turnover: {
      y1: s3.turnoverY1 || '',
      y2: s3.turnoverY2 || '',
      y3: s3.turnoverY3 || '',
    },
    revenueModel: s3.revenueModel || s3.currentRevenue || s3.anticipatedRevenue || '',
    noveltyFeatures: s3.noveltyFeatures || '',
    measurableOutcomes: s3.measurableOutcomes || '',
    marketScope: s3.marketScope || '',
    marketSize: s3.marketSize || '',
    gtmStrategies: s3.gtmStrategies || '',
    payingCustomers: s3.payingCustomers || '',
    businessPlanEnclosed: s3.businessPlanEnclosed || 'No',
  });
  printAifDocument('Annexure 1 — Startup Application Form', html, app?.applicationCode);
}

export function printApplicationIpWorksheet(app: any): void {
  const s1 = app?.step1Details || {};
  const team = Array.isArray(app?.step2Team) ? app.step2Team : [];
  const s4 = app?.step4IpDeclaration || {};
  const primary = team[0] || {};
  const html = buildIpWorksheetPrintHtml({
    appCode: app?.applicationCode || 'AIF/SIA',
    startupName: s1.startupName || 'Untitled Startup',
    entityAndRegNo: [s1.registrationStatus, s1.companyRegNumber].filter(Boolean).join(' — '),
    location: s1.location || '',
    representative: [primary.name || app?.applicantName, primary.role].filter(Boolean).join(', '),
    contact: [primary.email || app?.applicantEmail, primary.phone].filter(Boolean).join(' · '),
    projectTitle: s4.projectTitle || s1.startupName || '',
    ipItems: Array.isArray(s4.ipItems) ? s4.ipItems : [],
    contributors: Array.isArray(s4.contributors) ? s4.contributors : [],
    hasWrittenAssignment: s4.hasWrittenAssignment || 'No',
    assignmentDetails: s4.assignmentDetails || '',
    thirdPartyItems: Array.isArray(s4.thirdPartyItems) ? s4.thirdPartyItems : [],
    hasRestrictions: s4.hasLicenceRestrictions || 'No',
    fundingItems: Array.isArray(s4.fundingItems) ? s4.fundingItems : [],
    priorDisclosure: s4.previousDisclosures || '',
    existingPatents: s4.existingPatents || '',
    ipLegalStatus: s4.ipLegalStatus || '',
    ndasInPlace: s4.ndasInPlace || '',
    knownClaims: s4.knownClaims || '',
    commercialRoute: s4.commercialRoute || '',
    checklist: Array.isArray(s4.checklist) ? s4.checklist : [],
  });
  printAifDocument('IP Declaration Worksheet', html, app?.applicationCode);
}

