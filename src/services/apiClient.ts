import type {
  AssignmentEmailLog,
  AuditLog,
  MemberRole,
  OutreachRecord,
  School,
  SchoolInput,
  SchoolNote,
  TeamMember,
} from '../types/domain';

let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('X-Requested-With', 'AeroLaunchTracker');
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }

  const res = await fetch(url, { ...options, headers, credentials: 'same-origin' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = typeof data?.error === 'string' ? data.error : `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return data as T;
}

export interface AuthStatusResponse {
  needsInitialSetup: boolean;
  defaultUsername: string;
  member?: TeamMember | null;
}

export interface AuthSessionResponse {
  token: string;
  member: TeamMember;
}

export interface TrackerDataResponse {
  members: TeamMember[];
  schools: School[];
  outreach: OutreachRecord[];
  notes: SchoolNote[];
  auditLogs: AuditLog[];
  assignmentEmailLogs: AssignmentEmailLog[];
}

export function fetchAuthStatus(): Promise<AuthStatusResponse> {
  return apiFetch<AuthStatusResponse>('/api/auth/status');
}

export function fetchCurrentMember(): Promise<{ member: TeamMember }> {
  return apiFetch<{ member: TeamMember }>('/api/auth/me');
}

export async function claimInitialAdmin(input: {
  username: string;
  password: string;
  displayName?: string;
}): Promise<AuthSessionResponse> {
  const res = await apiFetch<AuthSessionResponse>('/api/auth/claim', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  setAuthToken(res.token);
  return res;
}

export async function loginWithPassword(input: {
  username: string;
  password: string;
}): Promise<AuthSessionResponse> {
  const res = await apiFetch<AuthSessionResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  setAuthToken(res.token);
  return res;
}

export async function logoutApi(): Promise<void> {
  setAuthToken(null);
  await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
}

export function fetchTrackerData(): Promise<TrackerDataResponse> {
  return apiFetch<TrackerDataResponse>('/api/data');
}

export interface SchoolMutationResponse {
  school: School;
  emailNotification?: AssignmentEmailLog;
}

export function createSchoolApi(input: SchoolInput): Promise<SchoolMutationResponse> {
  return apiFetch<SchoolMutationResponse>('/api/schools', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateSchoolApi(id: string, input: SchoolInput): Promise<SchoolMutationResponse> {
  return apiFetch<SchoolMutationResponse>(`/api/schools/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export function patchSchoolApi(
  id: string,
  updates: Partial<SchoolInput>
): Promise<SchoolMutationResponse> {
  return apiFetch<SchoolMutationResponse>(`/api/schools/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
}

export function resendAssignmentEmailApi(
  schoolId: string
): Promise<{ emailNotification: AssignmentEmailLog }> {
  return apiFetch<{ emailNotification: AssignmentEmailLog }>(
    `/api/schools/${encodeURIComponent(schoolId)}/resend-assignment-email`,
    { method: 'POST' }
  );
}

export function sendTestEmailApi(): Promise<{ emailNotification: AssignmentEmailLog }> {
  return apiFetch<{ emailNotification: AssignmentEmailLog }>('/api/emails/test', {
    method: 'POST',
  });
}

export function markSchoolCheckedApi(id: string): Promise<{ school: School }> {
  return apiFetch<{ school: School }>(`/api/schools/${encodeURIComponent(id)}/check-website`, {
    method: 'POST',
  });
}

export function deleteSchoolApi(id: string): Promise<{ deleted: boolean }> {
  return apiFetch<{ deleted: boolean }>(`/api/schools/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function seedStarterSchoolsApi(): Promise<{ added: number; skipped: number }> {
  return apiFetch<{ added: number; skipped: number }>('/api/schools/seed', {
    method: 'POST',
  });
}

export function importSchoolsApi(
  schools: SchoolInput[],
  sourceLabel: string
): Promise<{ imported: number }> {
  return apiFetch<{ imported: number }>('/api/schools/import', {
    method: 'POST',
    body: JSON.stringify({ schools, sourceLabel }),
  });
}

export function createOutreachApi(input: {
  schoolId: string;
  owner: string;
  ownerEmail: string;
  sentBy?: string;
  sentByEmail?: string;
  dateSent: string;
  sentTo: string;
  subject: string;
  followUpDate: string;
  nextAction: string;
  sentBeforeCivilianCheck?: boolean;
  civilianOverrideReason?: string;
}): Promise<{ record: OutreachRecord }> {
  return apiFetch<{ record: OutreachRecord }>('/api/outreach', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateOutreachApi(
  id: string,
  updates: {
    owner: string;
    ownerEmail: string;
    followUpDate: string;
    replyReceived: 'Yes' | 'No';
    replyDate: string;
    replySummary: string;
    meetingDate: string;
    nextAction: string;
  }
): Promise<{ record: OutreachRecord }> {
  return apiFetch<{ record: OutreachRecord }>(`/api/outreach/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
}

export function deleteOutreachApi(id: string): Promise<{ deleted: boolean }> {
  return apiFetch<{ deleted: boolean }>(`/api/outreach/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function addNoteApi(schoolId: string, content: string): Promise<{ note: SchoolNote }> {
  return apiFetch<{ note: SchoolNote }>('/api/notes', {
    method: 'POST',
    body: JSON.stringify({ schoolId, content }),
  });
}

export function deleteNoteApi(id: string): Promise<{ deleted: boolean }> {
  return apiFetch<{ deleted: boolean }>(`/api/notes/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function addMemberApi(input: {
  displayName: string;
  email: string;
  role: MemberRole;
  username?: string;
  password?: string;
}): Promise<{ member: TeamMember }> {
  return apiFetch<{ member: TeamMember }>('/api/members', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateMemberApi(
  id: string,
  updates: { displayName: string; email?: string; role: MemberRole; active: boolean; password?: string }
): Promise<{ member: TeamMember }> {
  return apiFetch<{ member: TeamMember }>(`/api/members/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
}

export function removeMemberApi(id: string): Promise<{ deleted: boolean }> {
  return apiFetch<{ deleted: boolean }>(`/api/members/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}
