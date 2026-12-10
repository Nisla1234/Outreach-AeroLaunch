import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDaysIso,
  buildMailtoHref,
  canEmailSchool,
  computeOutreachReports,
  computeSchoolDiffs,
  computeSchoolTaskBuckets,
  computeTodayBuckets,
  daysBetweenIso,
  getRecentOutreachWarning,
  isAssignedToMember,
  sanitizeHttpUrl,
} from './outreachRules';
import { SEED_SCHOOLS } from '../data/seedSchools';
import type { OutreachRecord, School } from '../types/domain';

function makeSchool(overrides: Partial<School> = {}): School {
  return {
    id: 'school_1',
    name: 'SIA TRITECH',
    country: 'Latvia',
    websiteLink: 'https://tritech.aero/basic-training',
    coursePageLink: 'https://tritech.aero/basic-training',
    part147ApprovalNumber: 'Unconfirmed',
    categories: ['B1.1', 'B1.3', 'B2', 'A'],
    categoriesNote: '',
    basicTrainingOffered: 'Unconfirmed',
    duration: 'Unconfirmed',
    language: 'Unconfirmed',
    fees: 'Unconfirmed',
    internationalStudents: 'Unconfirmed',
    admissionsEmail: 'info@tritech.aero',
    partnershipContact: '',
    phone: '',
    priority: 'HIGH',
    civilianCheck: 'Cleared',
    civilianCheckNote: '',
    verificationStatus: 'Unconfirmed',
    sourceLink: 'https://tritech.aero/basic-training',
    lastCheckedDate: '2026-12-01',
    checkedBy: 'Alex',
    checkedByEmail: 'alex@aerolaunch.net',
    owner: 'Alex',
    ownerEmail: 'alex@aerolaunch.net',
    dueDate: '',
    nextAction: '',
    createdByUid: 'u1',
    createdByEmail: 'alex@aerolaunch.net',
    createdByName: 'Alex',
    updatedByUid: 'u1',
    updatedByEmail: 'alex@aerolaunch.net',
    updatedByName: 'Alex',
    ...overrides,
  };
}

function makeOutreach(overrides: Partial<OutreachRecord> = {}): OutreachRecord {
  return {
    id: 'out_1',
    schoolId: 'school_1',
    schoolName: 'SIA TRITECH',
    schoolCountry: 'Latvia',
    owner: 'Alex',
    ownerEmail: 'alex@aerolaunch.net',
    sentBy: 'Alex',
    sentByEmail: 'alex@aerolaunch.net',
    sentByUid: 'u1',
    dateSent: '2026-12-03',
    sentTo: 'info@tritech.aero',
    subject: 'Part-147 Partnership Inquiry',
    followUpDate: '2026-12-10',
    replyReceived: 'No',
    replyDate: '',
    replySummary: '',
    meetingDate: '',
    nextAction: 'Follow up',
    ...overrides,
  };
}

test('seed data includes 30 schools with Pending civilian check and Unconfirmed defaults', () => {
  assert.equal(SEED_SCHOOLS.length, 30);
  const norway = SEED_SCHOOLS.filter((s) => s.country === 'Norway');
  assert.equal(norway.length, 5);
  for (const s of SEED_SCHOOLS) {
    assert.equal(s.civilianCheck, 'Pending');
    assert.equal(s.part147ApprovalNumber, 'Unconfirmed');
    assert.equal(s.fees, 'Unconfirmed');
  }
});

test('canEmailSchool blocks unless Cleared and priority is not HOLD or EXISTING PARTNER', () => {
  assert.equal(canEmailSchool(makeSchool({ civilianCheck: 'Pending', priority: 'HIGH' })).allowed, false);
  assert.equal(canEmailSchool(makeSchool({ civilianCheck: 'Excluded', priority: 'HIGH' })).allowed, false);
  assert.equal(canEmailSchool(makeSchool({ civilianCheck: 'Cleared', priority: 'HOLD' })).allowed, false);
  assert.equal(canEmailSchool(makeSchool({ civilianCheck: 'Cleared', priority: 'EXISTING PARTNER' })).allowed, false);
  assert.equal(canEmailSchool(makeSchool({ civilianCheck: 'Cleared', priority: 'HIGH' })).allowed, true);
  assert.equal(canEmailSchool(makeSchool({ civilianCheck: 'Cleared', priority: 'MEDIUM' })).allowed, true);
  assert.equal(canEmailSchool(makeSchool({ civilianCheck: 'Cleared', priority: 'LOW' })).allowed, true);
});

test('getRecentOutreachWarning warns when school was emailed in last 14 days and identifies sender', () => {
  const recent = makeOutreach({ dateSent: '2026-12-01', sentBy: 'Maria' });
  const old = makeOutreach({ id: 'out_2', dateSent: '2026-11-20', sentBy: 'Sam' });

  const warn = getRecentOutreachWarning('school_1', [recent, old], '2026-12-10');
  assert.equal(warn.warned, true);
  assert.match(warn.message ?? '', /Maria/);
  assert.match(warn.message ?? '', /9 days ago/);

  const noWarn = getRecentOutreachWarning('school_1', [old], '2026-12-10');
  assert.equal(noWarn.warned, false);
});

test('date helpers compute 7-day follow-up and day differences accurately', () => {
  assert.equal(addDaysIso('2026-12-10', 7), '2026-12-17');
  assert.equal(daysBetweenIso('2026-11-01', '2026-12-10'), 39);
});

