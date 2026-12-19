import React, { useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  Plus,
  QrCode,
  User,
} from 'lucide-react';
import { DigitalEventPass } from './DigitalEventPass';
import type { CheckIn, Registration, UserProfile, WorkshopWithStats } from '../types';

interface Props {
  user: UserProfile;
  workshops: WorkshopWithStats[];
  registrations: Registration[];
  checkIns: CheckIn[];
  onQuickRegister: (workshopId: string) => void;
  onOpenRegistrationForm: () => void;
}

export const StudentDashboard: React.FC<Props> = ({
  user,
  workshops,
  registrations,
  checkIns,
  onQuickRegister,
  onOpenRegistrationForm,
}) => {
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const registeredIds = registrations.map((r) => r.workshopId);
  const registeredWorkshops = workshops.filter((w) => registeredIds.includes(w.workshopId));
  const availableToJoin = workshops.filter(
    (w) => w.isActive && !registeredIds.includes(w.workshopId)
  );

  const handleJoin = (ws: WorkshopWithStats) => {
    setError('');
    setNotice('');
    try {
      onQuickRegister(ws.workshopId);
      setNotice(`Registered for ${ws.code} — ${ws.title}. Your QR pass now grants access.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not register.');
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-6 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <p className="font-mono text-xs text-blue-300">Participant Portal</p>
          <h1 className="mt-1 text-2xl font-bold text-white">Welcome, {user.fullName}</h1>
          <p className="mt-1 text-xs text-slate-400">
            Participant ID:{' '}
            <span className="font-mono text-cyan-300">{user.participantId || 'Pending'}</span>
            {user.isSample && (
              <span className="ml-2 rounded border border-violet-500/40 bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-medium text-violet-200">
                Sample Participant
              </span>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenRegistrationForm}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
        >
          <Plus className="h-3.5 w-3.5" />
          Update Profile / Add Workshops
        </button>
      </div>

      {notice && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs text-red-200">
          {error}
        </div>
      )}

      {/* Personalized Digital Pass */}
      {registeredWorkshops.length > 0 && user.qrToken ? (
        <DigitalEventPass user={user} workshops={registeredWorkshops} />
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-700 bg-[#0b1224] p-10 text-center">
          <QrCode className="mx-auto h-10 w-10 text-cyan-400" />
          <h2 className="mt-4 text-xl font-semibold text-white">No Workshops Registered Yet</h2>
          <p className="mt-2 text-xs text-slate-400">
            Select any workshop below to generate your unique QR digital pass.
          </p>
        </div>
      )}

      {/* Registered Workshops & Attendance Status */}
      <section className="rounded-2xl border border-slate-800 bg-[#0b1224]/90 p-6">
        <h2 className="text-base font-semibold text-white">
          My Registrations &amp; Attendance ({registeredWorkshops.length})
        </h2>
        {registeredWorkshops.length === 0 ? (
          <p className="mt-3 text-xs text-slate-400">
            You have not registered for any workshops yet.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-slate-800">
            {registeredWorkshops.map((ws) => {
              const ci = checkIns.find((c) => c.workshopId === ws.workshopId);
              return (
                <div
                  key={ws.workshopId}
                  className="flex flex-wrap items-center justify-between gap-4 py-4 text-xs"
                >
                  <div className="space-y-1">
                    <p className="font-mono text-cyan-300">{ws.code}</p>
                    <p className="text-sm font-semibold text-white">{ws.title}</p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        {ws.date}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {ws.startTime}–{ws.endTime}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {ws.venue}
                      </span>
                    </div>
                  </div>
                  {ci ? (
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 font-semibold text-emerald-200">
                      <CheckCircle2 className="h-4 w-4" />
                      Checked In · {new Date(ci.checkedInAt).toLocaleTimeString()}
                    </span>
                  ) : (
                    <span className="rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-1.5 font-medium text-blue-200">
                      Registered · Pending Check-In
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Browse Available Workshops */}
      {availableToJoin.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-base font-semibold text-white">Browse Other Available Workshops</h2>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {availableToJoin.map((ws) => (
              <div
                key={ws.workshopId}
                className="flex flex-col overflow-hidden rounded-2xl border border-slate-800 bg-[#0b1224]/90"
              >
                <div className="relative h-36 overflow-hidden bg-slate-900">
                  <img
                    src={ws.imageURL}
                    alt={ws.title}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0b1224] via-transparent to-transparent" />
                  <span className="absolute bottom-2.5 left-4 font-mono text-xs font-semibold text-cyan-300">
                    {ws.code}
                  </span>
                </div>
                <div className="flex flex-1 flex-col justify-between p-5 space-y-3">
                  <div>
                    <h3 className="text-base font-semibold text-white">{ws.title}</h3>
                    <p className="mt-1 text-xs text-slate-400">{ws.description}</p>
                    <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-300">
                      <span className="inline-flex items-center gap-1">
                        <User className="h-3 w-3 text-blue-400" />
                        {ws.instructor}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3 text-cyan-400" />
                        {ws.date}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3 text-violet-400" />
                        {ws.venue}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between border-t border-slate-800 pt-3">
                    <span className="font-mono text-xs text-emerald-300 tabular-nums">
                      {ws.availableSeats} / {ws.capacity} seats left
                    </span>
                    <button
                      type="button"
                      disabled={ws.availableSeats <= 0}
                      onClick={() => handleJoin(ws)}
                      className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-40"
                    >
                      {ws.availableSeats <= 0 ? 'Full' : 'Register Now'}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
