import crypto from 'node:crypto';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { and, asc, count, desc, eq, ilike, isNull, or } from 'drizzle-orm';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import { adminAuth } from './src/lib/firebase-admin.ts';

import { db } from './src/db/index.ts';
import {
  agreementTemplates,
  agreements,
  announcementsResources,
  assets,
  attendanceRecords,
  auditLogs,
  contactMessages,
  documents,
  entryExitLogs,
  evaluations,
  eventRegistrations,
  events,
  facilities,
  facilityBookings,
  financeRecords,
  galleryItems,
  industryPartners,
  mentorAssignments,
  mentorMeetings,
  mentors,
  milestones,
  notifications,
  publicContent,
  registrations,
  startupApplications,
  startupReports,
  startups,
  systemSettings,
  userRoles,
  users,
  visitors,
} from './src/db/schema.ts';
import { ensureInstitutionalSeed } from './src/db/seed.ts';
import {
  ADMIN_ROLES,
  COMMITTEE_ROLES,
  SECURITY_ROLES,
  generateQrToken,
  generateRefCode,
  optionalAuth,
  requireAuth,
  requireRoles,
  type AuthRequest,
} from './src/middleware/auth.ts';
import { createNotification, logAudit } from './src/server/audit.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '6mb' }));

// Ensure safe error messages
function handleDbError(res: Response, label: string, error: unknown): void {
  console.error(`${label}:`, error);
  res.status(500).json({ error: `${label}. Please try again.` });
}

// Parse positive integer ID safely
function parseId(raw: string): number | null {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function isAdmin(req: AuthRequest): boolean {
  return Boolean(req.dbUser?.roles.some((r) => ADMIN_ROLES.includes(r)));
}

function isEvaluator(req: AuthRequest): boolean {
  return Boolean(req.dbUser?.roles.includes('committee_member'));
}

// Mask PAN so plaintext PAN numbers are never exposed in logs or public endpoints
function maskPan(raw: string): string {
  const clean = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!clean) return '';
  if (clean.length <= 4) return '****';
  if (clean.includes('*')) return clean.slice(0, 12);
  const first = clean.slice(0, Math.min(5, Math.max(2, clean.length - 4)));
  const last = clean.slice(-1);
  return `${first}****${last}`;
}

// Check time range overlap (HH:MM)
function timesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  return startA < endB && startB < endA;
}

// -------------------- Health --------------------
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'aif-platform' });
});

// -------------------- Public Website --------------------
app.get('/api/public/bootstrap', async (_req, res) => {
  try {
    await ensureInstitutionalSeed();
    const [facRows, startupRows, mentorRows, partnerRows, eventRows, galleryRows, announcementRows, cmsRows] =
      await Promise.all([
        db.select().from(facilities).where(eq(facilities.isPublic, true)).orderBy(facilities.id),
        db
          .select()
          .from(startups)
          .where(
            and(
              eq(startups.isPublic, true),
              eq(startups.isActive, true),
              eq(startups.approvalStatus, 'approved'),
            ),
          )
          .orderBy(
            asc(startups.sortOrder),
            desc(startups.isFeatured),
            desc(startups.incubationYear),
            desc(startups.id),
          ),
        db.select().from(mentors).where(eq(mentors.isPublic, true)).orderBy(mentors.id),
        db.select().from(industryPartners).where(eq(industryPartners.isPublic, true)).orderBy(industryPartners.id),
        db.select().from(events).where(eq(events.isPublic, true)).orderBy(events.eventDate),
        db
          .select()
          .from(galleryItems)
          .where(eq(galleryItems.isActive, true))
          .orderBy(asc(galleryItems.sortOrder), desc(galleryItems.id)),
        db
          .select()
          .from(announcementsResources)
          .where(eq(announcementsResources.isPublished, true))
          .orderBy(desc(announcementsResources.createdAt)),
        db.select().from(publicContent).orderBy(publicContent.id),
      ]);

    res.json({
      facilities: facRows,
      startups: startupRows,
      mentors: mentorRows,
      partners: partnerRows,
      events: eventRows,
      gallery: galleryRows,
      announcements: announcementRows,
      content: cmsRows,
      stats: {
        startupsCount: startupRows.length,
        mentorsCount: mentorRows.length,
        facilitiesCount: facRows.length,
        eventsCount: eventRows.length,
      },
    });
  } catch (error) {
    handleDbError(res, 'Failed to load public portal data', error);
  }
});

app.get('/api/public/application-config', async (_req, res) => {
  try {
    await ensureInstitutionalSeed();
    const [row] = await db
      .select()
      .from(systemSettings)
      .where(eq(systemSettings.key, 'application_config'))
      .limit(1);
    res.json({
      config: row?.value || {
        requirePan: true,
        requireIdDoc: true,
        requireCompanyRegForExisting: true,
        additionalFields: [],
      },
    });
  } catch (error) {
    handleDbError(res, 'Failed to load application config', error);
  }
});

const contactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(180),
  phone: z.string().trim().max(30).optional().default(''),
  subject: z.string().trim().min(2).max(160),
  message: z.string().trim().min(10).max(2000),
});

app.post('/api/public/contact', async (req, res) => {
  try {
    const parsed = contactSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete all required contact fields properly.' });
      return;
    }
    const [created] = await db.insert(contactMessages).values(parsed.data).returning();
    await createNotification({
      targetRole: 'incubation_manager',
      title: 'New Contact Inquiry',
      message: `${parsed.data.name} submitted an inquiry: ${parsed.data.subject}`,
      category: 'contact',
    });
    res.status(201).json({ message: created });
  } catch (error) {
    handleDbError(res, 'Failed to submit contact message', error);
  }
});

const registrationSchema = z.object({
  category: z.enum([
    'student',
    'agni_student',
    'other_college_student',
    'faculty',
    'staff',
    'startup_founder',
    'existing_company',
    'innovator',
    'mentor',
    'industry_partner',
    'visitor',
  ]),
  applicantName: z.string().trim().min(2).max(140),
  applicantEmail: z.string().trim().email().max(180),
  applicantPhone: z.string().trim().max(30).optional().default(''),
  department: z.string().trim().max(120).optional().default(''),
  organization: z.string().trim().max(160).optional().default(''),
  formData: z.record(z.string(), z.unknown()).default({}),
});

// Safe read-only visitor pass verification for the common user portal QR scanner (no PII exposed)
app.get('/api/public/visitor-pass', async (req, res) => {
  try {
    const token = String(req.query['token'] || '').trim().toUpperCase();
    if (!token || token.length < 4 || token.length > 64) {
      res.status(400).json({ error: 'Enter a valid visitor pass token (e.g. VIS-...).' });
      return;
    }
    const [row] = await db
      .select({
        id: visitors.id,
        name: visitors.name,
        organization: visitors.organization,
        purpose: visitors.purpose,
        hostName: visitors.hostName,
        expectedDate: visitors.expectedDate,
        expectedTime: visitors.expectedTime,
        status: visitors.status,
        passToken: visitors.passToken,
        passExpiresAt: visitors.passExpiresAt,
        groupSize: visitors.groupSize,
      })
      .from(visitors)
      .where(eq(visitors.passToken, token))
      .limit(1);

    if (!row) {
      res.status(404).json({ error: 'No visitor pass found for that QR token.' });
      return;
    }
    const isExpired = Boolean(row.passExpiresAt && new Date(row.passExpiresAt).getTime() < Date.now());
    res.json({ visitor: { ...row, isExpired } });
  } catch (error) {
    handleDbError(res, 'Failed to verify visitor pass', error);
  }
});

app.post('/api/public/registrations', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = registrationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please check required registration details and try again.' });
      return;
    }
    const data = parsed.data;
    const refCode = generateRefCode('AIF-REG');

    const [reg] = await db
      .insert(registrations)
      .values({
        userId: req.dbUser?.id ?? null,
        referenceCode: refCode,
        category: data.category,
        applicantName: data.applicantName,
        applicantEmail: data.applicantEmail.toLowerCase(),
        applicantPhone: data.applicantPhone,
        department: data.department,
        organization: data.organization,
        status: 'pending',
        formData: data.formData,
      })
      .returning();

    let visitorPass: { passToken: string; status: string } | null = null;
    if (data.category === 'visitor') {
      const passToken = generateQrToken('VIS');
      const expectedDate = String(data.formData['expectedDate'] || new Date().toISOString().slice(0, 10));
      const expectedTime = String(data.formData['expectedTime'] || '10:00');
      const expiresAt = new Date(`${expectedDate}T23:59:59`);
      await db.insert(visitors).values({
        userId: req.dbUser?.id ?? null,
        name: data.applicantName,
        organization: data.organization,
        phone: data.applicantPhone || 'N/A',
        email: data.applicantEmail.toLowerCase(),
        purpose: String(data.formData['visitPurpose'] || 'Campus Visit'),
        hostName: String(data.formData['personToMeet'] || 'AIF Incubation Office'),
        expectedDate,
        expectedTime,
        visitorType: 'pre_registered',
        groupSize: Number(data.formData['groupSize'] || 1) || 1,
        status: 'pending',
        passToken,
        passExpiresAt: Number.isNaN(expiresAt.getTime()) ? new Date(Date.now() + 86400000) : expiresAt,
      });
      visitorPass = { passToken, status: 'pending' };
    }

    if (req.dbUser) {
      await db
        .update(users)
        .set({
          fullName: data.applicantName,
          phone: data.applicantPhone || req.dbUser.phone || '',
          department: data.department || req.dbUser.department || '',
          organization: data.organization || req.dbUser.organization || '',
          category: data.category,
          registerNumber: String(data.formData['registerNumber'] || req.dbUser.registerNumber || ''),
          employeeId: String(data.formData['employeeId'] || req.dbUser.employeeId || ''),
          academicYear: String(data.formData['academicYear'] || req.dbUser.academicYear || ''),
          designation: String(data.formData['designation'] || req.dbUser.designation || ''),
          updatedAt: new Date(),
        })
        .where(eq(users.id, req.dbUser.id));

      await createNotification({
        userId: req.dbUser.id,
        title: 'Registration Submitted',
        message: `Your ${data.category.replace('_', ' ')} registration (${refCode}) has been received and is pending review.`,
        category: 'registration',
      });
    }

    await createNotification({
      targetRole: 'incubation_manager',
      title: 'New Category Registration',
      message: `${data.applicantName} submitted a ${data.category.replace('_', ' ')} registration (${refCode}).`,
      category: 'registration',
    });

    await logAudit({
      actorUserId: req.dbUser?.id ?? null,
      actorEmail: data.applicantEmail,
      action: 'registration_submitted',
      entityType: 'registration',
      entityId: reg.id,
      details: { category: data.category, referenceCode: refCode },
    });

    res.status(201).json({ registration: reg, visitorPass });
  } catch (error) {
    handleDbError(res, 'Failed to submit registration', error);
  }
});

// -------------------- Current User & Dashboard --------------------
app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
  res.json({ user: req.dbUser });
});

const optionalSafeUrl = z
  .string()
  .trim()
  .max(500)
  .refine((val) => {
    if (!val) return true;
    try {
      const u = new URL(val);
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'URL must start with http:// or https://')
  .optional();

const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(140).optional(),
  phone: z.string().trim().max(30).optional(),
  department: z.string().trim().max(120).optional(),
  academicYear: z.string().trim().max(40).optional(),
  registerNumber: z.string().trim().max(60).optional(),
  employeeId: z.string().trim().max(60).optional(),
  designation: z.string().trim().max(100).optional(),
  organization: z.string().trim().max(160).optional(),
  linkedinUrl: optionalSafeUrl,
  portfolioUrl: optionalSafeUrl,
  companyWebsiteUrl: optionalSafeUrl,
  githubUrl: optionalSafeUrl,
  otherLinks: z.string().trim().max(500).optional(),
  showSocialLinks: z.boolean().optional(),
});

app.patch('/api/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = profileUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile details.' });
      return;
    }
    const [updated] = await db
      .update(users)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(users.id, req.dbUser!.id))
      .returning();
    res.json({ user: { ...updated, roles: req.dbUser!.roles } });
  } catch (error) {
    handleDbError(res, 'Failed to update profile', error);
  }
});

app.get('/api/me/summary', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const [
      myLogs,
      myAttendance,
      myEventRegs,
      myApps,
      myStartups,
      myVisitors,
      myDocs,
      myBookings,
      myNotifications,
      myFinance,
      allPartners,
      allMentors,
      allMentorAssignments,
      allMentorMeetings,
      myAgreements,
      publishedAnnouncements,
      allStartupReports,
      allMilestones,
    ] = await Promise.all([
      db.select().from(entryExitLogs).where(eq(entryExitLogs.userId, userId)).orderBy(desc(entryExitLogs.entryTime)).limit(15),
      db.select().from(attendanceRecords).where(eq(attendanceRecords.userId, userId)).orderBy(desc(attendanceRecords.date)).limit(30),
      db
        .select({
          id: eventRegistrations.id,
          eventId: eventRegistrations.eventId,
          status: eventRegistrations.status,
          teamName: eventRegistrations.teamName,
          isWaitlisted: eventRegistrations.isWaitlisted,
          qrToken: eventRegistrations.qrToken,
          eventTitle: events.title,
          eventDate: events.eventDate,
          eventTime: events.eventTime,
          venue: events.venue,
          category: events.category,
          certificateIssued: eventRegistrations.certificateIssued,
        })
        .from(eventRegistrations)
        .innerJoin(events, eq(eventRegistrations.eventId, events.id))
        .where(eq(eventRegistrations.userId, userId)),
      db.select().from(startupApplications).where(eq(startupApplications.userId, userId)).orderBy(desc(startupApplications.updatedAt)),
      db.select().from(startups).where(eq(startups.founderUserId, userId)),
      db.select().from(visitors).where(eq(visitors.userId, userId)).orderBy(desc(visitors.createdAt)),
      db.select().from(documents).where(eq(documents.ownerUserId, userId)).orderBy(desc(documents.createdAt)),
      db
        .select({
          id: facilityBookings.id,
          facilityName: facilities.name,
          bookingDate: facilityBookings.bookingDate,
          startTime: facilityBookings.startTime,
          endTime: facilityBookings.endTime,
          purpose: facilityBookings.purpose,
          status: facilityBookings.status,
        })
        .from(facilityBookings)
        .innerJoin(facilities, eq(facilityBookings.facilityId, facilities.id))
        .where(eq(facilityBookings.userId, userId))
        .orderBy(desc(facilityBookings.bookingDate)),
      db
        .select()
        .from(notifications)
        .where(eq(notifications.userId, userId))
        .orderBy(desc(notifications.createdAt))
        .limit(20),
      db.select().from(financeRecords).where(eq(financeRecords.userId, userId)).orderBy(desc(financeRecords.createdAt)),
      db.select().from(industryPartners).where(eq(industryPartners.isPublic, true)).limit(20),
      db.select().from(mentors).limit(50),
      db
        .select({
          id: mentorAssignments.id,
          mentorId: mentorAssignments.mentorId,
          startupId: mentorAssignments.startupId,
          mentorName: mentors.name,
          mentorOrg: mentors.organization,
          startupName: startups.name,
          startupStage: startups.stage,
          startupDomain: startups.domain,
        })
        .from(mentorAssignments)
        .innerJoin(mentors, eq(mentorAssignments.mentorId, mentors.id))
        .innerJoin(startups, eq(mentorAssignments.startupId, startups.id)),
      db
        .select({
          id: mentorMeetings.id,
          mentorName: mentors.name,
          startupName: startups.name,
          scheduledAt: mentorMeetings.scheduledAt,
          agenda: mentorMeetings.agenda,
          status: mentorMeetings.status,
          minutes: mentorMeetings.minutes,
        })
        .from(mentorMeetings)
        .innerJoin(mentors, eq(mentorMeetings.mentorId, mentors.id))
        .innerJoin(startups, eq(mentorMeetings.startupId, startups.id))
        .orderBy(desc(mentorMeetings.scheduledAt))
        .limit(20),
      db.select().from(agreements).where(eq(agreements.userId, userId)).orderBy(desc(agreements.createdAt)),
      db
        .select()
        .from(announcementsResources)
        .where(eq(announcementsResources.isPublished, true))
        .orderBy(desc(announcementsResources.createdAt))
        .limit(25),
      db.select().from(startupReports).orderBy(desc(startupReports.createdAt)).limit(50),
      db.select().from(milestones).orderBy(milestones.targetDate).limit(50),
    ]);

    const myMentorProfile = allMentors.find((m) => m.userId === userId);
    const myStartupIds = new Set(myStartups.map((s) => s.id));
    const relevantAssignments = allMentorAssignments.filter(
      (a) => (myMentorProfile && a.mentorId === myMentorProfile.id) || myStartupIds.has(a.startupId),
    );
    const relevantMeetings = allMentorMeetings.filter((mt) =>
      relevantAssignments.some((a) => a.mentorName === mt.mentorName && a.startupName === mt.startupName),
    );
    const myStartupReports = allStartupReports.filter((r) => myStartupIds.has(r.startupId) || r.submittedBy === userId);
    const myMilestones = allMilestones.filter((m) => myStartupIds.has(m.startupId));

    res.json({
      entryLogs: myLogs,
      attendance: myAttendance,
      eventRegistrations: myEventRegs,
      startupApplications: myApps,
      startups: myStartups,
      visitors: myVisitors,
      documents: myDocs,
      bookings: myBookings,
      notifications: myNotifications,
      finance: myFinance,
      partners: allPartners,
      mentorAssignments: relevantAssignments,
      mentorMeetings: relevantMeetings,
      agreements: myAgreements,
      announcements: publishedAnnouncements,
      startupReports: myStartupReports,
      milestones: myMilestones,
    });
  } catch (error) {
    handleDbError(res, 'Failed to load dashboard summary', error);
  }
});

