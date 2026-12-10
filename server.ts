import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import dotenv from 'dotenv';
import {
  hashPassword,
  safeEqualStrings,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from './server/auth.ts';
import {
  loadDatabase,
  makeId,
  sanitizeMemberForClient,
  saveDatabase,
  type StoredMember,
  type TrackerDatabase,
} from './server/store.ts';
import {
  dispatchAssignmentEmail,
  dispatchTestEmail,
  resolveAppBaseUrl,
  shouldTriggerAssignmentEmail,
} from './server/assignmentMailer.ts';
import { SEED_SCHOOLS } from './src/data/seedSchools.ts';
import {
  DEFAULT_ADMIN_USERNAME,
  PART_147_CATEGORIES,
  type AssignmentEmailLog,
  type AuditAction,
  type AuditLog,
  type CivilianCheck,
  type MemberRole,
  type OutreachRecord,
  type Part147Category,
  type Priority,
  type School,
  type SchoolInput,
  type SchoolNote,
  type TeamMember,
  type TriState,
  type VerificationStatus,
} from './src/types/domain.ts';
import { computeSchoolDiffs, sanitizeHttpUrl, todayIsoDate } from './src/utils/outreachRules.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_COOKIE_NAME = 'aero_session';

interface AuthenticatedRequest extends Request {
  currentMember?: StoredMember;
}

const VALID_PRIORITIES = new Set<Priority>(['HIGH', 'MEDIUM', 'LOW', 'HOLD', 'EXISTING PARTNER']);
const VALID_CIVILIAN = new Set<CivilianCheck>(['Pending', 'Cleared', 'Excluded']);
const VALID_VERIFICATION = new Set<VerificationStatus>(['Unconfirmed', 'Needs Review', 'Verified']);
const VALID_TRISTATE = new Set<TriState>(['Yes', 'No', 'Unconfirmed']);
const VALID_CATEGORIES = new Set<string>(PART_147_CATEGORIES);

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

function isHttpsRequest(req: Request): boolean {
  const forwardedProto = String(req.headers['x-forwarded-proto'] ?? '').split(',')[0].trim().toLowerCase();
  return req.secure || forwardedProto === 'https';
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'Max-Age=86400',
  ];
  if (isHttpsRequest(req)) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
  ];
  if (isHttpsRequest(req)) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function hasValidCsrfOriginOrHeader(req: Request): boolean {
  const customHeader = String(req.headers['x-requested-with'] ?? '').trim();
  if (customHeader === 'AeroLaunchTracker') return true;

  const originHeader = String(req.headers.origin ?? '').trim();
  if (!originHeader) return false;
  try {
    const originHost = new URL(originHeader).host.toLowerCase();
    const expectedHost = String(req.headers['x-forwarded-host'] ?? req.headers.host ?? '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    return Boolean(expectedHost && originHost === expectedHost);
  } catch {
    return false;
  }
}

function getDefaultUsername(): string {
  return (process.env.TEAM_USERNAME || DEFAULT_ADMIN_USERNAME).trim() || DEFAULT_ADMIN_USERNAME;
}

function isEnvPasswordConfigured(): boolean {
  return Boolean(process.env.TEAM_PASSWORD && process.env.TEAM_PASSWORD.length > 0);
}

function normalizeSchoolInput(raw: Partial<SchoolInput>): SchoolInput | { error: string } {
  const name = String(raw.name ?? '').trim().slice(0, 200);
  const country = String(raw.country ?? '').trim().slice(0, 100);
  if (!name) return { error: 'School name is required.' };
  if (!country) return { error: 'Country is required.' };

  const websiteLink = String(raw.websiteLink ?? '').trim().slice(0, 500);
  const coursePageLink = String(raw.coursePageLink ?? '').trim().slice(0, 500);
  const sourceLink = String(raw.sourceLink ?? '').trim().slice(0, 500);

  for (const [label, url] of [
    ['Website link', websiteLink],
    ['Course page link', coursePageLink],
    ['Source link', sourceLink],
  ] as const) {
    if (url && !sanitizeHttpUrl(url)) {
      return { error: `${label} must be a valid http:// or https:// URL.` };
    }
  }

  const rawCategories = Array.isArray(raw.categories) ? raw.categories : [];
  const categories = rawCategories
    .map((c) => String(c).trim())
    .filter((c): c is Part147Category => VALID_CATEGORIES.has(c))
    .slice(0, 12);

  const priority = VALID_PRIORITIES.has(raw.priority as Priority)
    ? (raw.priority as Priority)
    : 'MEDIUM';
  const civilianCheck = VALID_CIVILIAN.has(raw.civilianCheck as CivilianCheck)
    ? (raw.civilianCheck as CivilianCheck)
    : 'Pending';
  const civilianCheckNote = String(raw.civilianCheckNote ?? '').trim().slice(0, 500);
  const verificationStatus = VALID_VERIFICATION.has(raw.verificationStatus as VerificationStatus)
    ? (raw.verificationStatus as VerificationStatus)
    : 'Unconfirmed';
  const basicTrainingOffered = VALID_TRISTATE.has(raw.basicTrainingOffered as TriState)
    ? (raw.basicTrainingOffered as TriState)
    : 'Unconfirmed';
  const internationalStudents = VALID_TRISTATE.has(raw.internationalStudents as TriState)
    ? (raw.internationalStudents as TriState)
    : 'Unconfirmed';

  const dueDate = String(raw.dueDate ?? '').trim().slice(0, 10);
  if (dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
    return { error: 'Due date must be a valid YYYY-MM-DD date.' };
  }
  const nextAction = String(raw.nextAction ?? '').trim().slice(0, 500);

  return {
    name,
    country,
    websiteLink,
    coursePageLink,
    part147ApprovalNumber: (String(raw.part147ApprovalNumber ?? '').trim() || 'Unconfirmed').slice(0, 120),
    categories: categories.length > 0 ? categories : ['Unconfirmed'],
    categoriesNote: String(raw.categoriesNote ?? '').trim().slice(0, 200),
    basicTrainingOffered,
    duration: (String(raw.duration ?? '').trim() || 'Unconfirmed').slice(0, 120),
    language: (String(raw.language ?? '').trim() || 'Unconfirmed').slice(0, 120),
    fees: (String(raw.fees ?? '').trim() || 'Unconfirmed').slice(0, 200),
    internationalStudents,
    admissionsEmail: String(raw.admissionsEmail ?? '').trim().slice(0, 200),
    partnershipContact: String(raw.partnershipContact ?? '').trim().slice(0, 200),
    phone: String(raw.phone ?? '').trim().slice(0, 80),
    priority,
    civilianCheck,
    civilianCheckNote,
    verificationStatus,
    sourceLink,
    lastCheckedDate: String(raw.lastCheckedDate ?? '').trim().slice(0, 40),
    checkedBy: String(raw.checkedBy ?? '').trim().slice(0, 120),
    checkedByEmail: String(raw.checkedByEmail ?? '').trim().slice(0, 128),
    owner: String(raw.owner ?? '').trim().slice(0, 120),
    ownerEmail: String(raw.ownerEmail ?? '').trim().slice(0, 128),
    dueDate,
    nextAction,
  };
}

function appendAuditLog(
  logs: AuditLog[],
  params: {
    entityType: AuditLog['entityType'];
    entityId: string;
    entityName: string;
    schoolId: string;
    action: AuditAction;
    summary: string;
    changes?: string[];
    actor: StoredMember;
  }
) {
  logs.unshift({
    id: makeId('log'),
    entityType: params.entityType,
    entityId: params.entityId,
    entityName: params.entityName.slice(0, 200),
    schoolId: params.schoolId,
    action: params.action,
    summary: params.summary.slice(0, 500),
    changes: (params.changes ?? []).slice(0, 30),
    actorUid: params.actor.username,
    actorName: params.actor.displayName,
    actorEmail: params.actor.username,
    createdAt: new Date().toISOString(),
  });
  if (logs.length > 500) {
    logs.length = 500;
  }
}

function findTeamMemberForAssignee(
  members: StoredMember[],
  ownerEmail: string | undefined,
  ownerName: string | undefined
): StoredMember | null {
  const emailKey = (ownerEmail ?? '').trim().toLowerCase();
  const nameKey = (ownerName ?? '').trim().toLowerCase();
  if (!emailKey && !nameKey) return null;
  return (
    members.find(
      (m) =>
        (emailKey &&
          (m.username.toLowerCase() === emailKey ||
            (m.email && m.email.toLowerCase() === emailKey))) ||
        (nameKey && m.displayName.toLowerCase() === nameKey)
    ) ?? null
  );
}

function getRequestAppBaseUrl(req: Request): string {
  return resolveAppBaseUrl({
    appUrlEnv: process.env.APP_URL,
    forwardedProto: String(req.headers['x-forwarded-proto'] ?? ''),
    forwardedHost: String(req.headers['x-forwarded-host'] ?? ''),
    host: String(req.headers.host ?? ''),
  });
}

function recordAssignmentEmailLog(
  db: TrackerDatabase,
  emailLog: AssignmentEmailLog,
  actor: StoredMember
) {
  db.assignmentEmailLogs.unshift(emailLog);
  if (db.assignmentEmailLogs.length > 500) {
    db.assignmentEmailLogs.length = 500;
  }
  appendAuditLog(db.auditLogs, {
    entityType: emailLog.schoolId ? 'school' : 'email',
    entityId: emailLog.schoolId || emailLog.id,
    entityName: emailLog.schoolName || emailLog.recipientName,
    schoolId: emailLog.schoolId,
    action: 'assignment_email',
    summary:
      emailLog.type === 'test'
        ? emailLog.status === 'sent'
          ? `Sent test email to ${emailLog.recipientEmail}`
          : `Test email to ${emailLog.recipientEmail || emailLog.recipientName} failed: ${emailLog.error || 'Unknown error'}`
        : emailLog.status === 'sent'
        ? `Sent assignment email to ${emailLog.recipientName} (${emailLog.recipientEmail})`
        : `Assignment email to ${emailLog.recipientName} failed: ${emailLog.error || 'Unknown error'}`,
    changes: [
      `Subject: ${emailLog.subject}`,
      `Recipient: ${emailLog.recipientEmail || 'No email set'}`,
      `Status: ${emailLog.status === 'sent' ? 'Sent' : 'Failed'}`,
    ],
    actor,
  });
  saveDatabase(db);
}

async function startServer() {
  const db = loadDatabase();
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  const requireAuth = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization ?? '';
    const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const cookies = parseCookies(req.headers.cookie);
    const cookieToken = cookies[SESSION_COOKIE_NAME] || '';
    const token = bearerToken || cookieToken;
    if (!token) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!bearerToken && cookieToken && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase())) {
      if (!hasValidCsrfOriginOrHeader(req)) {
        res.status(403).json({ error: 'Invalid request origin.' });
        return;
      }
    }
    const payload = verifySessionToken(token, SESSION_SECRET);
    if (!payload) {
      res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
      return;
    }
    const member = db.members.find(
      (m) => m.username.toLowerCase() === payload.username.toLowerCase()
    );
    if (!member || !member.active) {
      res.status(403).json({ error: 'Account is disabled or no longer approved.' });
      return;
    }
    req.currentMember = member;
    next();
  };

  const requireAdmin = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.currentMember || req.currentMember.role !== 'Admin') {
      res.status(403).json({ error: 'Admin role is required for this action.' });
      return;
    }
    next();
  };

  // Auth routes
  app.get('/api/auth/status', (req, res) => {
    const needsInitialSetup = !isEnvPasswordConfigured() && db.members.length === 0;
    let member: TeamMember | null = null;
    const cookies = parseCookies(req.headers.cookie);
    const cookieToken = cookies[SESSION_COOKIE_NAME] || '';
    if (cookieToken) {
      const payload = verifySessionToken(cookieToken, SESSION_SECRET);
      if (payload) {
        const found = db.members.find(
          (m) => m.username.toLowerCase() === payload.username.toLowerCase() && m.active
        );
        if (found) {
          member = sanitizeMemberForClient(found);
        }
      }
    }
    res.json({
      needsInitialSetup,
      defaultUsername: getDefaultUsername(),
      member,
    });
  });

  app.post('/api/auth/claim', (req, res) => {
    if (isEnvPasswordConfigured() || db.members.length > 0) {
      res.status(409).json({ error: 'Initial admin setup has already been completed.' });
      return;
    }
    const rawUsername = String(req.body?.username ?? getDefaultUsername()).trim();
    const password = String(req.body?.password ?? '');
    const displayName = String(req.body?.displayName ?? rawUsername).trim() || rawUsername;

    if (!/^[a-zA-Z0-9._@-]{2,64}$/.test(rawUsername)) {
      res.status(400).json({ error: 'Username must be 2–64 characters (letters, numbers, . _ @ -).' });
      return;
    }
    if (password.length < 4 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 4 and 128 characters.' });
      return;
    }

    const now = new Date().toISOString();
    const adminMember: StoredMember = {
      id: rawUsername.toLowerCase(),
      username: rawUsername,
      email: '',
      displayName: displayName.slice(0, 120),
      role: 'Admin',
      active: true,
      addedBy: rawUsername,
      passwordHash: hashPassword(password),
      createdAt: now,
      updatedAt: now,
    };

    db.members.push(adminMember);
    appendAuditLog(db.auditLogs, {
      entityType: 'member',
      entityId: adminMember.id,
      entityName: adminMember.displayName,
      schoolId: '',
      action: 'member_added',
      summary: `Initialized Admin account ${adminMember.username}`,
      actor: adminMember,
    });
    saveDatabase(db);

    const token = signSessionToken(
      { username: adminMember.username, role: adminMember.role },
      SESSION_SECRET
    );
    setSessionCookie(req, res, token);
    res.status(201).json({ token, member: sanitizeMemberForClient(adminMember) });
  });

  app.post('/api/auth/login', (req, res) => {
    const identifier = String(req.body?.username ?? '').trim();
    const password = String(req.body?.password ?? '');
    if (!identifier || !password) {
      res.status(400).json({ error: 'Username and password are required.' });
      return;
    }

    const defaultUser = getDefaultUsername();
    if (
      isEnvPasswordConfigured() &&
      identifier.toLowerCase() === defaultUser.toLowerCase() &&
      safeEqualStrings(password, process.env.TEAM_PASSWORD!)
    ) {
      let admin = db.members.find((m) => m.username.toLowerCase() === defaultUser.toLowerCase());
      if (!admin) {
        const now = new Date().toISOString();
        admin = {
          id: defaultUser.toLowerCase(),
          username: defaultUser,
          email: '',
          displayName: defaultUser,
          role: 'Admin',
          active: true,
          addedBy: defaultUser,
          passwordHash: '',
          createdAt: now,
          updatedAt: now,
        };
        db.members.push(admin);
        saveDatabase(db);
      }
      const token = signSessionToken({ username: admin.username, role: admin.role }, SESSION_SECRET);
      setSessionCookie(req, res, token);
      res.json({ token, member: sanitizeMemberForClient(admin) });
      return;
    }

    const lowerId = identifier.toLowerCase();
    const member = db.members.find(
      (m) => m.username.toLowerCase() === lowerId || (m.email && m.email.toLowerCase() === lowerId)
    );
    if (!member || !member.passwordHash || !verifyPassword(password, member.passwordHash)) {
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }
    if (!member.active) {
      res.status(403).json({ error: 'This account has been suspended by an Admin.' });
      return;
    }

    const token = signSessionToken({ username: member.username, role: member.role }, SESSION_SECRET);
    setSessionCookie(req, res, token);
    res.json({ token, member: sanitizeMemberForClient(member) });
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ member: sanitizeMemberForClient(req.currentMember!) });
  });

  // Shared Team Snapshot
  app.get('/api/data', requireAuth, (_req, res) => {
    res.json({
      members: db.members.map(sanitizeMemberForClient),
      schools: [...db.schools].sort((a, b) => a.name.localeCompare(b.name)),
      outreach: [...db.outreach].sort((a, b) => b.dateSent.localeCompare(a.dateSent)),
      notes: db.notes,
      auditLogs: db.auditLogs.slice(0, 150),
      assignmentEmailLogs: db.assignmentEmailLogs.slice(0, 200),
    });
  });

  // Schools
  app.post('/api/schools', requireAuth, async (req: AuthenticatedRequest, res) => {
    const parsed = normalizeSchoolInput(req.body ?? {});
    if ('error' in parsed) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    const actor = req.currentMember!;
    const matchedAssignee = findTeamMemberForAssignee(
      db.members,
      parsed.ownerEmail,
      parsed.owner
    );
    if (matchedAssignee) {
      parsed.owner = matchedAssignee.displayName;
      parsed.ownerEmail = matchedAssignee.username;
    }

    const now = new Date().toISOString();
    const school: School = {
      id: makeId('sch'),
      ...parsed,
      createdByUid: actor.username,
      createdByEmail: actor.username,
      createdByName: actor.displayName,
      updatedByUid: actor.username,
      updatedByEmail: actor.username,
      updatedByName: actor.displayName,
      createdAt: now,
      updatedAt: now,
    };
    db.schools.push(school);
    appendAuditLog(db.auditLogs, {
      entityType: 'school',
      entityId: school.id,
      entityName: school.name,
      schoolId: school.id,
      action: 'created',
      summary: `Added school ${school.name} (${school.country})`,
      changes: [`Priority: ${school.priority}`, `Civilian Check: ${school.civilianCheck}`],
      actor,
    });
    saveDatabase(db);

    let emailNotification: AssignmentEmailLog | undefined;
    if (shouldTriggerAssignmentEmail('', '', school.ownerEmail, school.owner)) {
      emailNotification = await dispatchAssignmentEmail({
        id: makeId('mail'),
        school,
        assignee: matchedAssignee,
        sender: { username: actor.username, displayName: actor.displayName },
        appBaseUrl: getRequestAppBaseUrl(req),
      });
      recordAssignmentEmailLog(db, emailNotification, actor);
    }

    res.status(201).json({ school, emailNotification });
  });

  app.patch('/api/schools/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    const idx = db.schools.findIndex((s) => s.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'School not found.' });
      return;
    }
    const prev = db.schools[idx];
    const body = (req.body ?? {}) as Partial<SchoolInput>;
    const merged: Partial<SchoolInput> = {
      ...prev,
      ...body,
    };
    if (typeof body.ownerEmail === 'string' && body.owner === undefined) {
      const matched = findTeamMemberForAssignee(db.members, body.ownerEmail, undefined);
      merged.owner = matched ? matched.displayName : '';
      if (matched) {
        merged.ownerEmail = matched.username;
      }
    }

    const parsed = normalizeSchoolInput(merged);
    if ('error' in parsed) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    const diffs = computeSchoolDiffs(prev, parsed);
    if (diffs.length === 0) {
      res.json({ school: prev });
      return;
    }

    const actor = req.currentMember!;
    const matchedAssignee = findTeamMemberForAssignee(
      db.members,
      parsed.ownerEmail,
      parsed.owner
    );
    if (matchedAssignee) {
      parsed.owner = matchedAssignee.displayName;
      parsed.ownerEmail = matchedAssignee.username;
    }

    const updated: School = {
      ...prev,
      ...parsed,
      updatedByUid: actor.username,
      updatedByEmail: actor.username,
      updatedByName: actor.displayName,
      updatedAt: new Date().toISOString(),
    };
    db.schools[idx] = updated;
    appendAuditLog(db.auditLogs, {
      entityType: 'school',
      entityId: updated.id,
      entityName: updated.name,
      schoolId: updated.id,
      action: 'updated',
      summary: `Updated ${diffs.length} field${diffs.length === 1 ? '' : 's'} on ${updated.name}`,
      changes: diffs,
      actor,
    });
    saveDatabase(db);

    let emailNotification: AssignmentEmailLog | undefined;
    if (
      shouldTriggerAssignmentEmail(
        prev.ownerEmail,
        prev.owner,
        updated.ownerEmail,
        updated.owner
      )
    ) {
      emailNotification = await dispatchAssignmentEmail({
        id: makeId('mail'),
        school: updated,
        assignee: matchedAssignee,
        sender: { username: actor.username, displayName: actor.displayName },
        appBaseUrl: getRequestAppBaseUrl(req),
      });
      recordAssignmentEmailLog(db, emailNotification, actor);
    }

    res.json({ school: updated, emailNotification });
  });

  app.post('/api/schools/:id/resend-assignment-email', requireAuth, async (req: AuthenticatedRequest, res) => {
    const school = db.schools.find((s) => s.id === req.params.id);
    if (!school) {
      res.status(404).json({ error: 'School not found.' });
      return;
    }
    if (!school.ownerEmail && !school.owner) {
      res.status(400).json({ error: 'This school is not assigned to a team member.' });
      return;
    }
    const actor = req.currentMember!;
    const assignee = findTeamMemberForAssignee(db.members, school.ownerEmail, school.owner);
    const emailNotification = await dispatchAssignmentEmail({
      id: makeId('mail'),
      school,
      assignee,
      sender: { username: actor.username, displayName: actor.displayName },
      appBaseUrl: getRequestAppBaseUrl(req),
    });
    recordAssignmentEmailLog(db, emailNotification, actor);
    res.json({ emailNotification });
  });

  app.post('/api/emails/test', requireAuth, async (req: AuthenticatedRequest, res) => {
    const actor = db.members.find((m) => m.id === req.currentMember!.id) ?? req.currentMember!;
    const emailNotification = await dispatchTestEmail({
      id: makeId('mail'),
      recipient: {
        username: actor.username,
        displayName: actor.displayName,
        email: actor.email,
        active: actor.active,
      },
      appBaseUrl: getRequestAppBaseUrl(req),
    });
    recordAssignmentEmailLog(db, emailNotification, actor);
    res.json({ emailNotification });
  });

  app.post('/api/schools/:id/check-website', requireAuth, (req: AuthenticatedRequest, res) => {
    const idx = db.schools.findIndex((s) => s.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'School not found.' });
      return;
    }
    const prev = db.schools[idx];
    const actor = req.currentMember!;
    const today = todayIsoDate();

    const updated: School = {
      ...prev,
      lastCheckedDate: today,
      checkedBy: actor.displayName,
      checkedByEmail: actor.username,
      updatedByUid: actor.username,
      updatedByEmail: actor.username,
      updatedByName: actor.displayName,
      updatedAt: new Date().toISOString(),
    };
    db.schools[idx] = updated;
    appendAuditLog(db.auditLogs, {
      entityType: 'school',
      entityId: updated.id,
      entityName: updated.name,
      schoolId: updated.id,
      action: 'checked_website',
      summary: `Marked website checked on ${today} by ${actor.displayName}`,
      changes: [`Last Checked: ${prev.lastCheckedDate || 'Never'} -> ${today}`],
      actor,
    });
    saveDatabase(db);
    res.json({ school: updated });
  });

  app.delete('/api/schools/:id', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const idx = db.schools.findIndex((s) => s.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'School not found.' });
      return;
    }
    const [removed] = db.schools.splice(idx, 1);
    appendAuditLog(db.auditLogs, {
      entityType: 'school',
      entityId: removed.id,
      entityName: removed.name,
      schoolId: removed.id,
      action: 'deleted',
      summary: `Deleted school ${removed.name} (${removed.country})`,
      actor: req.currentMember!,
    });
    saveDatabase(db);
    res.json({ deleted: true });
  });

  app.post('/api/schools/seed', requireAuth, (req: AuthenticatedRequest, res) => {
    const actor = req.currentMember!;
    const existing = new Set(
      db.schools.map((s) => `${s.name.toLowerCase()}::${s.country.toLowerCase()}`)
    );
    const toAdd = SEED_SCHOOLS.filter(
      (s) => !existing.has(`${s.name.toLowerCase()}::${s.country.toLowerCase()}`)
    );
    const now = new Date().toISOString();
    for (const item of toAdd) {
      db.schools.push({
        id: makeId('sch'),
        ...item,
        createdByUid: actor.username,
        createdByEmail: actor.username,
        createdByName: actor.displayName,
        updatedByUid: actor.username,
        updatedByEmail: actor.username,
        updatedByName: actor.displayName,
        createdAt: now,
        updatedAt: now,
      });
    }
    if (toAdd.length > 0) {
      appendAuditLog(db.auditLogs, {
        entityType: 'import',
        entityId: makeId('imp'),
        entityName: 'Starter Aviation List',
        schoolId: '',
        action: 'imported',
        summary: `Loaded ${toAdd.length} starter schools`,
        changes: toAdd.slice(0, 25).map((s) => `${s.name} (${s.country})`),
        actor,
      });
      saveDatabase(db);
    }
    res.json({ added: toAdd.length, skipped: SEED_SCHOOLS.length - toAdd.length });
  });

  app.post('/api/schools/import', requireAuth, (req: AuthenticatedRequest, res) => {
    const items = Array.isArray(req.body?.schools) ? (req.body.schools as Partial<SchoolInput>[]) : [];
    const sourceLabel = String(req.body?.sourceLabel ?? 'Spreadsheet').trim().slice(0, 200);
    if (items.length === 0) {
      res.status(400).json({ error: 'No schools provided to import.' });
      return;
    }

    const actor = req.currentMember!;
    const now = new Date().toISOString();
    const createdNames: string[] = [];

    for (const raw of items) {
      const parsed = normalizeSchoolInput(raw);
      if ('error' in parsed) continue;
      db.schools.push({
        id: makeId('sch'),
        ...parsed,
        createdByUid: actor.username,
        createdByEmail: actor.username,
        createdByName: actor.displayName,
        updatedByUid: actor.username,
        updatedByEmail: actor.username,
        updatedByName: actor.displayName,
        createdAt: now,
        updatedAt: now,
      });
      createdNames.push(`${parsed.name} (${parsed.country})`);
    }

    if (createdNames.length > 0) {
      appendAuditLog(db.auditLogs, {
        entityType: 'import',
        entityId: makeId('imp'),
        entityName: sourceLabel,
        schoolId: '',
        action: 'imported',
        summary: `Imported ${createdNames.length} schools from ${sourceLabel}`,
        changes: createdNames.slice(0, 25),
        actor,
      });
      saveDatabase(db);
    }
    res.status(201).json({ imported: createdNames.length });
  });

  // Outreach
  app.post('/api/outreach', requireAuth, (req: AuthenticatedRequest, res) => {
    const schoolId = String(req.body?.schoolId ?? '').trim();
    const school = db.schools.find((s) => s.id === schoolId);
    if (!school) {
      res.status(404).json({ error: 'School not found.' });
      return;
    }

    const actor = req.currentMember!;
    const isBlockedByCheck = school.civilianCheck !== 'Cleared';
    const isBlockedByPriority =
      school.priority === 'HOLD' || school.priority === 'EXISTING PARTNER';
    const wantsOverride = req.body?.sentBeforeCivilianCheck === true;
    const overrideReason = String(req.body?.civilianOverrideReason ?? '').trim().slice(0, 500);

    if (isBlockedByCheck || isBlockedByPriority) {
      if (actor.role === 'Admin' && wantsOverride) {
        if (!overrideReason) {
          res.status(400).json({ error: 'A reason is required to record an email sent before the civilian check.' });
          return;
        }
      } else {
        const blockMsg = isBlockedByCheck
          ? 'Blocked: Civilian check must be Cleared before emailing.'
          : `Blocked: Priority is ${school.priority}.`;
        res.status(400).json({ error: blockMsg });
        return;
      }
    }

    const sentTo = String(req.body?.sentTo ?? '').trim().slice(0, 200);
    const subject = String(req.body?.subject ?? '').trim().slice(0, 300);
    const dateSent = String(req.body?.dateSent ?? '').trim();
    const followUpDate = String(req.body?.followUpDate ?? '').trim();
    if (!sentTo || !subject || !/^\d{4}-\d{2}-\d{2}$/.test(dateSent) || !/^\d{4}-\d{2}-\d{2}$/.test(followUpDate)) {
      res.status(400).json({ error: 'Valid recipient, subject, date sent, and follow-up date are required.' });
      return;
    }

    const sentByName = (String(req.body?.sentBy ?? '').trim() || actor.displayName).slice(0, 120);
    const sentByEmail = (String(req.body?.sentByEmail ?? '').trim() || actor.username).slice(0, 128);
    const isOverrideRecorded = (isBlockedByCheck || isBlockedByPriority) && actor.role === 'Admin' && wantsOverride;
    const now = new Date().toISOString();
    const rec: OutreachRecord = {
      id: makeId('out'),
      schoolId: school.id,
      schoolName: school.name,
      schoolCountry: school.country,
      owner: (String(req.body?.owner ?? '').trim() || school.owner || sentByName).slice(0, 120),
      ownerEmail: (String(req.body?.ownerEmail ?? '').trim() || school.ownerEmail || actor.username).slice(0, 128),
      sentBy: sentByName,
      sentByEmail,
      sentByUid: actor.username,
      dateSent,
      sentTo,
      subject,
      followUpDate,
      replyReceived: 'No',
      replyDate: '',
      replySummary: '',
      meetingDate: '',
      nextAction: String(req.body?.nextAction ?? '').trim().slice(0, 500),
      sentBeforeCivilianCheck: isOverrideRecorded,
      civilianOverrideReason: isOverrideRecorded ? overrideReason : '',
      createdAt: now,
      updatedAt: now,
    };

    db.outreach.unshift(rec);
    appendAuditLog(db.auditLogs, {
      entityType: 'outreach',
      entityId: rec.id,
      entityName: school.name,
      schoolId: school.id,
      action: 'logged_email',
      summary: isOverrideRecorded
        ? `Logged outreach email sent before civilian check to ${sentTo} (follow-up ${followUpDate})`
        : `Logged outreach email to ${sentTo} (follow-up ${followUpDate})`,
      changes: [
        `Subject: ${subject.slice(0, 120)}`,
        `Date Sent: ${dateSent}`,
        ...(isOverrideRecorded ? [`Sent before civilian check — Reason: ${overrideReason}`] : []),
      ],
      actor,
    });
    saveDatabase(db);
    res.status(201).json({ record: rec });
  });

  app.patch('/api/outreach/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const idx = db.outreach.findIndex((o) => o.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Outreach record not found.' });
      return;
    }
    const prev = db.outreach[idx];
    const replyReceived = req.body?.replyReceived === 'Yes' ? 'Yes' : 'No';
    const followUpDate = String(req.body?.followUpDate ?? prev.followUpDate).trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(followUpDate)) {
      res.status(400).json({ error: 'Invalid follow-up date.' });
      return;
    }

    const replyDate = replyReceived === 'Yes' ? String(req.body?.replyDate ?? '').trim().slice(0, 10) : '';
    const replySummary = String(req.body?.replySummary ?? '').trim().slice(0, 2000);
    const meetingDate = String(req.body?.meetingDate ?? '').trim().slice(0, 10);
    const nextAction = String(req.body?.nextAction ?? '').trim().slice(0, 500);
    const owner = (String(req.body?.owner ?? '').trim() || prev.owner).slice(0, 120);
    const ownerEmail = String(req.body?.ownerEmail ?? prev.ownerEmail).trim().slice(0, 128);

    const changes: string[] = [];
    if (prev.replyReceived !== replyReceived) {
      changes.push(`Reply Received: ${prev.replyReceived} -> ${replyReceived}`);
    }
    if (prev.followUpDate !== followUpDate) {
      changes.push(`Follow-Up: ${prev.followUpDate} -> ${followUpDate}`);
    }
    if (prev.meetingDate !== meetingDate) {
      changes.push(`Meeting Date: ${prev.meetingDate || 'None'} -> ${meetingDate || 'None'}`);
    }
    if (prev.nextAction !== nextAction) {
      changes.push('Next Action updated');
    }

    const updated: OutreachRecord = {
      ...prev,
      owner,
      ownerEmail,
      followUpDate,
      replyReceived,
      replyDate,
      replySummary,
      meetingDate,
      nextAction,
      updatedAt: new Date().toISOString(),
    };
    db.outreach[idx] = updated;
    appendAuditLog(db.auditLogs, {
      entityType: 'outreach',
      entityId: updated.id,
      entityName: updated.schoolName,
      schoolId: updated.schoolId,
      action: 'reply_updated',
      summary: `Updated outreach record for ${updated.schoolName}`,
      changes,
      actor: req.currentMember!,
    });
    saveDatabase(db);
    res.json({ record: updated });
  });

  app.delete('/api/outreach/:id', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const idx = db.outreach.findIndex((o) => o.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Outreach record not found.' });
      return;
    }
    const [removed] = db.outreach.splice(idx, 1);
    appendAuditLog(db.auditLogs, {
      entityType: 'outreach',
      entityId: removed.id,
      entityName: removed.schoolName,
      schoolId: removed.schoolId,
      action: 'deleted',
      summary: `Deleted outreach record sent to ${removed.sentTo} on ${removed.dateSent}`,
      actor: req.currentMember!,
    });
    saveDatabase(db);
    res.json({ deleted: true });
  });

  // Notes
  app.post('/api/notes', requireAuth, (req: AuthenticatedRequest, res) => {
    const schoolId = String(req.body?.schoolId ?? '').trim();
    const school = db.schools.find((s) => s.id === schoolId);
    if (!school) {
      res.status(404).json({ error: 'School not found.' });
      return;
    }
    const content = String(req.body?.content ?? '').trim().slice(0, 2000);
    if (!content) {
      res.status(400).json({ error: 'Note content is required.' });
      return;
    }
    const actor = req.currentMember!;
    const note: SchoolNote = {
      id: makeId('note'),
      schoolId: school.id,
      content,
      authorName: actor.displayName,
      authorEmail: actor.username,
      authorUid: actor.username,
      createdAt: new Date().toISOString(),
    };
    db.notes.unshift(note);
    appendAuditLog(db.auditLogs, {
      entityType: 'note',
      entityId: note.id,
      entityName: school.name,
      schoolId: school.id,
      action: 'created',
      summary: `Added note on ${school.name}`,
      actor,
    });
    saveDatabase(db);
    res.status(201).json({ note });
  });

  app.delete('/api/notes/:id', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const idx = db.notes.findIndex((n) => n.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }
    const [removed] = db.notes.splice(idx, 1);
    const school = db.schools.find((s) => s.id === removed.schoolId);
    appendAuditLog(db.auditLogs, {
      entityType: 'note',
      entityId: removed.id,
      entityName: school?.name ?? removed.schoolId,
      schoolId: removed.schoolId,
      action: 'deleted',
      summary: `Deleted note on ${school?.name ?? removed.schoolId}`,
      actor: req.currentMember!,
    });
    saveDatabase(db);
    res.json({ deleted: true });
  });

  // Team Members (Admin only)
  app.post('/api/members', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const displayName = String(req.body?.displayName ?? '').trim().slice(0, 120);
    const email = String(req.body?.email ?? '').trim().toLowerCase().slice(0, 128);
    const rawUsername = String(req.body?.username ?? '').trim();
    const derivedFromEmail = email ? email.replace(/[^a-zA-Z0-9._@-]/g, '') : '';
    const derivedFromName = displayName.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '');
    const username = (rawUsername || derivedFromEmail || derivedFromName).slice(0, 64);
    const password = String(req.body?.password ?? '');
    const role: MemberRole = req.body?.role === 'Admin' ? 'Admin' : 'Member';

    if (!displayName) {
      res.status(400).json({ error: 'Member name is required.' });
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!email && !rawUsername) {
      res.status(400).json({ error: 'Email or username is required.' });
      return;
    }
    if (!/^[a-zA-Z0-9._@-]{2,64}$/.test(username)) {
      res.status(400).json({ error: 'Username/identifier must be 2–64 valid characters.' });
      return;
    }
    if (password && (password.length < 4 || password.length > 128)) {
      res.status(400).json({ error: 'Password must be between 4 and 128 characters if provided.' });
      return;
    }
    if (
      db.members.some(
        (m) =>
          m.username.toLowerCase() === username.toLowerCase() ||
          (email && m.email && m.email.toLowerCase() === email)
      )
    ) {
      res.status(409).json({ error: 'A team member with this email or username already exists.' });
      return;
    }

    const now = new Date().toISOString();
    const actor = req.currentMember!;
    const member: StoredMember = {
      id: username.toLowerCase(),
      username,
      email,
      displayName,
      role,
      active: true,
      addedBy: actor.username,
      passwordHash: password ? hashPassword(password) : '',
      createdAt: now,
      updatedAt: now,
    };
    db.members.push(member);
    appendAuditLog(db.auditLogs, {
      entityType: 'member',
      entityId: member.id,
      entityName: member.displayName,
      schoolId: '',
      action: 'member_added',
      summary: `Added ${member.displayName}${member.email ? ` (${member.email})` : ''} as ${member.role}`,
      changes: [`Role: ${member.role}`],
      actor,
    });
    saveDatabase(db);
    res.status(201).json({ member: sanitizeMemberForClient(member) });
  });

  app.patch('/api/members/:id', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const idx = db.members.findIndex((m) => m.id === req.params.id.toLowerCase());
    if (idx === -1) {
      res.status(404).json({ error: 'Member not found.' });
      return;
    }
    const target = db.members[idx];
    const actor = req.currentMember!;
    if (target.id === actor.id && req.body?.active === false) {
      res.status(400).json({ error: 'You cannot suspend your own active admin account.' });
      return;
    }

    const role: MemberRole = req.body?.role === 'Admin' ? 'Admin' : 'Member';
    const active = typeof req.body?.active === 'boolean' ? req.body.active : target.active;
    const displayName = (String(req.body?.displayName ?? target.displayName).trim() || target.username).slice(0, 120);
    const email = String(req.body?.email ?? target.email).trim().toLowerCase().slice(0, 128);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    const newPassword = String(req.body?.password ?? '');
    if (newPassword && (newPassword.length < 4 || newPassword.length > 128)) {
      res.status(400).json({ error: 'New password must be between 4 and 128 characters.' });
      return;
    }

    const updated: StoredMember = {
      ...target,
      displayName,
      email,
      role,
      active,
      passwordHash: newPassword ? hashPassword(newPassword) : target.passwordHash,
      updatedAt: new Date().toISOString(),
    };
    db.members[idx] = updated;
    appendAuditLog(db.auditLogs, {
      entityType: 'member',
      entityId: updated.id,
      entityName: updated.displayName,
      schoolId: '',
      action: 'member_updated',
      summary: `Updated ${updated.displayName} (${updated.role}, ${updated.active ? 'Active' : 'Suspended'})`,
      changes: [`Role: ${updated.role}`, `Active: ${updated.active ? 'Yes' : 'No'}`],
      actor,
    });
    saveDatabase(db);
    res.json({ member: sanitizeMemberForClient(updated) });
  });

  app.delete('/api/members/:id', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const targetId = req.params.id.toLowerCase();
    if (targetId === req.currentMember!.id) {
      res.status(400).json({ error: 'You cannot remove your own signed-in admin account.' });
      return;
    }
    const idx = db.members.findIndex((m) => m.id === targetId);
    if (idx === -1) {
      res.status(404).json({ error: 'Member not found.' });
      return;
    }
    const [removed] = db.members.splice(idx, 1);
    appendAuditLog(db.auditLogs, {
      entityType: 'member',
      entityId: removed.id,
      entityName: removed.displayName,
      schoolId: '',
      action: 'member_removed',
      summary: `Removed ${removed.username} from team`,
      actor: req.currentMember!,
    });
    saveDatabase(db);
    res.json({ deleted: true });
  });

  // Frontend Vite middleware in dev / static build in prod
  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Aero Launch Outreach Tracker listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
