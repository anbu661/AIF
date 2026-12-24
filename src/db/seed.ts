import { count } from 'drizzle-orm';
import { db } from './index.ts';
import {
  agreementTemplates,
  announcementsResources,
  assets,
  events,
  facilities,
  galleryItems,
  industryPartners,
  mentors,
  publicContent,
  startups,
  systemSettings,
} from './schema.ts';
import { generateQrToken } from '../middleware/auth.ts';

let seedPromise: Promise<void> | null = null;

export async function ensureInstitutionalSeed(): Promise<void> {
  if (seedPromise) {
    return seedPromise;
  }
  seedPromise = runSeed().catch((err) => {
    seedPromise = null;
    console.error('Seed error:', err);
  });
  return seedPromise;
}

async function runSeed(): Promise<void> {
  const [facCount] = await db.select({ value: count() }).from(facilities);
  if ((facCount?.value ?? 0) === 0) {
    await db.insert(facilities).values([
      {
        name: 'AICTE-IDEA Lab & Rapid Prototyping Floor',
        category: 'Prototyping Lab',
        location: 'Block A, Ground Floor',
        capacity: 40,
        description:
          'Equipped with industrial FDM/SLA 3D printers, CO2 laser cutter, PCB milling stations, and electronics assembly workbenches for hardware validation.',
        hourlyRate: '0',
        imageUrl: '/src/assets/images/facility_idealab_1798017278113.jpg',
        isAvailable: true,
        isPublic: true,
      },
      {
        name: 'AIF Co-Working & Founder Lounge',
        category: 'Co-Working Space',
        location: 'AIF Center, 2nd Floor',
        capacity: 60,
        description:
          'Dedicated hot desks, lockable team bays, high-speed fiber connectivity, and breakout whiteboards designed for pre-incubated and incubated teams.',
        hourlyRate: '0',
        imageUrl: '/src/assets/images/facility_coworking_1798017281493.jpg',
        isAvailable: true,
        isPublic: true,
      },
      {
        name: 'IoT, Robotics & Embedded Testing Lab',
        category: 'IoT & Engineering Lab',
        location: 'Block C, 1st Floor',
        capacity: 30,
        description:
          'Precision digital oscilloscopes, programmable power supplies, microcontroller dev kits, edge AI boards, and robotic arm test benches.',
        hourlyRate: '250',
        imageUrl: '/src/assets/images/facility_iot_lab_1798017277013.jpg',
        isAvailable: true,
        isPublic: true,
      },
      {
        name: 'Executive Boardroom & Pitch Suite',
        category: 'Conference Room',
        location: 'AIF Center, 3rd Floor',
        capacity: 22,
        description:
          'Acoustic glass-walled meeting room featuring 4K wireless presentation, video conferencing for investor calls, and evaluation committee reviews.',
        hourlyRate: '500',
        imageUrl: '/src/assets/images/facility_coworking_1798017281493.jpg',
        isAvailable: true,
        isPublic: true,
      },
      {
        name: 'Digital Fabrication & CNC Workshop',
        category: 'Fabrication Facility',
        location: 'Mechanical Annex',
        capacity: 25,
        description:
          'Precision machining, aluminum extrusion rigs, sheet metal bending, and composite enclosure fabrication supported by technical lab engineers.',
        hourlyRate: '400',
        imageUrl: '/src/assets/images/facility_idealab_1798017278113.jpg',
        isAvailable: true,
        isPublic: true,
      },
      {
        name: 'Innovation Auditorium & Training Hall',
        category: 'Training Room',
        location: 'Main Block, Level 1',
        capacity: 180,
        description:
          'Tiered seminar auditorium configured for Demo Days, national hackathons, entrepreneurship workshops, and industry roundtables.',
        hourlyRate: '1500',
        imageUrl: '/src/assets/images/event_pitch_day_1798017279849.jpg',
        isAvailable: true,
        isPublic: true,
      },
    ]);
  }

  const [mentorCount] = await db.select({ value: count() }).from(mentors);
  if ((mentorCount?.value ?? 0) === 0) {
    await db.insert(mentors).values([
      {
        name: 'Dr. S. Raghavan',
        organization: 'Agni College of Technology',
        designation: 'Director & Chief Innovation Mentor',
        experienceYears: 22,
        expertise: 'DeepTech, Embedded Systems, Patent Strategy',
        specialization: 'Hardware Commercialization & Institutional IP',
        availability: 'Mon, Wed, Fri · 2:00 PM – 5:00 PM',
        bio: 'Guides early-stage engineering teams through TRL progression, AICTE grants, and patent filing.',
        isPublic: true,
      },
      {
        name: 'Meera Sundaram',
        organization: 'Southern Ventures Capital',
        designation: 'Partner — Seed & Climate Tech',
        experienceYears: 14,
        expertise: 'Fundraising, Unit Economics, Go-To-Market',
        specialization: 'B2B SaaS & Clean Energy Ventures',
        availability: 'Tue & Thu · 3:00 PM – 6:00 PM',
        bio: 'Former operator advising university spinouts on seed readiness, customer discovery, and financial modeling.',
        isPublic: true,
      },
      {
        name: 'Karthik Narayanan',
        organization: 'Kovai Precision Systems',
        designation: 'VP of Product Engineering',
        experienceYears: 18,
        expertise: 'DFM, Industrial Automation, Supply Chain',
        specialization: 'Hardware Prototyping to Batch Production',
        availability: 'Fridays · 10:00 AM – 1:00 PM',
        bio: 'Supports founders transitioning prototypes into reliable, manufacturable industrial assemblies.',
        isPublic: true,
      },
      {
        name: 'Ananya Krishnan',
        organization: 'LexIP Advisory Chennai',
        designation: 'Senior Patent Attorney',
        experienceYears: 11,
        expertise: 'Patents, Trademarks, Founder Agreements',
        specialization: 'Software & Biomedical Intellectual Property',
        availability: 'Wednesdays · 11:00 AM – 4:00 PM',
        bio: 'Specializes in prior-art searches, provisional filings, licensing structures, and NDA compliance.',
        isPublic: true,
      },
    ]);
  }

  const [partnerCount] = await db.select({ value: count() }).from(industryPartners);
  if ((partnerCount?.value ?? 0) === 0) {
    await db.insert(industryPartners).values([
      {
        organizationName: 'Bharat Electronics Innovation Cell',
        representativeName: 'Vikramaditya Rao',
        designation: 'Head of Academic Collaborations',
        email: 'collab@bel-innovation.example.org',
        phone: '+91 44 2680 1120',
        sector: 'Aerospace & Defense Electronics',
        partnershipType: 'R&D & Pilot Deployment',
        description: 'Co-sponsors student embedded hardware challenges and offers lab validation access.',
        isPublic: true,
      },
      {
        organizationName: 'Tamil Nadu Smart Mobility Guild',
        representativeName: 'Priya Balasubramanian',
        designation: 'Program Director',
        email: 'partners@tnsmg.example.org',
        phone: '+91 44 2680 4450',
        sector: 'EV & Clean Mobility',
        partnershipType: 'Industry Mentorship & Testing',
        description: 'Provides EV telemetry testbeds, regulatory briefings, and pilot fleet introductions.',
        isPublic: true,
      },
      {
        organizationName: 'Zentrix Cloud Systems',
        representativeName: 'Arjun Menon',
        designation: 'Director, Startup Ecosystem',
        email: 'startups@zentrixcloud.example.org',
        phone: '+91 44 2680 7810',
        sector: 'Cloud Infrastructure & AI',
        partnershipType: 'Technology Credits & Workshops',
        description: 'Delivers cloud architecture clinics and engineering credits for incubated digital startups.',
        isPublic: true,
      },
      {
        organizationName: 'Apex Medical Diagnostics',
        representativeName: 'Dr. Kavitha Nair',
        designation: 'Clinical Research Lead',
        email: 'research@apexmed.example.org',
        phone: '+91 44 2680 9901',
        sector: 'Healthcare & MedTech',
        partnershipType: 'Clinical Validation & Advisory',
        description: 'Advises health-tech founders on usability studies, CDSCO pathways, and hospital trials.',
        isPublic: true,
      },
    ]);
  }

  const [startupCount] = await db.select({ value: count() }).from(startups);
  if ((startupCount?.value ?? 0) === 0) {
    await db.insert(startups).values([
      {
        name: 'VayuGrid Analytics',
        domain: 'CleanTech & Energy',
        stage: 'validation',
        teamSize: 6,
        registrationStatus: 'Private Limited',
        location: 'Chennai, Tamil Nadu',
        website: 'https://vayugrid.example.in',
        description:
          'Edge-based microgrid forecasting and automated power-factor correction sensors tailored for mid-sized textile and manufacturing units.',
        productDetails: 'LoRaWAN current-sensing node with real-time tariff optimization console.',
        achievements: 'Pilot deployed across 4 industrial plants in Ambattur; 1 patent filed.',
        tenureMonths: 24,
        isPublic: true,
      },
      {
        name: 'AgriSense Robotics',
        domain: 'AgriTech & IoT',
        stage: 'mvp',
        teamSize: 5,
        registrationStatus: 'LLP',
        location: 'Thalambur, Chennai',
        website: 'https://agrisense.example.in',
        description:
          'Autonomous solar-powered soil-health scouting rover and precision drip-irrigation controller reducing water consumption by up to 32%.',
        productDetails: 'NPK & moisture probe array with Tamil-language farmer mobile companion.',
        achievements: 'Winner of Tamil Nadu Smart Farming Ideathon 2026.',
        tenureMonths: 18,
        isPublic: true,
      },
      {
        name: 'MedNova Diagnostics',
        domain: 'HealthTech & BioMed',
        stage: 'prototype',
        teamSize: 4,
        registrationStatus: 'Pre-Incorporation',
        location: 'Chennai, Tamil Nadu',
        website: '',
        description:
          'Low-cost point-of-care retinal imaging attachment engineered for rural primary health centers using standard smartphone optics.',
        productDetails: '3D-printed optical cradle fabricated inside the AICTE-IDEA Lab.',
        achievements: 'Shortlisted for national university MedTech grant.',
        tenureMonths: 12,
        isPublic: true,
      },
      {
        name: 'KovaiDock Automation',
        domain: 'Robotics & Industry 4.0',
        stage: 'commercialization',
        teamSize: 9,
        registrationStatus: 'Private Limited',
        location: 'Chennai, Tamil Nadu',
        website: 'https://kovaidock.example.in',
        description:
          'Modular automated guided pallet carts and warehouse inventory scanning software for regional electronics logistics hubs.',
        productDetails: 'SLAM navigation chassis with fleet scheduling console.',
        achievements: 'First commercial batch of 6 units shipped; ₹42L revenue in FY26.',
        tenureMonths: 24,
        isPublic: true,
      },
    ]);
  }

  const [eventCount] = await db.select({ value: count() }).from(events);
  if ((eventCount?.value ?? 0) === 0) {
    await db.insert(events).values([
      {
        title: 'AIF Annual Demo Day & Investor Connect 2026',
        category: 'Pitch Day',
        description:
          'Cohort startups present validated prototypes and revenue milestones to angel networks, seed funds, and corporate innovation leads.',
        eventDate: '2027-01-24',
        eventTime: '10:00 AM',
        venue: 'Innovation Auditorium, Main Block',
        capacity: 180,
        imageUrl: '/src/assets/images/event_pitch_day_1798017279849.jpg',
        status: 'upcoming',
        isPublic: true,
      },
      {
        title: 'Hardware Prototyping & PCB Design Bootcamp',
        category: 'Workshop',
        description:
          'Three-day hands-on workshop covering KiCad layout, SMD soldering, enclosure 3D printing, and sensor calibration in the IDEA Lab.',
        eventDate: '2027-02-06',
        eventTime: '09:30 AM',
        venue: 'AICTE-IDEA Lab, Block A',
        capacity: 40,
        imageUrl: '/src/assets/images/facility_idealab_1798017278113.jpg',
        status: 'upcoming',
        isPublic: true,
      },
      {
        title: 'Agni Smart Campus Ideathon',
        category: 'Ideathon',
        description:
          'Inter-departmental innovation sprint focused on campus sustainability, smart mobility, assistive technology, and industrial IoT.',
        eventDate: '2027-02-18',
        eventTime: '09:00 AM',
        venue: 'AIF Co-Working Lounge',
        capacity: 120,
        imageUrl: '/src/assets/images/facility_coworking_1798017281493.jpg',
        status: 'upcoming',
        isPublic: true,
      },
    ]);
  }

  const [assetCount] = await db.select({ value: count() }).from(assets);
  if ((assetCount?.value ?? 0) === 0) {
    await db.insert(assets).values([
      {
        assetCode: 'AST-3DP-001',
        name: 'Bambu Lab X1E Industrial 3D Printer',
        category: 'Additive Manufacturing',
        qrToken: generateQrToken('AST'),
        specifications: '256×256×256 mm build volume, dual-chamber filtration, carbon-fiber ready',
        location: 'AICTE-IDEA Lab, Bay 1',
        department: 'Mechanical & Prototyping',
        status: 'available',
        lastMaintenanceDate: '2026-11-18',
      },
      {
        assetCode: 'AST-LSR-002',
        name: 'Epilog Fusion CO2 Laser Cutter',
        category: 'Fabrication',
        qrToken: generateQrToken('AST'),
        specifications: '60W CO2 tube, 812×508 mm bed, acrylic/wood/anodized aluminum engraving',
        location: 'AICTE-IDEA Lab, Enclosed Bay',
        department: 'AICTE-IDEA Lab',
        status: 'available',
        lastMaintenanceDate: '2026-12-01',
      },
      {
        assetCode: 'AST-OSC-003',
        name: 'Keysight InfiniiVision 4-Ch Oscilloscope',
        category: 'Testing Instrument',
        qrToken: generateQrToken('AST'),
        specifications: '200 MHz bandwidth, 5 GSa/s, protocol decode',
        location: 'IoT & Embedded Lab, Bench 4',
        department: 'ECE / Robotics',
        status: 'in_use',
        lastMaintenanceDate: '2026-10-25',
      },
      {
        assetCode: 'AST-GPU-004',
        name: 'Edge AI Compute Workstation',
        category: 'Computing',
        qrToken: generateQrToken('AST'),
        specifications: 'Dual RTX workstation GPU, 128 GB RAM, CUDA robotics stack',
        location: 'AIF Co-Working Server Rack',
        department: 'CSE / AI Cell',
        status: 'available',
        lastMaintenanceDate: '2026-12-10',
      },
    ]);
  }

  const [cmsCount] = await db.select({ value: count() }).from(publicContent);
  if ((cmsCount?.value ?? 0) === 0) {
    await db.insert(publicContent).values([
      {
        key: 'hero',
        title: 'Innovate. Incubate. Grow.',
        subtitle: 'Agni Incubation Foundation · Agni College of Technology',
        body: 'A centralized institutional ecosystem supporting student innovators, faculty researchers, early-stage founders, mentors, and industry partners from first prototype to commercial venture.',
      },
      {
        key: 'mission',
        title: 'Our Mission',
        subtitle: 'Building resilient deep-tech and engineering ventures in Tamil Nadu',
        body: 'To nurture entrepreneurial capability through structured pre-incubation, hands-on prototyping labs, committed industry mentoring, intellectual property protection, and transparent institutional governance.',
      },
      {
        key: 'vision',
        title: 'Our Vision',
        subtitle: 'Recognized center for applied research commercialization',
        body: 'To establish a nationally benchmarked campus incubation hub where academic discovery translates seamlessly into sustainable products, skilled employment, and societal impact.',
      },
    ]);
  }

  const [settingsCount] = await db.select({ value: count() }).from(systemSettings);
  if ((settingsCount?.value ?? 0) === 0) {
    await db.insert(systemSettings).values([
      {
        key: 'attendance_policy',
        value: {
          workStart: '09:00',
          workEnd: '17:30',
          lateThresholdMinutes: 15,
          earlyExitMinutes: 20,
          policyName: 'Standard Incubation Hours (09:00–17:30)',
        },
      },
      {
        key: 'incubation_policy',
        value: {
          defaultTenureMonths: 24,
          maxExtensionMonths: 12,
          requireIpDeclaration: true,
          autoApproveEnabled: false,
        },
      },
      {
        key: 'fee_policy',
        value: {
          studentExemption: true,
          facultyExemption: true,
          chargeExternalBookings: true,
          currency: 'INR',
        },
      },
      {
        key: 'application_config',
        value: {
          requirePanDocument: true,
          requireCompanyDocsIfRegistered: true,
          additionalFields: [],
        },
      },
    ]);
  }

  const existingTpls = await db.select({ name: agreementTemplates.name }).from(agreementTemplates);
  const existingTplNames = new Set(existingTpls.map((t) => t.name));
  const officialTemplates = [
      {
        name: 'AIF Official Startup Incubation Agreement (Policy v3.0)',
        version: '3.0',
        isActive: true,
        bodyTemplate: `INCUBATION & INFRASTRUCTURE SUPPORT AGREEMENT
(Governed by Agni Incubation Foundation Policy — Detailed Business Plan)

Agreement Date: {{date}}
Application Reference: {{application_code}}

THIS AGREEMENT is executed between:
1. AGNI INCUBATION FOUNDATION ("AIF"), a Section 8 Company under the Companies Act, 2013, promoted by Agni College of Technology (Autonomous), OMR, Thalambur, Chennai – 600 130 (Phone: 044 4997 2901, Email: aif@act.edu.in); AND
2. {{startup_name}} ("Incubatee"), represented by its Authorised Founder / Director {{founder_name}} ({{email}}), operating in the domain of {{domain}} with a team size of {{team_size}} member(s) based in {{location}}.
Applicant PAN (Masked Verification Reference): {{pan_masked}}.

1. INCUBATION TENURE & EXTENSION
Incubation support is granted for an initial period of TWO (2) YEARS from the date of execution. One (1) extension of up to SIX (6) MONTHS may be granted at the sole discretion of the Institute based on milestone performance and compliance.

2. INFRASTRUCTURE, MENTORING & SUPPORT
AIF provides access to pre-incubation / co-working space, conference facilities, AICTE-IDEA Lab prototyping & fabrication tools (3D printing, laser cutting, IoT & testing labs), high-speed internet, IP guidance, and industry linkages (including Garuda Aerospace, MiPhi Semiconductors Pvt. Ltd., Deepam Hospitals & NIKMED).
It is mandatory for the Incubatee to select ONE (1) faculty member from ACT as mentor to guide product development; an optional industry mentor may also be selected from AIF's database.

3. ANNUAL REGISTRATION FEE & CONSIDERATION
• Annual Registration Fee: Rs. 3,000/- (Rupees Three Thousand only) payable at execution of this Agreement and thereafter within fifteen (15) days of the beginning of each year. Exempted for Students and Faculty Members of Agni College of Technology (ACT).
• Consideration / Equity Participation: AIF charges service fees and/or obtains 2% to 5% equity in the incubated venture in exchange for infrastructure, seed funding support, mentoring, and IP services (exemptions may apply to ACT students/faculty as per AIF policy).

4. SEED FUNDING & EXTERNAL FUNDING
Registered companies may apply for AIF Seed Fund support after THREE (3) MONTHS from admission, subject to fund availability, merit evaluation, and Seed Fund Guidelines. Admission to AIF does not automatically entitle any company to Seed Funding.

5. PERIODIC ASSESSMENT, ACCOUNTING & COMPLIANCE
• The Incubatee shall submit an annual audited Profit & Loss Statement and unaudited quarterly activity reports, along with periodic (weekly/monthly) milestone updates on the AIF portal.
• Books of accounts shall remain open for inspection by AIF's empanelled Chartered Accountants. Companies Act, 2013 compliances are binding, with quarterly compliance reporting mandatory.

6. INTELLECTUAL PROPERTY RIGHTS & CONFIDENTIALITY (NDA)
• The Incubatee must submit a complete IP Declaration Worksheet at admission disclosing all existing IP, contributors, third-party/open-source dependencies, and institutional resources.
• Prior written approval from AIF is required to use any AIF/ACT patents, software, designs, or developed products. The Incubatee shall notify AIF of any student/faculty contributions, campus lab usage, or joint IP commercialization.
• Both parties shall maintain strict confidentiality of business plans, technical data, and proprietary information, except where disclosure is required by law.

7. EXIT & TERMINATION CONDITIONS
An Incubatee company shall exit AIF upon: (a) completion of two years' stay (without approved extension); (b) underperformance or non-viability as determined by AIF; (c) irresolvable promoter disputes; (d) violation of any AIF policy; (e) merger, acquisition, amalgamation, or reorganization materially altering the company's profile; (f) change in promoters/founders without AIF concurrence; (g) change of more than 50% equity ownership without prior AIF approval; or (h) any other reason deemed necessary by AIF, whose decision shall be final.

8. LIABILITY, ELIGIBILITY & CONFLICT OF INTEREST
• The Incubatee is solely responsible for its business operations, statutory obligations, taxes, employment matters, and contractual liabilities. AIF bears no liability for independent incubatee activities.
• Government employees require a valid No Objection Certificate (NOC). Ventures engaged primarily in imparting educational/vocational training courses are ineligible.
• Any actual or potential conflict of interest must be disclosed immediately; the decision of the Institute's competent authority shall be final and binding.

IN WITNESS WHEREOF, both parties accept and execute this Agreement through verified electronic signature or signed hardcopy uploaded to the official AIF repository.

For Agni Incubation Foundation (AIF): CEO / Authorised Signatory
For {{startup_name}}: {{founder_name}}`,
      },
      {
        name: 'AIF Non-Disclosure & IP Confidentiality Agreement (NDA)',
        version: '1.0',
        isActive: true,
        bodyTemplate: `MUTUAL NON-DISCLOSURE & IP CONFIDENTIALITY AGREEMENT

Date: {{date}}
Application Reference: {{application_code}}

Between AGNI INCUBATION FOUNDATION ("AIF"), OMR, Thalambur, Chennai – 600 130, and {{startup_name}} (represented by {{founder_name}}, {{email}}).

1. CONFIDENTIAL INFORMATION
All business plans, Annexure 1 submissions, financial projections, technical documentation, prototypes, source code, and IP Declaration Worksheets disclosed during evaluation and incubation shall be treated as strictly confidential.

2. PERMITTED USE
Information shall be accessed solely by authorized AIF personnel, faculty mentors, and Evaluation Committee members for evaluation, mentoring, and incubation governance.

3. EXCLUSIONS & LEGAL REQUIREMENT
Neither party shall disclose confidential information to third parties without prior written consent, except where required by applicable law, statutory audit, or government regulatory authority.

4. IP OWNERSHIP CLARIFICATION
Disclosure under this NDA does not grant, transfer, or assign ownership of any Intellectual Property unless mutually agreed in writing under a separate IP licensing or assignment agreement.

For Agni Incubation Foundation: CEO / Authorised Signatory
For {{startup_name}}: {{founder_name}}`,
      },
  ];
  const missingTemplates = officialTemplates.filter((t) => !existingTplNames.has(t.name));
  if (missingTemplates.length > 0) {
    await db.insert(agreementTemplates).values(missingTemplates);
  }

  const [galCount] = await db.select({ value: count() }).from(galleryItems);
  if ((galCount?.value ?? 0) === 0) {
    await db.insert(galleryItems).values([
      {
        title: 'AIF Innovation Center Campus',
        caption: 'Agni College of Technology incubation hub and founder workspace.',
        category: 'Campus',
        imageUrl: '/src/assets/images/hero_aif_innovation_1798017279528.jpg',
        eventDate: '2026-10-12',
        sortOrder: 1,
        isActive: true,
      },
      {
        title: 'AICTE-IDEA Lab Prototyping Sprint',
        caption: 'Hands-on 3D printing, laser cutting, and PCB hardware fabrication.',
        category: 'Labs',
        imageUrl: '/src/assets/images/facility_idealab_1798017278113.jpg',
        eventDate: '2026-11-04',
        sortOrder: 2,
        isActive: true,
      },
      {
        title: 'Founder Co-Working Lounge',
        caption: 'Dedicated collaboration bays and mentoring tables for startup cohorts.',
        category: 'Facilities',
        imageUrl: '/src/assets/images/facility_coworking_1798017281493.jpg',
        eventDate: '2026-11-19',
        sortOrder: 3,
        isActive: true,
      },
      {
        title: 'IoT & Robotics Validation Floor',
        caption: 'Precision testing benches for edge AI and industrial robotics teams.',
        category: 'Hardware',
        imageUrl: '/src/assets/images/facility_iot_lab_1798017277013.jpg',
        eventDate: '2026-11-28',
        sortOrder: 4,
        isActive: true,
      },
      {
        title: 'Annual Demo Day & Investor Connect',
        caption: 'Incubated founders pitching live prototypes to investors and industry leaders.',
        category: 'Events',
        imageUrl: '/src/assets/images/event_pitch_day_1798017279849.jpg',
        eventDate: '2026-12-10',
        sortOrder: 5,
        isActive: true,
      },
    ]);
  }

  const [annCount] = await db.select({ value: count() }).from(announcementsResources);
  if ((annCount?.value ?? 0) === 0) {
    await db.insert(announcementsResources).values([
      {
        title: 'Startup Incubation Cohort 2027 — Guidelines & Procedure',
        category: 'guideline',
        body: 'All Agni College students, external student teams, individual innovators, and existing startups may apply via the Startup Incubation Application wizard. Complete founder details, masked PAN verification, business plan, and IP declaration before submitting.',
        targetAudience: 'all',
        isPublished: true,
      },
      {
        title: 'Mandatory Document Checklist for Incubation Approval',
        category: 'document_req',
        body: 'Prepare: (1) Founder government ID / PAN verification copy, (2) Team resumes or institutional ID, (3) Pitch deck or concise business plan, (4) Certificate of Incorporation / LLP deed if already registered, and (5) Signed IP disclosure declaration.',
        targetAudience: 'startups',
        isPublished: true,
      },
      {
        title: 'AICTE-IDEA Lab Safety & Equipment Booking Rules',
        category: 'rules',
        body: 'Lab access requires an active AIF QR Digital ID and an approved facility booking slot. Report equipment anomalies to technical staff immediately after use.',
        targetAudience: 'students',
        isPublished: true,
      },
      {
        title: 'Weekly & Monthly Startup Progress Reporting Policy',
        category: 'procedure',
        body: 'Approved incubated startups must submit weekly activity updates and comprehensive monthly progress reports through the Incubated Startup Dashboard for mentor and evaluator review.',
        targetAudience: 'startups',
        isPublished: true,
      },
    ]);
  }
}
