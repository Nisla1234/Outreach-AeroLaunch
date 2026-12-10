import fs from 'node:fs';
import path from 'node:path';
import type {
  AssignmentEmailLog,
  AuditLog,
  OutreachRecord,
  School,
  SchoolNote,
  TeamMember,
} from '../src/types/domain.ts';

export interface StoredMember extends TeamMember {
  passwordHash: string;
}

export interface TrackerDatabase {
  members: StoredMember[];
  schools: School[];
  outreach: OutreachRecord[];
  notes: SchoolNote[];
  auditLogs: AuditLog[];
  assignmentEmailLogs: AssignmentEmailLog[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'tracker-db.json');

const EMPTY_DB: TrackerDatabase = {
  members: [],
  schools: [],
  outreach: [],
  notes: [],
  auditLogs: [],
  assignmentEmailLogs: [],
};

export function loadDatabase(): TrackerDatabase {
  try {
    if (!fs.existsSync(DB_FILE)) {
      return structuredClone(EMPTY_DB);
    }
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<TrackerDatabase>;
    const schools = Array.isArray(parsed.schools)
      ? parsed.schools.map((s) => ({
          ...s,
          civilianCheckNote: typeof s.civilianCheckNote === 'string' ? s.civilianCheckNote : '',
          dueDate: typeof s.dueDate === 'string' ? s.dueDate : '',
          nextAction: typeof s.nextAction === 'string' ? s.nextAction : '',
        }))
      : [];
    return {
      members: Array.isArray(parsed.members) ? parsed.members : [],
      schools,
      outreach: Array.isArray(parsed.outreach) ? parsed.outreach : [],
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      assignmentEmailLogs: Array.isArray(parsed.assignmentEmailLogs) ? parsed.assignmentEmailLogs : [],
    };
  } catch (err) {
    console.error('Failed to load tracker database, starting fresh:', err);
    return structuredClone(EMPTY_DB);
  }
}

export function saveDatabase(db: TrackerDatabase): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function sanitizeMemberForClient(m: StoredMember): TeamMember {
  const { passwordHash: _omit, ...rest } = m;
  return rest;
}

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}
