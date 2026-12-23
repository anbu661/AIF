import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

// 1. Central User Identity
export const users = pgTable(
  'users',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull().unique(),
    email: text('email').notNull(),
    fullName: text('full_name').notNull(),
    phone: text('phone').default(''),
    photoUrl: text('photo_url').default(''),
    qrToken: text('qr_token').notNull().unique(),
    category: text('category').notNull().default('student'),
    department: text('department').default(''),
    academicYear: text('academic_year').default(''),
    registerNumber: text('register_number').default(''),
    employeeId: text('employee_id').default(''),
    designation: text('designation').default(''),
    college: text('college').default('Agni College of Technology'),
    organization: text('organization').default(''),
    status: text('status').notNull().default('active'), // pending | active | suspended | rejected
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    emailIdx: index('users_email_idx').on(table.email),
    regNoIdx: index('users_reg_no_idx').on(table.registerNumber),
    statusIdx: index('users_status_idx').on(table.status),
  }),
);

// 2. Multi-Role Assignment (one central identity, multiple authorized roles)
export const userRoles = pgTable(
  'user_roles',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    role: text('role').notNull(),
    assignedBy: integer('assigned_by'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    userRoleUnique: uniqueIndex('user_roles_user_role_uidx').on(table.userId, table.role),
  }),
);

// 3. Category Registrations
export const registrations = pgTable(
  'registrations',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
    referenceCode: text('reference_code').notNull().unique(),
    category: text('category').notNull(), // student | faculty | startup_founder | innovator | mentor | industry_partner | visitor
    applicantName: text('applicant_name').notNull(),
    applicantEmail: text('applicant_email').notNull(),
    applicantPhone: text('applicant_phone').default(''),
    department: text('department').default(''),
    organization: text('organization').default(''),
    status: text('status').notNull().default('pending'), // pending | approved | rejected
    formData: jsonb('form_data').$type<Record<string, unknown>>().notNull().default({}),
    reviewNotes: text('review_notes').default(''),
    reviewedBy: integer('reviewed_by'),
    reviewedAt: timestamp('reviewed_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    statusIdx: index('registrations_status_idx').on(table.status),
    catIdx: index('registrations_category_idx').on(table.category),
  }),
);

// 4. Incubated & Approved Startups
export const startups = pgTable(
  'startups',
  {
    id: serial('id').primaryKey(),
    founderUserId: integer('founder_user_id').references(() => users.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    logoUrl: text('logo_url').default(''),
    domain: text('domain').notNull(),
    stage: text('stage').notNull().default('ideation'), // ideation | pre_incubation | prototype | mvp | validation | commercialization | graduated
    teamSize: integer('team_size').notNull().default(1),
    registrationStatus: text('registration_status').default('Unregistered'),
    location: text('location').default('Chennai, Tamil Nadu'),
    website: text('website').default(''),
    description: text('description').notNull(),
    productDetails: text('product_details').default(''),
    achievements: text('achievements').default(''),
    tenureMonths: integer('tenure_months').default(24),
    isPublic: boolean('is_public').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    domainIdx: index('startups_domain_idx').on(table.domain),
    stageIdx: index('startups_stage_idx').on(table.stage),
  }),
);