// Notifications
app.get('/api/notifications', requireAuth, async (req: AuthRequest, res) => {
  try {
    const admin = isAdmin(req);
    const rows = admin
      ? await db.select().from(notifications).orderBy(desc(notifications.createdAt)).limit(60)
      : await db
          .select()
          .from(notifications)
          .where(eq(notifications.userId, req.dbUser!.id))
          .orderBy(desc(notifications.createdAt))
          .limit(40);
    res.json({ notifications: rows });
  } catch (error) {
    handleDbError(res, 'Failed to load notifications', error);
  }
});

app.patch('/api/notifications/:id/read', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid notification ID.' });
      return;
    }
    const condition = isAdmin(req)
      ? eq(notifications.id, id)
      : and(eq(notifications.id, id), eq(notifications.userId, req.dbUser!.id));
    await db.update(notifications).set({ isRead: true }).where(condition);
    res.json({ ok: true });
  } catch (error) {
    handleDbError(res, 'Failed to mark notification read', error);
  }
});

// -------------------- Admin Overview & Users --------------------
app.get('/api/admin/overview', requireAuth, requireRoles(...ADMIN_ROLES), async (_req, res) => {
  try {
    await ensureInstitutionalSeed();
    const today = new Date().toISOString().slice(0, 10);
    const [
      [totalUsers],
      [activeStartups],
      [pendingRegs],
      [pendingApps],
      [insideCount],
      [currentVisitors],
      [pendingBookings],
      [upcomingEvents],
      [delayedMilestones],
      recentAudit,
      stageCounts,
      categoryCounts,
    ] = await Promise.all([
      db.select({ value: count() }).from(users),
      db.select({ value: count() }).from(startups),
      db.select({ value: count() }).from(registrations).where(eq(registrations.status, 'pending')),
      db
        .select({ value: count() })
        .from(startupApplications)
        .where(
          or(
            eq(startupApplications.status, 'submitted'),
            eq(startupApplications.status, 'verification'),
            eq(startupApplications.status, 'screening'),
            eq(startupApplications.status, 'committee_evaluation'),
          ),
        ),
      db.select({ value: count() }).from(entryExitLogs).where(eq(entryExitLogs.status, 'open')),
      db.select({ value: count() }).from(visitors).where(eq(visitors.status, 'checked_in')),
      db.select({ value: count() }).from(facilityBookings).where(eq(facilityBookings.status, 'pending')),
      db.select({ value: count() }).from(events).where(eq(events.status, 'upcoming')),
      db.select({ value: count() }).from(milestones).where(eq(milestones.status, 'delayed')),
      db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(10),
      db.select({ stage: startups.stage, value: count() }).from(startups).groupBy(startups.stage),
      db.select({ category: users.category, value: count() }).from(users).groupBy(users.category),
    ]);

    const todayLogs = await db
      .select()
      .from(entryExitLogs)
      .orderBy(desc(entryExitLogs.entryTime))
      .limit(100);
    const todayCheckIns = todayLogs.filter((l) => l.entryTime.toISOString().slice(0, 10) === today).length;
    const todayCheckOuts = todayLogs.filter(
      (l) => l.exitTime && l.exitTime.toISOString().slice(0, 10) === today,
    ).length;

    const upcomingMeetings = await db
      .select({ value: count() })
      .from(mentorMeetings)
      .where(or(eq(mentorMeetings.status, 'requested'), eq(mentorMeetings.status, 'accepted')));

    // Build real 6-month registration trend from users & registrations timestamps
    const allUserDates = await db.select({ createdAt: users.createdAt }).from(users);
    const allRegDates = await db.select({ createdAt: registrations.createdAt }).from(registrations);
    const now = new Date();
    const monthBuckets: { key: string; month: string; users: number; registrations: number; total: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleString('en-US', { month: 'short' });
      monthBuckets.push({ key, month: label, users: 0, registrations: 0, total: 0 });
    }
    const bucketMap = new Map(monthBuckets.map((b) => [b.key, b]));
    for (const u of allUserDates) {
      if (!u.createdAt) continue;
      const d = new Date(u.createdAt);
      const b = bucketMap.get(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
      if (b) {
        b.users += 1;
        b.total += 1;
      }
    }
    for (const r of allRegDates) {
      if (!r.createdAt) continue;
      const d = new Date(r.createdAt);
      const b = bucketMap.get(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
      if (b) {
        b.registrations += 1;
        b.total += 1;
      }
    }

    const [
      [pendingDocVerifications],
      [pendingAgreements],
      [signedAgreements],
      [progressReportsCount],
      [galleryCount],
      [announcementsCount],
    ] = await Promise.all([
      db
        .select({ value: count() })
        .from(startupApplications)
        .where(
          or(
            eq(startupApplications.docVerifiedStatus, 'pending'),
            eq(startupApplications.panVerifiedStatus, 'pending'),
          ),
        ),
      db
        .select({ value: count() })
        .from(agreements)
        .where(or(eq(agreements.status, 'pending_signature'), eq(agreements.status, 'preview'))),
      db.select({ value: count() }).from(agreements).where(eq(agreements.status, 'signed')),
      db.select({ value: count() }).from(startupReports),
      db.select({ value: count() }).from(galleryItems).where(eq(galleryItems.isActive, true)),
      db.select({ value: count() }).from(announcementsResources).where(eq(announcementsResources.isPublished, true)),
    ]);

    res.json({
      stats: {
        totalUsers: totalUsers?.value ?? 0,
        activeStartups: activeStartups?.value ?? 0,
        pendingRegistrations: pendingRegs?.value ?? 0,
        pendingApplications: pendingApps?.value ?? 0,
        currentlyInside: insideCount?.value ?? 0,
        todayCheckIns,
        todayCheckOuts,
        currentVisitors: currentVisitors?.value ?? 0,
        upcomingMeetings: upcomingMeetings[0]?.value ?? 0,
        upcomingEvents: upcomingEvents?.value ?? 0,
        pendingBookings: pendingBookings?.value ?? 0,
        milestonesDue: delayedMilestones?.value ?? 0,
        pendingDocVerifications: pendingDocVerifications?.value ?? 0,
        pendingAgreements: pendingAgreements?.value ?? 0,
        signedAgreements: signedAgreements?.value ?? 0,
        progressReportsCount: progressReportsCount?.value ?? 0,
        galleryCount: galleryCount?.value ?? 0,
        announcementsCount: announcementsCount?.value ?? 0,
      },
      charts: {
        startupsByStage: stageCounts.map((r) => ({ stage: r.stage, count: Number(r.value) })),
        usersByCategory: categoryCounts.map((r) => ({ category: r.category, count: Number(r.value) })),
        registrationTrend: monthBuckets,
      },
      recentActivity: recentAudit,
    });
  } catch (error) {
    handleDbError(res, 'Failed to load admin overview', error);
  }
});

app.get('/api/admin/users', requireAuth, requireRoles(...ADMIN_ROLES), async (req, res) => {
  try {
    const search = String(req.query['search'] || '').trim();
    const userRows = search
      ? await db
          .select()
          .from(users)
          .where(
            or(
              ilike(users.fullName, `%${search}%`),
              ilike(users.email, `%${search}%`),
              ilike(users.registerNumber, `%${search}%`),
              ilike(users.phone, `%${search}%`),
            ),
          )
          .orderBy(desc(users.createdAt))
      : await db.select().from(users).orderBy(desc(users.createdAt));

    const rolesRows = await db.select().from(userRoles);
    const roleMap = new Map<number, string[]>();
    for (const r of rolesRows) {
      const list = roleMap.get(r.userId) ?? [];
      list.push(r.role);
      roleMap.set(r.userId, list);
    }

    res.json({
      users: userRows.map((u) => ({
        ...u,
        roles: roleMap.get(u.id) ?? ['student'],
      })),
    });
  } catch (error) {
    handleDbError(res, 'Failed to load users', error);
  }
});

app.patch('/api/admin/users/:id/status', requireAuth, requireRoles(...ADMIN_ROLES), async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    const status = String(req.body?.status || '');
    if (!id || !['pending', 'active', 'suspended', 'rejected'].includes(status)) {
      res.status(400).json({ error: 'Invalid user ID or status.' });
      return;
    }
    const [updated] = await db
      .update(users)
      .set({ status, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    await logAudit({
      actorUserId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'user_status_changed',
      entityType: 'user',
      entityId: id,
      details: { status },
    });
    await createNotification({
      userId: id,
      title: 'Account Status Updated',
      message: `Your AIF account status is now ${status}.`,
      category: 'account',
    });
    res.json({ user: updated });
  } catch (error) {
    handleDbError(res, 'Failed to update user status', error);
  }
});

app.put(
  '/api/admin/users/:id/roles',
  requireAuth,
  requireRoles('super_admin', 'director', 'incubation_manager'),
  async (req: AuthRequest, res) => {
    try {
      const id = parseId(req.params.id);
      const schema = z.object({
        roles: z.array(
          z.enum([
            'super_admin',
            'director',
            'incubation_manager',
            'incubation_associate',
            'office_staff',
            'security',
            'student',
            'faculty',
            'staff',
            'startup_founder',
            'innovator',
            'mentor',
            'committee_member',
            'visitor',
            'industry_partner',
          ]),
        ).min(1),
      });
      const parsed = schema.safeParse(req.body);
      if (!id || !parsed.success) {
        res.status(400).json({ error: 'Invalid user ID or roles list.' });
        return;
      }

      // Only super_admin can grant/revoke super_admin
      if (parsed.data.roles.includes('super_admin') && !req.dbUser!.roles.includes('super_admin')) {
        res.status(403).json({ error: 'Only a Super Admin can assign the Super Admin role.' });
        return;
      }

      await db.transaction(async (tx) => {
        await tx.delete(userRoles).where(eq(userRoles.userId, id));
        await tx.insert(userRoles).values(
          parsed.data.roles.map((role) => ({
            userId: id,
            role,
            assignedBy: req.dbUser!.id,
          })),
        );
      });

      await logAudit({
        actorUserId: req.dbUser!.id,
        actorEmail: req.dbUser!.email,
        action: 'user_roles_updated',
        entityType: 'user',
        entityId: id,
        details: { roles: parsed.data.roles },
      });

      res.json({ roles: parsed.data.roles });
    } catch (error) {
      handleDbError(res, 'Failed to update roles', error);
    }
  },
);

// Super Admin only: Provision a new Admin account (never exposed through public registration)
app.post(
  '/api/admin/create-admin',
  requireAuth,
  requireRoles('super_admin'),
  async (req: AuthRequest, res) => {
    try {
      const schema = z.object({
        fullName: z.string().trim().min(2).max(140),
        email: z.string().trim().email().max(180),
        role: z.enum([
          'super_admin',
          'director',
          'incubation_manager',
          'incubation_associate',
          'office_staff',
          'security',
        ]),
        department: z.string().trim().max(120).optional().default('AIF Administration'),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Provide a valid name, email, and admin role.' });
        return;
      }
      const email = parsed.data.email.toLowerCase();
      const [existing] = await db.select().from(users).where(eq(users.email, email)).limit(1);
      let targetUser = existing;

      if (!targetUser) {
        let fbUid = `pending_${crypto.randomBytes(8).toString('hex')}`;
        try {
          const fbRecord = await adminAuth.getUserByEmail(email);
          fbUid = fbRecord.uid;
        } catch {
          // Account will link seamlessly once the admin signs in with Google/Firebase
        }
        const [inserted] = await db
          .insert(users)
          .values({
            uid: fbUid,
            email,
            fullName: parsed.data.fullName,
            category: 'staff',
            department: parsed.data.department,
            qrToken: generateQrToken('AIF'),
            status: 'active',
          })
          .returning();
        targetUser = inserted;
      }

      await db
        .insert(userRoles)
        .values({
          userId: targetUser.id,
          role: parsed.data.role,
          assignedBy: req.dbUser!.id,
        })
        .onConflictDoNothing();

      await logAudit({
        actorUserId: req.dbUser!.id,
        actorEmail: req.dbUser!.email,
        action: 'admin_account_provisioned',
        entityType: 'user',
        entityId: targetUser.id,
        details: { email, role: parsed.data.role },
      });

      res.status(201).json({
        user: targetUser,
        role: parsed.data.role,
        note: 'Admin role assigned. The administrator can now sign in via the dedicated Admin Login.',
      });
    } catch (error) {
      handleDbError(res, 'Failed to provision admin account', error);
    }
  },
);

// Registrations queue
app.get('/api/admin/registrations', requireAuth, requireRoles(...ADMIN_ROLES), async (_req, res) => {
  try {
    const rows = await db.select().from(registrations).orderBy(desc(registrations.createdAt));
    res.json({ registrations: rows });
  } catch (error) {
    handleDbError(res, 'Failed to load registrations', error);
  }
});

app.patch('/api/admin/registrations/:id', requireAuth, requireRoles(...ADMIN_ROLES), async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    const status = String(req.body?.status || '');
    const reviewNotes = String(req.body?.reviewNotes || '');
    if (!id || !['approved', 'rejected', 'pending'].includes(status)) {
      res.status(400).json({ error: 'Invalid registration decision.' });
      return;
    }
    const [updated] = await db
      .update(registrations)
      .set({
        status,
        reviewNotes,
        reviewedBy: req.dbUser!.id,
        reviewedAt: new Date(),
      })
      .where(eq(registrations.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: 'Registration record not found.' });
      return;
    }

    if (status === 'approved' && updated.userId) {
      await db.update(users).set({ status: 'active', updatedAt: new Date() }).where(eq(users.id, updated.userId));
      // Only map to non-admin member roles; admin privileges must be granted explicitly by authorized administrators
      let mappedRole = updated.category;
      if (mappedRole === 'agni_student' || mappedRole === 'other_college_student') mappedRole = 'student';
      if (mappedRole === 'existing_company') mappedRole = 'startup_founder';
      await db
        .insert(userRoles)
        .values({ userId: updated.userId, role: mappedRole, assignedBy: req.dbUser!.id })
        .onConflictDoNothing();
    }

    if (updated.userId) {
      await createNotification({
        userId: updated.userId,
        title: `Registration ${status === 'approved' ? 'Approved' : status === 'rejected' ? 'Rejected' : 'Updated'}`,
        message: `Your registration (${updated.referenceCode}) is now ${status}. ${reviewNotes}`.trim(),
        category: 'registration',
      });
    }

    await logAudit({
      actorUserId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'registration_reviewed',
      entityType: 'registration',
      entityId: id,
      details: { status, referenceCode: updated.referenceCode },
    });

    res.json({ registration: updated });
  } catch (error) {
    handleDbError(res, 'Failed to review registration', error);
  }
});

