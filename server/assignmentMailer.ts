import nodemailer from 'nodemailer';
import type { AssignmentEmailLog, School } from '../src/types/domain.ts';
import { sanitizeHttpUrl } from '../src/utils/outreachRules.ts';

export interface EmailRecipientInfo {
  username: string;
  displayName: string;
  email: string;
  active: boolean;
}

export interface EmailSenderInfo {
  username: string;
  displayName: string;
}

export interface MailTransportLike {
  sendMail(options: {
    from: string;
    to: string;
    subject: string;
    text: string;
    html: string;
  }): Promise<unknown>;
}

const VALID_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function shouldTriggerAssignmentEmail(
  prevOwnerEmail: string | undefined,
  prevOwnerName: string | undefined,
  nextOwnerEmail: string | undefined,
  nextOwnerName: string | undefined
): boolean {
  const prevKey = (prevOwnerEmail || prevOwnerName || '').trim().toLowerCase();
  const nextKey = (nextOwnerEmail || nextOwnerName || '').trim().toLowerCase();
  if (!nextKey) return false;
  return nextKey !== prevKey;
}

export function resolveAppBaseUrl(params: {
  appUrlEnv?: string;
  forwardedProto?: string;
  forwardedHost?: string;
  host?: string;
}): string {
  const envUrl = sanitizeHttpUrl(params.appUrlEnv ?? '');
  if (envUrl && !envUrl.includes('MY_APP_URL')) {
    return envUrl.replace(/\/+$/, '');
  }
  const host = (params.forwardedHost || params.host || '').split(',')[0].trim();
  if (host) {
    const proto = (params.forwardedProto || 'https').split(',')[0].trim().toLowerCase();
    const safeProto = proto === 'http' ? 'http' : 'https';
    return `${safeProto}://${host}`.replace(/\/+$/, '');
  }
  return 'http://localhost:3000';
}

export function buildSchoolAppLink(appBaseUrl: string, schoolId: string): string {
  const cleanBase = appBaseUrl.replace(/\/+$/, '');
  return `${cleanBase}/?school=${encodeURIComponent(schoolId)}`;
}

export function buildAssignmentEmailContent(params: {
  school: School;
  assignedByName: string;
  appBaseUrl: string;
}): {
  subject: string;
  text: string;
  html: string;
  schoolUrl: string;
} {
  const { school, assignedByName, appBaseUrl } = params;
  const dueDateText = school.dueDate?.trim() ? school.dueDate.trim() : 'Not set';
  const nextActionText = school.nextAction?.trim() ? school.nextAction.trim() : 'Not set';
  const safeWebsite = sanitizeHttpUrl(school.websiteLink);
  const websiteText = safeWebsite || 'Not set';
  const schoolUrl = buildSchoolAppLink(appBaseUrl, school.id);

  const subject = `New task: ${school.name} (due ${dueDateText})`;

  const text = [
    `You have been assigned a school task in Aero Launch Outreach Tracker.`,
    '',
    `School: ${school.name}`,
    `Country: ${school.country}`,
    `Priority: ${school.priority}`,
    `Due Date: ${dueDateText}`,
    `Next Action: ${nextActionText}`,
    `Civilian Check: ${school.civilianCheck}`,
    `Website: ${websiteText}`,
    `Assigned By: ${assignedByName}`,
    '',
    `Open school in Aero Launch Outreach Tracker: ${schoolUrl}`,
  ].join('\n');

  const websiteHtml = safeWebsite
    ? `<a href="${escapeHtml(safeWebsite)}" style="color:#6A428C;text-decoration:underline;">${escapeHtml(safeWebsite)}</a>`
    : 'Not set';

  const html = `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;padding:20px;color:#0f172a;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;">
    <div style="border-bottom:2px solid #6A428C;padding-bottom:12px;margin-bottom:16px;">
      <div style="font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#6A428C;">Aero Launch Outreach Tracker</div>
      <h1 style="font-size:20px;margin:6px 0 0;color:#0f172a;">${escapeHtml(subject)}</h1>
    </div>
    <p style="font-size:14px;line-height:1.5;margin:0 0 16px;">
      <strong>${escapeHtml(assignedByName)}</strong> assigned you to <strong>${escapeHtml(school.name)}</strong>.
    </p>
    <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:20px;">
      <tr><td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;color:#64748b;width:150px;">School</td><td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-weight:600;">${escapeHtml(school.name)}</td></tr>
      <tr><td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;color:#64748b;">Country</td><td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${escapeHtml(school.country)}</td></tr>
      <tr><td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;color:#64748b;">Priority</td><td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${escapeHtml(school.priority)}</td></tr>
      <tr><td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;color:#64748b;">Due Date</td><td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-weight:600;">${escapeHtml(dueDateText)}</td></tr>
      <tr><td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;color:#64748b;">Next Action</td><td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${escapeHtml(nextActionText)}</td></tr>
      <tr><td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;color:#64748b;">Civilian Check</td><td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${escapeHtml(school.civilianCheck)}</td></tr>
      <tr><td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;color:#64748b;">Website</td><td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${websiteHtml}</td></tr>
      <tr><td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;color:#64748b;">Assigned By</td><td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${escapeHtml(assignedByName)}</td></tr>
    </table>
    <div style="margin-top:20px;">
      <a href="${escapeHtml(schoolUrl)}" style="display:inline-block;padding:11px 18px;background:#6A428C;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;border-radius:8px;">Open School in Tracker</a>
    </div>
  </div>
  `.trim();

  return { subject, text, html, schoolUrl };
}

