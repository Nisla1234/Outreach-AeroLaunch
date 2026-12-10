import type { OutreachRecord, School, SchoolInput } from '../types/domain.ts';

export function todayIsoDate(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysIso(dateIso: string, days: number): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  if (!y || !m || !d) return dateIso;
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function daysBetweenIso(fromIso: string, toIso: string): number {
  const [fy, fm, fd] = fromIso.split('-').map(Number);
  const [ty, tm, td] = toIso.split('-').map(Number);
  if (!fy || !fm || !fd || !ty || !tm || !td) return Number.NaN;
  const fromMs = Date.UTC(fy, fm - 1, fd);
  const toMs = Date.UTC(ty, tm - 1, td);
  return Math.round((toMs - fromMs) / (1000 * 60 * 60 * 24));
}

export function sanitizeHttpUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function canEmailSchool(school: Pick<School, 'civilianCheck' | 'priority'>): {
  allowed: boolean;
  reason: string | null;
} {
  if (school.civilianCheck === 'Excluded') {
    return {
      allowed: false,
      reason: 'Blocked: Civilian check is Excluded (military or military-linked organisation).',
    };
  }
  if (school.civilianCheck !== 'Cleared') {
    return {
      allowed: false,
      reason: 'Blocked: Civilian check must be Cleared before emailing.',
    };
  }
  if (school.priority === 'HOLD') {
    return {
      allowed: false,
      reason: 'Blocked: Priority is HOLD.',
    };
  }
  if (school.priority === 'EXISTING PARTNER') {
    return {
      allowed: false,
      reason: 'Blocked: School is already an EXISTING PARTNER.',
    };
  }
  return { allowed: true, reason: null };
}

export function getRecentOutreachWarning(
  schoolId: string,
  outreachList: OutreachRecord[],
  referenceDateIso: string = todayIsoDate()
): {
  warned: boolean;
  recentRecords: OutreachRecord[];
  message: string | null;
} {
  const recentRecords = outreachList
    .filter((rec) => {
      if (rec.schoolId !== schoolId) return false;
      const diff = daysBetweenIso(rec.dateSent, referenceDateIso);
      return !Number.isNaN(diff) && diff >= 0 && diff <= 14;
    })
    .sort((a, b) => b.dateSent.localeCompare(a.dateSent));

  if (recentRecords.length === 0) {
    return { warned: false, recentRecords: [], message: null };
  }

  const latest = recentRecords[0];
  const diff = daysBetweenIso(latest.dateSent, referenceDateIso);
  const dayLabel = diff === 0 ? 'today' : diff === 1 ? '1 day ago' : `${diff} days ago`;
  return {
    warned: true,
    recentRecords,
    message: `Already emailed ${dayLabel} (${latest.dateSent}) by ${latest.sentBy} to ${latest.sentTo}.`,
  };
}

export function buildMailtoHref(params: { to: string; subject: string; body?: string }): string {
  const to = encodeURIComponent(params.to.trim());
  const queryParts: string[] = [];
  if (params.subject.trim()) {
    queryParts.push(`subject=${encodeURIComponent(params.subject.trim())}`);
  }
  if (params.body?.trim()) {
    queryParts.push(`body=${encodeURIComponent(params.body.trim())}`);
  }
  const qs = queryParts.length > 0 ? `?${queryParts.join('&')}` : '';
  return `mailto:${to}${qs}`;
}

export interface TodayBuckets {
  followUpsDue: OutreachRecord[];
  overdue: OutreachRecord[];
  awaitingReply: OutreachRecord[];
  newReplies: OutreachRecord[];
  staleWebsites: School[];
}

export function computeTodayBuckets(
  schools: School[],
  outreach: OutreachRecord[],
  referenceDateIso: string = todayIsoDate()
): TodayBuckets {
  const followUpsDue: OutreachRecord[] = [];
  const overdue: OutreachRecord[] = [];
  const awaitingReply: OutreachRecord[] = [];
  const newReplies: OutreachRecord[] = [];

  for (const rec of outreach) {
    if (rec.replyReceived === 'Yes') {
      const daysSinceReply = rec.replyDate
        ? daysBetweenIso(rec.replyDate, referenceDateIso)
        : 0;
      if (Number.isNaN(daysSinceReply) || (daysSinceReply >= 0 && daysSinceReply <= 14)) {
        newReplies.push(rec);
      }
      continue;
    }

    if (rec.followUpDate === referenceDateIso) {
      followUpsDue.push(rec);
    } else if (rec.followUpDate < referenceDateIso) {
      overdue.push(rec);
    } else {
      awaitingReply.push(rec);
    }
  }

  followUpsDue.sort((a, b) => a.schoolName.localeCompare(b.schoolName));
  overdue.sort((a, b) => a.followUpDate.localeCompare(b.followUpDate));
  awaitingReply.sort((a, b) => a.followUpDate.localeCompare(b.followUpDate));
  newReplies.sort((a, b) => (b.replyDate || b.dateSent).localeCompare(a.replyDate || a.dateSent));

  const staleWebsites = schools
    .filter((school) => {
      if (school.civilianCheck === 'Excluded') return false;
      if (!school.lastCheckedDate) return true;
      const days = daysBetweenIso(school.lastCheckedDate, referenceDateIso);
      return Number.isNaN(days) || days > 30;
    })
    .sort((a, b) => {
      if (!a.lastCheckedDate && b.lastCheckedDate) return -1;
      if (a.lastCheckedDate && !b.lastCheckedDate) return 1;
      return a.lastCheckedDate.localeCompare(b.lastCheckedDate) || a.name.localeCompare(b.name);
    });

  return {
    followUpsDue,
    overdue,
    awaitingReply,
    newReplies,
    staleWebsites,
  };
}

export interface SchoolTaskBuckets {
  overdue: School[];
  dueToday: School[];
  upcoming: School[];
}

export function computeSchoolTaskBuckets(
  schools: School[],
  referenceDateIso: string = todayIsoDate()
): SchoolTaskBuckets {
  const overdue: School[] = [];
  const dueToday: School[] = [];
  const upcoming: School[] = [];

  for (const school of schools) {
    if (!school.dueDate) continue;
    if (school.dueDate < referenceDateIso) {
      overdue.push(school);
    } else if (school.dueDate === referenceDateIso) {
      dueToday.push(school);
    } else {
      upcoming.push(school);
    }
  }

  overdue.sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.name.localeCompare(b.name));
  dueToday.sort((a, b) => a.name.localeCompare(b.name));
  upcoming.sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.name.localeCompare(b.name));

  return { overdue, dueToday, upcoming };
}

