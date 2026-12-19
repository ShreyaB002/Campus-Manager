import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LogOut } from 'lucide-react';
import { PortalLoginView } from './components/PortalLoginView';
import { RoleLoginPage } from './components/RoleLoginPage';
import { RegistrationWizard } from './components/RegistrationWizard';
import { StudentDashboard } from './components/StudentDashboard';
import { GateOrganizerPortal } from './components/GateOrganizerPortal';
import { AdminDashboard } from './components/AdminDashboard';
import {
  assignOrCreateGateAccount,
  authenticateDemoUser,
  computeWorkshopsWithStats,
  confirmEntryCheckIn,
  deleteWorkshopById,
  enrollExistingStudent,
  evaluateScanCode,
  loadDemoDatabase,
  loadSessionUserId,
  registerNewParticipant,
  removeGateAssignmentById,
  resetDemoDatabase,
  saveSessionUserId,
  toggleWorkshopActiveStatus,
  upsertWorkshop,
} from './lib/demoStore';
import type { AppView, DemoDatabase, UserProfile, UserRole } from './types';

function roleToView(role: UserRole): AppView {
  if (role === 'admin') return 'admin';
  if (role === 'organizer') return 'organizer';
  return 'student';
}

function viewToHash(view: AppView): string {
  switch (view) {
    case 'login-admin':
      return '#/login/admin';
    case 'login-gate':
      return '#/login/gate';
    case 'login-participant':
      return '#/login/participant';
    case 'register':
      return '#/register';
    case 'admin':
      return '#/admin';
    case 'organizer':
      return '#/gate';
    case 'student':
      return '#/participant';
    default:
      return '#/';
  }
}