// -------------------- Startup Applications & Evaluations --------------------
app.get('/api/startup-applications', requireAuth, async (req: AuthRequest, res) => {
  try {
    const admin = isAdmin(req);
    const evaluator = isEvaluator(req);
    const selectFields = {
      id: startupApplications.id,
      applicationCode: startupApplications.applicationCode,
      userId: startupApplications.userId,
      applicantName: users.fullName,
      applicantEmail: users.email,
      applicantType: startupApplications.applicantType,
      status: startupApplications.status,
      currentStep: startupApplications.currentStep,
      panNumberMasked: startupApplications.panNumberMasked,
      panVerifiedStatus: startupApplications.panVerifiedStatus,
      docVerifiedStatus: startupApplications.docVerifiedStatus,
      meetingScheduledAt: startupApplications.meetingScheduledAt,
      meetingNotes: startupApplications.meetingNotes,
      assignedEvaluatorId: startupApplications.assignedEvaluatorId,
      correctionRequest: startupApplications.correctionRequest,
      customFields: startupApplications.customFields,
      step1Details: startupApplications.step1Details,
      step2Team: startupApplications.step2Team,
      step3BusinessPlan: startupApplications.step3BusinessPlan,
      step4IpDeclaration: startupApplications.step4IpDeclaration,
      declarationAccepted: startupApplications.declarationAccepted,
      decisionNotes: startupApplications.decisionNotes,
      decidedAt: startupApplications.decidedAt,
      createdAt: startupApplications.createdAt,
      updatedAt: startupApplications.updatedAt,
    };

    const rows = admin
      ? await db
          .select(selectFields)
          .from(startupApplications)
          .innerJoin(users, eq(startupApplications.userId, users.id))
          .orderBy(desc(startupApplications.updatedAt))
      : evaluator
        ? await db
            .select(selectFields)
            .from(startupApplications)
            .innerJoin(users, eq(startupApplications.userId, users.id))
            .where(eq(startupApplications.assignedEvaluatorId, req.dbUser!.id))
            .orderBy(desc(startupApplications.updatedAt))
        : await db
            .select(selectFields)
            .from(startupApplications)
            .innerJoin(users, eq(startupApplications.userId, users.id))
            .where(eq(startupApplications.userId, req.dbUser!.id))
            .orderBy(desc(startupApplications.updatedAt));

    res.json({ applications: rows });
  } catch (error) {
    handleDbError(res, 'Failed to load startup applications', error);
  }
});

const appUpsertSchema = z.object({
  currentStep: z.number().int().min(1).max(5).optional().default(1),
  status: z.enum(['draft', 'submitted']).optional().default('draft'),
  applicantType: z
    .enum(['agni_student', 'other_college_student', 'existing_company', 'new_founder', 'existing_startup'])
    .optional()
    .default('agni_student'),
  panNumber: z.string().max(30).optional().default(''),
  step1Details: z.record(z.string(), z.unknown()).optional().default({}),
  step2Team: z.array(z.record(z.string(), z.unknown())).optional().default([]),
  step3BusinessPlan: z.record(z.string(), z.unknown()).optional().default({}),
  step4IpDeclaration: z.record(z.string(), z.unknown()).optional().default({}),
  customFields: z.record(z.string(), z.unknown()).optional().default({}),
  declarationAccepted: z.boolean().optional().default(false),
});

app.post('/api/startup-applications', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = appUpsertSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid startup application data.' });
      return;
    }
    const { panNumber, ...rest } = parsed.data;
    const appCode = generateRefCode('AIF-APP');
    const [created] = await db
      .insert(startupApplications)
      .values({
        applicationCode: appCode,
        userId: req.dbUser!.id,
        panNumberMasked: maskPan(panNumber || String(rest.step1Details?.['panNumber'] || '')),
        ...rest,
      })
      .returning();

    if (parsed.data.status === 'submitted') {
      await createNotification({
        targetRole: 'incubation_manager',
        title: 'Startup Application Submitted',
        message: `${req.dbUser!.fullName} submitted startup application ${appCode}.`,
        category: 'startup',
      });
      await createNotification({
        userId: req.dbUser!.id,
        title: 'Application Received',
        message: `Your startup application ${appCode} has been submitted for document verification.`,
        category: 'startup',
      });
    }

    res.status(201).json({ application: created });
  } catch (error) {
    handleDbError(res, 'Failed to save startup application', error);
  }
});

app.patch('/api/startup-applications/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    const parsed = appUpsertSchema.safeParse(req.body);
    if (!id || !parsed.success) {
      res.status(400).json({ error: 'Invalid startup application update.' });
      return;
    }
    const [existing] = await db
      .select()
      .from(startupApplications)
      .where(eq(startupApplications.id, id))
      .limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }
    if (existing.userId !== req.dbUser!.id && !isAdmin(req)) {
      res.status(403).json({ error: 'Not authorized to edit this application.' });
      return;
    }
    const { panNumber, ...rest } = parsed.data;
    const masked = panNumber ? maskPan(panNumber) : existing.panNumberMasked;
    const [updated] = await db
      .update(startupApplications)
      .set({ ...rest, panNumberMasked: masked, updatedAt: new Date() })
      .where(eq(startupApplications.id, id))
      .returning();

    if (parsed.data.status === 'submitted' && existing.status === 'draft') {
      await createNotification({
        targetRole: 'incubation_manager',
        title: 'Startup Application Submitted',
        message: `${req.dbUser!.fullName} submitted ${existing.applicationCode} for review.`,
        category: 'startup',
      });
    }
    res.json({ application: updated });
  } catch (error) {
    handleDbError(res, 'Failed to update startup application', error);
  }
});

// Admin or assigned Evaluator verification, assignment, meeting schedule, and correction requests
app.patch('/api/startup-applications/:id/verify', requireAuth, requireRoles(...COMMITTEE_ROLES), async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid application ID.' });
      return;
    }
    const [existing] = await db
      .select()
      .from(startupApplications)
      .where(eq(startupApplications.id, id))
      .limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }
    if (!isAdmin(req) && existing.assignedEvaluatorId !== req.dbUser!.id) {
      res.status(403).json({ error: 'Evaluators may only verify applications assigned to them.' });
      return;
    }

    const schema = z.object({
      panVerifiedStatus: z.enum(['pending', 'verified', 'correction_required']).optional(),
      docVerifiedStatus: z.enum(['pending', 'verified', 'correction_required']).optional(),
      meetingScheduledAt: z.string().max(80).optional(),
      meetingNotes: z.string().max(1500).optional(),
      assignedEvaluatorId: z.number().int().positive().nullable().optional(),
      correctionRequest: z.string().max(1500).optional(),
      status: z
        .enum([
          'verification',
          'screening',
          'committee_evaluation',
          'presentation',
          'agreement_pending',
          'agreement_signed',
          'info_required',
        ])
        .optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid verification update.' });
      return;
    }
    const update: Partial<typeof startupApplications.$inferInsert> = { updatedAt: new Date() };
    if (parsed.data.panVerifiedStatus !== undefined) update.panVerifiedStatus = parsed.data.panVerifiedStatus;
    if (parsed.data.docVerifiedStatus !== undefined) update.docVerifiedStatus = parsed.data.docVerifiedStatus;
    if (parsed.data.meetingScheduledAt !== undefined) update.meetingScheduledAt = parsed.data.meetingScheduledAt;
    if (parsed.data.meetingNotes !== undefined) update.meetingNotes = parsed.data.meetingNotes;
    if (parsed.data.correctionRequest !== undefined) update.correctionRequest = parsed.data.correctionRequest;
    if (parsed.data.status !== undefined) update.status = parsed.data.status;
    if (parsed.data.assignedEvaluatorId !== undefined && isAdmin(req)) {
      update.assignedEvaluatorId = parsed.data.assignedEvaluatorId;
    }

    const [updated] = await db
      .update(startupApplications)
      .set(update)
      .where(eq(startupApplications.id, id))
      .returning();

    if (parsed.data.assignedEvaluatorId && isAdmin(req)) {
      await createNotification({
        userId: parsed.data.assignedEvaluatorId,
        title: 'Application Assigned for Evaluation',
        message: `You have been assigned startup application ${existing.applicationCode} to verify and evaluate.`,
        category: 'evaluation',
      });
    }
    if (parsed.data.correctionRequest) {
      await createNotification({
        userId: existing.userId,
        title: 'Corrections Requested on Application',
        message: `${existing.applicationCode}: ${parsed.data.correctionRequest}`,
        category: 'startup',
      });
    }
    if (parsed.data.meetingScheduledAt) {
      await createNotification({
        userId: existing.userId,
        title: 'Evaluation Meeting Scheduled',
        message: `Your review meeting for ${existing.applicationCode} is scheduled for ${parsed.data.meetingScheduledAt}.`,
        category: 'evaluation',
      });
    }

    await logAudit({
      actorUserId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'application_verification_updated',
      entityType: 'startup_application',
      entityId: id,
      details: parsed.data,
    });

    res.json({ application: updated });
  } catch (error) {
    handleDbError(res, 'Failed to update verification status', error);
  }
});

app.patch('/api/startup-applications/:id/stage', requireAuth, requireRoles(...ADMIN_ROLES), async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    const schema = z.object({
      status: z.enum([
        'verification',
        'screening',
        'committee_evaluation',
        'presentation',
        'agreement_pending',
        'agreement_signed',
        'approved',
        'approved_conditions',
        'deferred',
        'rejected',
        'info_required',
      ]),
      decisionNotes: z.string().max(1500).optional().default(''),
      onboardStartup: z.boolean().optional().default(false),
    });
    const parsed = schema.safeParse(req.body);
    if (!id || !parsed.success) {
      res.status(400).json({ error: 'Invalid stage transition.' });
      return;
    }
    const [updated] = await db
      .update(startupApplications)
      .set({
        status: parsed.data.status,
        decisionNotes: parsed.data.decisionNotes,
        decidedBy: req.dbUser!.id,
        decidedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(startupApplications.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }

    let createdStartup = null;
    if (
      (parsed.data.status === 'approved' || parsed.data.status === 'approved_conditions') &&
      parsed.data.onboardStartup
    ) {
      const s1 = updated.step1Details || {};
      const [startupRow] = await db
        .insert(startups)
        .values({
          founderUserId: updated.userId,
          name: String(s1['startupName'] || updated.applicationCode),
          domain: String(s1['domain'] || 'DeepTech'),
          stage: 'pre_incubation',
          teamSize: Number(s1['teamSize'] || 1) || 1,
          registrationStatus: String(s1['registrationStatus'] || 'Pre-Incorporation'),
          location: String(s1['location'] || 'Chennai, Tamil Nadu'),
          website: String(s1['website'] || ''),
          description: String(s1['description'] || 'Onboarded via AIF Incubation Workflow.'),
          isPublic: false,
        })
        .returning();
      createdStartup = startupRow;

      await db
        .insert(userRoles)
        .values({ userId: updated.userId, role: 'startup_founder', assignedBy: req.dbUser!.id })
        .onConflictDoNothing();
    }

    await createNotification({
      userId: updated.userId,
      title: 'Startup Application Update',
      message: `Application ${updated.applicationCode} moved to ${parsed.data.status.replace(/_/g, ' ')}.`,
      category: 'evaluation',
    });

    await logAudit({
      actorUserId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'startup_application_stage_changed',
      entityType: 'startup_application',
      entityId: id,
      details: { status: parsed.data.status, onboardStartup: parsed.data.onboardStartup },
    });

    res.json({ application: updated, startup: createdStartup });
  } catch (error) {
    handleDbError(res, 'Failed to update application stage', error);
  }
});

// Evaluations
app.get('/api/evaluations', requireAuth, requireRoles(...COMMITTEE_ROLES), async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: evaluations.id,
        applicationId: evaluations.applicationId,
        applicationCode: startupApplications.applicationCode,
        evaluatorName: evaluations.evaluatorName,
        innovationScore: evaluations.innovationScore,
        marketScore: evaluations.marketScore,
        teamScore: evaluations.teamScore,
        feasibilityScore: evaluations.feasibilityScore,
        conflictOfInterest: evaluations.conflictOfInterest,
        comments: evaluations.comments,
        recommendation: evaluations.recommendation,
        presentationDate: evaluations.presentationDate,
        createdAt: evaluations.createdAt,
      })
      .from(evaluations)
      .innerJoin(startupApplications, eq(evaluations.applicationId, startupApplications.id))
      .orderBy(desc(evaluations.createdAt));
    res.json({ evaluations: rows });
  } catch (error) {
    handleDbError(res, 'Failed to load evaluations', error);
  }
});

app.post('/api/evaluations', requireAuth, requireRoles(...COMMITTEE_ROLES), async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      applicationId: z.number().int().positive(),
      innovationScore: z.number().int().min(0).max(25),
      marketScore: z.number().int().min(0).max(25),
      teamScore: z.number().int().min(0).max(25),
      feasibilityScore: z.number().int().min(0).max(25),
      conflictOfInterest: z.boolean().default(false),
      comments: z.string().max(1500).default(''),
      recommendation: z.enum([
        'approved',
        'approved_conditions',
        'deferred',
        'rejected',
        'info_required',
      ]),
      presentationDate: z.string().max(40).optional().default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid evaluation fields.' });
      return;
    }
    const [created] = await db
      .insert(evaluations)
      .values({
        ...parsed.data,
        evaluatorUserId: req.dbUser!.id,
        evaluatorName: req.dbUser!.fullName,
      })
      .returning();

    await logAudit({
      actorUserId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'evaluation_submitted',
      entityType: 'evaluation',
      entityId: created.id,
      details: { applicationId: parsed.data.applicationId, recommendation: parsed.data.recommendation },
    });

    res.status(201).json({ evaluation: created });
  } catch (error) {
    handleDbError(res, 'Failed to record evaluation', error);
  }
});