test('computeTodayBuckets classifies due, overdue, awaiting reply, new replies, and >30d stale websites', () => {
  const schools = [
    makeSchool({ id: 's_fresh', lastCheckedDate: '2026-12-01' }),
    makeSchool({ id: 's_stale', name: 'Old School', lastCheckedDate: '2026-10-01' }),
    makeSchool({ id: 's_never', name: 'Never Checked', lastCheckedDate: '' }),
    makeSchool({ id: 's_excluded', name: 'Mil Academy', civilianCheck: 'Excluded', lastCheckedDate: '' }),
  ];

  const outreach = [
    makeOutreach({ id: 'o_due', followUpDate: '2026-12-10', replyReceived: 'No' }),
    makeOutreach({ id: 'o_overdue', followUpDate: '2026-12-07', replyReceived: 'No' }),
    makeOutreach({ id: 'o_wait', followUpDate: '2026-12-14', replyReceived: 'No' }),
    makeOutreach({ id: 'o_reply', followUpDate: '2026-12-08', replyReceived: 'Yes', replyDate: '2026-12-09' }),
  ];

  const buckets = computeTodayBuckets(schools, outreach, '2026-12-10');
  assert.deepEqual(buckets.followUpsDue.map((o) => o.id), ['o_due']);
  assert.deepEqual(buckets.overdue.map((o) => o.id), ['o_overdue']);
  assert.deepEqual(buckets.awaitingReply.map((o) => o.id), ['o_wait']);
  assert.deepEqual(buckets.newReplies.map((o) => o.id), ['o_reply']);
  assert.deepEqual(buckets.staleWebsites.map((s) => s.id), ['s_never', 's_stale']);
});

test('computeOutreachReports aggregates sent, replied, replyRate, and meetings by person, country, and month', () => {
  const schools = [
    makeSchool({ id: 's1', country: 'Latvia' }),
    makeSchool({ id: 's2', country: 'Italy' }),
  ];
  const outreach = [
    makeOutreach({ id: '1', schoolId: 's1', schoolCountry: 'Latvia', sentBy: 'Alice', dateSent: '2026-11-15', replyReceived: 'Yes', meetingDate: '2026-11-22' }),
    makeOutreach({ id: '2', schoolId: 's1', schoolCountry: 'Latvia', sentBy: 'Alice', dateSent: '2026-12-02', replyReceived: 'No', meetingDate: '' }),
    makeOutreach({ id: '3', schoolId: 's2', schoolCountry: 'Italy', sentBy: 'Bob', dateSent: '2026-12-04', replyReceived: 'Yes', meetingDate: '' }),
  ];

  const report = computeOutreachReports(outreach, schools);
  assert.equal(report.totals.sent, 3);
  assert.equal(report.totals.replied, 2);
  assert.equal(report.totals.replyRate, 66.7);
  assert.equal(report.totals.meetings, 1);
  assert.equal(report.byPerson[0].key, 'Alice');
  assert.equal(report.byPerson[0].replyRate, 50);
  assert.equal(report.byMonth[0].key, '2026-12');
});

test('sanitizeHttpUrl blocks javascript/data URLs and buildMailtoHref encodes parameters', () => {
  assert.equal(sanitizeHttpUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeHttpUrl('https://tritech.aero'), 'https://tritech.aero/');
  const href = buildMailtoHref({ to: 'info@tritech.aero', subject: 'Hello & Welcome' });
  assert.equal(href, 'mailto:info%40tritech.aero?subject=Hello%20%26%20Welcome');
});

test('computeSchoolDiffs tracks human-readable field changes including task & note fields', () => {
  const prev = makeSchool({ priority: 'MEDIUM', civilianCheck: 'Pending' });
  const next = makeSchool({
    priority: 'HIGH',
    civilianCheck: 'Cleared',
    civilianCheckNote: 'Civil MTO confirmed',
    dueDate: '2026-12-15',
    nextAction: 'Send intro deck',
  });
  const diffs = computeSchoolDiffs(prev, next);
  assert.deepEqual(diffs, [
    'Priority: MEDIUM -> HIGH',
    'Civilian Check: Pending -> Cleared',
    'Civilian Check Note: Empty -> Civil MTO confirmed',
    'Due Date: Empty -> 2026-12-15',
    'Next Action: Empty -> Send intro deck',
  ]);
});

test('computeSchoolTaskBuckets groups overdue, dueToday, and upcoming tasks and isAssignedToMember matches username/email/name', () => {
  const schools = [
    makeSchool({ id: 'over', dueDate: '2026-12-08', owner: 'Alice Smith', ownerEmail: 'alice' }),
    makeSchool({ id: 'today', dueDate: '2026-12-10', owner: 'AeroLaunch', ownerEmail: 'AeroLaunch' }),
    makeSchool({ id: 'up', dueDate: '2026-12-14', owner: '', ownerEmail: '' }),
    makeSchool({ id: 'none', dueDate: '' }),
  ];

  const buckets = computeSchoolTaskBuckets(schools, '2026-12-10');
  assert.deepEqual(buckets.overdue.map((s) => s.id), ['over']);
  assert.deepEqual(buckets.dueToday.map((s) => s.id), ['today']);
  assert.deepEqual(buckets.upcoming.map((s) => s.id), ['up']);

  assert.equal(
    isAssignedToMember(schools[0], { username: 'alice', email: 'alice@aerolaunch.net', displayName: 'Alice Smith' }),
    true
  );
  assert.equal(
    isAssignedToMember(schools[1], { username: 'alice', email: 'alice@aerolaunch.net', displayName: 'Alice Smith' }),
    false
  );
});

