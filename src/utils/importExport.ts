import * as XLSX from 'xlsx';
import {
  PART_147_CATEGORIES,
  type CivilianCheck,
  type OutreachRecord,
  type Part147Category,
  type Priority,
  type School,
  type SchoolInput,
  type TriState,
  type VerificationStatus,
} from '../types/domain';

export function sanitizeSpreadsheetCell(value: string): string {
  const trimmed = value ?? '';
  if (/^[=+\-@\t\r]/.test(trimmed)) {
    return `'${trimmed}`;
  }
  return trimmed;
}

function escapeCsvField(raw: string): string {
  const safe = sanitizeSpreadsheetCell(raw);
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export const SCHOOL_EXPORT_HEADERS = [
  'Name',
  'Country',
  'Website Link',
  'Course Page Link',
  'Part-147 Approval Number',
  'Categories',
  'Categories Note',
  'Basic Training Offered',
  'Duration',
  'Language',
  'Fees',
  'International Students',
  'Admissions Email',
  'Partnership Contact',
  'Phone',
  'Priority',
  'Civilian Check',
  'Civilian Check Note',
  'Verification Status',
  'Source Link',
  'Last Checked Date',
  'Checked By',
  'Assigned To',
  'Due Date',
  'Next Action',
] as const;

export function schoolToExportRow(school: School): string[] {
  return [
    school.name,
    school.country,
    school.websiteLink,
    school.coursePageLink,
    school.part147ApprovalNumber,
    school.categories.join(', '),
    school.categoriesNote,
    school.basicTrainingOffered,
    school.duration,
    school.language,
    school.fees,
    school.internationalStudents,
    school.admissionsEmail,
    school.partnershipContact,
    school.phone,
    school.priority,
    school.civilianCheck,
    school.civilianCheckNote,
    school.verificationStatus,
    school.sourceLink,
    school.lastCheckedDate,
    school.checkedBy,
    school.owner,
    school.dueDate,
    school.nextAction,
  ];
}

export function schoolsToCsv(schools: School[]): string {
  const lines = [
    SCHOOL_EXPORT_HEADERS.map(escapeCsvField).join(','),
    ...schools.map((s) => schoolToExportRow(s).map(escapeCsvField).join(',')),
  ];
  return lines.join('\r\n');
}

export const OUTREACH_EXPORT_HEADERS = [
  'School Name',
  'Country',
  'Owner',
  'Sent By',
  'Sent By Email',
  'Date Sent',
  'Sent To',
  'Subject',
  'Follow-Up Date',
  'Reply Received',
  'Reply Date',
  'Reply Summary',
  'Meeting Date',
  'Next Action',
  'Sent Before Civilian Check',
  'Civilian Override Reason',
] as const;

export function outreachToCsv(records: OutreachRecord[]): string {
  const lines = [
    OUTREACH_EXPORT_HEADERS.map(escapeCsvField).join(','),
    ...records.map((r) =>
      [
        r.schoolName,
        r.schoolCountry,
        r.owner,
        r.sentBy,
        r.sentByEmail,
        r.dateSent,
        r.sentTo,
        r.subject,
        r.followUpDate,
        r.replyReceived,
        r.replyDate,
        r.replySummary,
        r.meetingDate,
        r.nextAction,
        r.sentBeforeCivilianCheck ? 'Yes' : 'No',
        r.civilianOverrideReason ?? '',
      ]
        .map(escapeCsvField)
        .join(',')
    ),
  ];
  return lines.join('\r\n');
}

export function buildSchoolsWorkbookBuffer(schools: School[]): ArrayBuffer {
  const rows = [
    [...SCHOOL_EXPORT_HEADERS],
    ...schools.map((s) => schoolToExportRow(s).map(sanitizeSpreadsheetCell)),
  ];
  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Schools');
  return XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
}

export function buildOutreachWorkbookBuffer(records: OutreachRecord[]): ArrayBuffer {
  const rows = [
    [...OUTREACH_EXPORT_HEADERS],
    ...records.map((r) =>
      [
        r.schoolName,
        r.schoolCountry,
        r.owner,
        r.sentBy,
        r.sentByEmail,
        r.dateSent,
        r.sentTo,
        r.subject,
        r.followUpDate,
        r.replyReceived,
        r.replyDate,
        r.replySummary,
        r.meetingDate,
        r.nextAction,
        r.sentBeforeCivilianCheck ? 'Yes' : 'No',
        r.civilianOverrideReason ?? '',
      ].map(sanitizeSpreadsheetCell)
    ),
  ];
  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Outreach Log');
  return XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
}

export function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  const text = csvText.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          currentField += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField);
      currentField = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') {
        i += 1;
      }
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else if (ch === '\n') {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }
  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }
  return rows.filter((row) => row.some((cell) => cell.trim().length > 0));
}

