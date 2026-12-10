import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { OutreachRecord, TeamMember } from '../types/domain';
import { todayIsoDate } from '../utils/outreachRules';

export interface UpdateOutreachInput {
  owner: string;
  ownerEmail: string;
  followUpDate: string;
  replyReceived: 'Yes' | 'No';
  replyDate: string;
  replySummary: string;
  meetingDate: string;
  nextAction: string;
}

interface OutreachEditModalProps {
  record: OutreachRecord;
  members: TeamMember[];
  onClose: () => void;
  onSave: (updates: UpdateOutreachInput) => Promise<void>;
}

export function OutreachEditModal({
  record,
  members,
  onClose,
  onSave,
}: OutreachEditModalProps) {
  const [ownerUsername, setOwnerUsername] = useState(record.ownerEmail);
  const [followUpDate, setFollowUpDate] = useState(record.followUpDate);
  const [replyReceived, setReplyReceived] = useState<'Yes' | 'No'>(record.replyReceived);
  const [replyDate, setReplyDate] = useState(record.replyDate || todayIsoDate());
  const [replySummary, setReplySummary] = useState(record.replySummary);
  const [meetingDate, setMeetingDate] = useState(record.meetingDate);
  const [nextAction, setNextAction] = useState(record.nextAction);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const ownerMember = members.find((m) => m.username === ownerUsername);

    setSaving(true);
    try {
      await onSave({
        owner: ownerMember?.displayName || record.owner,
        ownerEmail: ownerMember?.username || record.ownerEmail,
        followUpDate,
        replyReceived,
        replyDate: replyReceived === 'Yes' ? replyDate : '',
        replySummary,
        meetingDate,
        nextAction,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update outreach record.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="outreach-edit-title"
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl my-8">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 id="outreach-edit-title" className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Update Outreach
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {record.schoolName} · Sent {record.dateSent} to {record.sentTo}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div role="alert" className="rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/50 px-4 py-3 text-sm text-red-800 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Owner</span>
              <select
                value={ownerUsername}
                onChange={(e) => setOwnerUsername(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {members
                  .filter((m) => m.active)
                  .map((m) => (
                    <option key={m.id} value={m.username}>
                      {m.displayName}
                    </option>
                  ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Follow-Up Date</span>
              <input
                type="date"
                required
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono-tabular"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Reply Received</span>
              <select
                value={replyReceived}
                onChange={(e) => setReplyReceived(e.target.value as 'Yes' | 'No')}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="No">No</option>
                <option value="Yes">Yes</option>
              </select>
            </label>

            {replyReceived === 'Yes' && (
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Reply Date</span>
                <input
                  type="date"
                  required
                  value={replyDate}
                  onChange={(e) => setReplyDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono-tabular"
                />
              </label>
            )}

            <label className="block space-y-1 sm:col-span-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Meeting Date (optional)</span>
              <input
                type="date"
                value={meetingDate}
                onChange={(e) => setMeetingDate(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono-tabular"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Reply Summary</span>
            <textarea
              rows={3}
              value={replySummary}
              onChange={(e) => setReplySummary(e.target.value)}
              placeholder="Summary of reply..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Next Action</span>
            <input
              type="text"
              value={nextAction}
              onChange={(e) => setNextAction(e.target.value)}
              placeholder="e.g. Schedule intro call"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </label>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold text-white bg-[#6A428C] hover:bg-[#583576] disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Update'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