// -------------------- Startups, Milestones & Reports --------------------
app.get('/api/startups', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = isAdmin(req) || req.dbUser!.roles.includes('mentor') || req.dbUser!.roles.includes('committee_member')
      ? await db.select().from(startups).orderBy(desc(startups.createdAt))
      : await db
          .select()
          .from(startups)
          .where(or(eq(startups.founderUserId, req.dbUser!.id), eq(startups.isPublic, true)))
          .orderBy(desc(startups.createdAt));
    res.json({ startups: rows });
  } catch (error) {
    handleDbError(res, 'Failed to load startups', error);
  }
});

app.post('/api/startups', requireAuth, requireRoles(...ADMIN_ROLES), async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      name: z.string().trim().min(2).max(160),
      logoUrl: z.string().max(2_000_000).optional().default(''),
      domain: z.string().trim().min(2).max(100),
      stage: z.string().default('ideation'),
      cohortType: z.enum(['current', 'graduated']).optional().default('current'),
      sortOrder: z.number().int().min(0).max(9999).optional().default(0),
      teamSize: z.number().int().min(1).default(1),
      registrationStatus: z.string().default('Pre-Incorporation'),
      location: z.string().default('Chennai, Tamil Nadu'),
      website: optionalSafeUrl.default(''),
      linkedinUrl: optionalSafeUrl.default(''),
      founderLinkedinUrl: optionalSafeUrl.default(''),
      founderWebsiteUrl: optionalSafeUrl.default(''),
      description: z.string().trim().min(5),
      productDetails: z.string().default(''),
      achievements: z.string().default(''),
      incubationYear: z.number().int().min(2010).max(2035).optional().default(new Date().getFullYear()),
      founderNames: z.string().max(240).optional().default(''),
      isFeatured: z.boolean().optional().default(false),
      approvalStatus: z.enum(['pending', 'approved', 'rejected']).optional().default('approved'),
      isActive: z.boolean().optional().default(true),
      isPublic: z.boolean().default(false),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid startup fields.' });
      return;
    }
    const [created] = await db.insert(startups).values(parsed.data).returning();
    await logAudit({
      actorUserId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'startup_created',
      entityType: 'startup',
      entityId: created.id,
    });
    res.status(201).json({ startup: created });
  } catch (error) {
    handleDbError(res, 'Failed to create startup', error);
  }
});

app.patch('/api/startups/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid startup ID.' });
      return;
    }
    const [existing] = await db.select().from(startups).where(eq(startups.id, id)).limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Startup not found.' });
      return;
    }
    if (existing.founderUserId !== req.dbUser!.id && !isAdmin(req)) {
      res.status(403).json({ error: 'Not authorized to update this startup.' });
      return;
    }
    const allowed: Partial<typeof startups.$inferInsert> = { updatedAt: new Date() };
    if (isAdmin(req)) {
      if (typeof req.body?.name === 'string' && req.body.name.trim()) allowed.name = req.body.name.trim();
      if (typeof req.body?.domain === 'string' && req.body.domain.trim()) allowed.domain = req.body.domain.trim();
      if (typeof req.body?.stage === 'string') allowed.stage = req.body.stage;
      if (req.body?.cohortType === 'current' || req.body?.cohortType === 'graduated') {
        allowed.cohortType = req.body.cohortType;
      }
      if (typeof req.body?.sortOrder === 'number' && Number.isFinite(req.body.sortOrder)) {
        allowed.sortOrder = Math.max(0, Math.round(req.body.sortOrder));
      }
      if (typeof req.body?.isPublic === 'boolean') allowed.isPublic = req.body.isPublic;
      if (typeof req.body?.isFeatured === 'boolean') allowed.isFeatured = req.body.isFeatured;
      if (typeof req.body?.isActive === 'boolean') allowed.isActive = req.body.isActive;
      if (['pending', 'approved', 'rejected'].includes(req.body?.approvalStatus)) {
        allowed.approvalStatus = req.body.approvalStatus;
      }
      if (typeof req.body?.incubationYear === 'number') allowed.incubationYear = req.body.incubationYear;
      if (typeof req.body?.founderNames === 'string') allowed.founderNames = req.body.founderNames;
      if (typeof req.body?.logoUrl === 'string') allowed.logoUrl = req.body.logoUrl;
    }
    const validateUrlField = (val: unknown): string | undefined => {
      if (typeof val !== 'string') return undefined;
      const trimmed = val.trim();
      if (!trimmed) return '';
      try {
        const u = new URL(trimmed);
        return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : undefined;
      } catch {
        return undefined;
      }
    };
    if (typeof req.body?.achievements === 'string') allowed.achievements = req.body.achievements;
    if (typeof req.body?.productDetails === 'string') allowed.productDetails = req.body.productDetails;
    if (typeof req.body?.description === 'string') allowed.description = req.body.description;
    if (typeof req.body?.website === 'string') {
      const checked = validateUrlField(req.body.website);
      if (checked === undefined) {
        res.status(400).json({ error: 'Company website URL must start with http:// or https://.' });
        return;
      }
      allowed.website = checked;
    }
    if (typeof req.body?.linkedinUrl === 'string') {
      const checked = validateUrlField(req.body.linkedinUrl);
      if (checked === undefined) {
        res.status(400).json({ error: 'Company LinkedIn URL must start with http:// or https://.' });
        return;
      }
      allowed.linkedinUrl = checked;
    }
    if (typeof req.body?.founderLinkedinUrl === 'string') {
      const checked = validateUrlField(req.body.founderLinkedinUrl);
      if (checked === undefined) {
        res.status(400).json({ error: 'Founder LinkedIn URL must start with http:// or https://.' });
        return;
      }
      allowed.founderLinkedinUrl = checked;
    }
    if (typeof req.body?.founderWebsiteUrl === 'string') {
      const checked = validateUrlField(req.body.founderWebsiteUrl);
      if (checked === undefined) {
        res.status(400).json({ error: 'Founder website URL must start with http:// or https://.' });
        return;
      }
      allowed.founderWebsiteUrl = checked;
    }
    const [updated] = await db.update(startups).set(allowed).where(eq(startups.id, id)).returning();
    res.json({ startup: updated });
  } catch (error) {
    handleDbError(res, 'Failed to update startup', error);
  }
});

app.delete('/api/startups/:id', requireAuth, requireRoles(...ADMIN_ROLES), async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid startup ID.' });
      return;
    }
    await db.delete(startups).where(eq(startups.id, id));
    await logAudit({
      actorUserId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'startup_deleted',
      entityType: 'startup',
      entityId: id,
    });
    res.json({ ok: true });
  } catch (error) {
    handleDbError(res, 'Failed to delete startup', error);
  }
});

app.get('/api/milestones', requireAuth, async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: milestones.id,
        startupId: milestones.startupId,
        startupName: startups.name,
        title: milestones.title,
        description: milestones.description,
        startDate: milestones.startDate,
        targetDate: milestones.targetDate,
        assignedTo: milestones.assignedTo,
        deliverables: milestones.deliverables,
        progressPct: milestones.progressPct,
        mentorFeedback: milestones.mentorFeedback,
        status: milestones.status,
        delayReason: milestones.delayReason,
      })
      .from(milestones)
      .innerJoin(startups, eq(milestones.startupId, startups.id))
      .orderBy(milestones.targetDate);
    res.json({ milestones: rows });
  } catch (error) {
    handleDbError(res, 'Failed to load milestones', error);
  }
});

app.post('/api/milestones', requireAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      startupId: z.number().int().positive(),
      title: z.string().trim().min(2).max(160),
      description: z.string().max(1000).default(''),
      startDate: z.string().min(4),
      targetDate: z.string().min(4),
      assignedTo: z.string().max(120).default(''),
      deliverables: z.string().max(500).default(''),
      progressPct: z.number().int().min(0).max(100).default(0),
      status: z.enum(['not_started', 'in_progress', 'submitted', 'approved', 'delayed']).default('in_progress'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid milestone fields.' });
      return;
    }
    const [created] = await db.insert(milestones).values(parsed.data).returning();
    res.status(201).json({ milestone: created });
  } catch (error) {
    handleDbError(res, 'Failed to create milestone', error);
  }
});

app.patch('/api/milestones/:id', requireAuth, async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid milestone ID.' });
      return;
    }
    const update: Partial<typeof milestones.$inferInsert> = {};
    if (typeof req.body?.progressPct === 'number') update.progressPct = Math.max(0, Math.min(100, req.body.progressPct));
    if (typeof req.body?.status === 'string') update.status = req.body.status;
    if (typeof req.body?.mentorFeedback === 'string') update.mentorFeedback = req.body.mentorFeedback;
    if (typeof req.body?.delayReason === 'string') update.delayReason = req.body.delayReason;
    const [updated] = await db.update(milestones).set(update).where(eq(milestones.id, id)).returning();
    res.json({ milestone: updated });
  } catch (error) {
    handleDbError(res, 'Failed to update milestone', error);
  }
});

app.get('/api/startup-reports', requireAuth, async (req: AuthRequest, res) => {
  try {
    const admin = isAdmin(req);
    const evaluator = isEvaluator(req);
    const baseSelect = {
      id: startupReports.id,
      startupId: startupReports.startupId,
      startupName: startups.name,
      founderUserId: startups.founderUserId,
      period: startupReports.period,
      reportType: startupReports.reportType,
      activitySummary: startupReports.activitySummary,
      productProgress: startupReports.productProgress,
      businessUpdates: startupReports.businessUpdates,
      achievements: startupReports.achievements,
      challenges: startupReports.challenges,
      revenueAmount: startupReports.revenueAmount,
      fundingRaised: startupReports.fundingRaised,
      ipFiledCount: startupReports.ipFiledCount,
      jobsCreated: startupReports.jobsCreated,
      marketValidation: startupReports.marketValidation,
      evaluatorFeedback: startupReports.evaluatorFeedback,
      status: startupReports.status,
      reviewedBy: startupReports.reviewedBy,
      reviewedAt: startupReports.reviewedAt,
      submittedBy: startupReports.submittedBy,
      createdAt: startupReports.createdAt,
    };

    const allRows = await db
      .select(baseSelect)
      .from(startupReports)
      .innerJoin(startups, eq(startupReports.startupId, startups.id))
      .orderBy(desc(startupReports.createdAt));

    if (admin) {
      res.json({ reports: allRows });
      return;
    }
    if (evaluator) {
      // Evaluators only see reports for startups linked to applications assigned to them
      const assignedApps = await db
        .select({ userId: startupApplications.userId })
        .from(startupApplications)
        .where(eq(startupApplications.assignedEvaluatorId, req.dbUser!.id));
      const allowedFounderIds = new Set(assignedApps.map((a) => a.userId));
      const filtered = allRows.filter((r) => r.founderUserId !== null && allowedFounderIds.has(r.founderUserId));
      res.json({ reports: filtered });
      return;
    }
    const mine = allRows.filter(
      (r) => r.founderUserId === req.dbUser!.id || r.submittedBy === req.dbUser!.id,
    );
    res.json({ reports: mine });
  } catch (error) {
    handleDbError(res, 'Failed to load startup reports', error);
  }
});

app.post('/api/startup-reports', requireAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      startupId: z.number().int().positive(),
      period: z.string().trim().min(2).max(60),
      reportType: z.enum(['weekly', 'monthly']).optional().default('monthly'),
      activitySummary: z.string().trim().min(5).max(2000),
      productProgress: z.string().max(1000).default(''),
      businessUpdates: z.string().max(1500).optional().default(''),
      achievements: z.string().max(1500).optional().default(''),
      challenges: z.string().max(1500).optional().default(''),
      revenueAmount: z.number().min(0).default(0),
      fundingRaised: z.number().min(0).default(0),
      ipFiledCount: z.number().int().min(0).default(0),
      jobsCreated: z.number().int().min(0).default(0),
      marketValidation: z.string().max(1000).default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid report fields.' });
      return;
    }
    const [created] = await db
      .insert(startupReports)
      .values({
        ...parsed.data,
        revenueAmount: String(parsed.data.revenueAmount),
        fundingRaised: String(parsed.data.fundingRaised),
        status: 'submitted',
        submittedBy: req.dbUser!.id,
      })
      .returning();
    res.status(201).json({ report: created });
  } catch (error) {
    handleDbError(res, 'Failed to submit startup report', error);
  }
});

app.patch('/api/startup-reports/:id/review', requireAuth, requireRoles(...COMMITTEE_ROLES), async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    const schema = z.object({
      status: z.enum(['reviewed', 'correction_required', 'submitted']),
      evaluatorFeedback: z.string().max(2000).default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!id || !parsed.success) {
      res.status(400).json({ error: 'Invalid report review fields.' });
      return;
    }
    const [existing] = await db
      .select({
        id: startupReports.id,
        startupId: startupReports.startupId,
        period: startupReports.period,
        founderUserId: startups.founderUserId,
      })
      .from(startupReports)
      .innerJoin(startups, eq(startupReports.startupId, startups.id))
      .where(eq(startupReports.id, id))
      .limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }
    if (!isAdmin(req)) {
      const assigned = await db
        .select({ id: startupApplications.id })
        .from(startupApplications)
        .where(
          and(
            eq(startupApplications.assignedEvaluatorId, req.dbUser!.id),
            eq(startupApplications.userId, existing.founderUserId || -1),
          ),
        )
        .limit(1);
      if (!assigned.length) {
        res.status(403).json({ error: 'Not authorized to review this startup report.' });
        return;
      }
    }
    const [updated] = await db
      .update(startupReports)
      .set({
        status: parsed.data.status,
        evaluatorFeedback: parsed.data.evaluatorFeedback,
        reviewedBy: req.dbUser!.id,
        reviewedAt: new Date(),
      })
      .where(eq(startupReports.id, id))
      .returning();

    if (existing.founderUserId) {
      await createNotification({
        userId: existing.founderUserId,
        title: `Progress Report ${parsed.data.status === 'correction_required' ? 'Needs Correction' : 'Reviewed'}`,
        message: `Your ${existing.period} progress report was updated: ${parsed.data.evaluatorFeedback || parsed.data.status}.`,
        category: 'startup',
      });
    }
    await logAudit({
      actorUserId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'startup_report_reviewed',
      entityType: 'startup_report',
      entityId: id,
      details: { status: parsed.data.status },
    });
    res.json({ report: updated });
  } catch (error) {
    handleDbError(res, 'Failed to review startup report', error);
  }
});

// -------------------- Mentors & Meetings --------------------
app.get('/api/mentors', requireAuth, async (_req, res) => {
  try {
    const rows = await db.select().from(mentors).orderBy(mentors.name);
    res.json({ mentors: rows });
  } catch (error) {
    handleDbError(res, 'Failed to load mentors', error);
  }
});

app.post('/api/mentors', requireAuth, requireRoles(...ADMIN_ROLES), async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      name: z.string().trim().min(2).max(120),
      organization: z.string().trim().min(2).max(140),
      designation: z.string().trim().min(2).max(120),
      experienceYears: z.number().int().min(0).max(60).default(5),
      expertise: z.string().trim().min(2).max(240),
      specialization: z.string().max(240).default(''),
      availability: z.string().max(120).default('By Appointment'),
      bio: z.string().max(1000).default(''),
      isPublic: z.boolean().default(true),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid mentor fields.' });
      return;
    }
    const [created] = await db.insert(mentors).values(parsed.data).returning();
    await logAudit({
      actorUserId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'mentor_added',
      entityType: 'mentor',
      entityId: created.id,
    });
    res.status(201).json({ mentor: created });
  } catch (error) {
    handleDbError(res, 'Failed to add mentor', error);
  }
});

