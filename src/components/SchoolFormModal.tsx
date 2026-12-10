import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  PART_147_CATEGORIES,
  type CivilianCheck,
  type Part147Category,
  type Priority,
  type School,
  type SchoolInput,
  type TeamMember,
  type TriState,
  type VerificationStatus,
} from '../types/domain';
import { sanitizeHttpUrl } from '../utils/outreachRules';

interface SchoolFormModalProps {
  initialSchool?: School | null;
  members: TeamMember[];
  onClose: () => void;
  onSave: (data: SchoolInput) => Promise<void>;
}

const PRIORITIES: Priority[] = ['HIGH', 'MEDIUM', 'LOW', 'HOLD', 'EXISTING PARTNER'];
const CIVILIAN_CHECKS: CivilianCheck[] = ['Pending', 'Cleared', 'Excluded'];
const VERIFICATIONS: VerificationStatus[] = ['Unconfirmed', 'Needs Review', 'Verified'];
const TRISTATES: TriState[] = ['Unconfirmed', 'Yes', 'No'];

export function SchoolFormModal({
  initialSchool,
  members,
  onClose,
  onSave,
}: SchoolFormModalProps) {
  const [name, setName] = useState(initialSchool?.name ?? '');
  const [country, setCountry] = useState(initialSchool?.country ?? '');
  const [websiteLink, setWebsiteLink] = useState(initialSchool?.websiteLink ?? '');
  const [coursePageLink, setCoursePageLink] = useState(initialSchool?.coursePageLink ?? '');
  const [part147ApprovalNumber, setPart147ApprovalNumber] = useState(
    initialSchool?.part147ApprovalNumber ?? 'Unconfirmed'
  );
  const [categories, setCategories] = useState<Part147Category[]>(
    initialSchool?.categories?.length ? initialSchool.categories : ['Unconfirmed']
  );
  const [categoriesNote, setCategoriesNote] = useState(initialSchool?.categoriesNote ?? '');
  const [basicTrainingOffered, setBasicTrainingOffered] = useState<TriState>(
    initialSchool?.basicTrainingOffered ?? 'Unconfirmed'
  );
  const [duration, setDuration] = useState(initialSchool?.duration ?? 'Unconfirmed');
  const [language, setLanguage] = useState(initialSchool?.language ?? 'Unconfirmed');
  const [fees, setFees] = useState(initialSchool?.fees ?? 'Unconfirmed');
  const [internationalStudents, setInternationalStudents] = useState<TriState>(
    initialSchool?.internationalStudents ?? 'Unconfirmed'
  );
  const [admissionsEmail, setAdmissionsEmail] = useState(initialSchool?.admissionsEmail ?? '');
  const [partnershipContact, setPartnershipContact] = useState(
    initialSchool?.partnershipContact ?? ''
  );
  const [phone, setPhone] = useState(initialSchool?.phone ?? '');
  const [priority, setPriority] = useState<Priority>(initialSchool?.priority ?? 'MEDIUM');
  const [civilianCheck, setCivilianCheck] = useState<CivilianCheck>(
    initialSchool?.civilianCheck ?? 'Pending'
  );
  const [civilianCheckNote, setCivilianCheckNote] = useState(
    initialSchool?.civilianCheckNote ?? ''
  );
  const [verificationStatus, setVerificationStatus] = useState<VerificationStatus>(
    initialSchool?.verificationStatus ?? 'Unconfirmed'
  );
  const [sourceLink, setSourceLink] = useState(initialSchool?.sourceLink ?? '');
  const [ownerEmail, setOwnerEmail] = useState(initialSchool?.ownerEmail ?? '');
  const [dueDate, setDueDate] = useState(initialSchool?.dueDate ?? '');
  const [nextAction, setNextAction] = useState(initialSchool?.nextAction ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleCategory = (cat: Part147Category) => {
    if (cat === 'Unconfirmed') {
      setCategories(['Unconfirmed']);
      return;
    }
    const withoutUnconfirmed = categories.filter((c) => c !== 'Unconfirmed');
    if (withoutUnconfirmed.includes(cat)) {
      const next = withoutUnconfirmed.filter((c) => c !== cat);
      setCategories(next.length > 0 ? next : ['Unconfirmed']);
    } else if (withoutUnconfirmed.length < 12) {
      setCategories([...withoutUnconfirmed, cat]);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('School name is required.');
      return;
    }
    if (!country.trim()) {
      setError('Country is required.');
      return;
    }
    for (const [label, url] of [
      ['Website link', websiteLink],
      ['Course page link', coursePageLink],
      ['Source link', sourceLink],
    ] as const) {
      if (url.trim() && !sanitizeHttpUrl(url)) {
        setError(`${label} must start with http:// or https://`);
        return;
      }
    }

    const matchedMember = members.find((m) => m.username === ownerEmail);

    setSubmitting(true);
    try {
      await onSave({
        name: name.trim(),
        country: country.trim(),
        websiteLink: websiteLink.trim(),
        coursePageLink: coursePageLink.trim(),
        part147ApprovalNumber: part147ApprovalNumber.trim() || 'Unconfirmed',
        categories: categories.length > 0 ? categories : ['Unconfirmed'],
        categoriesNote: categoriesNote.trim(),
        basicTrainingOffered,
        duration: duration.trim() || 'Unconfirmed',
        language: language.trim() || 'Unconfirmed',
        fees: fees.trim() || 'Unconfirmed',
        internationalStudents,
        admissionsEmail: admissionsEmail.trim(),
        partnershipContact: partnershipContact.trim(),
        phone: phone.trim(),
        priority,
        civilianCheck,
        civilianCheckNote: civilianCheckNote.trim(),
        verificationStatus,
        sourceLink: sourceLink.trim(),
        lastCheckedDate: initialSchool?.lastCheckedDate ?? '',
        checkedBy: initialSchool?.checkedBy ?? '',
        checkedByEmail: initialSchool?.checkedByEmail ?? '',
        owner: matchedMember ? matchedMember.displayName : '',
        ownerEmail: matchedMember ? matchedMember.username : '',
        dueDate,
        nextAction: nextAction.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save school.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="school-modal-title"
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="w-full max-w-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl my-8 max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 id="school-modal-title" className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {initialSchool ? `Edit ${initialSchool.name}` : 'Add Aviation School'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-6">
          {error && (
            <div role="alert" className="rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/50 px-4 py-3 text-sm text-red-800 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">School Name *</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. SIA TRITECH"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-2 focus:outline-[#6A428C]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Country *</span>
              <input
                type="text"
                required
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="e.g. Latvia"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-2 focus:outline-[#6A428C]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Priority</span>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Civilian Check (Civilian orgs only)
              </span>
              <select
                value={civilianCheck}
                onChange={(e) => setCivilianCheck(e.target.value as CivilianCheck)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {CIVILIAN_CHECKS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Verification Status</span>
              <select
                value={verificationStatus}
                onChange={(e) => setVerificationStatus(e.target.value as VerificationStatus)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {VERIFICATIONS.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Assigned To</span>
              <select
                value={ownerEmail}
                onChange={(e) => setOwnerEmail(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="">Unassigned</option>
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
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Due Date</span>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono-tabular"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Next Action</span>
              <input
                type="text"
                value={nextAction}
                onChange={(e) => setNextAction(e.target.value)}
                placeholder="e.g. Check Part-147 PDF & email admissions"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>

            <label className="block space-y-1 sm:col-span-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Civilian Check Note</span>
              <input
                type="text"
                value={civilianCheckNote}
                onChange={(e) => setCivilianCheckNote(e.target.value)}
                placeholder="e.g. Confirmed EASA Part-147 civil FTO/MTO on official registry"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Part-147 Categories
            </span>
            <div className="flex flex-wrap gap-2">
              {PART_147_CATEGORIES.map((cat) => {
                const selected = categories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleCategory(cat)}
                    aria-pressed={selected}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#6A428C] text-white border-[#6A428C]'
                        : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              value={categoriesNote}
              onChange={(e) => setCategoriesNote(e.target.value)}
              placeholder="Category qualifier note (e.g. reported, confirm full basic course)"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Website Link</span>
              <input
                type="url"
                value={websiteLink}
                onChange={(e) => setWebsiteLink(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Course Page Link</span>
              <input
                type="url"
                value={coursePageLink}
                onChange={(e) => setCoursePageLink(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Source Link</span>
              <input
                type="url"
                value={sourceLink}
                onChange={(e) => setSourceLink(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Part-147 Approval Number
              </span>
              <input
                type="text"
                value={part147ApprovalNumber}
                onChange={(e) => setPart147ApprovalNumber(e.target.value)}
                placeholder="Unconfirmed"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono-tabular"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Basic Training Offered
              </span>
              <select
                value={basicTrainingOffered}
                onChange={(e) => setBasicTrainingOffered(e.target.value as TriState)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {TRISTATES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                International Students
              </span>
              <select
                value={internationalStudents}
                onChange={(e) => setInternationalStudents(e.target.value as TriState)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {TRISTATES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Duration</span>
              <input
                type="text"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="Unconfirmed"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Language</span>
              <input
                type="text"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                placeholder="Unconfirmed"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Fees</span>
              <input
                type="text"
                value={fees}
                onChange={(e) => setFees(e.target.value)}
                placeholder="Unconfirmed"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Admissions Email</span>
              <input
                type="email"
                value={admissionsEmail}
                onChange={(e) => setAdmissionsEmail(e.target.value)}
                placeholder="admissions@school.edu"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Partnership Contact</span>
              <input
                type="text"
                value={partnershipContact}
                onChange={(e) => setPartnershipContact(e.target.value)}
                placeholder="Name or email"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Phone</span>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-sm font-semibold text-white bg-[#6A428C] hover:bg-[#583576] disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {submitting ? 'Saving...' : initialSchool ? 'Save Changes' : 'Create School'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
