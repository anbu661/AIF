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
  linkedinUrl?: string | null;
  portfolioUrl?: string | null;
  companyWebsiteUrl?: string | null;
  githubUrl?: string | null;
  otherLinks?: string | null;
  showSocialLinks?: boolean;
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
  linkedinUrl?: string | null;
  founderLinkedinUrl?: string | null;
  founderWebsiteUrl?: string | null;
  cohortType?: string;
  sortOrder?: number;
  description: string;
  productDetails: string | null;
  achievements: string | null;
  tenureMonths: number | null;
  incubationYear: number | null;
  founderNames: string | null;
  isFeatured: boolean;
  approvalStatus: string;
  isActive: boolean;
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
  onlineLink?: string | null;
  capacity: number;
  registrationOpenDate?: string | null;
  registrationCloseDate?: string | null;
  eligibility?: string | null;
  teamSizeMin?: number | null;
  teamSizeMax?: number | null;
  terms?: string | null;
  contactDetails?: string | null;
  imageUrl: string | null;
  status: string;
  isPublic: boolean;
}

export interface GalleryItem {
  id: number;
  title: string;
  caption: string | null;
  category: string;
  imageUrl: string;
  eventDate: string | null;
  isActive: boolean;
  sortOrder: number;
  createdAt?: string;
}

export interface AnnouncementResource {
  id: number;
  title: string;
  category: string;
  body: string;
  fileName: string | null;
  fileUrl: string | null;
  targetAudience: string;
  isPublished: boolean;
  createdBy?: number | null;
  createdAt?: string;
}

export interface AgreementTemplate {
  id: number;
  name: string;
  version: string;
  bodyTemplate: string;
  isActive: boolean;
  uploadedBy?: number | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface Agreement {
  id: number;
  agreementCode: string;
  applicationId: number;
  startupId: number | null;
  userId: number;
  templateId: number | null;
  templateVersion: string;
  title: string;
  populatedBody: string;
  status: string;
  signerName: string | null;
  signerEmail: string | null;
  signatureMethod: string | null;
  signatureEvidence: string | null;
  verifiedBy?: number | null;
  verifiedAt?: string | null;
  approvedBy?: number | null;
  approvedAt?: string | null;
  signedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface StartupReport {
  id: number;
  startupId: number;
  period: string;
  reportType: string;
  activitySummary: string;
  productProgress: string | null;
  businessUpdates: string | null;
  achievements: string | null;
  challenges: string | null;
  revenueAmount: string | null;
  fundingRaised: string | null;
  ipFiledCount: number | null;
  jobsCreated: number | null;
  marketValidation: string | null;
  evaluatorFeedback: string | null;
  status: string;
  reviewedBy?: number | null;
  reviewedAt?: string | null;
  submittedBy?: number | null;
  createdAt?: string;
}

export interface ApplicationConfigField {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'select' | 'number';
  required: boolean;
  options?: string[];
  placeholder?: string;
}

export interface ApplicationConfig {
  requirePan: boolean;
  requireIdDoc: boolean;
  requireCompanyRegForExisting: boolean;
  additionalFields: ApplicationConfigField[];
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
  gallery: GalleryItem[];
  announcements: AnnouncementResource[];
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
  agni_student: 'Agni College Student',
  other_college_student: 'Other College Student',
  faculty: 'Faculty',
  staff: 'Campus Staff',
  startup_founder: 'Startup Founder',
  existing_company: 'Existing Company',
  innovator: 'Individual Innovator',
  mentor: 'Mentor',
  committee_member: 'Evaluator / Committee',
  visitor: 'Visitor',
  industry_partner: 'Industry Partner',
};

export const CATEGORY_LABELS: Record<string, string> = {
  agni_student: 'Agni College Student',
  other_college_student: 'Other College Student',
  student: 'Student',
  faculty: 'Faculty',
  staff: 'Staff',
  startup_founder: 'New Startup / Founder',
  existing_company: 'Existing Company',
  innovator: 'Individual Innovator',
  mentor: 'Mentor',
  industry_partner: 'Industry Partner',
  visitor: 'Visitor',
};

export const APPLICANT_TYPE_LABELS: Record<string, string> = {
  agni_student: 'Agni College Student',
  other_college_student: 'Other College Student',
  existing_company: 'Existing Registered Company',
  new_founder: 'New Founder',
  existing_startup: 'Existing Startup',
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
  verification: 'Document Verification',
  screening: 'Initial Evaluation',
  committee_evaluation: 'Committee Review',
  presentation: 'Meeting / Interview',
  agreement_pending: 'Agreement Signing',
  agreement_signed: 'Agreement Signed',
  approved: 'Final Approval',
  approved_conditions: 'Approved with Conditions',
  deferred: 'Deferred',
  rejected: 'Rejected',
  info_required: 'Correction Required',
};

export const TRACKING_STEPS = [
  { id: 'registration_started', label: 'Registration Started' },
  { id: 'submitted', label: 'Application Submitted' },
  { id: 'verification', label: 'Document Verification' },
  { id: 'screening', label: 'Initial Evaluation' },
  { id: 'committee_evaluation', label: 'Committee Review' },
  { id: 'presentation', label: 'Meeting / Interview' },
  { id: 'agreement_generation', label: 'Agreement Generation' },
  { id: 'agreement_signing', label: 'Agreement Signing' },
  { id: 'approved', label: 'Final Approval' },
  { id: 'onboarding', label: 'Incubation Onboarding' },
] as const;
