import { count } from 'drizzle-orm';
import { db } from './index.ts';
import {
  assets,
  events,
  facilities,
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
    ]);
  }
}