app.get('/api/mentor-assignments', requireAuth, async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: mentorAssignments.id,
        mentorId: mentorAssignments.mentorId,
        mentorName: mentors.name,
        mentorOrg: mentors.organization,
        startupId: mentorAssignments.startupId,
        startupName: startups.name,
        status: mentorAssignments.status,
        createdAt: mentorAssignments.createdAt,
      })
      .from(mentorAssignments)
      .innerJoin(mentors, eq(mentorAssignments.mentorId, mentors.id))
      .innerJoin(startups, eq(mentorAssignments.startupId, startups.id))
      .orderBy(desc(mentorAssignments.createdAt));
    res.json({ assignments: rows });
  } catch (error) {
    handleDbError(res, 'Failed to load mentor assignments', error);
  }
});

app.post('/api/mentor-assignments', requireAuth, requireRoles(...ADMIN_ROLES), async (req: AuthRequest, res) => {
  try {
    const mentorId = Number(req.body?.mentorId);
    const startupId = Number(req.body?.startupId);
    if (!Number.isInteger(mentorId) || !Number.isInteger(startupId)) {
      res.status(400).json({ error: 'Please select both mentor and startup.' });
      return;
    }
    const [created] = await db
      .insert(mentorAssignments)
      .values({ mentorId, startupId, assignedBy: req.dbUser!.id, status: 'active' })
      .onConflictDoNothing()
      .returning();
    await logAudit({
      actorUserId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'mentor_assigned',
      entityType: 'mentor_assignment',
      entityId: created?.id ?? `${mentorId}-${startupId}`,
      details: { mentorId, startupId },
    });
    res.status(201).json({ assignment: created ?? { mentorId, startupId, status: 'active' } });
  } catch (error) {
    handleDbError(res, 'Failed to assign mentor', error);
  }
});

app.get('/api/mentor-meetings', requireAuth, async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: mentorMeetings.id,
        mentorId: mentorMeetings.mentorId,
        mentorName: mentors.name,
        startupId: mentorMeetings.startupId,
        startupName: startups.name,
        scheduledAt: mentorMeetings.scheduledAt,
        agenda: mentorMeetings.agenda,
        status: mentorMeetings.status,
        minutes: mentorMeetings.minutes,
        actionItems: mentorMeetings.actionItems,
        feedback: mentorMeetings.feedback,
      })
      .from(mentorMeetings)
      .innerJoin(mentors, eq(mentorMeetings.mentorId, mentors.id))
      .innerJoin(startups, eq(mentorMeetings.startupId, startups.id))
      .orderBy(desc(mentorMeetings.createdAt));
    res.json({ meetings: rows });
  } catch (error) {
    handleDbError(res, 'Failed to load meetings', error);
  }
});

app.post('/api/mentor-meetings', requireAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      mentorId: z.number().int().positive(),
      startupId: z.number().int().positive(),
      scheduledAt: z.string().trim().min(4).max(60),
      agenda: z.string().trim().min(4).max(500),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid meeting request.' });
      return;
    }
    const [created] = await db
      .insert(mentorMeetings)
      .values({ ...parsed.data, requestedBy: req.dbUser!.id, status: 'requested' })
      .returning();
    res.status(201).json({ meeting: created });
  } catch (error) {
    handleDbError(res, 'Failed to schedule meeting', error);
  }
});

app.patch('/api/mentor-meetings/:id', requireAuth, async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid meeting ID.' });
      return;
    }
    const update: Partial<typeof mentorMeetings.$inferInsert> = {};
    if (typeof req.body?.status === 'string') update.status = req.body.status;
    if (typeof req.body?.minutes === 'string') update.minutes = req.body.minutes;
    if (typeof req.body?.actionItems === 'string') update.actionItems = req.body.actionItems;
    if (typeof req.body?.feedback === 'string') update.feedback = req.body.feedback;
    if (typeof req.body?.scheduledAt === 'string') update.scheduledAt = req.body.scheduledAt;
    const [updated] = await db.update(mentorMeetings).set(update).where(eq(mentorMeetings.id, id)).returning();
    res.json({ meeting: updated });
  } catch (error) {
    handleDbError(res, 'Failed to update meeting', error);
  }
});

// -------------------- Campus QR Entry / Exit & Attendance --------------------
app.get('/api/security/lookup', requireAuth, requireRoles(...SECURITY_ROLES), async (req, res) => {
  try {
    const q = String(req.query['q'] || '').trim();
    if (!q) {
      res.status(400).json({ error: 'Enter a QR token, register number, phone, or email.' });
      return;
    }
    // Check user by QR token, reg number, employee ID, phone, email
    const [userRow] = await db
      .select()
      .from(users)
      .where(
        or(
          eq(users.qrToken, q),
          eq(users.registerNumber, q),
          eq(users.employeeId, q),
          eq(users.phone, q),
          ilike(users.email, q),
          ilike(users.fullName, `%${q}%`),
        ),
      )
      .limit(1);

    if (userRow) {
      const [openLog] = await db
        .select()
        .from(entryExitLogs)
        .where(and(eq(entryExitLogs.userId, userRow.id), eq(entryExitLogs.status, 'open'), isNull(entryExitLogs.exitTime)))
        .limit(1);
      res.json({
        type: 'member',
        person: {
          id: userRow.id,
          fullName: userRow.fullName,
          email: userRow.email,
          phone: userRow.phone,
          photoUrl: userRow.photoUrl,
          category: userRow.category,
          department: userRow.department,
          registerNumber: userRow.registerNumber,
          employeeId: userRow.employeeId,
          status: userRow.status,
          qrToken: userRow.qrToken,
        },
        activeEntry: openLog ?? null,
      });
      return;
    }

    // Check visitor pass
    const [visitorRow] = await db
      .select()
      .from(visitors)
      .where(or(eq(visitors.passToken, q), eq(visitors.phone, q)))
      .limit(1);

    if (visitorRow) {
      res.json({ type: 'visitor', visitor: visitorRow });
      return;
    }

    res.status(404).json({ error: 'No matching member or visitor pass found.' });
  } catch (error) {
    handleDbError(res, 'Lookup failed', error);
  }
});

app.post('/api/security/entry', requireAuth, requireRoles(...SECURITY_ROLES), async (req: AuthRequest, res) => {
  try {
    const userId = Number(req.body?.userId);
    const gate = String(req.body?.gate || 'Main Incubation Gate').slice(0, 80);
    const method = req.body?.method === 'manual' ? 'manual' : 'qr';
    if (!Number.isInteger(userId) || userId <= 0) {
      res.status(400).json({ error: 'Valid user ID required.' });
      return;
    }

    const [targetUser] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!targetUser) {
      res.status(404).json({ error: 'Member not found.' });
      return;
    }
    if (targetUser.status !== 'active') {
      res.status(403).json({ error: `Access denied: member account is ${targetUser.status}.` });
      return;
    }

    const [existingOpen] = await db
      .select()
      .from(entryExitLogs)
      .where(and(eq(entryExitLogs.userId, userId), eq(entryExitLogs.status, 'open'), isNull(entryExitLogs.exitTime)))
      .limit(1);

    if (existingOpen) {
      res.status(409).json({
        error: 'Duplicate check-in prevented: this member already has an active open campus entry.',
        activeEntry: existingOpen,
      });
      return;
    }

    const [log] = await db
      .insert(entryExitLogs)
      .values({
        userId,
        direction: 'entry',
        gate,
        method,
        operatorUserId: req.dbUser!.id,
        entryTime: new Date(),
        status: 'open',
      })
      .returning();

    await logAudit({
      actorUserId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'campus_entry_recorded',
      entityType: 'entry_exit_log',
      entityId: log.id,
      details: { userId, gate, method },
    });

    res.status(201).json({ log });
  } catch (error) {
    handleDbError(res, 'Failed to record entry', error);
  }
});

app.post('/api/security/exit', requireAuth, requireRoles(...SECURITY_ROLES), async (req: AuthRequest, res) => {
  try {
    const userId = Number(req.body?.userId);
    if (!Number.isInteger(userId) || userId <= 0) {
      res.status(400).json({ error: 'Valid user ID required.' });
      return;
    }

    const [openLog] = await db
      .select()
      .from(entryExitLogs)
      .where(and(eq(entryExitLogs.userId, userId), eq(entryExitLogs.status, 'open'), isNull(entryExitLogs.exitTime)))
      .limit(1);

    if (!openLog) {
      res.status(409).json({
        error: 'Checkout prevented: no active open campus entry found for this member.',
      });
      return;
    }

    const [updated] = await db
      .update(entryExitLogs)
      .set({
        direction: 'exit',
        exitTime: new Date(),
        status: 'closed',
        operatorUserId: req.dbUser!.id,
      })
      .where(eq(entryExitLogs.id, openLog.id))
      .returning();

    await logAudit({
      actorUserId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'campus_exit_recorded',
      entityType: 'entry_exit_log',
      entityId: updated.id,
      details: { userId },
    });

    res.json({ log: updated });
  } catch (error) {
    handleDbError(res, 'Failed to record exit', error);
  }
});

app.get('/api/security/inside', requireAuth, requireRoles(...SECURITY_ROLES), async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: entryExitLogs.id,
        userId: users.id,
        fullName: users.fullName,
        category: users.category,
        department: users.department,
        registerNumber: users.registerNumber,
        gate: entryExitLogs.gate,
        method: entryExitLogs.method,
        entryTime: entryExitLogs.entryTime,
      })
      .from(entryExitLogs)
      .innerJoin(users, eq(entryExitLogs.userId, users.id))
      .where(and(eq(entryExitLogs.status, 'open'), isNull(entryExitLogs.exitTime)))
      .orderBy(desc(entryExitLogs.entryTime));
    res.json({ inside: rows });
  } catch (error) {
    handleDbError(res, 'Failed to load live occupancy', error);
  }
});

app.get('/api/security/logs', requireAuth, requireRoles(...SECURITY_ROLES), async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: entryExitLogs.id,
        userId: users.id,
        fullName: users.fullName,
        category: users.category,
        department: users.department,
        gate: entryExitLogs.gate,
        method: entryExitLogs.method,
        entryTime: entryExitLogs.entryTime,
        exitTime: entryExitLogs.exitTime,
        status: entryExitLogs.status,
        correctionReason: entryExitLogs.correctionReason,
      })
      .from(entryExitLogs)
      .innerJoin(users, eq(entryExitLogs.userId, users.id))
      .orderBy(desc(entryExitLogs.entryTime))
      .limit(100);
    res.json({ logs: rows });
  } catch (error) {
    handleDbError(res, 'Failed to load entry/exit history', error);
  }
});

app.patch('/api/security/logs/:id/correct', requireAuth, requireRoles(...ADMIN_ROLES), async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    const reason = String(req.body?.reason || '').trim();
    if (!id || reason.length < 4) {
      res.status(400).json({ error: 'Correction reason is required.' });
      return;
    }
    const [updated] = await db
      .update(entryExitLogs)
      .set({
        exitTime: new Date(),
        status: 'closed',
        correctionReason: reason,
      })
      .where(eq(entryExitLogs.id, id))
      .returning();
    await logAudit({
      actorUserId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'entry_log_corrected',
      entityType: 'entry_exit_log',
      entityId: id,
      details: { reason },
    });
    res.json({ log: updated });
  } catch (error) {
    handleDbError(res, 'Failed to correct entry log', error);
  }
});

// Official Attendance (separate from entry/exit logs)
app.get('/api/attendance', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = isAdmin(req)
      ? await db
          .select({
            id: attendanceRecords.id,
            userId: users.id,
            fullName: users.fullName,
            department: users.department,
            category: users.category,
            date: attendanceRecords.date,
            checkInTime: attendanceRecords.checkInTime,
            checkOutTime: attendanceRecords.checkOutTime,
            status: attendanceRecords.status,
            policyName: attendanceRecords.policyName,
            remarks: attendanceRecords.remarks,
          })
          .from(attendanceRecords)
          .innerJoin(users, eq(attendanceRecords.userId, users.id))
          .orderBy(desc(attendanceRecords.date))
          .limit(150)
      : await db
          .select()
          .from(attendanceRecords)
          .where(eq(attendanceRecords.userId, req.dbUser!.id))
          .orderBy(desc(attendanceRecords.date))
          .limit(60);
    res.json({ attendance: rows });
  } catch (error) {
    handleDbError(res, 'Failed to load attendance records', error);
  }
});

app.post('/api/attendance', requireAuth, requireRoles(...ADMIN_ROLES), async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      userId: z.number().int().positive(),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      checkInTime: z.string().max(10).default(''),
      checkOutTime: z.string().max(10).default(''),
      status: z.enum(['present', 'late', 'early_exit', 'absent', 'excused']),
      remarks: z.string().max(300).default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid attendance details.' });
      return;
    }
    const [row] = await db
      .insert(attendanceRecords)
      .values({ ...parsed.data, recordedBy: req.dbUser!.id })
      .onConflictDoUpdate({
        target: [attendanceRecords.userId, attendanceRecords.date],
        set: {
          checkInTime: parsed.data.checkInTime,
          checkOutTime: parsed.data.checkOutTime,
          status: parsed.data.status,
          remarks: parsed.data.remarks,
          recordedBy: req.dbUser!.id,
        },
      })
      .returning();
    await logAudit({
      actorUserId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'attendance_recorded',
      entityType: 'attendance',
      entityId: row.id,
      details: { userId: parsed.data.userId, date: parsed.data.date, status: parsed.data.status },
    });
    res.status(201).json({ record: row });
  } catch (error) {
    handleDbError(res, 'Failed to save attendance record', error);
  }
});

// -------------------- Visitors --------------------
app.get('/api/visitors', requireAuth, requireRoles(...SECURITY_ROLES), async (_req, res) => {
  try {
    const rows = await db.select().from(visitors).orderBy(desc(visitors.createdAt)).limit(100);
    res.json({ visitors: rows });
  } catch (error) {
    handleDbError(res, 'Failed to load visitors', error);
  }
});

app.get('/api/visitors/mine', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(visitors)
      .where(eq(visitors.userId, req.dbUser!.id))
      .orderBy(desc(visitors.createdAt));
    res.json({ visitors: rows });
  } catch (error) {
    handleDbError(res, 'Failed to load your visit requests', error);
  }
});

app.post('/api/visitors', requireAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      name: z.string().trim().min(2).max(120),
      organization: z.string().max(140).default(''),
      phone: z.string().trim().min(6).max(25),
      email: z.string().max(180).default(''),
      purpose: z.string().trim().min(3).max(300),
      hostName: z.string().trim().min(2).max(120),
      expectedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      expectedTime: z.string().min(4).max(12),
      visitorType: z.enum(['pre_registered', 'walk_in', 'group']).default('pre_registered'),
      groupSize: z.number().int().min(1).max(50).default(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid visitor details.' });
      return;
    }
    const passToken = generateQrToken('VIS');
    const autoApprove = parsed.data.visitorType === 'walk_in' && req.dbUser!.roles.some((r) => SECURITY_ROLES.includes(r));
    const [created] = await db
      .insert(visitors)
      .values({
        ...parsed.data,
        userId: req.dbUser!.id,
        status: autoApprove ? 'approved' : 'pending',
        passToken,
        passExpiresAt: new Date(`${parsed.data.expectedDate}T23:59:59`),
      })
      .returning();

    res.status(201).json({ visitor: created });
  } catch (error) {
    handleDbError(res, 'Failed to create visitor request', error);
  }
});