export function parseSpreadsheetBytes(data: ArrayBuffer, fileName: string): Record<string, string>[] {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.csv')) {
    const decoder = new TextDecoder('utf-8');
    const text = decoder.decode(data);
    const matrix = parseCsvRows(text);
    if (matrix.length < 2) return [];
    const headers = matrix[0].map((h) => h.trim());
    return matrix.slice(1).map((row) => {
      const obj: Record<string, string> = {};
      headers.forEach((h, idx) => {
        if (h) obj[h] = (row[idx] ?? '').trim();
      });
      return obj;
    });
  }

  const workbook = XLSX.read(data, { type: 'array' });
  const firstSheet = workbook.SheetNames[0];
  if (!firstSheet) return [];
  const sheet = workbook.Sheets[firstSheet];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  return rawRows.map((row) => {
    const normalized: Record<string, string> = {};
    for (const [k, v] of Object.entries(row)) {
      normalized[k.trim()] = String(v ?? '').trim();
    }
    return normalized;
  });
}

function pickCol(row: Record<string, string>, aliases: string[]): string {
  const lowerMap = new Map<string, string>();
  for (const [k, v] of Object.entries(row)) {
    lowerMap.set(k.toLowerCase().replace(/[^a-z0-9]/g, ''), v);
  }
  for (const alias of aliases) {
    const val = lowerMap.get(alias.toLowerCase().replace(/[^a-z0-9]/g, ''));
    if (val !== undefined && val.trim() !== '') {
      return val.trim();
    }
  }
  return '';
}

function normalizePriority(raw: string): Priority {
  const upper = raw.trim().toUpperCase();
  if (upper === 'HIGH') return 'HIGH';
  if (upper === 'LOW') return 'LOW';
  if (upper === 'HOLD') return 'HOLD';
  if (upper === 'EXISTING PARTNER' || upper === 'PARTNER') return 'EXISTING PARTNER';
  return 'MEDIUM';
}

function normalizeCivilianCheck(raw: string): CivilianCheck {
  const lower = raw.trim().toLowerCase();
  if (lower === 'cleared') return 'Cleared';
  if (lower === 'excluded') return 'Excluded';
  return 'Pending';
}

function normalizeVerification(raw: string): VerificationStatus {
  const lower = raw.trim().toLowerCase();
  if (lower === 'verified') return 'Verified';
  if (lower === 'needs review' || lower === 'needsreview') return 'Needs Review';
  return 'Unconfirmed';
}

function normalizeTriState(raw: string): TriState {
  const lower = raw.trim().toLowerCase();
  if (lower === 'yes' || lower === 'true') return 'Yes';
  if (lower === 'no' || lower === 'false') return 'No';
  return 'Unconfirmed';
}

function normalizeCategories(raw: string): Part147Category[] {
  if (!raw.trim()) return ['Unconfirmed'];
  const tokens = raw
    .split(/[,;/|]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  const valid = new Set<string>(PART_147_CATEGORIES);
  const picked: Part147Category[] = [];
  for (const tok of tokens) {
    const match = PART_147_CATEGORIES.find((c) => c.toLowerCase() === tok.toLowerCase());
    if (match && valid.has(match) && !picked.includes(match)) {
      picked.push(match);
    }
  }
  return picked.length > 0 ? picked.slice(0, 12) : ['Unconfirmed'];
}

export function normalizeSchoolNameKey(name: string, country: string): string {
  const cleanName = name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const cleanCountry = country.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  return `${cleanName}::${cleanCountry}`;
}

export function normalizeWebsiteHostKey(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    const path = parsed.pathname.replace(/\/+$/, '').toLowerCase();
    return `${host}${path}`;
  } catch {
    return trimmed.toLowerCase().replace(/\/+$/, '');
  }
}

export interface DuplicateMatch {
  rowIndex: number;
  incoming: SchoolInput;
  matchedExistingName: string;
  reason: 'Name & Country match' | 'Website URL match' | 'Duplicate inside import file';
}

export interface InvalidImportRow {
  rowIndex: number;
  rawName: string;
  reason: string;
}

export interface ImportAnalysisResult {
  validNew: SchoolInput[];
  duplicates: DuplicateMatch[];
  invalid: InvalidImportRow[];
}