export function isAssignedToMember(
  item: { owner?: string; ownerEmail?: string },
  member: { username: string; email?: string; displayName: string }
): boolean {
  const ownerId = (item.ownerEmail || '').trim().toLowerCase();
  const ownerName = (item.owner || '').trim().toLowerCase();
  const candidates = [member.username, member.email || '', member.displayName]
    .map((v) => v.trim().toLowerCase())
    .filter(Boolean);
  return (ownerId !== '' && candidates.includes(ownerId)) || (ownerName !== '' && candidates.includes(ownerName));
}

export interface ReportRow {
  key: string;
  sent: number;
  replied: number;
  replyRate: number;
  meetings: number;
}

export interface OutreachReportSummary {
  totals: {
    sent: number;
    replied: number;
    replyRate: number;
    meetings: number;
  };
  byPerson: ReportRow[];
  byCountry: ReportRow[];
  byMonth: ReportRow[];
}

function buildReportRows(
  groups: Map<string, { sent: number; replied: number; meetings: number }>,
  sortMode: 'sentDesc' | 'keyDesc'
): ReportRow[] {
  const rows: ReportRow[] = [];
  for (const [key, stats] of groups.entries()) {
    const replyRate = stats.sent > 0 ? Math.round((stats.replied / stats.sent) * 1000) / 10 : 0;
    rows.push({
      key,
      sent: stats.sent,
      replied: stats.replied,
      replyRate,
      meetings: stats.meetings,
    });
  }
  if (sortMode === 'keyDesc') {
    rows.sort((a, b) => b.key.localeCompare(a.key));
  } else {
    rows.sort((a, b) => b.sent - a.sent || a.key.localeCompare(b.key));
  }
  return rows;
}

