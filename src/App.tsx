import { useCallback, useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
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
  markSchoolCheckedApi,
  removeMemberApi,
  seedStarterSchoolsApi,
  setAuthToken,
  updateMemberApi,
  updateOutreachApi,
  updateSchoolApi,
} from './services/apiClient';
import type {
  AppRoute,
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
import { AppHeader } from './components/AppHeader';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ImportModal } from './components/ImportModal';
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
  const [dataLoading, setDataLoading] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const [showSchoolModal, setShowSchoolModal] = useState(false);
  const [editingSchool, setEditingSchool] = useState<School | null>(null);
  const [emailModalSchool, setEmailModalSchool] = useState<School | null>(null);
  const [editingOutreach, setEditingOutreach] = useState<OutreachRecord | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);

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

  const loadAuthStatus = useCallback(async () => {
    try {
      const status = await fetchAuthStatus();
      setNeedsInitialSetup(status.needsInitialSetup);
      setDefaultUsername(status.defaultUsername || DEFAULT_ADMIN_USERNAME);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to reach server.');
    } finally {
      setAuthReady(true);
    }
  }, []);

  useEffect(() => {
    loadAuthStatus();
  }, [loadAuthStatus]);

  const refreshData = useCallback(async () => {
    setDataLoading(true);
    setDataError(null);
    try {
      const snapshot = await fetchTrackerData();
      setMembers(snapshot.members);
      setSchools(snapshot.schools);
      setOutreach(snapshot.outreach);
      setNotes(snapshot.notes);
      setAuditLogs(snapshot.auditLogs);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Failed to load workspace data.');
    } finally {
      setDataLoading(false);
    }
  }, []);

  const handleSubmitCredentials = async (username: string, password: string) => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = needsInitialSetup
        ? await claimInitialAdmin({ username, password, displayName: username })
        : await loginWithPassword({ username, password });
      setMember(res.member);
      setNeedsInitialSetup(false);
      await refreshData();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    setAuthToken(null);
    setMember(null);
    setRoute('today');
    setSelectedSchoolId(null);
    await loadAuthStatus();
  };

  const openSchool = (schoolId: string) => {
    setSelectedSchoolId(schoolId);
    setRoute('school_detail');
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
      await refreshData();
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
          if (next !== 'school_detail') setSelectedSchoolId(null);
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

        {route === 'today' && (
          <TodayView
            schools={schools}
            outreach={outreach}
            loading={dataLoading}
            onOpenSchool={openSchool}
            onEditOutreach={(rec) => setEditingOutreach(rec)}
            onMarkChecked={async (school) => {
              await markSchoolCheckedApi(school.id);
              await refreshData();
            }}
            onSeedStarter={handleSeedStarter}
            seeding={seeding}
          />
        )}

        {route === 'schools' && (
          <SchoolsView
            schools={schools}
            members={members}
            loading={dataLoading}
            onOpenSchool={openSchool}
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
              outreach={outreach}
              notes={selectedSchoolNotes}
              auditLogs={selectedSchoolAuditLogs}
              currentMember={member}
              onBack={() => setRoute('schools')}
              onEditSchool={() => {
                setEditingSchool(selectedSchool);
                setShowSchoolModal(true);
              }}
              onDeleteSchool={async () => {
                await deleteSchoolApi(selectedSchool.id);
                setSelectedSchoolId(null);
                setRoute('schools');
                await refreshData();
              }}
              onMarkChecked={async () => {
                await markSchoolCheckedApi(selectedSchool.id);
                await refreshData();
              }}
              onOpenEmailModal={() => setEmailModalSchool(selectedSchool)}
              onEditOutreach={(rec) => setEditingOutreach(rec)}
              onDeleteOutreach={async (rec) => {
                await deleteOutreachApi(rec.id);
                await refreshData();
              }}
              onAddNote={async (content) => {
                await addNoteApi(selectedSchool.id, content);
                await refreshData();
              }}
              onDeleteNote={async (note) => {
                await deleteNoteApi(note.id);
                await refreshData();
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
            onEditOutreach={(rec) => setEditingOutreach(rec)}
            onDeleteOutreach={async (rec) => {
              await deleteOutreachApi(rec.id);
              await refreshData();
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
            auditLogs={auditLogs}
            currentMember={member}
            onAddMember={async (input) => {
              await addMemberApi(input);
              await refreshData();
            }}
            onUpdateMember={async (target, updates) => {
              await updateMemberApi(target.id, updates);
              await refreshData();
            }}
            onRemoveMember={async (id) => {
              await removeMemberApi(id);
              await refreshData();
            }}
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
              await updateSchoolApi(editingSchool.id, input);
              await refreshData();
            } else {
              const { school: created } = await createSchoolApi(input);
              await refreshData();
              openSchool(created.id);
            }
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
            await refreshData();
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
            await refreshData();
          }}
        />
      )}

      {showImportModal && (
        <ImportModal
          existingSchools={schools}
          onClose={() => setShowImportModal(false)}
          onImport={async (list, fileName) => {
            await importSchoolsApi(list, fileName);
            await refreshData();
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
