import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, MailCheck, RefreshCw, X } from 'lucide-react';
import {
  addMemberApi,
  addNoteApi,
  claimInitialAdmin,
  createOutreachApi,
  createSchoolApi,
  deleteNoteApi,
  deleteOutreachApi,
  deleteSchoolApi,
  fetchAuthStatus,
  fetchTrackerData,
  importSchoolsApi,
  loginWithPassword,
  logoutApi,
  markSchoolCheckedApi,
  patchSchoolApi,
  removeMemberApi,
  resendAssignmentEmailApi,
  seedStarterSchoolsApi,
  sendTestEmailApi,
  updateMemberApi,
  updateOutreachApi,
  updateSchoolApi,
} from './services/apiClient';
import type {
  AppRoute,
  AssignmentEmailLog,
  AuditLog,
  OutreachRecord,
  School,
  SchoolInput,
  SchoolNote,
  TeamMember,
} from './types/domain';
import { DEFAULT_ADMIN_USERNAME } from './types/domain';
import {
  buildOutreachWorkbookBuffer,
  buildSchoolsWorkbookBuffer,
  outreachToCsv,
  schoolsToCsv,
} from './utils/importExport';
import { AddTaskModal } from './components/AddTaskModal';
import { AppHeader } from './components/AppHeader';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ImportModal } from './components/ImportModal';
import { LogSentEmailModal } from './components/LogSentEmailModal';
import { OutreachEditModal } from './components/OutreachEditModal';
import { OutreachEmailModal } from './components/OutreachEmailModal';
import { OutreachLogView } from './components/OutreachLogView';
import { ReportsView } from './components/ReportsView';
import { SchoolDetailView } from './components/SchoolDetailView';
import { SchoolFormModal } from './components/SchoolFormModal';
import { SchoolsView } from './components/SchoolsView';
import { SignInScreen } from './components/SignInScreen';
import { TeamView } from './components/TeamView';
import { TodayView } from './components/TodayView';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function TrackerShell() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('aero_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [authReady, setAuthReady] = useState(false);
  const [needsInitialSetup, setNeedsInitialSetup] = useState(false);
  const [defaultUsername, setDefaultUsername] = useState(DEFAULT_ADMIN_USERNAME);
  const [member, setMember] = useState<TeamMember | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [dataError, setDataError] = useState<string | null>(null);

  const [route, setRoute] = useState<AppRoute>('today');
  const [selectedSchoolId, setSelectedSchoolId] = useState<string | null>(null);

  const [members, setMembers] = useState<TeamMember[]>([]);
  const [schools, setSchools] = useState<School[]>([]);
  const [outreach, setOutreach] = useState<OutreachRecord[]>([]);
  const [notes, setNotes] = useState<SchoolNote[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [assignmentEmailLogs, setAssignmentEmailLogs] = useState<AssignmentEmailLog[]>([]);
  const [emailBanner, setEmailBanner] = useState<AssignmentEmailLog | null>(null);
  const [resendingBanner, setResendingBanner] = useState(false);
  const [dataLoading, setDataLoading] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const pendingDeepLinkSchoolId = useRef<string | null>(
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('school')
      : null
  );

  const [showSchoolModal, setShowSchoolModal] = useState(false);
  const [editingSchool, setEditingSchool] = useState<School | null>(null);
  const [emailModalSchool, setEmailModalSchool] = useState<School | null>(null);
  const [logSentTarget, setLogSentTarget] = useState<{ open: boolean; school: School | null }>({
    open: false,
    school: null,
  });
  const [showAddTaskModal, setShowAddTaskModal] = useState(false);
  const [editingOutreach, setEditingOutreach] = useState<OutreachRecord | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [checkedUndoSnapshots, setCheckedUndoSnapshots] = useState<
    Record<string, { lastCheckedDate: string; checkedBy: string; checkedByEmail: string }>
  >({});

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('aero_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const applySnapshot = useCallback(
    (snapshot: {
      members: TeamMember[];
      schools: School[];
      outreach: OutreachRecord[];
      notes: SchoolNote[];
      auditLogs: AuditLog[];
      assignmentEmailLogs?: AssignmentEmailLog[];
    }) => {
      setMembers(snapshot.members);
      setSchools(snapshot.schools);
      setOutreach(snapshot.outreach);
      setNotes(snapshot.notes);
      setAuditLogs(snapshot.auditLogs);
      if (Array.isArray(snapshot.assignmentEmailLogs)) {
        setAssignmentEmailLogs(snapshot.assignmentEmailLogs);
      }
      if (pendingDeepLinkSchoolId.current) {
        const targetId = pendingDeepLinkSchoolId.current;
        if (snapshot.schools.some((s) => s.id === targetId)) {
          setSelectedSchoolId(targetId);
          setRoute('school_detail');
          pendingDeepLinkSchoolId.current = null;
        }
      }
    },
    []
  );

  const refreshData = useCallback(
    async (silent = false) => {
      if (!silent) {
        setDataLoading(true);
      }
      setDataError(null);
      try {
        const snapshot = await fetchTrackerData();
        applySnapshot(snapshot);
      } catch (err) {
        if (!silent) {
          setDataError(err instanceof Error ? err.message : 'Failed to load workspace data.');
        }
      } finally {
        if (!silent) {
          setDataLoading(false);
        }
      }
    },
    [applySnapshot]
  );

  const loadAuthStatus = useCallback(async () => {
    try {
      const status = await fetchAuthStatus();
      setNeedsInitialSetup(status.needsInitialSetup);
      setDefaultUsername(status.defaultUsername || DEFAULT_ADMIN_USERNAME);
      if (status.member) {
        setMember(status.member);
        await refreshData(false);
      } else {
        setMember(null);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to reach server.');
    }
  }, [refreshData]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await loadAuthStatus();
      } finally {
        if (!cancelled) {
          setAuthReady(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadAuthStatus]);

  const handleSubmitCredentials = async (username: string, password: string) => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = needsInitialSetup
        ? await claimInitialAdmin({ username, password, displayName: username })
        : await loginWithPassword({ username, password });
      setMember(res.member);
      setNeedsInitialSetup(false);
      await refreshData(false);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await logoutApi();
    setMember(null);
    setRoute('today');
    setSelectedSchoolId(null);
    await loadAuthStatus();
  };

  const syncUrlForSchool = (schoolId: string | null) => {
    try {
      const url = new URL(window.location.href);
      if (schoolId) {
        url.searchParams.set('school', schoolId);
      } else {
        url.searchParams.delete('school');
      }
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    } catch {
      // ignore history errors
    }
  };

  const openSchool = (schoolId: string) => {
    setSelectedSchoolId(schoolId);
    setRoute('school_detail');
    syncUrlForSchool(schoolId);
  };

  const handleEmailNotification = (notification?: AssignmentEmailLog) => {
    if (!notification) return;
    setEmailBanner(notification);
    setAssignmentEmailLogs((prev) => [notification, ...prev.filter((item) => item.id !== notification.id)]);
  };

  const handlePatchSchool = async (
    schoolId: string,
    updates: Partial<SchoolInput>
  ): Promise<School> => {
    const { school: updated, emailNotification } = await patchSchoolApi(schoolId, updates);
    setSchools((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    handleEmailNotification(emailNotification);
    void refreshData(true);
    return updated;
  };

  const handleResendAssignmentEmail = async (schoolId: string): Promise<AssignmentEmailLog> => {
    setResendingBanner(true);
    try {
      const { emailNotification } = await resendAssignmentEmailApi(schoolId);
      handleEmailNotification(emailNotification);
      void refreshData(true);
      return emailNotification;
    } finally {
      setResendingBanner(false);
    }
  };

  const handleSendTestEmail = async (): Promise<AssignmentEmailLog> => {
    const { emailNotification } = await sendTestEmailApi();
    setAssignmentEmailLogs((prev) => [
      emailNotification,
      ...prev.filter((item) => item.id !== emailNotification.id),
    ]);
    void refreshData(true);
    return emailNotification;
  };

  const handleMarkChecked = async (school: School): Promise<School> => {
    const prevSnapshot = {
      lastCheckedDate: school.lastCheckedDate,
      checkedBy: school.checkedBy,
      checkedByEmail: school.checkedByEmail,
    };
    const { school: updated } = await markSchoolCheckedApi(school.id);
    setCheckedUndoSnapshots((prev) => ({
      ...prev,
      [school.id]: prevSnapshot,
    }));
    setSchools((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    void refreshData(true);
    return updated;
  };

  const handleUndoCheck = async (school: School): Promise<School> => {
    const snapshot = checkedUndoSnapshots[school.id] ?? {
      lastCheckedDate: '',
      checkedBy: '',
      checkedByEmail: '',
    };
    const { school: updated } = await patchSchoolApi(school.id, snapshot);
    setCheckedUndoSnapshots((prev) => {
      const next = { ...prev };
      delete next[school.id];
      return next;
    });
    setSchools((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    void refreshData(true);
    return updated;
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3">
          <img
            src="/assets/aistudio/image_316af0df.png"
            alt="Aero Launch"
            className="w-14 h-14 rounded-full animate-pulse"
          />
          <span className="text-sm text-slate-600 dark:text-slate-300">Loading workspace...</span>
        </div>
      </div>
    );
  }

  if (!member) {
    return (
      <SignInScreen
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        defaultUsername={defaultUsername}
        needsInitialSetup={needsInitialSetup}
        onSubmitCredentials={handleSubmitCredentials}
        loading={authLoading}
        error={authError}
      />
    );
  }

  const selectedSchool = selectedSchoolId
    ? schools.find((s) => s.id === selectedSchoolId) ?? null
    : null;

  const selectedSchoolNotes = selectedSchoolId
    ? notes.filter((n) => n.schoolId === selectedSchoolId)
    : [];

  const selectedSchoolAuditLogs = selectedSchoolId
    ? auditLogs.filter((l) => l.schoolId === selectedSchoolId)
    : [];

  const handleSeedStarter = async () => {
    setSeeding(true);
    setDataError(null);
    try {
      await seedStarterSchoolsApi();
      await refreshData(false);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Failed to load starter schools.');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <AppHeader
        activeRoute={route}
        onNavigate={(next) => {
          setRoute(next);
          if (next !== 'school_detail') {
            setSelectedSchoolId(null);
            syncUrlForSchool(null);
          }
        }}
        member={member}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onSignOut={handleSignOut}
        onAddSchool={() => {
          setEditingSchool(null);
          setShowSchoolModal(true);
        }}
      />

      <main className="flex-1 w-full max-w-[1380px] mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {dataError && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/50 p-4 flex items-start gap-3 text-sm text-red-800 dark:text-red-200"
          >
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="break-words">{dataError}</div>
          </div>
        )}

        {emailBanner && (
          <div
            role={emailBanner.status === 'failed' ? 'alert' : 'status'}
            className={`mb-6 rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3 text-sm ${
              emailBanner.status === 'sent'
                ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
                : 'border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/50 text-red-900 dark:text-red-200'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {emailBanner.status === 'sent' ? (
                <MailCheck className="w-5 h-5 shrink-0 mt-0.5 text-emerald-700 dark:text-emerald-400" />
              ) : (
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-700 dark:text-red-400" />
              )}
              <div>
                <div className="font-semibold">
                  {emailBanner.status === 'sent'
                    ? `Email sent to ${emailBanner.recipientName}`
                    : `Assignment saved, but email to ${emailBanner.recipientName} failed`}
                </div>
                <div className="text-xs opacity-90 mt-0.5">
                  {emailBanner.status === 'sent'
                    ? `${emailBanner.schoolName} · Sent to ${emailBanner.recipientEmail}`
                    : `${emailBanner.schoolName} · ${emailBanner.error || 'Unknown delivery error'}`}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {emailBanner.status === 'failed' && emailBanner.schoolId && (
                <button
                  type="button"
                  disabled={resendingBanner}
                  onClick={() => void handleResendAssignmentEmail(emailBanner.schoolId)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-white dark:bg-slate-900 border border-red-300 dark:border-red-700 hover:bg-red-100/60 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {resendingBanner ? 'Resending...' : 'Resend'}
                </button>
              )}
              <button
                type="button"
                aria-label="Dismiss email notification"
                onClick={() => setEmailBanner(null)}
                className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {route === 'today' && (
          <TodayView
            schools={schools}
            outreach={outreach}
            members={members}
            currentMember={member}
            loading={dataLoading}
            justCheckedIds={Object.fromEntries(
              Object.keys(checkedUndoSnapshots).map((id) => [id, true])
            )}
            onOpenSchool={openSchool}
            onEditOutreach={(rec) => setEditingOutreach(rec)}
            onPatchSchool={handlePatchSchool}
            onMarkChecked={handleMarkChecked}
            onUndoCheck={handleUndoCheck}
            onOpenAddTask={() => setShowAddTaskModal(true)}
            onSeedStarter={handleSeedStarter}
            seeding={seeding}
          />
        )}

        {route === 'schools' && (
          <SchoolsView
            schools={schools}
            members={members}
            loading={dataLoading}
            justCheckedIds={Object.fromEntries(
              Object.keys(checkedUndoSnapshots).map((id) => [id, true])
            )}
            onOpenSchool={openSchool}
            onPatchSchool={handlePatchSchool}
            onMarkChecked={handleMarkChecked}
            onUndoCheck={handleUndoCheck}
            onOpenImport={() => setShowImportModal(true)}
            onExportCsv={(list) => {
              const csv = schoolsToCsv(list);
              triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), 'aero-launch-schools.csv');
            }}
            onExportExcel={(list) => {
              const buf = buildSchoolsWorkbookBuffer(list);
              triggerDownload(
                new Blob([buf], {
                  type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                }),
                'aero-launch-schools.xlsx'
              );
            }}
            onSeedStarter={handleSeedStarter}
            seeding={seeding}
          />
        )}

        {route === 'school_detail' && (
          selectedSchool ? (
            <SchoolDetailView
              school={selectedSchool}
              members={members}
              outreach={outreach}
              notes={selectedSchoolNotes}
              auditLogs={selectedSchoolAuditLogs}
              currentMember={member}
              canUndoCheck={Boolean(checkedUndoSnapshots[selectedSchool.id])}
              latestAssignmentEmail={
                assignmentEmailLogs.find(
                  (log) => log.type === 'assignment' && log.schoolId === selectedSchool.id
                ) ?? null
              }
              onResendAssignmentEmail={() => handleResendAssignmentEmail(selectedSchool.id)}
              onBack={() => {
                setRoute('schools');
                setSelectedSchoolId(null);
                syncUrlForSchool(null);
              }}
              onEditSchool={() => {
                setEditingSchool(selectedSchool);
                setShowSchoolModal(true);
              }}
              onDeleteSchool={async () => {
                await deleteSchoolApi(selectedSchool.id);
                setSelectedSchoolId(null);
                setRoute('schools');
                syncUrlForSchool(null);
                await refreshData(true);
              }}
              onPatchSchool={(updates) => handlePatchSchool(selectedSchool.id, updates)}
              onMarkChecked={() => handleMarkChecked(selectedSchool)}
              onUndoCheck={() => handleUndoCheck(selectedSchool)}
              onOpenEmailModal={() => setEmailModalSchool(selectedSchool)}
              onOpenLogSentEmail={() => setLogSentTarget({ open: true, school: selectedSchool })}
              onEditOutreach={(rec) => setEditingOutreach(rec)}
              onDeleteOutreach={async (rec) => {
                await deleteOutreachApi(rec.id);
                await refreshData(true);
              }}
              onAddNote={async (content) => {
                await addNoteApi(selectedSchool.id, content);
                await refreshData(true);
              }}
              onDeleteNote={async (note) => {
                await deleteNoteApi(note.id);
                await refreshData(true);
              }}
            />
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center space-y-3">
              <p className="text-base font-semibold">School not found</p>
              <button
                type="button"
                onClick={() => setRoute('schools')}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#6A428C] rounded-lg cursor-pointer"
              >
                Return to Schools
              </button>
            </div>
          )
        )}

        {route === 'outreach' && (
          <OutreachLogView
            outreach={outreach}
            currentMember={member}
            loading={dataLoading}
            onOpenSchool={openSchool}
            onOpenLogSentEmail={() => setLogSentTarget({ open: true, school: null })}
            onEditOutreach={(rec) => setEditingOutreach(rec)}
            onDeleteOutreach={async (rec) => {
              await deleteOutreachApi(rec.id);
              await refreshData(true);
            }}
            onExportCsv={(list) => {
              const csv = outreachToCsv(list);
              triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), 'aero-launch-outreach.csv');
            }}
            onExportExcel={(list) => {
              const buf = buildOutreachWorkbookBuffer(list);
              triggerDownload(
                new Blob([buf], {
                  type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                }),
                'aero-launch-outreach.xlsx'
              );
            }}
          />
        )}

        {route === 'reports' && (
          <ReportsView outreach={outreach} schools={schools} loading={dataLoading} />
        )}

        {route === 'team' && (
          <TeamView
            members={members}
            schools={schools}
            auditLogs={auditLogs}
            assignmentEmailLogs={assignmentEmailLogs}
            currentMember={member}
            onAddMember={async (input) => {
              await addMemberApi(input);
              await refreshData(true);
            }}
            onUpdateMember={async (target, updates) => {
              const { member: updatedMember } = await updateMemberApi(target.id, updates);
              if (updatedMember.id === member.id) {
                setMember(updatedMember);
              }
              await refreshData(true);
            }}
            onRemoveMember={async (id) => {
              await removeMemberApi(id);
              await refreshData(true);
            }}
            onSendTestEmail={handleSendTestEmail}
            onResendAssignmentEmail={handleResendAssignmentEmail}
            onOpenSchool={openSchool}
          />
        )}
      </main>

      {showSchoolModal && (
        <SchoolFormModal
          initialSchool={editingSchool}
          members={members}
          onClose={() => {
            setShowSchoolModal(false);
            setEditingSchool(null);
          }}
          onSave={async (input: SchoolInput) => {
            if (editingSchool) {
              const { emailNotification } = await updateSchoolApi(editingSchool.id, input);
              handleEmailNotification(emailNotification);
              await refreshData(true);
            } else {
              const { school: created, emailNotification } = await createSchoolApi(input);
              handleEmailNotification(emailNotification);
              await refreshData(true);
              openSchool(created.id);
            }
          }}
        />
      )}

      {showAddTaskModal && schools.length > 0 && (
        <AddTaskModal
          schools={schools}
          members={members}
          currentMember={member}
          onClose={() => setShowAddTaskModal(false)}
          onSave={async (schoolId, updates) => {
            await handlePatchSchool(schoolId, updates);
          }}
        />
      )}

      {emailModalSchool && (
        <OutreachEmailModal
          school={emailModalSchool}
          outreachList={outreach}
          members={members}
          currentMember={member}
          onClose={() => setEmailModalSchool(null)}
          onConfirmSent={async (input) => {
            await createOutreachApi(input);
            await refreshData(true);
          }}
        />
      )}

      {logSentTarget.open && schools.length > 0 && (
        <LogSentEmailModal
          schools={schools}
          initialSchool={logSentTarget.school}
          outreachList={outreach}
          members={members}
          currentMember={member}
          onOpenSchool={(schoolId) => {
            setLogSentTarget({ open: false, school: null });
            openSchool(schoolId);
          }}
          onClose={() => setLogSentTarget({ open: false, school: null })}
          onSave={async (input) => {
            await createOutreachApi(input);
            await refreshData(true);
          }}
        />
      )}

      {editingOutreach && (
        <OutreachEditModal
          record={editingOutreach}
          members={members}
          onClose={() => setEditingOutreach(null)}
          onSave={async (updates) => {
            await updateOutreachApi(editingOutreach.id, updates);
            await refreshData(true);
          }}
        />
      )}

      {showImportModal && (
        <ImportModal
          existingSchools={schools}
          onClose={() => setShowImportModal(false)}
          onImport={async (list, fileName) => {
            await importSchoolsApi(list, fileName);
            await refreshData(true);
          }}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <TrackerShell />
    </ErrorBoundary>
  );
}