app.patch('/api/visitors/:id/status', requireAuth, requireRoles(...SECURITY_ROLES), async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    const status = String(req.body?.status || '');
    const gate = String(req.body?.gate || 'Main Incubation Gate').trim().slice(0, 80);
    if (!id || !['approved', 'rejected', 'checked_in', 'checked_out', 'revoked'].includes(status)) {
      res.status(400).json({ error: 'Invalid visitor status.' });
      return;
    }
    const [existing] = await db.select().from(visitors).where(eq(visitors.id, id)).limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Visitor not found.' });
      return;
    }
    const isExpired = Boolean(existing.passExpiresAt && new Date(existing.passExpiresAt).getTime() < Date.now());
    if (status === 'checked_in') {
      if (isExpired) {
        res.status(409).json({ error: 'Entry denied: this temporary visitor QR pass has expired.' });
        return;
      }
      if (existing.status === 'checked_in') {
        res.status(409).json({ error: 'Duplicate entry prevented: visitor is already checked in.' });
        return;
      }
      if (existing.status === 'checked_out') {
        res.status(409).json({ error: 'Pass already used: one-time visitor QR pass cannot be reused after exit.' });
        return;
      }
      if (existing.status !== 'approved') {
        res.status(409).json({ error: `Entry denied: visitor pass is ${existing.status.replace('_', ' ')} and must be approved first.` });
        return;
      }
    }
    if (status === 'checked_out' && existing.status !== 'checked_in') {
      res.status(409).json({ error: 'Check-out prevented: visitor is not currently checked in.' });
      return;
    }

    const update: Partial<typeof visitors.$inferInsert> = { status };
    if (status === 'checked_in') update.checkInAt = new Date();
    if (status === 'checked_out') update.checkOutAt = new Date();
    const [updated] = await db.update(visitors).set(update).where(eq(visitors.id, id)).returning();
    if (updated.userId) {
      await createNotification({
        userId: updated.userId,
        title: 'Visitor Pass Update',
        message: `Your visitor request for ${updated.expectedDate} is now ${status.replace('_', ' ')}.`,
        category: 'visitor',
      });
    }
    await logAudit({
      actorUserId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: `visitor_${status}`,
      entityType: 'visitor',
      entityId: id,
      details: { gate, passToken: existing.passToken },
    });
    res.json({ visitor: updated });
  } catch (error) {
    handleDbError(res, 'Failed to update visitor status', error);
  }
});

// -------------------- Facilities, Bookings & Assets --------------------
app.get('/api/facilities', requireAuth, async (_req, res) => {
  try {
    const rows = await db.select().from(facilities).orderBy(facilities.id);
    res.json({ facilities: rows });
  } catch (error) {
    handleDbError(res, 'Failed to load facilities', error);
  }
});

app.post('/api/facilities', requireAuth, requireRoles(...ADMIN_ROLES), async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      name: z.string().trim().min(2).max(160),
      category: z.string().trim().min(2).max(80),
      location: z.string().trim().min(2).max(120),
      capacity: z.number().int().min(1).default(20),
      description: z.string().trim().min(5),
      hourlyRate: z.number().min(0).default(0),
      isPublic: z.boolean().default(true),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid facility details.' });
      return;
    }
    const [created] = await db
      .insert(facilities)
      .values({ ...parsed.data, hourlyRate: String(parsed.data.hourlyRate) })
      .returning();
    res.status(201).json({ facility: created });
  } catch (error) {
    handleDbError(res, 'Failed to add facility', error);
  }
});

app.get('/api/bookings', requireAuth, async (req: AuthRequest, res) => {
  try {
    const baseQuery = db
      .select({
        id: facilityBookings.id,
        facilityId: facilityBookings.facilityId,
        facilityName: facilities.name,
        userId: facilityBookings.userId,
        userName: users.fullName,
        bookingDate: facilityBookings.bookingDate,
        startTime: facilityBookings.startTime,
        endTime: facilityBookings.endTime,
        purpose: facilityBookings.purpose,
        status: facilityBookings.status,
        notes: facilityBookings.notes,
        createdAt: facilityBookings.createdAt,
      })
      .from(facilityBookings)
      .innerJoin(facilities, eq(facilityBookings.facilityId, facilities.id))
      .innerJoin(users, eq(facilityBookings.userId, users.id));

    const rows = isAdmin(req)
      ? await baseQuery.orderBy(desc(facilityBookings.bookingDate))
      : await baseQuery.where(eq(facilityBookings.userId, req.dbUser!.id)).orderBy(desc(facilityBookings.bookingDate));
    res.json({ bookings: rows });
  } catch (error) {
    handleDbError(res, 'Failed to load facility bookings', error);
  }
});

app.post('/api/bookings', requireAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      facilityId: z.number().int().positive(),
      bookingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      startTime: z.string().regex(/^\d{2}:\d{2}$/),
      endTime: z.string().regex(/^\d{2}:\d{2}$/),
      purpose: z.string().trim().min(3).max(300),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid booking request.' });
      return;
    }
    if (parsed.data.startTime >= parsed.data.endTime) {
      res.status(400).json({ error: 'End time must be after start time.' });
      return;
    }

    // Prevent overlapping approved or pending bookings
    const existing = await db
      .select()
      .from(facilityBookings)
      .where(
        and(
          eq(facilityBookings.facilityId, parsed.data.facilityId),
          eq(facilityBookings.bookingDate, parsed.data.bookingDate),
          or(eq(facilityBookings.status, 'pending'), eq(facilityBookings.status, 'approved')),
        ),
      );
    const conflict = existing.find((b) =>
      timesOverlap(parsed.data.startTime, parsed.data.endTime, b.startTime, b.endTime),
    );
    if (conflict) {
      res.status(409).json({
        error: `Slot conflict: already booked from ${conflict.startTime} to ${conflict.endTime}.`,
      });
      return;
    }

    const [created] = await db
      .insert(facilityBookings)
      .values({ ...parsed.data, userId: req.dbUser!.id, status: 'pending' })
      .returning();

    await createNotification({
      targetRole: 'incubation_manager',
      title: 'Facility Booking Request',
      message: `${req.dbUser!.fullName} requested a facility slot on ${parsed.data.bookingDate} (${parsed.data.startTime}–${parsed.data.endTime}).`,
      category: 'facility',
    });

    res.status(201).json({ booking: created });
  } catch (error) {
    handleDbError(res, 'Failed to create facility booking', error);
  }
});

app.patch('/api/bookings/:id/status', requireAuth, requireRoles(...ADMIN_ROLES), async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    const status = String(req.body?.status || '');
    if (!id || !['approved', 'rejected', 'cancelled'].includes(status)) {
      res.status(400).json({ error: 'Invalid booking decision.' });
      return;
    }
    const [updated] = await db
      .update(facilityBookings)
      .set({ status, reviewedBy: req.dbUser!.id, notes: String(req.body?.notes || '') })
      .where(eq(facilityBookings.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    await createNotification({
      userId: updated.userId,
      title: `Facility Booking ${status}`,
      message: `Your booking on ${updated.bookingDate} (${updated.startTime}–${updated.endTime}) is ${status}.`,
      category: 'facility',
    });
    res.json({ booking: updated });
  } catch (error) {
    handleDbError(res, 'Failed to update booking status', error);
  }
});

app.get('/api/assets', requireAuth, requireRoles(...ADMIN_ROLES), async (_req, res) => {
  try {
    const rows = await db.select().from(assets).orderBy(assets.assetCode);
    res.json({ assets: rows });
  } catch (error) {
    handleDbError(res, 'Failed to load assets', error);
  }
});

app.post('/api/assets', requireAuth, requireRoles(...ADMIN_ROLES), async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      name: z.string().trim().min(2).max(160),
      category: z.string().trim().min(2).max(80),
      specifications: z.string().max(400).default(''),
      location: z.string().trim().min(2).max(120),
      department: z.string().max(100).default('AICTE-IDEA Lab'),
      status: z.enum(['available', 'in_use', 'maintenance', 'damaged']).default('available'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid asset details.' });
      return;
    }
    const [created] = await db
      .insert(assets)
      .values({
        ...parsed.data,
        assetCode: generateRefCode('AST'),
        qrToken: generateQrToken('AST'),
        lastMaintenanceDate: new Date().toISOString().slice(0, 10),
      })
      .returning();
    res.status(201).json({ asset: created });
  } catch (error) {
    handleDbError(res, 'Failed to register asset', error);
  }
});

app.patch('/api/assets/:id', requireAuth, requireRoles(...ADMIN_ROLES), async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid asset ID.' });
      return;
    }
    const update: Partial<typeof assets.$inferInsert> = {};
    if (typeof req.body?.status === 'string') update.status = req.body.status;
    if (typeof req.body?.notes === 'string') update.notes = req.body.notes;
    if (typeof req.body?.lastMaintenanceDate === 'string') update.lastMaintenanceDate = req.body.lastMaintenanceDate;
    const [updated] = await db.update(assets).set(update).where(eq(assets.id, id)).returning();
    res.json({ asset: updated });
  } catch (error) {
    handleDbError(res, 'Failed to update asset', error);
  }
});

// -------------------- Events --------------------
app.get('/api/events', requireAuth, async (_req, res) => {
  try {
    const [rows, regs] = await Promise.all([
      db.select().from(events).orderBy(events.eventDate),
      db
        .select({ eventId: eventRegistrations.eventId, isWaitlisted: eventRegistrations.isWaitlisted })
        .from(eventRegistrations),
    ]);
    const counts = new Map<number, { registered: number; waitlisted: number }>();
    for (const r of regs) {
      const entry = counts.get(r.eventId) || { registered: 0, waitlisted: 0 };
      if (r.isWaitlisted) entry.waitlisted += 1;
      else entry.registered += 1;
      counts.set(r.eventId, entry);
    }
    const enriched = rows.map((ev) => {
      const c = counts.get(ev.id) || { registered: 0, waitlisted: 0 };
      return { ...ev, registeredCount: c.registered, waitlistedCount: c.waitlisted };
    });
    res.json({ events: enriched });
  } catch (error) {
    handleDbError(res, 'Failed to load events', error);
  }
});

app.post('/api/events', requireAuth, requireRoles(...ADMIN_ROLES), async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      title: z.string().trim().min(3).max(160),
      category: z.string().trim().min(2).max(60),
      description: z.string().trim().min(5),
      eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      eventTime: z.string().trim().min(2).max(30),
      venue: z.string().trim().min(2).max(140),
      onlineLink: z.string().max(300).optional().default(''),
      capacity: z.number().int().min(1).default(100),
      registrationOpenDate: z.string().max(20).optional().default(''),
      registrationCloseDate: z.string().max(20).optional().default(''),
      eligibility: z.string().max(240).optional().default('All AIF Members'),
      teamSizeMin: z.number().int().min(1).optional().default(1),
      teamSizeMax: z.number().int().min(1).optional().default(1),
      terms: z.string().max(1500).optional().default(''),
      contactDetails: z.string().max(200).optional().default('incubation@act.edu.in'),
      imageUrl: z.string().max(2_000_000).optional().default('/src/assets/images/event_pitch_day_1798017279849.jpg'),
      isPublic: z.boolean().default(true),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid event details.' });
      return;
    }
    const [created] = await db
      .insert(events)
      .values({ ...parsed.data, status: 'upcoming' })
      .returning();
    await logAudit({
      actorUserId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'event_created',
      entityType: 'event',
      entityId: created.id,
    });
    await Promise.all([
      createNotification({
        targetRole: 'student',
        title: `New ${created.category}: ${created.title}`,
        message: `Scheduled for ${created.eventDate} at ${created.venue}. Register before seats fill.`,
        category: 'event',
      }),
      createNotification({
        targetRole: 'startup_founder',
        title: `New ${created.category}: ${created.title}`,
        message: `Scheduled for ${created.eventDate} at ${created.venue}. Open for AIF members.`,
        category: 'event',
      }),
    ]);
    res.status(201).json({ event: created });
  } catch (error) {
    handleDbError(res, 'Failed to create event', error);
  }
});

app.patch('/api/events/:id', requireAuth, requireRoles(...ADMIN_ROLES), async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid event ID.' });
      return;
    }
    const allowed: Partial<typeof events.$inferInsert> = {};
    for (const k of [
      'title',
      'category',
      'description',
      'eventDate',
      'eventTime',
      'venue',
      'onlineLink',
      'registrationOpenDate',
      'registrationCloseDate',
      'eligibility',
      'terms',
      'contactDetails',
      'status',
      'imageUrl',
    ] as const) {
      if (typeof req.body?.[k] === 'string') (allowed as Record<string, unknown>)[k] = req.body[k];
    }
    if (typeof req.body?.capacity === 'number') allowed.capacity = req.body.capacity;
    if (typeof req.body?.teamSizeMin === 'number') allowed.teamSizeMin = req.body.teamSizeMin;
    if (typeof req.body?.teamSizeMax === 'number') allowed.teamSizeMax = req.body.teamSizeMax;
    if (typeof req.body?.isPublic === 'boolean') allowed.isPublic = req.body.isPublic;
    const [updated] = await db.update(events).set(allowed).where(eq(events.id, id)).returning();
    res.json({ event: updated });
  } catch (error) {
    handleDbError(res, 'Failed to update event', error);
  }
});

app.get('/api/events/:id/participants', requireAuth, requireRoles(...ADMIN_ROLES), async (req, res) => {
  try {
    const eventId = parseId(req.params.id);
    if (!eventId) {
      res.status(400).json({ error: 'Invalid event ID.' });
      return;
    }
    const rows = await db
      .select({
        id: eventRegistrations.id,
        userId: eventRegistrations.userId,
        fullName: users.fullName,
        email: users.email,
        phone: users.phone,
        department: users.department,
        category: users.category,
        teamName: eventRegistrations.teamName,
        status: eventRegistrations.status,
        isWaitlisted: eventRegistrations.isWaitlisted,
        certificateIssued: eventRegistrations.certificateIssued,
        qrToken: eventRegistrations.qrToken,
        createdAt: eventRegistrations.createdAt,
      })
      .from(eventRegistrations)
      .innerJoin(users, eq(eventRegistrations.userId, users.id))
      .where(eq(eventRegistrations.eventId, eventId))
      .orderBy(desc(eventRegistrations.createdAt));
    res.json({ participants: rows });
  } catch (error) {
    handleDbError(res, 'Failed to load event participants', error);
  }
});

app.patch(
  '/api/events/:id/participants/:regId',
  requireAuth,
  requireRoles(...ADMIN_ROLES),
  async (req: AuthRequest, res) => {
    try {
      const eventId = parseId(req.params.id);
      const regId = parseId(req.params.regId);
      if (!eventId || !regId) {
        res.status(400).json({ error: 'Invalid event or registration ID.' });
        return;
      }
      const schema = z.object({
        status: z.enum(['registered', 'waitlisted', 'attended', 'absent', 'cancelled']).optional(),
        isWaitlisted: z.boolean().optional(),
        certificateIssued: z.boolean().optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid participant update payload.' });
        return;
      }
      const [existing] = await db
        .select()
        .from(eventRegistrations)
        .where(and(eq(eventRegistrations.id, regId), eq(eventRegistrations.eventId, eventId)))
        .limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Participant registration not found.' });
        return;
      }
      const updates: Partial<typeof eventRegistrations.$inferInsert> = {};
      if (parsed.data.status !== undefined) {
        updates.status = parsed.data.status;
        if (parsed.data.status === 'registered' || parsed.data.status === 'attended') {
          updates.isWaitlisted = false;
        }
        if (parsed.data.status === 'waitlisted') {
          updates.isWaitlisted = true;
        }
      }
      if (parsed.data.isWaitlisted !== undefined) updates.isWaitlisted = parsed.data.isWaitlisted;
      if (parsed.data.certificateIssued !== undefined) updates.certificateIssued = parsed.data.certificateIssued;

      const [updated] = await db
        .update(eventRegistrations)
        .set(updates)
        .where(eq(eventRegistrations.id, regId))
        .returning();

      const [evRow] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
      if (parsed.data.certificateIssued === true && !existing.certificateIssued) {
        await createNotification({
          userId: existing.userId,
          title: 'Event Certificate Issued',
          message: `Your participation certificate for ${evRow?.title || 'the AIF event'} has been issued.`,
          category: 'event',
        });
      } else if (existing.isWaitlisted && updates.isWaitlisted === false) {
        await createNotification({
          userId: existing.userId,
          title: 'Promoted from Event Waitlist',
          message: `A seat opened up! Your registration for ${evRow?.title || 'the AIF event'} is now confirmed.`,
          category: 'event',
        });
      }

      await logAudit({
        actorUserId: req.dbUser!.id,
        actorEmail: req.dbUser!.email,
        action: 'event_participant_updated',
        entityType: 'event_registration',
        entityId: regId,
        details: { eventId, ...updates },
      });

      res.json({ participant: updated });
    } catch (error) {
      handleDbError(res, 'Failed to update event participant', error);
    }
  },
);

