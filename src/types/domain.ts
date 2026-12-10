export type Priority = 'HIGH' | 'MEDIUM' | 'LOW' | 'HOLD' | 'EXISTING PARTNER';
export type CivilianCheck = 'Pending' | 'Cleared' | 'Excluded';
export type VerificationStatus = 'Unconfirmed' | 'Needs Review' | 'Verified';
export type TriState = 'Yes' | 'No' | 'Unconfirmed';
export type MemberRole = 'Admin' | 'Member';

export const PART_147_CATEGORIES = [
  'A',
  'A1',
  'B1',
  'B1.1',
  'B1.2',
  'B1.3',
  'B1.4',
  'B2',
  'B2L',
  'B3',
  'Unconfirmed',
] as const;

export type Part147Category = (typeof PART_147_CATEGORIES)[number];

export interface TeamMember {
  id: string; // lowercase username
  username: string;
  email: string;
  displayName: string;
  role: MemberRole;
  active: boolean;
  addedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface School {
  id: string;
  name: string;
  country: string;
  websiteLink: string;
  coursePageLink: string;
  part147ApprovalNumber: string;
  categories: Part147Category[];
  categoriesNote: string;
  basicTrainingOffered: TriState;
  duration: string;
  language: string;
  fees: string;
  internationalStudents: TriState;
  admissionsEmail: string;
  partnershipContact: string;
  phone: string;
  priority: Priority;
  civilianCheck: CivilianCheck;
  civilianCheckNote: string;
  verificationStatus: VerificationStatus;
  sourceLink: string;
  lastCheckedDate: string;
  checkedBy: string;
  checkedByEmail: string;
  owner: string;
  ownerEmail: string;
  dueDate: string;
  nextAction: string;
  createdByUid: string;
  createdByEmail: string;
  createdByName: string;
  updatedByUid: string;
  updatedByEmail: string;
  updatedByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type SchoolInput = Omit<
  School,
  | 'id'
  | 'createdByUid'
  | 'createdByEmail'
  | 'createdByName'
  | 'updatedByUid'
  | 'updatedByEmail'
  | 'updatedByName'
  | 'createdAt'
  | 'updatedAt'
>;

export interface OutreachRecord {
  id: string;
  schoolId: string;
  schoolName: string;
  schoolCountry: string;
  owner: string;
  ownerEmail: string;
  sentBy: string;
  sentByEmail: string;
  sentByUid: string;
  dateSent: string;
  sentTo: string;
  subject: string;
  followUpDate: string;
  replyReceived: 'Yes' | 'No';
  replyDate: string;
  replySummary: string;
  meetingDate: string;
  nextAction: string;
  sentBeforeCivilianCheck?: boolean;
  civilianOverrideReason?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SchoolNote {
  id: string;
  schoolId: string;
  content: string;
  authorName: string;
  authorEmail: string;
  authorUid: string;
  createdAt?: unknown;
}

export type AuditAction =
  | 'created'
  | 'updated'
  | 'deleted'
  | 'checked_website'
  | 'logged_email'
  | 'reply_updated'
  | 'imported'
  | 'member_added'
  | 'member_updated'
  | 'member_removed'
  | 'assignment_email';

export interface AssignmentEmailLog {
  id: string;
  type: 'assignment' | 'test';
  schoolId: string;
  schoolName: string;
  date: string;
  time: string;
  sentAt: string;
  recipientName: string;
  recipientEmail: string;
  recipientUsername: string;
  senderName: string;
  senderUsername: string;
  subject: string;
  status: 'sent' | 'failed';
  error?: string;
}

export interface AuditLog {
  id: string;
  entityType: 'school' | 'outreach' | 'note' | 'member' | 'import' | 'email';
  entityId: string;
  entityName: string;
  schoolId: string;
  action: AuditAction;
  summary: string;
  changes: string[];
  actorUid: string;
  actorName: string;
  actorEmail: string;
  createdAt?: unknown;
}

export type AppRoute =
  | 'today'
  | 'schools'
  | 'school_detail'
  | 'outreach'
  | 'reports'
  | 'team';

export const DEFAULT_ADMIN_USERNAME = 'AeroLaunch';
