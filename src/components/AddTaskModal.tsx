import { useState, type FormEvent } from 'react';
import { CalendarPlus, X } from 'lucide-react';
import type { School, TeamMember } from '../types/domain';
import { todayIsoDate } from '../utils/outreachRules';

interface AddTaskModalProps {
  schools: School[];
  members: TeamMember[];
  currentMember: TeamMember;
  onClose: () => void;
  onSave: (
    schoolId: string,
    updates: { owner: string; ownerEmail: string; dueDate: string; nextAction: string }
  ) => Promise<void>;
}

export function AddTaskModal({
  schools,
  members,
  currentMember,
  onClose,
  onSave,
}: AddTaskModalProps) {
  const activeMembers = members.filter((m) => m.active);
  const [schoolId, setSchoolId] = useState(schools[0]?.id ?? '');
  const selectedSchool = schools.find((s) => s.id === schoolId) ?? null;

  const [ownerUsername, setOwnerUsername] = useState(
    selectedSchool?.ownerEmail || currentMember.username
  );
  const [dueDate, setDueDate] = useState(selectedSchool?.dueDate || todayIsoDate());
  const [nextAction, setNextAction] = useState(selectedSchool?.nextAction || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSchoolChange = (nextId: string) => {
    setSchoolId(nextId);
    const nextSchool = schools.find((s) => s.id === nextId);
    if (nextSchool) {
      setOwnerUsername(nextSchool.ownerEmail || currentMember.username);
      setDueDate(nextSchool.dueDate || todayIsoDate());
      setNextAction(nextSchool.nextAction || '');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!schoolId) {
      setError('Please select a school.');
      return;
    }
    if (!dueDate) {
      setError('Please pick a due date.');
      return;
    }
    const assignedMember = members.find((m) => m.username === ownerUsername);
    setSaving(true);
    try {
      await onSave(schoolId, {
        owner: assignedMember ? assignedMember.displayName : '',
        ownerEmail: assignedMember ? assignedMember.username : '',
        dueDate,
        nextAction: nextAction.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save task.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-task-title"
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl my-8">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarPlus className="w-5 h-5 text-[#6A428C] dark:text-[#F9A638]" />
            <h2 id="add-task-title" className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Add Task
            </h2>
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
            <div
              role="alert"
              className="rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/50 px-4 py-3 text-sm text-red-800 dark:text-red-300"
            >
              {error}
            </div>
          )}

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">School *</span>
            <select
              value={schoolId}
              onChange={(e) => handleSchoolChange(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              {schools.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.country})
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Assigned to
              </span>
              <select
                value={ownerUsername}
                onChange={(e) => setOwnerUsername(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="">Unassigned</option>
                {activeMembers.map((m) => (
                  <option key={m.id} value={m.username}>
                    {m.displayName}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Due date *
              </span>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono-tabular"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Next action
            </span>
            <input
              type="text"
              value={nextAction}
              onChange={(e) => setNextAction(e.target.value)}
              placeholder="e.g. Verify Part-147 approval and find admissions contact"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </label>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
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
              {saving ? 'Saving...' : 'Save Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
