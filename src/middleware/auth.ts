import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { users, userRoles } from '../db/schema.ts';

export const BOOTSTRAP_ADMIN_EMAIL = (process.env['AIF_SUPER_ADMIN_EMAIL'] || 'gopianbu1979@gmail.com').toLowerCase();

export interface DbUserProfile {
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
}

export interface AuthRequest extends Request {
  firebaseUser?: DecodedIdToken;
  dbUser?: DbUserProfile;
}

export const ADMIN_ROLES = [
  'super_admin',
  'director',
  'incubation_manager',
  'incubation_associate',
  'office_staff',
];

export const SECURITY_ROLES = [...ADMIN_ROLES, 'security'];
export const COMMITTEE_ROLES = [...ADMIN_ROLES, 'committee_member'];
export const MENTOR_ROLES = [...ADMIN_ROLES, 'mentor'];

export function generateQrToken(prefix = 'AIF'): string {
  return `${prefix}-${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
}

export function generateRefCode(prefix: string): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${year}-${suffix}`;
}

export async function getOrCreateDbUser(decoded: DecodedIdToken): Promise<DbUserProfile> {
  const uid = decoded.uid;
  const email = (decoded.email ?? '').toLowerCase();
  const fullName = decoded.name || email.split('@')[0] || 'AIF Member';
  const photoUrl = decoded.picture || '';

  let [userRow] = await db.select().from(users).where(eq(users.uid, uid)).limit(1);

  if (!userRow && email) {
    const [byEmail] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (byEmail) {
      const [linked] = await db
        .update(users)
        .set({
          uid,
          photoUrl: photoUrl || byEmail.photoUrl,
          updatedAt: new Date(),
        })
        .where(eq(users.id, byEmail.id))
        .returning();
      userRow = linked;
    }
  }

  if (!userRow) {
    const [inserted] = await db
      .insert(users)
      .values({
        uid,
        email,
        fullName,
        photoUrl,
        qrToken: generateQrToken('AIF'),
        category: email === BOOTSTRAP_ADMIN_EMAIL ? 'staff' : 'student',
        status: 'active',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          updatedAt: new Date(),
        },
      })
      .returning();
    userRow = inserted;
  }

  let rolesRows = await db.select().from(userRoles).where(eq(userRoles.userId, userRow.id));

  if (rolesRows.length === 0) {
    const initialRole = email === BOOTSTRAP_ADMIN_EMAIL ? 'super_admin' : 'student';
    await db
      .insert(userRoles)
      .values({
        userId: userRow.id,
        role: initialRole,
      })
      .onConflictDoNothing();
    rolesRows = await db.select().from(userRoles).where(eq(userRoles.userId, userRow.id));
  } else if (
    email === BOOTSTRAP_ADMIN_EMAIL &&
    !rolesRows.some((r) => r.role === 'super_admin')
  ) {
    await db
      .insert(userRoles)
      .values({ userId: userRow.id, role: 'super_admin' })
      .onConflictDoNothing();
    rolesRows = await db.select().from(userRoles).where(eq(userRoles.userId, userRow.id));
  }

  return {
    id: userRow.id,
    uid: userRow.uid,
    email: userRow.email,
    fullName: userRow.fullName,
    phone: userRow.phone,
    photoUrl: userRow.photoUrl,
    qrToken: userRow.qrToken,
    category: userRow.category,
    department: userRow.department,
    academicYear: userRow.academicYear,
    registerNumber: userRow.registerNumber,
    employeeId: userRow.employeeId,
    designation: userRow.designation,
    college: userRow.college,
    organization: userRow.organization,
    status: userRow.status,
    roles: rolesRows.map((r) => r.role),
  };
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token is missing.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.firebaseUser = decoded;
    req.dbUser = await getOrCreateDbUser(decoded);
    if (req.dbUser.status === 'suspended') {
      res.status(403).json({ error: 'Your account is currently suspended. Contact AIF administration.' });
      return;
    }
    next();
  } catch (error) {
    console.error('Auth verification error:', error);
    res.status(401).json({ error: 'Invalid or expired sign-in session.' });
  }
};

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (token) {
      try {
        const decoded = await adminAuth.verifyIdToken(token);
        req.firebaseUser = decoded;
        req.dbUser = await getOrCreateDbUser(decoded);
      } catch {
        // Proceed as unauthenticated for optional routes
      }
    }
  }
  next();
};

export const requireRoles = (...allowedRoles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.dbUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const hasAccess = req.dbUser.roles.some(
      (role) => role === 'super_admin' || allowedRoles.includes(role),
    );
    if (!hasAccess) {
      res.status(403).json({ error: 'You do not have permission to access this resource.' });
      return;
    }
    next();
  };
};
