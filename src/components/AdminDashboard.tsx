import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Download,
  Edit3,
  Plus,
  Power,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { WORKSHOP_IMAGE_PRESETS } from '../data/demoSeed';
import type {
  CheckIn,
  GateAssignment,
  Registration,
  UserProfile,
  Workshop,
  WorkshopWithStats,
} from '../types';

interface Props {
  workshops: WorkshopWithStats[];
  users: UserProfile[];
  registrations: Registration[];
  checkIns: CheckIn[];
  assignments: GateAssignment[];
  onSaveWorkshop: (ws: Partial<Workshop>, existing?: Workshop) => void;
  onToggleWorkshopActive: (workshopId: string) => void;
  onDeleteWorkshop: (workshopId: string) => void;
  onAssignGateAccount: (payload: {
    existingOrganizerUid?: string;
    fullName?: string;
    email?: string;
    password?: string;
    workshopId: string;
  }) => void;
  onRemoveAssignment: (assignmentId: string) => void;
  onResetDemoData: () => void;
}

type Tab = 'workshops' | 'participants' | 'gates' | 'reports';

export const AdminDashboard: React.FC<Props> = ({
  workshops,
  users,
  registrations,
  checkIns,
  assignments,
  onSaveWorkshop,
  onToggleWorkshopActive,
  onDeleteWorkshop,
  onAssignGateAccount,
  onRemoveAssignment,
  onResetDemoData,
}) => {
  const [tab, setTab] = useState<Tab>('workshops');
  const [wsFilter, setWsFilter] = useState('all');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  // Workshop modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingWs, setEditingWs] = useState<Workshop | undefined>();
  const [draft, setDraft] = useState<Partial<Workshop>>({});
  const [topicsText, setTopicsText] = useState('');
  const [outcomesText, setOutcomesText] = useState('');

  // Gate organizer form
  const [orgMode, setOrgMode] = useState<'existing' | 'new'>('existing');
  const [selectedOrgUid, setSelectedOrgUid] = useState('');
  const [orgName, setOrgName] = useState('');
  const [orgEmail, setOrgEmail] = useState('');
  const [orgPassword, setOrgPassword] = useState('');
  const [orgWsId, setOrgWsId] = useState('');

  const userByUid = useMemo(() => new Map(users.map((u) => [u.uid, u])), [users]);
  const wsById = useMemo(
    () => new Map(workshops.map((w) => [w.workshopId, w])),
    [workshops]
  );

  const participants = useMemo(
    () =>
      users
        .filter((u) => u.role === 'student')
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [users]
  );

  const organizers = useMemo(
    () => users.filter((u) => u.role === 'organizer'),
    [users]
  );

  const totalSeatsLeft = useMemo(
    () => workshops.reduce((sum, w) => sum + w.availableSeats, 0),
    [workshops]
  );

  const chartData = useMemo(
    () =>
      workshops.map((w) => ({
        name: w.code,
        Registered: w.registeredCount,
        CheckedIn: w.checkedInCount,
      })),
    [workshops]
  );

  const filteredCheckIns = useMemo(
    () =>
      checkIns
        .filter((c) => wsFilter === 'all' || c.workshopId === wsFilter)
        .sort((a, b) => new Date(b.checkedInAt).getTime() - new Date(a.checkedInAt).getTime()),
    [checkIns, wsFilter]
  );

  const openNewWorkshop = () => {
    const idx = workshops.length;
    setEditingWs(undefined);
    setDraft({
      code: `WS-0${idx + 1}`,
      title: '',
      description: '',
      instructor: '',
      instructorOrg: '',
      prerequisites: 'None required',
      eligibility: 'Open to all students',
      date: '2026-12-24',
      startTime: '10:00',
      endTime: '13:00',
      duration: '3 hours',
      capacity: 100,
      venue: '',
      building: '',
      floor: '',
      room: '',
      imageURL: WORKSHOP_IMAGE_PRESETS[idx % WORKSHOP_IMAGE_PRESETS.length].url,
      isActive: true,
    });
    setTopicsText('');
    setOutcomesText('');
    setModalOpen(true);
  };

  const openEditWorkshop = (ws: Workshop) => {
    setEditingWs(ws);
    setDraft(ws);
    setTopicsText(ws.topics.join('\n'));
    setOutcomesText(ws.learningOutcomes.join('\n'));
    setModalOpen(true);
  };

  const handleSaveWorkshop = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      onSaveWorkshop(
        {
          ...draft,
          topics: topicsText
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean),
          learningOutcomes: outcomesText
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean),
        },
        editingWs
      );
      setModalOpen(false);
      setNotice(editingWs ? 'Workshop updated.' : 'New workshop created and live across all portals.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save workshop.');
    }
  };

  const handleAssignGate = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const workshopId = orgWsId || workshops[0]?.workshopId || '';
    try {
      if (orgMode === 'existing') {
        const uid = selectedOrgUid || organizers[0]?.uid || '';
        if (!uid) throw new Error('Select a gate organizer.');
        onAssignGateAccount({ existingOrganizerUid: uid, workshopId });
      } else {
        onAssignGateAccount({
          fullName: orgName,
          email: orgEmail,
          password: orgPassword,
          workshopId,
        });
        setOrgName('');
        setOrgEmail('');
        setOrgPassword('');
      }
      setNotice('Gate organizer assigned.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Assignment failed.');
    }
  };

  const handleDownloadCsv = () => {
    const header = [
      'WorkshopCode',
      'WorkshopTitle',
      'ParticipantID',
      'Name',
      'Email',
      'College',
      'RecordType',
      'CheckedInAt',
    ];
    const rows = filteredCheckIns.map((ci) => {
      const ws = wsById.get(ci.workshopId);
      const u = userByUid.get(ci.studentUid);
      return [
        ws?.code || ci.workshopId,
        ws?.title || ci.workshopId,
        ci.participantId,
        u?.fullName || ci.participantId,
        u?.email || '',
        u?.college || '',
        ci.isSample ? 'Sample' : 'Live Demo',
        ci.checkedInAt,
      ];
    });
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-7xl px-6 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <p className="font-mono text-xs text-violet-300">Organization Organizer</p>
          <h1 className="mt-1 text-2xl font-bold text-white">Administrator Dashboard</h1>
          <p className="mt-1 text-xs text-slate-400">
            Live local metrics calculated from stored demo records in this browser.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-xs font-medium text-slate-300 hover:border-amber-500/50 hover:text-amber-200 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Demo Data
          </button>
          <button
            type="button"
            onClick={openNewWorkshop}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:from-violet-500 hover:to-blue-500 shadow-lg"
          >
            <Plus className="h-4 w-4" />
            Add New Workshop
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        <div className="rounded-xl border border-slate-800 bg-[#0b1224]/90 p-4">
          <p className="font-mono text-2xl font-bold text-white tabular-nums">{workshops.length}</p>
          <p className="mt-1 text-[11px] text-slate-400">Total Workshops</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0b1224]/90 p-4">
          <p className="font-mono text-2xl font-bold text-violet-300 tabular-nums">
            {participants.length}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">Registered Participants</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0b1224]/90 p-4">
          <p className="font-mono text-2xl font-bold text-blue-300 tabular-nums">
            {registrations.length}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">Total Registrations</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0b1224]/90 p-4">
          <p className="font-mono text-2xl font-bold text-emerald-300 tabular-nums">
            {checkIns.length}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">Total Check-Ins</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0b1224]/90 p-4">
          <p className="font-mono text-2xl font-bold text-cyan-300 tabular-nums">
            {totalSeatsLeft}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">Available Seats</p>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs text-red-200">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
          {notice}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-slate-800 pb-3">
        {(
          [
            { id: 'workshops', label: 'Workshops' },
            { id: 'participants', label: `Participants (${participants.length})` },
            { id: 'gates', label: 'Gate Accounts' },
            { id: 'reports', label: 'Attendance & Reports' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-4 py-2 text-xs font-medium transition-colors ${
              tab === t.id
                ? 'bg-violet-600 text-white'
                : 'text-slate-400 hover:bg-slate-900 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'workshops' && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {workshops.map((ws) => (
            <div
              key={ws.workshopId}
              className={`flex flex-col overflow-hidden rounded-2xl border bg-[#0b1224]/95 transition-colors ${
                ws.isActive ? 'border-slate-800' : 'border-amber-500/30 opacity-80'
              }`}
            >
              <div className="relative h-36 bg-slate-900 overflow-hidden">
                <img src={ws.imageURL} alt={ws.title} className="h-full w-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0b1224] via-[#0b1224]/25 to-transparent" />
                <div className="absolute top-3 right-3 flex items-center gap-1.5">
                  <span
                    className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${
                      ws.isActive
                        ? 'border-emerald-500/40 bg-emerald-500/20 text-emerald-200'
                        : 'border-amber-500/40 bg-amber-500/20 text-amber-200'
                    }`}
                  >
                    {ws.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <p className="absolute bottom-3 left-4 font-mono text-xs font-semibold text-cyan-300">
                  {ws.code} · {ws.date} · {ws.startTime}–{ws.endTime}
                </p>
              </div>
              <div className="flex flex-1 flex-col justify-between p-5 space-y-3">
                <div>
                  <h3 className="text-base font-semibold text-white">{ws.title}</h3>
                  <p className="mt-1 text-xs text-slate-400">
                    {ws.instructor} · {ws.venue}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3 text-xs">
                  <span className="font-mono text-slate-300 tabular-nums">
                    {ws.registeredCount}/{ws.capacity} reg · {ws.checkedInCount} in ·{' '}
                    <span className="text-cyan-300">{ws.availableSeats} left</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleWorkshopActive(ws.workshopId)}
                      className="inline-flex items-center gap-1 rounded border border-slate-700 px-2.5 py-1 text-[11px] text-slate-300 hover:text-white"
                      title={ws.isActive ? 'Deactivate' : 'Activate'}
                    >
                      <Power className="h-3 w-3" />
                      {ws.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditWorkshop(ws)}
                      className="inline-flex items-center gap-1 rounded border border-slate-700 px-2.5 py-1 text-[11px] text-blue-300 hover:text-blue-200"
                    >
                      <Edit3 className="h-3 w-3" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteWorkshop(ws.workshopId)}
                      className="rounded p-1 text-slate-500 hover:text-red-300"
                      aria-label={`Delete ${ws.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'participants' && (
        <div className="rounded-2xl border border-slate-800 bg-[#0b1224]/95 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 text-slate-400">
              <tr>
                <th className="px-4 py-3 font-medium">Participant</th>
                <th className="px-4 py-3 font-medium">ID &amp; Pass</th>
                <th className="px-4 py-3 font-medium">College &amp; Course</th>
                <th className="px-4 py-3 font-medium">Registered Workshops</th>
                <th className="px-4 py-3 font-medium">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-slate-200">
              {participants.map((p) => {
                const wsCodes = registrations
                  .filter((r) => r.studentUid === p.uid)
                  .map((r) => wsById.get(r.workshopId)?.code || r.workshopId);
                return (
                  <tr key={p.uid}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={p.photoURL}
                          alt={p.fullName}
                          className="h-9 w-9 rounded-lg object-cover border border-slate-700"
                        />
                        <div>
                          <p className="font-medium text-white">{p.fullName}</p>
                          <p className="text-[11px] text-slate-400">{p.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-mono text-cyan-300">{p.participantId}</p>
                      <p className="font-mono text-[10px] text-slate-500">{p.qrToken}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-slate-200">{p.college}</p>
                      <p className="text-[11px] text-slate-400">
                        {p.course} · {p.academicYear}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-mono text-blue-300">
                      {wsCodes.join(', ') || 'None'}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded border px-2 py-0.5 text-[10px] font-medium ${
                          p.isSample
                            ? 'border-violet-500/35 bg-violet-500/10 text-violet-200'
                            : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                        }`}
                      >
                        {p.isSample ? 'Sample' : 'Registered'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'gates' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleAssignGate}
            className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0b1224]/95 p-6 space-y-4"
          >
            <h2 className="text-base font-semibold text-white">Assign Gate Organizer</h2>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-900 p-1 text-xs">
              <button
                type="button"
                onClick={() => setOrgMode('existing')}
                className={`rounded py-1.5 font-medium ${
                  orgMode === 'existing' ? 'bg-cyan-600 text-white' : 'text-slate-400'
                }`}
              >
                Existing Gate Account
              </button>
              <button
                type="button"
                onClick={() => setOrgMode('new')}
                className={`rounded py-1.5 font-medium ${
                  orgMode === 'new' ? 'bg-cyan-600 text-white' : 'text-slate-400'
                }`}
              >
                New Gate Account
              </button>
            </div>

            {orgMode === 'existing' ? (
              <label className="block text-xs text-slate-400">
                Select Organizer
                <select
                  value={selectedOrgUid || organizers[0]?.uid || ''}
                  onChange={(e) => setSelectedOrgUid(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                >
                  {organizers.map((o) => (
                    <option key={o.uid} value={o.uid}>
                      {o.fullName} ({o.email})
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <>
                <input
                  required
                  placeholder="Organizer full name"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                />
                <input
                  required
                  type="email"
                  placeholder="organizer@college.edu"
                  value={orgEmail}
                  onChange={(e) => setOrgEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                />
                <input
                  required
                  type="password"
                  minLength={6}
                  placeholder="Password (min 6 chars)"
                  value={orgPassword}
                  onChange={(e) => setOrgPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                />
              </>
            )}

            <label className="block text-xs text-slate-400">
              Assign to Workshop
              <select
                value={orgWsId || workshops[0]?.workshopId || ''}
                onChange={(e) => setOrgWsId(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              >
                {workshops.map((w) => (
                  <option key={w.workshopId} value={w.workshopId}>
                    {w.code} — {w.title}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="submit"
              className="w-full rounded-lg bg-cyan-600 py-2.5 text-xs font-semibold text-white hover:bg-cyan-500"
            >
              Assign Gate to Workshop
            </button>
          </form>

          <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0b1224]/95 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Gate Organizer</th>
                  <th className="px-4 py-3 font-medium">Assigned Workshop</th>
                  <th className="px-4 py-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-slate-200">
                {assignments.map((a) => {
                  const org = userByUid.get(a.organizerUid);
                  const ws = wsById.get(a.workshopId);
                  return (
                    <tr key={a.id}>
                      <td className="px-4 py-3">
                        <p className="font-medium text-white">{org?.fullName || a.organizerUid}</p>
                        <p className="font-mono text-[11px] text-slate-400">{org?.email || ''}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-mono text-cyan-300">{ws?.code || a.workshopId}</span>{' '}
                        — {ws?.title}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onRemoveAssignment(a.id)}
                          className="text-red-300 hover:text-red-200"
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'reports' && (
        <div className="space-y-6">
          {/* Workshop-Wise Attendance Chart */}
          <div className="rounded-2xl border border-slate-800 bg-[#0b1224]/95 p-6">
            <h2 className="text-sm font-semibold text-white">Workshop-Wise Attendance</h2>
            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                  <YAxis stroke="#94a3b8" fontSize={12} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0b1224',
                      border: '1px solid #334155',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Registered" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="CheckedIn" fill="#22d3ee" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              value={wsFilter}
              onChange={(e) => setWsFilter(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
            >
              <option value="all">All Workshops</option>
              {workshops.map((w) => (
                <option key={w.workshopId} value={w.workshopId}>
                  {w.code} — {w.title} ({w.checkedInCount}/{w.registeredCount})
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={filteredCheckIns.length === 0}
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-45"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV Report ({filteredCheckIns.length})
            </button>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0b1224]/95 overflow-x-auto">
            {filteredCheckIns.length === 0 ? (
              <p className="p-10 text-center text-xs text-slate-400">No check-ins recorded yet.</p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Participant</th>
                    <th className="px-4 py-3 font-medium">ID</th>
                    <th className="px-4 py-3 font-medium">Workshop</th>
                    <th className="px-4 py-3 font-medium">Source</th>
                    <th className="px-4 py-3 font-medium">Checked In At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-slate-200">
                  {filteredCheckIns.map((ci) => {
                    const p = userByUid.get(ci.studentUid);
                    const ws = wsById.get(ci.workshopId);
                    return (
                      <tr key={ci.checkInId}>
                        <td className="px-4 py-3 font-medium text-white">
                          {p?.fullName || ci.participantId}
                        </td>
                        <td className="px-4 py-3 font-mono text-cyan-300">{ci.participantId}</td>
                        <td className="px-4 py-3 font-mono">{ws?.code || ci.workshopId}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded border px-2 py-0.5 text-[10px] font-medium ${
                              ci.isSample
                                ? 'border-violet-500/35 bg-violet-500/10 text-violet-200'
                                : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                            }`}
                          >
                            {ci.isSample ? 'Sample' : 'Live Demo'}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-400 tabular-nums">
                          {new Date(ci.checkedInAt).toLocaleString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Add / Edit Workshop Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveWorkshop}
            className="my-8 w-full max-w-2xl rounded-2xl border border-slate-700 bg-[#0b1224] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">
                {editingWs ? 'Edit Workshop' : 'Add New Workshop'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <label className="text-slate-400">
                Code *
                <input
                  required
                  value={draft.code || ''}
                  onChange={(e) => setDraft({ ...draft, code: e.target.value })}
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                />
              </label>
              <label className="text-slate-400">
                Capacity *
                <input
                  required
                  type="number"
                  min={1}
                  max={1000}
                  value={draft.capacity || 100}
                  onChange={(e) => setDraft({ ...draft, capacity: Number(e.target.value) })}
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                />
              </label>
              <label className="text-slate-400 sm:col-span-2">
                Title *
                <input
                  required
                  value={draft.title || ''}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  placeholder="e.g. Cloud Native & Kubernetes Workshop"
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                />
              </label>
              <label className="text-slate-400 sm:col-span-2">
                Description *
                <textarea
                  required
                  rows={2}
                  value={draft.description || ''}
                  onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                />
              </label>
              <label className="text-slate-400">
                Instructor Name *
                <input
                  required
                  value={draft.instructor || ''}
                  onChange={(e) => setDraft({ ...draft, instructor: e.target.value })}
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                />
              </label>
              <label className="text-slate-400">
                Instructor Organization
                <input
                  value={draft.instructorOrg || ''}
                  onChange={(e) => setDraft({ ...draft, instructorOrg: e.target.value })}
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                />
              </label>
              <label className="text-slate-400">
                Date *
                <input
                  required
                  type="date"
                  value={draft.date || ''}
                  onChange={(e) => setDraft({ ...draft, date: e.target.value })}
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-slate-400">
                  Start
                  <input
                    required
                    type="time"
                    value={draft.startTime || '10:00'}
                    onChange={(e) => setDraft({ ...draft, startTime: e.target.value })}
                    className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-2 text-sm text-white"
                  />
                </label>
                <label className="text-slate-400">
                  End
                  <input
                    required
                    type="time"
                    value={draft.endTime || '13:00'}
                    onChange={(e) => setDraft({ ...draft, endTime: e.target.value })}
                    className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-2 text-sm text-white"
                  />
                </label>
              </div>
              <label className="text-slate-400">
                Duration
                <input
                  required
                  value={draft.duration || '3 hours'}
                  onChange={(e) => setDraft({ ...draft, duration: e.target.value })}
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                />
              </label>
              <label className="text-slate-400">
                Venue *
                <input
                  required
                  value={draft.venue || ''}
                  onChange={(e) => setDraft({ ...draft, venue: e.target.value })}
                  placeholder="Block E Seminar Hall"
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                />
              </label>
              <label className="text-slate-400">
                Prerequisites
                <input
                  value={draft.prerequisites || ''}
                  onChange={(e) => setDraft({ ...draft, prerequisites: e.target.value })}
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                />
              </label>
              <label className="text-slate-400">
                Cover Image
                <select
                  value={draft.imageURL || WORKSHOP_IMAGE_PRESETS[0].url}
                  onChange={(e) => setDraft({ ...draft, imageURL: e.target.value })}
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                >
                  {WORKSHOP_IMAGE_PRESETS.map((p) => (
                    <option key={p.label} value={p.url}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-slate-400">
                Topics (one per line)
                <textarea
                  rows={2}
                  value={topicsText}
                  onChange={(e) => setTopicsText(e.target.value)}
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                />
              </label>
              <label className="text-slate-400">
                Learning Outcomes (one per line)
                <textarea
                  rows={2}
                  value={outcomesText}
                  onChange={(e) => setOutcomesText(e.target.value)}
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                />
              </label>
              <label className="flex items-center gap-2 text-slate-300 sm:col-span-2">
                <input
                  type="checkbox"
                  checked={draft.isActive !== false}
                  onChange={(e) => setDraft({ ...draft, isActive: e.target.checked })}
                />
                <span>Active (visible &amp; open for participant registration)</span>
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-slate-700 px-4 py-2 text-xs text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-violet-600 px-5 py-2 text-xs font-semibold text-white hover:bg-violet-500"
              >
                Save Workshop
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Reset Demo Data Modal */}
      {confirmReset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0b1224] p-6 space-y-4">
            <h2 className="text-lg font-semibold text-white">Reset Demo Data?</h2>
            <p className="text-xs leading-relaxed text-slate-300">
              This clears any workshops, participant registrations, gate accounts, and check-ins
              added during your session and restores the original four workshops and sample dataset.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg border border-slate-700 px-4 py-2 text-xs text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetDemoData();
                  setConfirmReset(false);
                  setNotice('Demo dataset restored to original sample state.');
                }}
                className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-500"
              >
                Restore Original Data
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
