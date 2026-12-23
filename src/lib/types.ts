export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  phone: string | null;
  photoUrl: string | null;
  qrToken: string;
  category: string;
  department: string | null;
  academicYear: string | null;
  registerNumber: string | null;
  employeeId: string | null;
  designation: string | null;
  college: string | null;
  organization: string | null;
  status: string;
  roles: string[];
  createdAt?: string;
}

export interface Facility {
  id: number;
  name: string;
  category: string;
  location: string;
  capacity: number;
  description: string;
  hourlyRate: string;
  imageUrl: string | null;
  isAvailable: boolean;
  isPublic: boolean;
}

export interface Startup {
  id: number;
  founderUserId: number | null;
  name: string;
  logoUrl: string | null;
  domain: string;
  stage: string;
  teamSize: number;
  registrationStatus: string | null;
  location: string | null;
  website: string | null;
  description: string;
  productDetails: string | null;
  achievements: string | null;
  tenureMonths: number | null;
  isPublic: boolean;
  createdAt?: string;
}

export interface Mentor {
  id: number;
  userId: number | null;
  name: string;
  organization: string;
  designation: string;
  experienceYears: number | null;
  expertise: string;
  specialization: string | null;
  availability: string | null;
  bio: string | null;
  photoUrl: string | null;
  isPublic: boolean;
}

export interface IndustryPartner {
  id: number;
  organizationName: string;
  representativeName: string | null;
  designation: string | null;
  email: string | null;
  phone: string | null;
  sector: string;
  partnershipType: string;
  description: string | null;
  isPublic: boolean;
}

export interface EventItem {
  id: number;
  title: string;
  category: string;
  description: string;
  eventDate: string;
  eventTime: string;
  venue: string;
  capacity: number;
  imageUrl: string | null;
  status: string;
  isPublic: boolean;
}

export interface PublicCmsBlock {
  id: number;
  key: string;
  title: string;
  subtitle: string | null;
  body: string | null;
}

export interface PublicBootstrapData {
  facilities: Facility[];
  startups: Startup[];
  mentors: Mentor[];
  partners: IndustryPartner[];
  events: EventItem[];
  content: PublicCmsBlock[];
  stats: {
    startupsCount: number;
    mentorsCount: number;
    facilitiesCount: number;
    eventsCount: number;
  };
}

export const ROLE_LABELS: Record<string, string> = {
  super_admin: 'Super Admin',
  director: 'CEO / Director',
  incubation_manager: 'Incubation Manager',
  incubation_associate: 'Incubation Associate',
  office_staff: 'Office Staff (Admin)',
  security: 'Security / Reception',
  student: 'Student',
  faculty: 'Faculty',
  staff: 'Campus Staff',
  startup_founder: 'Startup Founder',
  innovator: 'Individual Innovator',
  mentor: 'Mentor',
  committee_member: 'Evaluation Committee',
  visitor: 'Visitor',
  industry_partner: 'Industry Partner',
};

export const ADMIN_ROLE_LIST = [
  'super_admin',
  'director',
  'incubation_manager',
  'incubation_associate',
  'office_staff',
];

export const STAGE_LABELS: Record<string, string> = {
  ideation: 'Ideation',
  pre_incubation: 'Pre-Incubation',
  prototype: 'Prototype',
  mvp: 'MVP',
  validation: 'Validation',
  commercialization: 'Commercialization',
  graduated: 'Graduated / Exit',
};

export const APP_STATUS_LABELS: Record<string, string> = {
  draft: 'Draft',
  submitted: 'Submitted',
  verification: 'Verification',
  screening: 'Initial Screening',
  committee_evaluation: 'Committee Evaluation',
  presentation: 'Presentation Scheduled',
  approved: 'Approved',
  approved_conditions: 'Approved with Conditions',
  deferred: 'Deferred',
  rejected: 'Rejected',
  info_required: 'Info Required',
};