export function analyzeSchoolImport(
  rawRows: Record<string, string>[],
  existingSchools: Pick<School, 'name' | 'country' | 'websiteLink'>[]
): ImportAnalysisResult {
  const existingByNameCountry = new Map<string, string>();
  const existingByWebsite = new Map<string, string>();

  for (const s of existingSchools) {
    existingByNameCountry.set(normalizeSchoolNameKey(s.name, s.country), s.name);
    const webKey = normalizeWebsiteHostKey(s.websiteLink);
    if (webKey) existingByWebsite.set(webKey, s.name);
  }

  const seenNameCountry = new Map<string, string>();
  const seenWebsite = new Map<string, string>();

  const validNew: SchoolInput[] = [];
  const duplicates: DuplicateMatch[] = [];
  const invalid: InvalidImportRow[] = [];

  rawRows.forEach((row, index) => {
    const rowNumber = index + 2; // 1-indexed header + row
    const name = pickCol(row, ['name', 'schoolname', 'school', 'institution', 'organisation']);
    const country = pickCol(row, ['country', 'nation']);

    if (!name || !country) {
      invalid.push({
        rowIndex: rowNumber,
        rawName: name || '(Unnamed row)',
        reason: !name ? 'Missing required Name' : 'Missing required Country',
      });
      return;
    }

    const websiteLink = pickCol(row, ['websitelink', 'website', 'url', 'site']);
    const coursePageLink = pickCol(row, ['coursepagelink', 'coursepage', 'courselink']);
    const incoming: SchoolInput = {
      name: name.slice(0, 200),
      country: country.slice(0, 100),
      websiteLink: websiteLink.slice(0, 500),
      coursePageLink: coursePageLink.slice(0, 500),
      part147ApprovalNumber: (pickCol(row, ['part147approvalnumber', 'approvalnumber', 'part147']) || 'Unconfirmed').slice(0, 120),
      categories: normalizeCategories(pickCol(row, ['categories', 'category'])),
      categoriesNote: pickCol(row, ['categoriesnote', 'categorynote']).slice(0, 200),
      basicTrainingOffered: normalizeTriState(pickCol(row, ['basictrainingoffered', 'basictraining'])),
      duration: (pickCol(row, ['duration']) || 'Unconfirmed').slice(0, 120),
      language: (pickCol(row, ['language']) || 'Unconfirmed').slice(0, 120),
      fees: (pickCol(row, ['fees', 'tuition']) || 'Unconfirmed').slice(0, 200),
      internationalStudents: normalizeTriState(pickCol(row, ['internationalstudents', 'international'])),
      admissionsEmail: pickCol(row, ['admissionsemail', 'email']).slice(0, 200),
      partnershipContact: pickCol(row, ['partnershipcontact', 'contact']).slice(0, 200),
      phone: pickCol(row, ['phone', 'telephone']).slice(0, 80),
      priority: normalizePriority(pickCol(row, ['priority'])),
      civilianCheck: normalizeCivilianCheck(pickCol(row, ['civiliancheck', 'civilian'])),
      civilianCheckNote: pickCol(row, ['civilianchecknote', 'civiliannote']).slice(0, 500),
      verificationStatus: normalizeVerification(pickCol(row, ['verificationstatus', 'verification'])),
      sourceLink: pickCol(row, ['sourcelink', 'source']).slice(0, 500),
      lastCheckedDate: pickCol(row, ['lastcheckeddate', 'lastchecked']).slice(0, 40),
      checkedBy: pickCol(row, ['checkedby']).slice(0, 120),
      checkedByEmail: '',
      owner: pickCol(row, ['assignedto', 'owner']).slice(0, 120),
      ownerEmail: '',
      dueDate: pickCol(row, ['duedate']).slice(0, 10),
      nextAction: pickCol(row, ['nextaction']).slice(0, 500),
    };

    const nameKey = normalizeSchoolNameKey(incoming.name, incoming.country);
    const webKey = normalizeWebsiteHostKey(incoming.websiteLink);

    const existingMatchByName = existingByNameCountry.get(nameKey);
    if (existingMatchByName) {
      duplicates.push({
        rowIndex: rowNumber,
        incoming,
        matchedExistingName: existingMatchByName,
        reason: 'Name & Country match',
      });
      return;
    }

    const existingMatchByWeb = webKey ? existingByWebsite.get(webKey) : undefined;
    if (existingMatchByWeb) {
      duplicates.push({
        rowIndex: rowNumber,
        incoming,
        matchedExistingName: existingMatchByWeb,
        reason: 'Website URL match',
      });
      return;
    }

    const fileMatchName = seenNameCountry.get(nameKey) || (webKey ? seenWebsite.get(webKey) : undefined);
    if (fileMatchName) {
      duplicates.push({
        rowIndex: rowNumber,
        incoming,
        matchedExistingName: fileMatchName,
        reason: 'Duplicate inside import file',
      });
      return;
    }

    seenNameCountry.set(nameKey, incoming.name);
    if (webKey) seenWebsite.set(webKey, incoming.name);
    validNew.push(incoming);
  });

  return { validNew, duplicates, invalid };
}