app.post('/api/events/:id/register', requireAuth, async (req: AuthRequest, res) => {
  try {
    const eventId = parseId(req.params.id);
    if (!eventId) {
      res.status(400).json({ error: 'Invalid event ID.' });
      return;
    }
    const [eventRow] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
    if (!eventRow) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    if (eventRow.registrationOpenDate && today < eventRow.registrationOpenDate) {
      res.status(400).json({ error: `Registration opens on ${eventRow.registrationOpenDate}.` });
      return;
    }
    if (eventRow.registrationCloseDate && today > eventRow.registrationCloseDate) {
      res.status(400).json({ error: 'Registration for this event has closed.' });
      return;
    }
    const [existing] = await db
      .select()
      .from(eventRegistrations)
      .where(and(eq(eventRegistrations.eventId, eventId), eq(eventRegistrations.userId, req.dbUser!.id)))
      .limit(1);
    if (existing) {
      res.json({ registration: existing, alreadyRegistered: true });
      return;
    }
    const [regCount] = await db
      .select({ value: count() })
      .from(eventRegistrations)
      .where(and(eq(eventRegistrations.eventId, eventId), eq(eventRegistrations.isWaitlisted, false)));
    const isWaitlisted = Number(regCount?.value ?? 0) >= Number(eventRow.capacity || 100);
    const teamName = typeof req.body?.teamName === 'string' ? req.body.teamName.trim().slice(0, 120) : '';

    const [created] = await db
      .insert(eventRegistrations)
      .values({
        eventId,
        userId: req.dbUser!.id,
        teamName,
        isWaitlisted,
        status: isWaitlisted ? 'waitlisted' : 'registered',
        qrToken: generateQrToken('EVT'),
      })
      .returning();
    await createNotification({
      userId: req.dbUser!.id,
      title: isWaitlisted ? 'Added to Event Waitlist' : 'Event Registration Confirmed',
      message: isWaitlisted
        ? `${eventRow.title} is at capacity. You have been added to the waitlist.`
        : `Your QR pass for ${eventRow.title} is now available in your dashboard.`,
      category: 'event',
    });
    res.status(201).json({ registration: created, waitlisted: isWaitlisted });
  } catch (error) {
    handleDbError(res, 'Failed to register for event', error);
  }
});

// -------------------- Documents & IP --------------------
app.get('/api/documents', requireAuth, async (req: AuthRequest, res) => {
  try {
    const canSeeAll = req.dbUser!.roles.some((r) => COMMITTEE_ROLES.includes(r));
    const rows = canSeeAll
      ? await db
          .select({
            id: documents.id,
            title: documents.title,
            category: documents.category,
            fileName: documents.fileName,
            mimeType: documents.mimeType,
            fileSize: documents.fileSize,
            version: documents.version,
            verificationStatus: documents.verificationStatus,
            expiryDate: documents.expiryDate,
            accessLevel: documents.accessLevel,
            ownerName: users.fullName,
            createdAt: documents.createdAt,
            fileDataUrl: documents.fileDataUrl,
          })
          .from(documents)
          .innerJoin(users, eq(documents.ownerUserId, users.id))
          .orderBy(desc(documents.createdAt))
      : await db
          .select()
          .from(documents)
          .where(eq(documents.ownerUserId, req.dbUser!.id))
          .orderBy(desc(documents.createdAt));
    res.json({ documents: rows });
  } catch (error) {
    handleDbError(res, 'Failed to load documents', error);
  }
});

app.post('/api/documents', requireAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      title: z.string().trim().min(2).max(160),
      category: z.string().trim().min(2).max(80),
      fileName: z.string().trim().min(1).max(200),
      mimeType: z.string().max(120).default('application/pdf'),
      fileSize: z.number().int().min(0).max(4 * 1024 * 1024).default(0),
      fileDataUrl: z.string().max(5 * 1024 * 1024).default(''),
      startupId: z.number().int().positive().nullable().optional(),
      expiryDate: z.string().max(20).optional().default(''),
      accessLevel: z.enum(['private', 'startup_team', 'admin_only', 'committee']).default('private'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid document payload (max 4 MB).' });
      return;
    }
    const [created] = await db
      .insert(documents)
      .values({
        ...parsed.data,
        ownerUserId: req.dbUser!.id,
        uploadedBy: req.dbUser!.id,
        verificationStatus: 'pending',
        version: 1,
      })
      .returning();
    await logAudit({
      actorUserId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'document_uploaded',
      entityType: 'document',
      entityId: created.id,
      details: { title: parsed.data.title, category: parsed.data.category },
    });
    res.status(201).json({ document: created });
  } catch (error) {
    handleDbError(res, 'Failed to upload document', error);
  }
});

app.patch('/api/documents/:id/verify', requireAuth, requireRoles(...ADMIN_ROLES), async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    const status = String(req.body?.status || '');
    if (!id || !['pending', 'verified', 'rejected', 'expiring'].includes(status)) {
      res.status(400).json({ error: 'Invalid verification status.' });
      return;
    }
    const [updated] = await db
      .update(documents)
      .set({ verificationStatus: status })
      .where(eq(documents.id, id))
      .returning();
    await logAudit({
      actorUserId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'document_verified',
      entityType: 'document',
      entityId: id,
      details: { status },
    });
    res.json({ document: updated });
  } catch (error) {
    handleDbError(res, 'Failed to verify document', error);
  }
});

// -------------------- Finance & Funding --------------------
app.get('/api/finance', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = isAdmin(req)
      ? await db.select().from(financeRecords).orderBy(desc(financeRecords.createdAt))
      : await db
          .select()
          .from(financeRecords)
          .where(eq(financeRecords.userId, req.dbUser!.id))
          .orderBy(desc(financeRecords.createdAt));
    res.json({ records: rows });
  } catch (error) {
    handleDbError(res, 'Failed to load finance records', error);
  }
});

app.post('/api/finance', requireAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      type: z.enum(['fee', 'funding_request', 'disbursement', 'exemption', 'payment']),
      category: z.string().trim().min(2).max(100),
      amount: z.number().min(0),
      description: z.string().trim().min(4).max(500),
      startupId: z.number().int().positive().nullable().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid finance entry.' });
      return;
    }
    if (parsed.data.type !== 'funding_request' && !isAdmin(req)) {
      res.status(403).json({ error: 'Only administrators can record fees, disbursements, or exemptions.' });
      return;
    }
    const [created] = await db
      .insert(financeRecords)
      .values({
        ...parsed.data,
        amount: String(parsed.data.amount),
        userId: req.dbUser!.id,
        status: 'pending',
        referenceNo: generateRefCode('FIN'),
        recordedBy: req.dbUser!.id,
      })
      .returning();
    res.status(201).json({ record: created });
  } catch (error) {
    handleDbError(res, 'Failed to create finance record', error);
  }
});

app.patch('/api/finance/:id/status', requireAuth, requireRoles(...ADMIN_ROLES), async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    const status = String(req.body?.status || '');
    if (!id || !['pending', 'approved', 'paid', 'disbursed', 'exempted', 'rejected'].includes(status)) {
      res.status(400).json({ error: 'Invalid finance status.' });
      return;
    }
    const [updated] = await db
      .update(financeRecords)
      .set({ status })
      .where(eq(financeRecords.id, id))
      .returning();
    await logAudit({
      actorUserId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'finance_status_updated',
      entityType: 'finance_record',
      entityId: id,
      details: { status },
    });
    res.json({ record: updated });
  } catch (error) {
    handleDbError(res, 'Failed to update finance record', error);
  }
});

// -------------------- Contacts, CMS, Settings, Audit, Reports --------------------
app.get('/api/admin/contacts', requireAuth, requireRoles(...ADMIN_ROLES), async (_req, res) => {
  try {
    const rows = await db.select().from(contactMessages).orderBy(desc(contactMessages.createdAt));
    res.json({ messages: rows });
  } catch (error) {
    handleDbError(res, 'Failed to load contact messages', error);
  }
});

app.get('/api/admin/audit-logs', requireAuth, requireRoles(...ADMIN_ROLES), async (_req, res) => {
  try {
    const rows = await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(150);
    res.json({ logs: rows });
  } catch (error) {
    handleDbError(res, 'Failed to load audit logs', error);
  }
});

app.get('/api/admin/settings', requireAuth, requireRoles(...ADMIN_ROLES), async (_req, res) => {
  try {
    const [settingsRows, contentRows] = await Promise.all([
      db.select().from(systemSettings).orderBy(systemSettings.key),
      db.select().from(publicContent).orderBy(publicContent.key),
    ]);
    res.json({ settings: settingsRows, content: contentRows });
  } catch (error) {
    handleDbError(res, 'Failed to load settings', error);
  }
});

app.put(
  '/api/admin/settings/:key',
  requireAuth,
  requireRoles('super_admin', 'director', 'incubation_manager'),
  async (req: AuthRequest, res) => {
    try {
      const key = String(req.params.key || '').replace(/[^a-z0-9_]/g, '');
      const value = req.body?.value;
      if (!key || typeof value !== 'object' || value === null) {
        res.status(400).json({ error: 'Invalid settings update.' });
        return;
      }
      const [row] = await db
        .insert(systemSettings)
        .values({ key, value, updatedBy: req.dbUser!.id, updatedAt: new Date() })
        .onConflictDoUpdate({
          target: systemSettings.key,
          set: { value, updatedBy: req.dbUser!.id, updatedAt: new Date() },
        })
        .returning();
      await logAudit({
        actorUserId: req.dbUser!.id,
        actorEmail: req.dbUser!.email,
        action: 'settings_updated',
        entityType: 'system_setting',
        entityId: key,
      });
      res.json({ setting: row });
    } catch (error) {
      handleDbError(res, 'Failed to update settings', error);
    }
  },
);

app.put('/api/admin/content/:key', requireAuth, requireRoles(...ADMIN_ROLES), async (req: AuthRequest, res) => {
  try {
    const key = String(req.params.key || '').replace(/[^a-z0-9_]/g, '');
    const schema = z.object({
      title: z.string().trim().min(2).max(200),
      subtitle: z.string().max(300).default(''),
      body: z.string().max(3000).default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!key || !parsed.success) {
      res.status(400).json({ error: 'Invalid content fields.' });
      return;
    }
    const [row] = await db
      .insert(publicContent)
      .values({ key, ...parsed.data, updatedBy: req.dbUser!.id, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: publicContent.key,
        set: { ...parsed.data, updatedBy: req.dbUser!.id, updatedAt: new Date() },
      })
      .returning();
    await logAudit({
      actorUserId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'cms_content_updated',
      entityType: 'public_content',
      entityId: key,
    });
    res.json({ content: row });
  } catch (error) {
    handleDbError(res, 'Failed to update public content', error);
  }
});

// -------------------- Agreements & Templates --------------------
function populateTemplate(template: string, vars: Record<string, string>): string {
  let out = template;
  for (const [k, v] of Object.entries(vars)) {
    out = out.replaceAll(`{{${k}}}`, v);
  }
  return out;
}

app.get('/api/agreement-templates', requireAuth, requireRoles(...COMMITTEE_ROLES), async (_req, res) => {
  try {
    await ensureInstitutionalSeed();
    const rows = await db.select().from(agreementTemplates).orderBy(desc(agreementTemplates.updatedAt));
    res.json({ templates: rows });
  } catch (error) {
    handleDbError(res, 'Failed to load agreement templates', error);
  }
});

app.post('/api/agreement-templates', requireAuth, requireRoles(...ADMIN_ROLES), async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      name: z.string().trim().min(3).max(160),
      version: z.string().trim().min(1).max(30).default('1.0'),
      bodyTemplate: z.string().trim().min(20),
      isActive: z.boolean().default(true),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid agreement template details.' });
      return;
    }
    const [created] = await db
      .insert(agreementTemplates)
      .values({ ...parsed.data, uploadedBy: req.dbUser!.id })
      .returning();
    res.status(201).json({ template: created });
  } catch (error) {
    handleDbError(res, 'Failed to create agreement template', error);
  }
});

app.put('/api/agreement-templates/:id', requireAuth, requireRoles(...ADMIN_ROLES), async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid template ID.' });
      return;
    }
    const schema = z.object({
      name: z.string().trim().min(3).max(160).optional(),
      version: z.string().trim().min(1).max(30).optional(),
      bodyTemplate: z.string().trim().min(20).optional(),
      isActive: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid template update.' });
      return;
    }
    const [updated] = await db
      .update(agreementTemplates)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(agreementTemplates.id, id))
      .returning();
    res.json({ template: updated });
  } catch (error) {
    handleDbError(res, 'Failed to update agreement template', error);
  }
});

app.get('/api/agreements', requireAuth, async (req: AuthRequest, res) => {
  try {
    const admin = isAdmin(req);
    const evaluator = isEvaluator(req);
    const rows = await db
      .select({
        id: agreements.id,
        agreementCode: agreements.agreementCode,
        applicationId: agreements.applicationId,
        applicationCode: startupApplications.applicationCode,
        assignedEvaluatorId: startupApplications.assignedEvaluatorId,
        startupId: agreements.startupId,
        userId: agreements.userId,
        founderName: users.fullName,
        founderEmail: users.email,
        templateId: agreements.templateId,
        templateVersion: agreements.templateVersion,
        title: agreements.title,
        populatedBody: agreements.populatedBody,
        status: agreements.status,
        signerName: agreements.signerName,
        signerEmail: agreements.signerEmail,
        signatureMethod: agreements.signatureMethod,
        signatureEvidence: agreements.signatureEvidence,
        verifiedBy: agreements.verifiedBy,
        verifiedAt: agreements.verifiedAt,
        approvedBy: agreements.approvedBy,
        approvedAt: agreements.approvedAt,
        signedAt: agreements.signedAt,
        createdAt: agreements.createdAt,
        updatedAt: agreements.updatedAt,
      })
      .from(agreements)
      .innerJoin(startupApplications, eq(agreements.applicationId, startupApplications.id))
      .innerJoin(users, eq(agreements.userId, users.id))
      .orderBy(desc(agreements.createdAt));

    if (admin) {
      res.json({ agreements: rows });
      return;
    }
    if (evaluator) {
      res.json({ agreements: rows.filter((r) => r.assignedEvaluatorId === req.dbUser!.id) });
      return;
    }
    res.json({ agreements: rows.filter((r) => r.userId === req.dbUser!.id) });
  } catch (error) {
    handleDbError(res, 'Failed to load agreements', error);
  }
});

