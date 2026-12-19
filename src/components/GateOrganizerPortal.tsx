import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Search,
  ShieldAlert,
  UserCheck,
  XCircle,
} from 'lucide-react';
import type { CheckIn, ScanResult, UserProfile, WorkshopWithStats } from '../types';

interface Props {
  organizer: UserProfile;
  assignedWorkshops: WorkshopWithStats[];
  checkIns: CheckIn[];
  allUsers: UserProfile[];
  onLookupCode: (
    workshopId: string,
    rawCode: string,
    autoConfirm: boolean
  ) => ScanResult;
  onConfirmCheckIn: (workshopId: string, studentUid: string) => ScanResult;
}

export const GateOrganizerPortal: React.FC<Props> = ({
  organizer,
  assignedWorkshops,
  checkIns,
  allUsers,
  onLookupCode,
  onConfirmCheckIn,
}) => {
  const [selectedWsId, setSelectedWsId] = useState(assignedWorkshops[0]?.workshopId || '');
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [manualInput, setManualInput] = useState('');
  const [autoConfirm, setAutoConfirm] = useState(true);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [blockedAttempts, setBlockedAttempts] = useState<Record<string, number>>({});

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastScanRef = useRef<{ token: string; ts: number }>({ token: '', ts: 0 });
  const autoConfirmRef = useRef(autoConfirm);
  autoConfirmRef.current = autoConfirm;
  const onLookupCodeRef = useRef(onLookupCode);
  onLookupCodeRef.current = onLookupCode;

  const activeWorkshop =
    assignedWorkshops.find((w) => w.workshopId === selectedWsId) || assignedWorkshops[0] || null;

  useEffect(() => {
    if (!selectedWsId && assignedWorkshops.length > 0) {
      setSelectedWsId(assignedWorkshops[0].workshopId);
    }
  }, [assignedWorkshops, selectedWsId]);

  useEffect(() => {
    return () => {
      const scanner = scannerRef.current;
      if (scanner) {
        if (scanner.isScanning) {
          scanner.stop().then(() => scanner.clear()).catch(() => {});
        }
        scannerRef.current = null;
      }
    };
  }, []);

  const userByUid = useMemo(() => new Map(allUsers.map((u) => [u.uid, u])), [allUsers]);

  const workshopCheckIns = useMemo(() => {
    if (!activeWorkshop) return [];
    return checkIns
      .filter((c) => c.workshopId === activeWorkshop.workshopId)
      .sort((a, b) => new Date(b.checkedInAt).getTime() - new Date(a.checkedInAt).getTime());
  }, [activeWorkshop, checkIns]);

  const activeWorkshopRef = useRef(activeWorkshop);
  activeWorkshopRef.current = activeWorkshop;

  const handleCode = (raw: string) => {
    const ws = activeWorkshopRef.current;
    if (!ws || !raw.trim()) return;
    const scanRes = onLookupCodeRef.current(ws.workshopId, raw.trim(), autoConfirmRef.current);
    if (scanRes.kind === 'duplicate' && scanRes.participant) {
      const key = `${ws.workshopId}__${scanRes.participant.uid}`;
      setBlockedAttempts((prev) => ({
        ...prev,
        [key]: (prev[key] || 1) + 1,
      }));
    }
    setResult(scanRes);
  };

  const handleConfirmEntry = () => {
    if (!activeWorkshop || !result?.participant) return;
    const confirmed = onConfirmCheckIn(activeWorkshop.workshopId, result.participant.uid);
    if (confirmed.kind === 'duplicate' && confirmed.participant) {
      const key = `${activeWorkshop.workshopId}__${confirmed.participant.uid}`;
      setBlockedAttempts((prev) => ({
        ...prev,
        [key]: (prev[key] || 1) + 1,
      }));
    }
    setResult(confirmed);
  };

  const startScanner = async () => {
    setCameraError('');
    try {
      if (scannerRef.current?.isScanning) {
        await scannerRef.current.stop().catch(() => {});
      }
      const scanner = new Html5Qrcode('gate-qr-scanner');
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decoded) => {
          const now = Date.now();
          if (decoded === lastScanRef.current.token && now - lastScanRef.current.ts < 2000) return;
          lastScanRef.current = { token: decoded, ts: now };
          handleCode(decoded);
        },
        () => {}
      );
      setCameraOn(true);
    } catch {
      scannerRef.current = null;
      setCameraError(
        'Camera permission denied or unavailable. Use the manual Participant ID / QR token lookup below.'
      );
      setCameraOn(false);
    }
  };

  const stopScanner = async () => {
    const scanner = scannerRef.current;
    if (scanner) {
      try {
        if (scanner.isScanning) {
          await scanner.stop();
        }
        scanner.clear();
      } catch {
        // Ignore cleanup errors
      }
      scannerRef.current = null;
    }
    setCameraOn(false);
  };

  if (!activeWorkshop) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-16 text-center">
        <div className="rounded-2xl border border-dashed border-slate-700 bg-[#0b1224] p-10">
          <h1 className="text-xl font-semibold text-white">No Workshop Assigned</h1>
          <p className="mt-2 text-sm text-slate-400">
            Ask the organization admin to assign a workshop to your gate account.
          </p>
        </div>
      </div>
    );
  }

  const bannerStyle =
    result?.kind === 'approved'
      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
      : result?.kind === 'ready'
        ? 'border-cyan-400 bg-cyan-500/15 text-cyan-100'
        : 'border-red-500 bg-red-600/25 text-red-100';

  const duplicateAttemptNumber =
    result?.kind === 'duplicate' && result.participant && activeWorkshop
      ? blockedAttempts[`${activeWorkshop.workshopId}__${result.participant.uid}`] || 2
      : 0;

  return (
    <div className="mx-auto max-w-6xl px-6 py-8 space-y-6">
      {/* Header & Live Counters */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <p className="font-mono text-xs text-cyan-300">
            Gate Scanner · {organizer.fullName}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-white">
            {activeWorkshop.code} — {activeWorkshop.title}
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            {activeWorkshop.date} · {activeWorkshop.startTime}–{activeWorkshop.endTime} ·{' '}
            {activeWorkshop.venue}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {assignedWorkshops.length > 1 && (
            <select
              value={activeWorkshop.workshopId}
              onChange={(e) => {
                setSelectedWsId(e.target.value);
                lastScanRef.current = { token: '', ts: 0 };
                setResult(null);
              }}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
            >
              {assignedWorkshops.map((w) => (
                <option key={w.workshopId} value={w.workshopId}>
                  {w.code} — {w.title}
                </option>
              ))}
            </select>
          )}
          <div className="rounded-xl border border-slate-800 bg-[#0b1224] px-4 py-2 text-center">
            <p className="font-mono text-lg font-bold text-blue-300 tabular-nums">
              {activeWorkshop.registeredCount}
            </p>
            <p className="text-[10px] text-slate-400 uppercase">Registered</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#0b1224] px-4 py-2 text-center">
            <p className="font-mono text-lg font-bold text-emerald-300 tabular-nums">
              {workshopCheckIns.length}
            </p>
            <p className="text-[10px] text-slate-400 uppercase">Checked In</p>
          </div>
        </div>
      </div>

      {/* Scanner & Verification */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Camera Scanner */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0b1224]/95 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-white">Live Camera QR Scanner</h2>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoConfirm}
                  onChange={(e) => setAutoConfirm(e.target.checked)}
                />
                <span>Auto-approve valid scans</span>
              </label>
              <button
                type="button"
                onClick={cameraOn ? stopScanner : startScanner}
                className={`inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-xs font-semibold text-white transition-colors ${
                  cameraOn
                    ? 'bg-red-600 hover:bg-red-500'
                    : 'bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500'
                }`}
              >
                {cameraOn ? (
                  <>
                    <CameraOff className="h-4 w-4" />
                    Stop Camera
                  </>
                ) : (
                  <>
                    <Camera className="h-4 w-4" />
                    Start QR Scanner
                  </>
                )}
              </button>
            </div>
          </div>

          {cameraError && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
              {cameraError}
            </div>
          )}

          <div
            id="gate-qr-scanner"
            className="min-h-[290px] w-full overflow-hidden rounded-xl border border-slate-700 bg-[#060913]"
          />

          {/* Manual Participant ID or QR Token Lookup */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!manualInput.trim()) return;
              handleCode(manualInput.trim());
              setManualInput('');
            }}
            className="flex flex-wrap gap-2 border-t border-slate-800 pt-4"
          >
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                placeholder="Manual backup: Participant ID (WP-2026-STU01) or QR token"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 py-2.5 pl-9 pr-3 text-xs font-mono text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-slate-800 px-5 py-2.5 text-xs font-semibold text-white hover:bg-cyan-600 transition-colors"
            >
              Look Up
            </button>
          </form>
        </div>

        {/* Scan Result & Participant Verification */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0b1224]/95 p-6 space-y-4">
          <h2 className="text-base font-semibold text-white">Entry Verification</h2>

          {!result ? (
            <div className="rounded-xl border border-dashed border-slate-800 bg-slate-900/40 p-8 text-center">
              <p className="text-xs text-slate-400">
                Click <strong className="text-slate-200">Start QR Scanner</strong> or enter a
                Participant ID (e.g. <span className="font-mono text-cyan-300">WP-2026-STU01</span>
                ) to verify entry.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className={`rounded-xl border-2 p-4 ${bannerStyle}`}>
                <div className="flex items-center gap-2.5 text-base font-bold uppercase">
                  {result.kind === 'approved' && (
                    <CheckCircle2 className="h-6 w-6 text-emerald-300 shrink-0" />
                  )}
                  {result.kind === 'ready' && (
                    <UserCheck className="h-6 w-6 text-cyan-300 shrink-0" />
                  )}
                  {result.kind === 'duplicate' && (
                    <ShieldAlert className="h-6 w-6 text-red-300 shrink-0" />
                  )}
                  {(result.kind === 'not-registered' ||
                    result.kind === 'invalid' ||
                    result.kind === 'unauthorized') && (
                    <XCircle className="h-6 w-6 text-red-300 shrink-0" />
                  )}
                  <span>{result.headline}</span>
                </div>
                <p className="mt-1.5 text-xs">{result.message}</p>
                {result.kind === 'duplicate' && duplicateAttemptNumber >= 2 && (
                  <p className="mt-2 font-mono text-[11px] font-semibold uppercase text-red-200">
                    Blocked — Attempt #{duplicateAttemptNumber} Rejected (Entry Allowed Once Only)
                  </p>
                )}
              </div>

              {result.participant && (
                <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                  <div className="flex items-center gap-4">
                    <img
                      src={result.participant.photoURL}
                      alt={result.participant.fullName}
                      className="h-20 w-20 shrink-0 rounded-xl border border-cyan-500/40 object-cover"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-lg font-semibold text-white">
                          {result.participant.fullName}
                        </p>
                        {result.participant.isSample && (
                          <span className="rounded border border-violet-500/40 bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-medium text-violet-200 shrink-0">
                            Sample
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-slate-300">
                        {result.participant.college}
                      </p>
                      <p className="truncate text-xs text-slate-400">
                        {result.participant.course} · {result.participant.academicYear}
                      </p>
                      <p className="mt-1 font-mono text-xs text-cyan-300">
                        {result.participant.participantId}
                      </p>
                    </div>
                  </div>

                  <div className="border-t border-slate-800 pt-3 text-xs">
                    <p className="text-slate-400">Registered Workshops:</p>
                    <p className="mt-1 text-slate-200">
                      {result.participant.registeredWorkshopTitles.join(', ') || 'None'}
                    </p>
                  </div>

                  {result.kind === 'ready' && (
                    <button
                      type="button"
                      onClick={handleConfirmEntry}
                      className="w-full rounded-lg bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-500 transition-colors"
                    >
                      Approve Entry &amp; Record Check-In
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Live Attendance Log for Assigned Workshop */}
      <div className="rounded-2xl border border-slate-800 bg-[#0b1224]/95 overflow-x-auto">
        <div className="border-b border-slate-800 px-5 py-3.5 text-sm font-semibold text-white">
          Check-In Log for {activeWorkshop.code} ({workshopCheckIns.length})
        </div>
        {workshopCheckIns.length === 0 ? (
          <p className="p-8 text-center text-xs text-slate-400">
            No participants checked into this workshop yet.
          </p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 text-slate-400">
              <tr>
                <th className="px-5 py-3 font-medium">Participant</th>
                <th className="px-5 py-3 font-medium">ID</th>
                <th className="px-5 py-3 font-medium">College</th>
                <th className="px-5 py-3 font-medium">Type</th>
                <th className="px-5 py-3 font-medium">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-slate-200">
              {workshopCheckIns.map((ci) => {
                const p = userByUid.get(ci.studentUid);
                return (
                  <tr key={ci.checkInId}>
                    <td className="px-5 py-3 font-medium text-white">
                      {p?.fullName || ci.participantId}
                    </td>
                    <td className="px-5 py-3 font-mono text-cyan-300">{ci.participantId}</td>
                    <td className="px-5 py-3 text-slate-400">{p?.college || '—'}</td>
                    <td className="px-5 py-3">
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                          ci.isSample
                            ? 'border-violet-500/35 bg-violet-500/10 text-violet-200'
                            : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                        }`}
                      >
                        {ci.isSample ? 'Sample' : 'Live Demo'}
                      </span>
                    </td>
                    <td className="px-5 py-3 font-mono text-slate-400 tabular-nums">
                      {new Date(ci.checkedInAt).toLocaleTimeString()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
