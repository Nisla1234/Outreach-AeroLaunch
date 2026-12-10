import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeSchoolImport,
  buildSchoolsWorkbookBuffer,
  outreachToCsv,
  parseCsvRows,
  parseSpreadsheetBytes,
  sanitizeSpreadsheetCell,
  schoolsToCsv,
} from './importExport';
import type { OutreachRecord, School } from '../types/domain';

function makeExistingSchool(overrides: Partial<School> = {}): School {
  return {
    id: 's1',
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
    priority: 'HIGH',
    civilianCheck: 'Pending',
    civilianCheckNote: '',
    verificationStatus: 'Unconfirmed',
    sourceLink: '',
    lastCheckedDate: '',
    checkedBy: '',
    checkedByEmail: '',
    owner: '',
    ownerEmail: '',
    dueDate: '',
    nextAction: '',
    createdByUid: 'u1',
    createdByEmail: 'a@b.com',
    createdByName: 'A',
    updatedByUid: 'u1',
    updatedByEmail: 'a@b.com',
    updatedByName: 'A',
    ...overrides,
  };
}

test('sanitizeSpreadsheetCell neutralizes formula injection prefixes', () => {
  assert.equal(sanitizeSpreadsheetCell('=CMD()'), "'=CMD()");
  assert.equal(sanitizeSpreadsheetCell('+123'), "'+123");
  assert.equal(sanitizeSpreadsheetCell('-123'), "'-123");
  assert.equal(sanitizeSpreadsheetCell('@SUM(A1)'), "'@SUM(A1)");
  assert.equal(sanitizeSpreadsheetCell('Normal School'), 'Normal School');
});

test('CSV roundtrip export and parse preserves quoted fields and detects duplicates', () => {
  const existing = [makeExistingSchool()];
  const csv = schoolsToCsv(existing);
  const rows = parseCsvRows(csv);
  assert.equal(rows.length, 2);

  const bytes = new TextEncoder().encode(
    [
      'Name,Country,Website,Categories,Priority',
      'SIA TRITECH,Latvia,https://tritech.aero/basic-training,"B1.1, B2",HIGH',
      'New Aviation College,France,https://newaero.fr,"B1.1, B2",MEDIUM',
      'Duplicate Website Org,Germany,https://www.tritech.aero/basic-training/,B1.1,LOW',
      'New Aviation College,France,https://duplicate-in-file.fr,B2,LOW',
      ',Spain,https://missing-name.es,B1.1,LOW',
    ].join('\n')
  ).buffer;

  const parsed = parseSpreadsheetBytes(bytes, 'import.csv');
  const analysis = analyzeSchoolImport(parsed, existing);

  assert.equal(analysis.validNew.length, 1);
  assert.equal(analysis.validNew[0].name, 'New Aviation College');
  assert.deepEqual(analysis.validNew[0].categories, ['B1.1', 'B2']);

  assert.equal(analysis.duplicates.length, 3);
  assert.equal(analysis.duplicates[0].reason, 'Name & Country match');
  assert.equal(analysis.duplicates[1].reason, 'Website URL match');
  assert.equal(analysis.duplicates[2].reason, 'Duplicate inside import file');

  assert.equal(analysis.invalid.length, 1);
});

test('Excel xlsx export and parse roundtrip works cleanly', () => {
  const existing = [makeExistingSchool()];
  const buffer = buildSchoolsWorkbookBuffer(existing);
  const parsed = parseSpreadsheetBytes(buffer, 'schools.xlsx');
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0]['Name'], 'SIA TRITECH');
  assert.equal(parsed[0]['Country'], 'Latvia');
});

test('outreachToCsv exports Sent Before Civilian Check and override reason', () => {
  const rec: OutreachRecord = {
    id: 'o1',
    schoolId: 's1',
    schoolName: 'SIA TRITECH',
    schoolCountry: 'Latvia',
    owner: 'Alice',
    ownerEmail: 'alice',
    sentBy: 'Alice',
    sentByEmail: 'alice',
    dateSent: '2026-12-01',
    sentTo: 'info@tritech.aero',
    subject: 'Partnership inquiry',
    followUpDate: '2026-12-08',
    replyReceived: 'No',
    replyDate: '',
    replySummary: '',
    meetingDate: '',
    nextAction: '',
    sentBeforeCivilianCheck: true,
    civilianOverrideReason: 'Sent prior to tracker onboarding',
    sentByUid: 'u1',
  };
  const csv = outreachToCsv([rec]);
  const rows = parseCsvRows(csv);
  assert.equal(rows.length, 2);
  const headerIdx = rows[0].indexOf('Sent Before Civilian Check');
  const reasonIdx = rows[0].indexOf('Civilian Override Reason');
  assert.ok(headerIdx >= 0);
  assert.ok(reasonIdx >= 0);
  assert.equal(rows[1][headerIdx], 'Yes');
  assert.equal(rows[1][reasonIdx], 'Sent prior to tracker onboarding');
});