app.post('/api/agreements/generate', requireAuth, requireRoles(...COMMITTEE_ROLES), async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      applicationId: z.number().int().positive(),
      templateId: z.number().int().positive().optional(),
      status: z.enum(['preview', 'pending_signature']).optional().default('pending_signature'),
      title: z.string().trim().max(200).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid agreement generation request.' });
      return;
    }

    const [appRow] = await db
      .select({
        app: startupApplications,
        applicantName: users.fullName,
        applicantEmail: users.email,
      })
      .from(startupApplications)
      .innerJoin(users, eq(startupApplications.userId, users.id))
      .where(eq(startupApplications.id, parsed.data.applicationId))
      .limit(1);

    if (!appRow) {
      res.status(404).json({ error: 'Startup application not found.' });
      return;
    }
    if (!isAdmin(req) && appRow.app.assignedEvaluatorId !== req.dbUser!.id) {
      res.status(403).json({ error: 'Not authorized to generate agreements for this application.' });
      return;
    }

    const templateRow = parsed.data.templateId
      ? (await db.select().from(agreementTemplates).where(eq(agreementTemplates.id, parsed.data.templateId)).limit(1))[0]
      : (await db.select().from(agreementTemplates).where(eq(agreementTemplates.isActive, true)).orderBy(desc(agreementTemplates.id)).limit(1))[0];

    if (!templateRow) {
      res.status(400).json({ error: 'No active agreement template found. Please add one in Templates.' });
      return;
    }

    const s1 = appRow.app.step1Details || {};
    const populatedBody = populateTemplate(templateRow.bodyTemplate, {
      startup_name: String(s1['startupName'] || appRow.app.applicationCode),
      founder_name: appRow.applicantName,
      email: appRow.applicantEmail,
      domain: String(s1['domain'] || 'Technology'),
      application_code: appRow.app.applicationCode,
      pan_masked: appRow.app.panNumberMasked || 'Not Provided',
      date: new Date().toISOString().slice(0, 10),
      location: String(s1['location'] || 'Chennai, Tamil Nadu'),
      team_size: String(s1['teamSize'] || 1),
    });

    const agreementCode = generateRefCode('AIF-AGR');
    const [created] = await db
      .insert(agreements)
      .values({
        agreementCode,
        applicationId: appRow.app.id,
        userId: appRow.app.userId,
        templateId: templateRow.id,
        templateVersion: templateRow.version,
        title: parsed.data.title || `${templateRow.name} — ${String(s1['startupName'] || appRow.app.applicationCode)}`,
        populatedBody,
        status: parsed.data.status,
      })
      .returning();

    if (parsed.data.status === 'pending_signature') {
      await db
        .update(startupApplications)
        .set({ status: 'agreement_pending', updatedAt: new Date() })
        .where(eq(startupApplications.id, appRow.app.id));
      await createNotification({
        userId: appRow.app.userId,
        title: 'Incubation Agreement Ready for Signature',
        message: `Agreement ${agreementCode} has been generated for ${appRow.app.applicationCode}. Please review and sign it from your dashboard.`,
        category: 'agreement',
      });
    }

    await logAudit({
      actorUserId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'agreement_generated',
      entityType: 'agreement',
      entityId: created.id,
      details: { applicationCode: appRow.app.applicationCode, status: parsed.data.status },
    });

    res.status(201).json({ agreement: created });
  } catch (error) {
    handleDbError(res, 'Failed to generate agreement', error);
  }
});

// Strict rule: NEVER mark an agreement as signed without non-empty signatureEvidence
app.post('/api/agreements/:id/sign', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid agreement ID.' });
      return;
    }
    const schema = z.object({
      signerName: z.string().trim().min(2, 'Signer full name is required.').max(140),
      signerEmail: z.string().trim().email().max(180).optional(),
      signatureMethod: z.enum(['electronic', 'hardcopy_upload']),
      signatureEvidence: z.string().trim().min(3, 'Signature evidence or signed copy is required.'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Valid signature evidence is required.' });
      return;
    }

    const [existing] = await db.select().from(agreements).where(eq(agreements.id, id)).limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Agreement not found.' });
      return;
    }
    if (existing.userId !== req.dbUser!.id && !isAdmin(req)) {
      res.status(403).json({ error: 'Only the applicant or an authorized administrator may sign this agreement.' });
      return;
    }

    const [updated] = await db
      .update(agreements)
      .set({
        status: 'signed',
        signerName: parsed.data.signerName,
        signerEmail: parsed.data.signerEmail || req.dbUser!.email,
        signatureMethod: parsed.data.signatureMethod,
        signatureEvidence: parsed.data.signatureEvidence,
        signedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(agreements.id, id))
      .returning();

    await db
      .update(startupApplications)
      .set({ status: 'agreement_signed', updatedAt: new Date() })
      .where(eq(startupApplications.id, existing.applicationId));

    await createNotification({
      targetRole: 'incubation_manager',
      title: 'Agreement Signed',
      message: `${parsed.data.signerName} signed agreement ${existing.agreementCode} (${parsed.data.signatureMethod}).`,
      category: 'agreement',
    });

    await logAudit({
      actorUserId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'agreement_signed',
      entityType: 'agreement',
      entityId: id,
      details: { signatureMethod: parsed.data.signatureMethod, signerName: parsed.data.signerName },
    });

    res.json({ agreement: updated });
  } catch (error) {
    handleDbError(res, 'Failed to sign agreement', error);
  }
});

app.patch('/api/agreements/:id/approve', requireAuth, requireRoles(...ADMIN_ROLES), async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    const onboardStartup = Boolean(req.body?.onboardStartup);
    if (!id) {
      res.status(400).json({ error: 'Invalid agreement ID.' });
      return;
    }
    const [existing] = await db.select().from(agreements).where(eq(agreements.id, id)).limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Agreement not found.' });
      return;
    }
    if (existing.status !== 'signed' || !existing.signatureEvidence?.trim()) {
      res.status(400).json({ error: 'Agreement cannot be approved before verified signing evidence is submitted.' });
      return;
    }

    const [updated] = await db
      .update(agreements)
      .set({
        verifiedBy: req.dbUser!.id,
        verifiedAt: new Date(),
        approvedBy: req.dbUser!.id,
        approvedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(agreements.id, id))
      .returning();

    let createdStartup = null;
    if (onboardStartup) {
      const [appRow] = await db
        .select()
        .from(startupApplications)
        .where(eq(startupApplications.id, existing.applicationId))
        .limit(1);
      if (appRow) {
        const s1 = appRow.step1Details || {};
        const [st] = await db
          .insert(startups)
          .values({
            founderUserId: appRow.userId,
            name: String(s1['startupName'] || appRow.applicationCode),
            domain: String(s1['domain'] || 'DeepTech'),
            stage: 'pre_incubation',
            teamSize: Number(s1['teamSize'] || 1) || 1,
            registrationStatus: String(s1['registrationStatus'] || 'Pre-Incorporation'),
            location: String(s1['location'] || 'Chennai, Tamil Nadu'),
            website: String(s1['website'] || ''),
            description: String(s1['description'] || 'Onboarded via signed AIF incubation agreement.'),
            incubationYear: new Date().getFullYear(),
            approvalStatus: 'approved',
            isActive: true,
            isPublic: false,
          })
          .returning();
        createdStartup = st;
        await db
          .update(agreements)
          .set({ startupId: st.id })
          .where(eq(agreements.id, id));
        await db
          .update(startupApplications)
          .set({ status: 'approved', decidedBy: req.dbUser!.id, decidedAt: new Date(), updatedAt: new Date() })
          .where(eq(startupApplications.id, appRow.id));
        await db
          .insert(userRoles)
          .values({ userId: appRow.userId, role: 'startup_founder', assignedBy: req.dbUser!.id })
          .onConflictDoNothing();
      }
    }

    await createNotification({
      userId: existing.userId,
      title: 'Agreement Approved',
      message: onboardStartup
        ? `Agreement ${existing.agreementCode} is approved and your startup is now officially onboarded.`
        : `Agreement ${existing.agreementCode} has been verified and approved by AIF Administration.`,
      category: 'agreement',
    });

    await logAudit({
      actorUserId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'agreement_approved',
      entityType: 'agreement',
      entityId: id,
      details: { onboardStartup },
    });

    res.json({ agreement: updated, startup: createdStartup });
  } catch (error) {
    handleDbError(res, 'Failed to approve agreement', error);
  }
});

// -------------------- Gallery Management --------------------
app.get('/api/gallery', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = isAdmin(req)
      ? await db.select().from(galleryItems).orderBy(asc(galleryItems.sortOrder), desc(galleryItems.id))
      : await db
          .select()
          .from(galleryItems)
          .where(eq(galleryItems.isActive, true))
          .orderBy(asc(galleryItems.sortOrder), desc(galleryItems.id));
    res.json({ items: rows });
  } catch (error) {
    handleDbError(res, 'Failed to load gallery items', error);
  }
});

app.post('/api/gallery', requireAuth, requireRoles(...ADMIN_ROLES), async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      title: z.string().trim().min(2).max(160),
      caption: z.string().max(400).optional().default(''),
      category: z.string().max(60).optional().default('Events'),
      imageUrl: z.string().trim().min(5).max(2_500_000),
      eventDate: z.string().max(30).optional().default(''),
      sortOrder: z.number().int().optional().default(0),
      isActive: z.boolean().optional().default(true),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid gallery item fields.' });
      return;
    }
    const [created] = await db.insert(galleryItems).values(parsed.data).returning();
    res.status(201).json({ item: created });
  } catch (error) {
    handleDbError(res, 'Failed to add gallery item', error);
  }
});

app.patch('/api/gallery/:id', requireAuth, requireRoles(...ADMIN_ROLES), async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid gallery ID.' });
      return;
    }
    const allowed: Partial<typeof galleryItems.$inferInsert> = {};
    if (typeof req.body?.title === 'string') allowed.title = req.body.title;
    if (typeof req.body?.caption === 'string') allowed.caption = req.body.caption;
    if (typeof req.body?.category === 'string') allowed.category = req.body.category;
    if (typeof req.body?.eventDate === 'string') allowed.eventDate = req.body.eventDate;
    if (typeof req.body?.imageUrl === 'string') allowed.imageUrl = req.body.imageUrl;
    if (typeof req.body?.sortOrder === 'number') allowed.sortOrder = req.body.sortOrder;
    if (typeof req.body?.isActive === 'boolean') allowed.isActive = req.body.isActive;
    const [updated] = await db.update(galleryItems).set(allowed).where(eq(galleryItems.id, id)).returning();
    res.json({ item: updated });
  } catch (error) {
    handleDbError(res, 'Failed to update gallery item', error);
  }
});

app.delete('/api/gallery/:id', requireAuth, requireRoles(...ADMIN_ROLES), async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid gallery ID.' });
      return;
    }
    await db.delete(galleryItems).where(eq(galleryItems.id, id));
    res.json({ ok: true });
  } catch (error) {
    handleDbError(res, 'Failed to delete gallery item', error);
  }
});

// -------------------- Announcements & Resources --------------------
app.get('/api/announcements', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = isAdmin(req)
      ? await db.select().from(announcementsResources).orderBy(desc(announcementsResources.createdAt))
      : await db
          .select()
          .from(announcementsResources)
          .where(eq(announcementsResources.isPublished, true))
          .orderBy(desc(announcementsResources.createdAt));
    res.json({ items: rows });
  } catch (error) {
    handleDbError(res, 'Failed to load announcements', error);
  }
});

app.post('/api/announcements', requireAuth, requireRoles(...ADMIN_ROLES), async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      title: z.string().trim().min(2).max(180),
      category: z
        .enum(['instruction', 'guideline', 'procedure', 'rules', 'document_req', 'competition', 'training', 'resource'])
        .default('guideline'),
      body: z.string().trim().min(5),
      fileName: z.string().max(180).optional().default(''),
      fileUrl: z.string().max(2_500_000).optional().default(''),
      targetAudience: z.enum(['all', 'students', 'startups', 'mentors', 'evaluators']).default('all'),
      isPublished: z.boolean().default(true),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid announcement fields.' });
      return;
    }
    const [created] = await db
      .insert(announcementsResources)
      .values({ ...parsed.data, createdBy: req.dbUser!.id })
      .returning();
    res.status(201).json({ item: created });
  } catch (error) {
    handleDbError(res, 'Failed to create announcement', error);
  }
});

app.patch('/api/announcements/:id', requireAuth, requireRoles(...ADMIN_ROLES), async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid announcement ID.' });
      return;
    }
    const allowed: Partial<typeof announcementsResources.$inferInsert> = {};
    for (const k of ['title', 'category', 'body', 'fileName', 'fileUrl', 'targetAudience'] as const) {
      if (typeof req.body?.[k] === 'string') (allowed as Record<string, unknown>)[k] = req.body[k];
    }
    if (typeof req.body?.isPublished === 'boolean') allowed.isPublished = req.body.isPublished;
    const [updated] = await db
      .update(announcementsResources)
      .set(allowed)
      .where(eq(announcementsResources.id, id))
      .returning();
    res.json({ item: updated });
  } catch (error) {
    handleDbError(res, 'Failed to update announcement', error);
  }
});

app.delete('/api/announcements/:id', requireAuth, requireRoles(...ADMIN_ROLES), async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid announcement ID.' });
      return;
    }
    await db.delete(announcementsResources).where(eq(announcementsResources.id, id));
    res.json({ ok: true });
  } catch (error) {
    handleDbError(res, 'Failed to delete announcement', error);
  }
});

app.get('/api/reports/summary', requireAuth, requireRoles(...ADMIN_ROLES), async (_req, res) => {
  try {
    const [regs, allUsers, allStartups, allVisits, allApps, allFinance, allEvents, allLogs, allAgreements, allReports] =
      await Promise.all([
        db.select().from(registrations).orderBy(desc(registrations.createdAt)),
        db.select().from(users).orderBy(desc(users.createdAt)),
        db.select().from(startups).orderBy(desc(startups.createdAt)),
        db.select().from(visitors).orderBy(desc(visitors.createdAt)),
        db.select().from(startupApplications).orderBy(desc(startupApplications.createdAt)),
        db.select().from(financeRecords).orderBy(desc(financeRecords.createdAt)),
        db.select().from(events).orderBy(desc(events.eventDate)),
        db.select().from(entryExitLogs).orderBy(desc(entryExitLogs.entryTime)).limit(200),
        db.select().from(agreements).orderBy(desc(agreements.createdAt)),
        db.select().from(startupReports).orderBy(desc(startupReports.createdAt)),
      ]);
    res.json({
      registrations: regs,
      users: allUsers.map((u) => ({
        id: u.id,
        fullName: u.fullName,
        email: u.email,
        category: u.category,
        department: u.department,
        status: u.status,
        registerNumber: u.registerNumber,
      })),
      startups: allStartups,
      visitors: allVisits,
      applications: allApps,
      finance: allFinance,
      events: allEvents,
      entryExitLogs: allLogs,
      agreements: allAgreements,
      startupReports: allReports,
    });
  } catch (error) {
    handleDbError(res, 'Failed to load analytics reports', error);
  }
});

// -------------------- Vite Dev / Production Static Serving --------------------
async function startServer(): Promise<void> {
  const port = Number(process.env['PORT'] || 3000);
  const isProd = process.env['NODE_ENV'] === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`AIF platform server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
