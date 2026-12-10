import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAssignmentEmailContent,
  dispatchAssignmentEmail,
  dispatchTestEmail,
  resolveAppBaseUrl,
  shouldTriggerAssignmentEmail,
  type MailTransportLike,
} from './assignmentMailer';
import type { School } from '../src/types/domain';
import { computeOutreachReports } from '../src/utils/outreachRules';

function makeSchool(overrides: Partial<School> = {}): School {
  return {
    id: 'sch_123',
    name: 'SIA TRITECH',
    country: 'Latvia',
    websiteLink: 'https://tritech.aero/basic-training',
    coursePageLink: '',
    part147ApprovalNumber: 'Unconfirmed',
    categories: ['B1.1'],
    categoriesNote: '',
    basicTrainingOffered: 'Unconfirmed',
    duration: 'Unconfirmed',
    language: 'Unconfirmed',
    fees: 'Unconfirmed',
    internationalStudents: 'Unconfirmed',
    admissionsEmail: 'info@tritech.aero',
    partnershipContact: '',
    phone: '',
    priority: 'HOLD',
    civilianCheck: 'Excluded',
    civilianCheckNote: '',
    verificationStatus: 'Unconfirmed',
    sourceLink: '',
    lastCheckedDate: '',
    checkedBy: '',
    checkedByEmail: '',
    owner: 'Alice Smith',
    ownerEmail: 'alice@aerolaunch.net',
    dueDate: '2026-12-20',
    nextAction: 'Review website & admissions email',
    createdByUid: 'admin',
    createdByEmail: 'admin',
    createdByName: 'Admin',
    updatedByUid: 'admin',
    updatedByEmail: 'admin',
    updatedByName: 'Admin',
    ...overrides,
  };
}

test('shouldTriggerAssignmentEmail sends only when assignee changes to a non-empty user', () => {
  assert.equal(shouldTriggerAssignmentEmail('', '', 'alice', 'Alice'), true);
  assert.equal(shouldTriggerAssignmentEmail('alice', 'Alice', 'alice', 'Alice'), false);
  assert.equal(shouldTriggerAssignmentEmail('alice', 'Alice', 'bob', 'Bob'), true);
  assert.equal(shouldTriggerAssignmentEmail('alice', 'Alice', '', ''), false);
});

test('buildAssignmentEmailContent includes exact subject and all required body fields', () => {
  const { subject, text, html, schoolUrl } = buildAssignmentEmailContent({
    school: makeSchool(),
    assignedByName: 'AeroLaunch',
    appBaseUrl: 'https://tracker.example.com',
  });

  assert.equal(subject, 'New task: SIA TRITECH (due 2026-12-20)');
  assert.equal(schoolUrl, 'https://tracker.example.com/?school=sch_123');
  for (const expected of [
    'SIA TRITECH',
    'Latvia',
    'HOLD',
    '2026-12-20',
    'Review website & admissions email',
    'Excluded',
    'https://tritech.aero/basic-training',
    'AeroLaunch',
    'https://tracker.example.com/?school=sch_123',
  ]) {
    assert.ok(text.includes(expected), `Text body missing: ${expected}`);
  }
  assert.ok(html.includes('Review website &amp; admissions email'));
});

test('buildAssignmentEmailContent uses "Not set" when due date is empty', () => {
  const { subject, text, html } = buildAssignmentEmailContent({
    school: makeSchool({ dueDate: '', nextAction: '' }),
    assignedByName: 'AeroLaunch',
    appBaseUrl: 'https://tracker.example.com',
  });

  assert.equal(subject, 'New task: SIA TRITECH (due Not set)');
  assert.ok(text.includes('Due Date: Not set'));
  assert.ok(text.includes('Next Action: Not set'));
  assert.ok(html.includes('Not set'));
});