export function computeOutreachReports(
  outreach: OutreachRecord[],
  schools: School[]
): OutreachReportSummary {
  const schoolCountryById = new Map<string, string>();
  for (const s of schools) {
    schoolCountryById.set(s.id, s.country);
  }

  let totalSent = 0;
  let totalReplied = 0;
  let totalMeetings = 0;

  const personMap = new Map<string, { sent: number; replied: number; meetings: number }>();
  const countryMap = new Map<string, { sent: number; replied: number; meetings: number }>();
  const monthMap = new Map<string, { sent: number; replied: number; meetings: number }>();

  const bump = (
    map: Map<string, { sent: number; replied: number; meetings: number }>,
    key: string,
    replied: boolean,
    hasMeeting: boolean
  ) => {
    const prev = map.get(key) ?? { sent: 0, replied: 0, meetings: 0 };
    prev.sent += 1;
    if (replied) prev.replied += 1;
    if (hasMeeting) prev.meetings += 1;
    map.set(key, prev);
  };

  for (const rec of outreach) {
    const replied = rec.replyReceived === 'Yes';
    const hasMeeting = Boolean(rec.meetingDate && rec.meetingDate.trim().length > 0);
    totalSent += 1;
    if (replied) totalReplied += 1;
    if (hasMeeting) totalMeetings += 1;

    const personKey = rec.sentBy || rec.sentByEmail || 'Unknown';
    const countryKey = schoolCountryById.get(rec.schoolId) || rec.schoolCountry || 'Unknown';
    const monthKey = rec.dateSent && rec.dateSent.length >= 7 ? rec.dateSent.slice(0, 7) : 'Unknown';

    bump(personMap, personKey, replied, hasMeeting);
    bump(countryMap, countryKey, replied, hasMeeting);
    bump(monthMap, monthKey, replied, hasMeeting);
  }

  return {
    totals: {
      sent: totalSent,
      replied: totalReplied,
      replyRate: totalSent > 0 ? Math.round((totalReplied / totalSent) * 1000) / 10 : 0,
      meetings: totalMeetings,
    },
    byPerson: buildReportRows(personMap, 'sentDesc'),
    byCountry: buildReportRows(countryMap, 'sentDesc'),
    byMonth: buildReportRows(monthMap, 'keyDesc'),
  };
}

const TRACKED_SCHOOL_FIELDS: Array<{ key: keyof SchoolInput; label: string }> = [
  { key: 'name', label: 'Name' },
  { key: 'country', label: 'Country' },
  { key: 'websiteLink', label: 'Website' },
  { key: 'coursePageLink', label: 'Course Page' },
  { key: 'part147ApprovalNumber', label: 'Part-147 Approval' },
  { key: 'categories', label: 'Categories' },
  { key: 'categoriesNote', label: 'Categories Note' },
  { key: 'basicTrainingOffered', label: 'Basic Training' },
  { key: 'duration', label: 'Duration' },
  { key: 'language', label: 'Language' },
  { key: 'fees', label: 'Fees' },
  { key: 'internationalStudents', label: 'International Students' },
  { key: 'admissionsEmail', label: 'Admissions Email' },
  { key: 'partnershipContact', label: 'Partnership Contact' },
  { key: 'phone', label: 'Phone' },
  { key: 'priority', label: 'Priority' },
  { key: 'civilianCheck', label: 'Civilian Check' },
  { key: 'civilianCheckNote', label: 'Civilian Check Note' },
  { key: 'verificationStatus', label: 'Verification' },
  { key: 'sourceLink', label: 'Source Link' },
  { key: 'lastCheckedDate', label: 'Last Checked' },
  { key: 'owner', label: 'Assigned To' },
  { key: 'dueDate', label: 'Due Date' },
  { key: 'nextAction', label: 'Next Action' },
];

export function computeSchoolDiffs(prev: SchoolInput, next: SchoolInput): string[] {
  const diffs: string[] = [];
  for (const { key, label } of TRACKED_SCHOOL_FIELDS) {
    const oldVal = Array.isArray(prev[key]) ? (prev[key] as string[]).join(', ') : String(prev[key] ?? '');
    const newVal = Array.isArray(next[key]) ? (next[key] as string[]).join(', ') : String(next[key] ?? '');
    if (oldVal !== newVal) {
      const fromText = oldVal || 'Empty';
      const toText = newVal || 'Empty';
      const entry = `${label}: ${fromText} -> ${toText}`;
      diffs.push(entry.slice(0, 235));
    }
  }
  return diffs.slice(0, 30);
}