// 5. Five-Step Startup Incubation Applications
export const startupApplications = pgTable(
  'startup_applications',
  {
    id: serial('id').primaryKey(),
    applicationCode: text('application_code').notNull().unique(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    status: text('status').notNull().default('draft'), // draft | submitted | verification | screening | committee_evaluation | presentation | approved | approved_conditions | deferred | rejected | info_required
    currentStep: integer('current_step').notNull().default(1),
    step1Details: jsonb('step1_details').$type<Record<string, unknown>>().notNull().default({}),
    step2Team: jsonb('step2_team').$type<Array<Record<string, unknown>>>().notNull().default([]),
    step3BusinessPlan: jsonb('step3_business_plan').$type<Record<string, unknown>>().notNull().default({}),
    step4IpDeclaration: jsonb('step4_ip_declaration').$type<Record<string, unknown>>().notNull().default({}),
    declarationAccepted: boolean('declaration_accepted').notNull().default(false),
    decisionNotes: text('decision_notes').default(''),
    decidedBy: integer('decided_by'),
    decidedAt: timestamp('decided_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    statusIdx: index('startup_apps_status_idx').on(table.status),
    userIdx: index('startup_apps_user_idx').on(table.userId),
  }),
);

// 6. Committee Evaluations
export const evaluations = pgTable(
  'evaluations',
  {
    id: serial('id').primaryKey(),
    applicationId: integer('application_id')
      .references(() => startupApplications.id, { onDelete: 'cascade' })
      .notNull(),
    evaluatorUserId: integer('evaluator_user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    evaluatorName: text('evaluator_name').notNull(),
    innovationScore: integer('innovation_score').notNull().default(0),
    marketScore: integer('market_score').notNull().default(0),
    teamScore: integer('team_score').notNull().default(0),
    feasibilityScore: integer('feasibility_score').notNull().default(0),
    conflictOfInterest: boolean('conflict_of_interest').notNull().default(false),
    comments: text('comments').default(''),
    recommendation: text('recommendation').notNull().default('info_required'), // approved | approved_conditions | deferred | rejected | info_required
    presentationDate: text('presentation_date').default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    appIdx: index('evaluations_app_idx').on(table.applicationId),
  }),
);

// 7. Incubation Milestones
export const milestones = pgTable('milestones', {
  id: serial('id').primaryKey(),
  startupId: integer('startup_id')
    .references(() => startups.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  description: text('description').default(''),
  startDate: text('start_date').notNull(),
  targetDate: text('target_date').notNull(),
  assignedTo: text('assigned_to').default(''),
  deliverables: text('deliverables').default(''),
  progressPct: integer('progress_pct').notNull().default(0),
  mentorFeedback: text('mentor_feedback').default(''),
  status: text('status').notNull().default('in_progress'), // not_started | in_progress | submitted | approved | delayed
  delayReason: text('delay_reason').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 8. Periodic Startup Reports
export const startupReports = pgTable('startup_reports', {
  id: serial('id').primaryKey(),
  startupId: integer('startup_id')
    .references(() => startups.id, { onDelete: 'cascade' })
    .notNull(),
  period: text('period').notNull(),
  activitySummary: text('activity_summary').notNull(),
  productProgress: text('product_progress').default(''),
  revenueAmount: numeric('revenue_amount', { precision: 12, scale: 2 }).default('0'),
  fundingRaised: numeric('funding_raised', { precision: 12, scale: 2 }).default('0'),
  ipFiledCount: integer('ip_filed_count').default(0),
  jobsCreated: integer('jobs_created').default(0),
  marketValidation: text('market_validation').default(''),
  submittedBy: integer('submitted_by'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 9. Mentors
export const mentors = pgTable('mentors', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  name: text('name').notNull(),
  organization: text('organization').notNull(),
  designation: text('designation').notNull(),
  experienceYears: integer('experience_years').default(10),
  expertise: text('expertise').notNull(),
  specialization: text('specialization').default(''),
  availability: text('availability').default('Weekdays 2–5 PM'),
  bio: text('bio').default(''),
  photoUrl: text('photo_url').default(''),
  isPublic: boolean('is_public').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 10. Mentor Assignments
export const mentorAssignments = pgTable(
  'mentor_assignments',
  {
    id: serial('id').primaryKey(),
    mentorId: integer('mentor_id')
      .references(() => mentors.id, { onDelete: 'cascade' })
      .notNull(),
    startupId: integer('startup_id')
      .references(() => startups.id, { onDelete: 'cascade' })
      .notNull(),
    assignedBy: integer('assigned_by'),
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    pairUnique: uniqueIndex('mentor_startup_uidx').on(table.mentorId, table.startupId),
  }),
);

// 11. Mentor Meetings
export const mentorMeetings = pgTable('mentor_meetings', {
  id: serial('id').primaryKey(),
  mentorId: integer('mentor_id')
    .references(() => mentors.id, { onDelete: 'cascade' })
    .notNull(),
  startupId: integer('startup_id')
    .references(() => startups.id, { onDelete: 'cascade' })
    .notNull(),
  requestedBy: integer('requested_by'),
  scheduledAt: text('scheduled_at').notNull(),
  agenda: text('agenda').notNull(),
  status: text('status').notNull().default('requested'), // requested | accepted | rejected | rescheduled | completed
  minutes: text('minutes').default(''),
  actionItems: text('action_items').default(''),
  feedback: text('feedback').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 12. Campus Entry / Exit Logs (QR & Manual)
export const entryExitLogs = pgTable(
  'entry_exit_logs',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    direction: text('direction').notNull().default('entry'), // entry | exit
    gate: text('gate').notNull().default('Main Incubation Gate'),
    method: text('method').notNull().default('qr'), // qr | manual
    operatorUserId: integer('operator_user_id'),
    entryTime: timestamp('entry_time').defaultNow().notNull(),
    exitTime: timestamp('exit_time'),
    status: text('status').notNull().default('open'), // open | closed | exception
    correctionReason: text('correction_reason').default(''),
    notes: text('notes').default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    userStatusIdx: index('entry_exit_user_status_idx').on(table.userId, table.status),
  }),
);

// 13. Official Attendance Records (kept separate from entry/exit logs)
export const attendanceRecords = pgTable(
  'attendance_records',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    date: text('date').notNull(), // YYYY-MM-DD
    checkInTime: text('check_in_time').default(''),
    checkOutTime: text('check_out_time').default(''),
    status: text('status').notNull().default('present'), // present | late | early_exit | absent | excused
    policyName: text('policy_name').default('Standard Incubation Hours (09:00–17:30)'),
    remarks: text('remarks').default(''),
    recordedBy: integer('recorded_by'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    userDateUnique: uniqueIndex('attendance_user_date_uidx').on(table.userId, table.date),
  }),
);

// 14. Visitors & Temporary Passes
export const visitors = pgTable(
  'visitors',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    organization: text('organization').default(''),
    phone: text('phone').notNull(),
    email: text('email').default(''),
    purpose: text('purpose').notNull(),
    hostName: text('host_name').notNull(),
    hostUserId: integer('host_user_id'),
    expectedDate: text('expected_date').notNull(),
    expectedTime: text('expected_time').notNull(),
    visitorType: text('visitor_type').notNull().default('pre_registered'), // pre_registered | walk_in | group
    groupSize: integer('group_size').notNull().default(1),
    status: text('status').notNull().default('pending'), // pending | approved | rejected | checked_in | checked_out | revoked
    passToken: text('pass_token').notNull().unique(),
    passExpiresAt: timestamp('pass_expires_at'),
    checkInAt: timestamp('check_in_at'),
    checkOutAt: timestamp('check_out_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    statusIdx: index('visitors_status_idx').on(table.status),
  }),
);

// 15. Facilities
export const facilities = pgTable('facilities', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  location: text('location').notNull(),
  capacity: integer('capacity').notNull().default(10),
  description: text('description').notNull(),
  hourlyRate: numeric('hourly_rate', { precision: 10, scale: 2 }).default('0'),
  imageUrl: text('image_url').default(''),
  isAvailable: boolean('is_available').notNull().default(true),
  isPublic: boolean('is_public').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 16. Facility Bookings
export const facilityBookings = pgTable(
  'facility_bookings',
  {
    id: serial('id').primaryKey(),
    facilityId: integer('facility_id')
      .references(() => facilities.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    bookingDate: text('booking_date').notNull(), // YYYY-MM-DD
    startTime: text('start_time').notNull(), // HH:MM
    endTime: text('end_time').notNull(), // HH:MM
    purpose: text('purpose').notNull(),
    status: text('status').notNull().default('pending'), // pending | approved | rejected | cancelled
    reviewedBy: integer('reviewed_by'),
    notes: text('notes').default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    slotIdx: index('facility_bookings_slot_idx').on(table.facilityId, table.bookingDate),
  }),
);

// 17. Assets & Equipment
export const assets = pgTable('assets', {
  id: serial('id').primaryKey(),
  assetCode: text('asset_code').notNull().unique(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  qrToken: text('qr_token').notNull().unique(),
  specifications: text('specifications').default(''),
  location: text('location').notNull(),
  department: text('department').default('AICTE-IDEA Lab'),
  status: text('status').notNull().default('available'), // available | in_use | maintenance | damaged
  lastMaintenanceDate: text('last_maintenance_date').default(''),
  notes: text('notes').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 18. Events & Programs
export const events = pgTable('events', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  category: text('category').notNull(), // Hackathon | Ideathon | Workshop | Seminar | Pitch Day | Training
  description: text('description').notNull(),
  eventDate: text('event_date').notNull(),
  eventTime: text('event_time').notNull(),
  venue: text('venue').notNull(),
  capacity: integer('capacity').notNull().default(100),
  imageUrl: text('image_url').default(''),
  status: text('status').notNull().default('upcoming'), // upcoming | ongoing | completed | cancelled
  isPublic: boolean('is_public').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 19. Event Registrations
export const eventRegistrations = pgTable(
  'event_registrations',
  {
    id: serial('id').primaryKey(),
    eventId: integer('event_id')
      .references(() => events.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    status: text('status').notNull().default('registered'), // registered | approved | attended | cancelled
    qrToken: text('qr_token').notNull().unique(),
    feedback: text('feedback').default(''),
    certificateIssued: boolean('certificate_issued').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    eventUserUnique: uniqueIndex('event_user_uidx').on(table.eventId, table.userId),
  }),
);

// 20. Documents & Intellectual Property
export const documents = pgTable('documents', {
  id: serial('id').primaryKey(),
  ownerUserId: integer('owner_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  startupId: integer('startup_id').references(() => startups.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  category: text('category').notNull(), // Registration | Founder ID | Business Plan | Agreement | IP Declaration | Patent | Copyright | NDA/MoU | Financial | Report | Certificate
  fileName: text('file_name').notNull(),
  mimeType: text('mime_type').default('application/pdf'),
  fileSize: integer('file_size').default(0),
  fileDataUrl: text('file_data_url').default(''),
  version: integer('version').notNull().default(1),
  verificationStatus: text('verification_status').notNull().default('pending'), // pending | verified | rejected | expiring
  expiryDate: text('expiry_date').default(''),
  accessLevel: text('access_level').notNull().default('private'), // private | startup_team | admin_only | committee
  uploadedBy: integer('uploaded_by'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 21. Finance & Funding Records
export const financeRecords = pgTable('finance_records', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  startupId: integer('startup_id').references(() => startups.id, { onDelete: 'set null' }),
  type: text('type').notNull(), // fee | funding_request | disbursement | exemption | payment
  category: text('category').notNull(),
  amount: numeric('amount', { precision: 12, scale: 2 }).notNull().default('0'),
  description: text('description').notNull(),
  status: text('status').notNull().default('pending'), // pending | approved | paid | disbursed | exempted | rejected
  referenceNo: text('reference_no').notNull().unique(),
  recordedBy: integer('recorded_by'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 22. Industry Partners
export const industryPartners = pgTable('industry_partners', {
  id: serial('id').primaryKey(),
  organizationName: text('organization_name').notNull(),
  representativeName: text('representative_name').default(''),
  designation: text('designation').default(''),
  email: text('email').default(''),
  phone: text('phone').default(''),
  sector: text('sector').notNull(),
  partnershipType: text('partnership_type').notNull(),
  description: text('description').default(''),
  isPublic: boolean('is_public').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 23. Public Content CMS
export const publicContent = pgTable('public_content', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  title: text('title').notNull(),
  subtitle: text('subtitle').default(''),
  body: text('body').default(''),
  updatedBy: integer('updated_by'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 24. Contact Inquiries
export const contactMessages = pgTable('contact_messages', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  phone: text('phone').default(''),
  subject: text('subject').notNull(),
  message: text('message').notNull(),
  status: text('status').notNull().default('new'), // new | reviewed | resolved
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 25. Notifications
export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }),
  targetRole: text('target_role').default(''),
  title: text('title').notNull(),
  message: text('message').notNull(),
  category: text('category').notNull().default('system'),
  channel: text('channel').notNull().default('in_app'),
  isRead: boolean('is_read').notNull().default(false),
  deliveryStatus: text('delivery_status').notNull().default('delivered'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 26. Audit Logs
export const auditLogs = pgTable(
  'audit_logs',
  {
    id: serial('id').primaryKey(),
    actorUserId: integer('actor_user_id'),
    actorEmail: text('actor_email').default('system'),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id').default(''),
    details: jsonb('details').$type<Record<string, unknown>>().default({}),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    createdIdx: index('audit_logs_created_idx').on(table.createdAt),
  }),
);

// 27. System Settings
export const systemSettings = pgTable('system_settings', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  value: jsonb('value').$type<Record<string, unknown>>().notNull().default({}),
  updatedBy: integer('updated_by'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