export function buildTestEmailContent(params: {
  recipientName: string;
  appBaseUrl: string;
}): { subject: string; text: string; html: string } {
  const { recipientName, appBaseUrl } = params;
  const subject = 'Aero Launch Outreach Tracker — Test Assignment Email';
  const cleanBase = appBaseUrl.replace(/\/+$/, '');
  const text = [
    `Hi ${recipientName},`,
    '',
    'This is a test email from Aero Launch Outreach Tracker confirming that Gmail SMTP (smtp.gmail.com, port 465) is working.',
    '',
    `Open workspace: ${cleanBase}`,
  ].join('\n');

  const html = `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;padding:20px;color:#0f172a;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;">
    <div style="border-bottom:2px solid #6A428C;padding-bottom:10px;margin-bottom:14px;">
      <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:#6A428C;">Aero Launch Outreach Tracker</div>
      <h1 style="font-size:18px;margin:6px 0 0;color:#0f172a;">Test Email Confirmed</h1>
    </div>
    <p style="font-size:14px;line-height:1.5;">
      Hi <strong>${escapeHtml(recipientName)}</strong>, your Gmail SMTP configuration (<code>smtp.gmail.com</code>, port <code>465</code>) is working and ready to deliver automatic task assignment notifications.
    </p>
    <p style="margin-top:18px;">
      <a href="${escapeHtml(cleanBase)}" style="display:inline-block;padding:10px 16px;background:#6A428C;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;border-radius:8px;">Open Workspace</a>
    </p>
  </div>
  `.trim();

  return { subject, text, html };
}

export function createGmailSmtpTransport(gmailUser: string, gmailAppPassword: string): MailTransportLike {
  return nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: {
      user: gmailUser,
      pass: gmailAppPassword,
    },
  });
}

function nowParts(): { sentAt: string; date: string; time: string } {
  const now = new Date();
  const sentAt = now.toISOString();
  const date = sentAt.slice(0, 10);
  const time = sentAt.slice(11, 19);
  return { sentAt, date, time };
}