test('dispatchAssignmentEmail sends to approved team email regardless of priority/civilianCheck and handles SMTP failure cleanly', async () => {
  const sentPayloads: Array<{ to: string; subject: string }> = [];
  const fakeTransport: MailTransportLike = {
    async sendMail(options) {
      sentPayloads.push({ to: options.to, subject: options.subject });
    },
  };

  // Allowed even when priority is HOLD and civilianCheck is Excluded
  const sentLog = await dispatchAssignmentEmail({
    id: 'mail_1',
    school: makeSchool({ priority: 'HOLD', civilianCheck: 'Excluded' }),
    assignee: {
      username: 'alice@aerolaunch.net',
      displayName: 'Alice Smith',
      email: 'alice@aerolaunch.net',
      active: true,
    },
    sender: { username: 'AeroLaunch', displayName: 'AeroLaunch' },
    appBaseUrl: 'https://tracker.example.com',
    gmailUser: 'bot@gmail.com',
    gmailAppPassword: 'app-password',
    transport: fakeTransport,
  });

  assert.equal(sentLog.status, 'sent');
  assert.equal(sentLog.recipientEmail, 'alice@aerolaunch.net');
  assert.equal(sentPayloads.length, 1);
  assert.equal(sentPayloads[0].to, 'alice@aerolaunch.net');

  // Missing member email returns failed status cleanly
  const noEmailLog = await dispatchAssignmentEmail({
    id: 'mail_2',
    school: makeSchool(),
    assignee: {
      username: 'noemail',
      displayName: 'No Email User',
      email: '',
      active: true,
    },
    sender: { username: 'AeroLaunch', displayName: 'AeroLaunch' },
    appBaseUrl: 'https://tracker.example.com',
    transport: fakeTransport,
  });
  assert.equal(noEmailLog.status, 'failed');
  assert.ok(noEmailLog.error && noEmailLog.error.includes('email address'));

  // SMTP error returns failed status cleanly
  const failingTransport: MailTransportLike = {
    async sendMail() {
      throw new Error('535 Authentication failed');
    },
  };
  const smtpFailLog = await dispatchAssignmentEmail({
    id: 'mail_3',
    school: makeSchool(),
    assignee: {
      username: 'alice@aerolaunch.net',
      displayName: 'Alice Smith',
      email: 'alice@aerolaunch.net',
      active: true,
    },
    sender: { username: 'AeroLaunch', displayName: 'AeroLaunch' },
    appBaseUrl: 'https://tracker.example.com',
    gmailUser: 'bot@gmail.com',
    gmailAppPassword: 'bad-password',
    transport: failingTransport,
  });
  assert.equal(smtpFailLog.status, 'failed');
  assert.equal(smtpFailLog.error, '535 Authentication failed');

  // Verify outreach reports remain untouched (only OutreachRecord[])
  const reports = computeOutreachReports([], [makeSchool()]);
  assert.equal(reports.totals.sent, 0);
});

test('dispatchTestEmail and resolveAppBaseUrl work as expected', async () => {
  assert.equal(
    resolveAppBaseUrl({ appUrlEnv: 'https://app.run.app/', host: 'localhost:3000' }),
    'https://app.run.app'
  );
  assert.equal(
    resolveAppBaseUrl({ appUrlEnv: 'MY_APP_URL', forwardedProto: 'https', forwardedHost: 'demo.run.app' }),
    'https://demo.run.app'
  );

  const sent: string[] = [];
  const log = await dispatchTestEmail({
    id: 'mail_test_1',
    recipient: {
      username: 'alice',
      displayName: 'Alice',
      email: 'alice@aerolaunch.net',
      active: true,
    },
    appBaseUrl: 'https://demo.run.app',
    gmailUser: 'bot@gmail.com',
    gmailAppPassword: 'secret',
    transport: {
      async sendMail(opts) {
        sent.push(opts.to);
      },
    },
  });
  assert.equal(log.status, 'sent');
  assert.equal(log.type, 'test');
  assert.deepEqual(sent, ['alice@aerolaunch.net']);
});