function parseHash(hash: string): AppView {
  const clean = hash.replace(/^#/, '').toLowerCase();
  if (clean === '/login/admin') return 'login-admin';
  if (clean === '/login/gate') return 'login-gate';
  if (clean === '/login/participant') return 'login-participant';
  if (clean === '/register') return 'register';
  if (clean === '/admin') return 'admin';
  if (clean === '/gate') return 'organizer';
  if (clean === '/participant') return 'student';
  return 'login';
}

/** Enforces strict role checks so users cannot bypass auth or jump dashboards via URL hash. */
function guardView(requested: AppView, user: UserProfile | null): AppView {
  if (!user) {
    if (requested === 'admin') return 'login-admin';
    if (requested === 'organizer') return 'login-gate';
    if (requested === 'student') return 'login-participant';
    return requested;
  }

  if (requested === 'admin' && user.role !== 'admin') {
    return roleToView(user.role);
  }
  if (requested === 'organizer' && user.role !== 'organizer' && user.role !== 'admin') {
    return roleToView(user.role);
  }
  if (requested === 'student' && user.role !== 'student') {
    return roleToView(user.role);
  }
  if (
    requested === 'login' ||
    requested === 'login-admin' ||
    requested === 'login-gate' ||
    requested === 'login-participant'
  ) {
    return roleToView(user.role);
  }
  return requested;
}

export default function App() {
  const [db, setDb] = useState<DemoDatabase>(() => loadDemoDatabase());
  const [currentUserId, setCurrentUserId] = useState<string | null>(() => loadSessionUserId());
  const [view, setView] = useState<AppView>(() => {
    const initialDb = loadDemoDatabase();
    const uid = loadSessionUserId();
    const user = uid ? initialDb.users.find((u) => u.uid === uid) || null : null;
    const requested = parseHash(window.location.hash);
    return guardView(requested, user);
  });
  const [preselectedWsId, setPreselectedWsId] = useState<string | undefined>();

  const currentUser = useMemo(
    () => (currentUserId ? db.users.find((u) => u.uid === currentUserId) || null : null),
    [db.users, currentUserId]
  );

  const navigate = useCallback(
    (nextView: AppView) => {
      const allowed = guardView(nextView, currentUser);
      setView(allowed);
      const nextHash = viewToHash(allowed);
      if (window.location.hash !== nextHash) {
        window.location.hash = nextHash;
      }
    },
    [currentUser]
  );

  // Sync URL hash back on browser back/forward or manual hash edits with strict role guard
  useEffect(() => {
    const handleHashChange = () => {
      const requested = parseHash(window.location.hash);
      const allowed = guardView(requested, currentUser);
      setView(allowed);
      const corrected = viewToHash(allowed);
      if (window.location.hash !== corrected) {
        window.history.replaceState(null, '', corrected);
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [currentUser]);

  // Keep hash synchronized on initial load if guard redirected
  useEffect(() => {
    const expected = viewToHash(view);
    if (window.location.hash !== expected) {
      window.history.replaceState(null, '', expected);
    }
  }, [view]);

  const workshopsWithStats = useMemo(() => computeWorkshopsWithStats(db), [db]);

  const studentRegistrations = useMemo(
    () => (currentUser ? db.registrations.filter((r) => r.studentUid === currentUser.uid) : []),
    [db.registrations, currentUser]
  );

  const studentCheckIns = useMemo(
    () => (currentUser ? db.checkIns.filter((c) => c.studentUid === currentUser.uid) : []),
    [db.checkIns, currentUser]
  );

  const assignedWorkshops = useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === 'admin') return workshopsWithStats;
    const wsIds = new Set(
      db.gateAssignments
        .filter((a) => a.organizerUid === currentUser.uid)
        .map((a) => a.workshopId)
    );
    return workshopsWithStats.filter((w) => wsIds.has(w.workshopId));
  }, [currentUser, db.gateAssignments, workshopsWithStats]);

  const handleSelectPortal = (role: UserRole) => {
    if (role === 'admin') navigate('login-admin');
    else if (role === 'organizer') navigate('login-gate');
    else navigate('login-participant');
  };

  const handleLogin = (identifier: string, password: string, expectedRole: UserRole) => {
    const user = authenticateDemoUser(db, identifier, password, expectedRole);
    setCurrentUserId(user.uid);
    saveSessionUserId(user.uid);
    const target = roleToView(user.role);
    setView(target);
    window.location.hash = viewToHash(target);
  };

  const handleLogout = () => {
    setCurrentUserId(null);
    saveSessionUserId(null);
    setPreselectedWsId(undefined);
    setView('login');
    window.location.hash = '#/';
  };

  const handleStartRegistration = (workshopId?: string) => {
    setPreselectedWsId(workshopId);
    setView('register');
    window.location.hash = '#/register';
  };

  const handleResetDemoData = () => {
    const restored = resetDemoDatabase();
    setDb(restored);
    if (currentUserId && !restored.users.some((u) => u.uid === currentUserId)) {
      handleLogout();
    }
  };

  return (
    <div className="min-h-screen bg-[#060913] text-slate-100">
      {/* Clean Header */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#060913]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-6">
          <button
            type="button"
            onClick={() => navigate(currentUser ? roleToView(currentUser.role) : 'login')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <img src="/icon.svg" alt="" className="h-7 w-7" />
            <span className="text-base font-bold tracking-tight text-white">Quadrant</span>
          </button>

          <nav className="flex items-center gap-5 text-xs font-medium text-slate-300">
            {currentUser ? (
              <>
                <span className="hidden md:inline text-slate-400">
                  {currentUser.fullName}{' '}
                  <span className="font-mono text-cyan-300">({currentUser.role})</span>
                </span>
                <button
                  type="button"
                  onClick={() => navigate(roleToView(currentUser.role))}
                  className="text-cyan-300 hover:text-cyan-200 transition-colors whitespace-nowrap"
                >
                  {currentUser.role === 'admin'
                    ? 'Admin Dashboard'
                    : currentUser.role === 'organizer'
                      ? 'Gate Scanner'
                      : 'My Pass'}
                </button>
                {currentUser.role === 'admin' && (
                  <button
                    type="button"
                    onClick={() => navigate('organizer')}
                    className={`hover:text-white transition-colors whitespace-nowrap ${
                      view === 'organizer' ? 'text-white' : ''
                    }`}
                  >
                    Scanner View
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={() => navigate('login')}
                className="text-slate-300 hover:text-white transition-colors whitespace-nowrap"
              >
                Login Portals
              </button>
            )}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {currentUser && (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-red-500/50 hover:text-red-200 transition-colors whitespace-nowrap"
              >
                <LogOut className="h-3.5 w-3.5" />
                Logout
              </button>
            )}
          </div>
        </div>
      </header>

      <main>
        {view === 'login' && (
          <PortalLoginView
            workshops={workshopsWithStats}
            onSelectPortal={handleSelectPortal}
            onStartRegistration={handleStartRegistration}
          />
        )}

        {view === 'login-admin' && (
          <RoleLoginPage
            role="admin"
            onLogin={handleLogin}
            onBack={() => navigate('login')}
          />
        )}

        {view === 'login-gate' && (
          <RoleLoginPage
            role="organizer"
            onLogin={handleLogin}
            onBack={() => navigate('login')}
          />
        )}

        {view === 'login-participant' && (
          <RoleLoginPage
            role="student"
            onLogin={handleLogin}
            onBack={() => navigate('login')}
            onStartRegistration={() => handleStartRegistration()}
          />
        )}

        {view === 'register' && (
          <RegistrationWizard
            existingUser={currentUser?.role === 'student' ? currentUser : null}
            workshops={workshopsWithStats}
            alreadyRegisteredIds={studentRegistrations.map((r) => r.workshopId)}
            preselectedWorkshopId={preselectedWsId}
            onSubmitNew={(payload) => {
              const res = registerNewParticipant(db, payload);
              setDb(res.db);
              setCurrentUserId(res.user.uid);
              saveSessionUserId(res.user.uid);
              setView('student');
              window.location.hash = '#/participant';
            }}
            onSubmitExisting={(payload) => {
              const res = enrollExistingStudent(db, payload);
              setDb(res.db);
              setView('student');
              window.location.hash = '#/participant';
            }}
            onCancel={() => {
              const fallback = currentUser ? roleToView(currentUser.role) : 'login-participant';
              navigate(fallback);
            }}
          />
        )}

        {view === 'student' && currentUser && currentUser.role === 'student' && (
          <StudentDashboard
            user={currentUser}
            workshops={workshopsWithStats}
            registrations={studentRegistrations}
            checkIns={studentCheckIns}
            onQuickRegister={(workshopId) => {
              const res = enrollExistingStudent(db, {
                user: currentUser,
                workshopIds: [workshopId],
              });
              setDb(res.db);
            }}
            onOpenRegistrationForm={() => handleStartRegistration()}
          />
        )}

        {view === 'organizer' &&
          currentUser &&
          (currentUser.role === 'organizer' || currentUser.role === 'admin') && (
            <GateOrganizerPortal
              organizer={currentUser}
              assignedWorkshops={assignedWorkshops}
              checkIns={db.checkIns}
              allUsers={db.users}
              onLookupCode={(workshopId, rawCode, autoConfirm) => {
                const { result, updatedDb } = evaluateScanCode(db, {
                  workshopId,
                  rawCode,
                  organizer: currentUser,
                  autoConfirm,
                });
                if (updatedDb) setDb(updatedDb);
                return result;
              }}
              onConfirmCheckIn={(workshopId, studentUid) => {
                const { db: nextDb, result } = confirmEntryCheckIn(db, {
                  workshopId,
                  studentUid,
                  organizer: currentUser,
                });
                setDb(nextDb);
                return result;
              }}
            />
          )}

        {view === 'admin' && currentUser && currentUser.role === 'admin' && (
          <AdminDashboard
            workshops={workshopsWithStats}
            users={db.users}
            registrations={db.registrations}
            checkIns={db.checkIns}
            assignments={db.gateAssignments}
            onSaveWorkshop={(ws, existing) => setDb(upsertWorkshop(db, ws, existing))}
            onToggleWorkshopActive={(id) => setDb(toggleWorkshopActiveStatus(db, id))}
            onDeleteWorkshop={(id) => setDb(deleteWorkshopById(db, id))}
            onAssignGateAccount={(payload) => setDb(assignOrCreateGateAccount(db, payload))}
            onRemoveAssignment={(id) => setDb(removeGateAssignmentById(db, id))}
            onResetDemoData={handleResetDemoData}
          />
        )}
      </main>
    </div>
  );
}