export async function dispatchAssignmentEmail(params: {
  id: string;
  school: School;
  assignee: EmailRecipientInfo | null;
  sender: EmailSenderInfo;
  appBaseUrl: string;
  gmailUser?: string;
  gmailAppPassword?: string;
  transport?: MailTransportLike;
}): Promise<AssignmentEmailLog> {
  const { id, school, assignee, sender, appBaseUrl, transport } = params;
  const { sentAt, date, time } = nowParts();
  const content = buildAssignmentEmailContent({
    school,
    assignedByName: sender.displayName,
    appBaseUrl,
  });

  const gmailUser = (params.gmailUser ?? process.env.GMAIL_USER ?? '').trim();
  const gmailAppPassword = (params.gmailAppPassword ?? process.env.GMAIL_APP_PASSWORD ?? '').trim();

  const recipientName = assignee?.displayName || school.owner || 'Unassigned';
  const recipientEmail = (assignee?.email || '').trim();
  const recipientUsername = assignee?.username || school.ownerEmail || '';

  const fail = (errorMsg: string): AssignmentEmailLog => ({
    id,
    type: 'assignment',
    schoolId: school.id,
    schoolName: school.name,
    date,
    time,
    sentAt,
    recipientName,
    recipientEmail,
    recipientUsername,
    senderName: sender.displayName,
    senderUsername: sender.username,
    subject: content.subject,
    status: 'failed',
    error: errorMsg,
  });

  if (!assignee || !assignee.active) {
    return fail('Assigned team member is not active in the approved Team list.');
  }
  if (!recipientEmail || !VALID_EMAIL_RE.test(recipientEmail)) {
    return fail(`Team member "${recipientName}" does not have a valid email address on the Team screen.`);
  }
  if (!transport && (!gmailUser || !gmailAppPassword)) {
    return fail('Gmail SMTP credentials (GMAIL_USER / GMAIL_APP_PASSWORD) are missing in Secrets.');
  }

  try {
    const activeTransport = transport ?? createGmailSmtpTransport(gmailUser, gmailAppPassword);
    await activeTransport.sendMail({
      from: `"Aero Launch Outreach Tracker" <${gmailUser || 'noreply@aerolaunch.local'}>`,
      to: recipientEmail,
      subject: content.subject,
      text: content.text,
      html: content.html,
    });
    return {
      id,
      type: 'assignment',
      schoolId: school.id,
      schoolName: school.name,
      date,
      time,
      sentAt,
      recipientName,
      recipientEmail,
      recipientUsername,
      senderName: sender.displayName,
      senderUsername: sender.username,
      subject: content.subject,
      status: 'sent',
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'SMTP delivery failed.';
    return fail(msg);
  }
}

export async function dispatchTestEmail(params: {
  id: string;
  recipient: EmailRecipientInfo;
  appBaseUrl: string;
  gmailUser?: string;
  gmailAppPassword?: string;
  transport?: MailTransportLike;
}): Promise<AssignmentEmailLog> {
  const { id, recipient, appBaseUrl, transport } = params;
  const { sentAt, date, time } = nowParts();
  const content = buildTestEmailContent({
    recipientName: recipient.displayName,
    appBaseUrl,
  });

  const gmailUser = (params.gmailUser ?? process.env.GMAIL_USER ?? '').trim();
  const gmailAppPassword = (params.gmailAppPassword ?? process.env.GMAIL_APP_PASSWORD ?? '').trim();
  const recipientEmail = (recipient.email || '').trim();

  const fail = (errorMsg: string): AssignmentEmailLog => ({
    id,
    type: 'test',
    schoolId: '',
    schoolName: 'Test Email',
    date,
    time,
    sentAt,
    recipientName: recipient.displayName,
    recipientEmail,
    recipientUsername: recipient.username,
    senderName: recipient.displayName,
    senderUsername: recipient.username,
    subject: content.subject,
    status: 'failed',
    error: errorMsg,
  });

  if (!recipient.active) {
    return fail('Your team account is inactive.');
  }
  if (!recipientEmail || !VALID_EMAIL_RE.test(recipientEmail)) {
    return fail('Your Team profile does not have an email address set yet.');
  }
  if (!transport && (!gmailUser || !gmailAppPassword)) {
    return fail('Gmail SMTP credentials (GMAIL_USER / GMAIL_APP_PASSWORD) are missing in Secrets.');
  }

  try {
    const activeTransport = transport ?? createGmailSmtpTransport(gmailUser, gmailAppPassword);
    await activeTransport.sendMail({
      from: `"Aero Launch Outreach Tracker" <${gmailUser || 'noreply@aerolaunch.local'}>`,
      to: recipientEmail,
      subject: content.subject,
      text: content.text,
      html: content.html,
    });
    return {
      id,
      type: 'test',
      schoolId: '',
      schoolName: 'Test Email',
      date,
      time,
      sentAt,
      recipientName: recipient.displayName,
      recipientEmail,
      recipientUsername: recipient.username,
      senderName: recipient.displayName,
      senderUsername: recipient.username,
      subject: content.subject,
      status: 'sent',
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'SMTP delivery failed.';
    return fail(msg);
  }
}
