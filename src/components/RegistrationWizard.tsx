import React, { useState } from 'react';
import { AlertTriangle, Camera, Check } from 'lucide-react';
import { compressImageToDataUrl } from '../lib/demoStore';
import type { UserProfile, WorkshopWithStats } from '../types';

interface Props {
  existingUser: UserProfile | null;
  workshops: WorkshopWithStats[];
  alreadyRegisteredIds: string[];
  preselectedWorkshopId?: string;
  onSubmitNew: (payload: {
    fullName: string;
    email: string;
    password: string;
    mobile: string;
    college: string;
    course: string;
    academicYear: string;
    photoURL: string;
    workshopIds: string[];
  }) => void;
  onSubmitExisting: (payload: {
    user: UserProfile;
    fullName: string;
    mobile: string;
    college: string;
    course: string;
    academicYear: string;
    photoURL: string;
    workshopIds: string[];
  }) => void;
  onCancel: () => void;
}

export const RegistrationWizard: React.FC<Props> = ({
  existingUser,
  workshops,
  alreadyRegisteredIds,
  preselectedWorkshopId,
  onSubmitNew,
  onSubmitExisting,
  onCancel,
}) => {
  const [fullName, setFullName] = useState(existingUser?.fullName || '');
  const [email, setEmail] = useState(existingUser?.email || '');
  const [password, setPassword] = useState('');
  const [mobile, setMobile] = useState(existingUser?.mobile || '');
  const [college, setCollege] = useState(existingUser?.college || '');
  const [course, setCourse] = useState(existingUser?.course || '');
  const [academicYear, setAcademicYear] = useState(existingUser?.academicYear || '3rd Year');
  const [photoURL, setPhotoURL] = useState(existingUser?.photoURL || '');
  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    const initial = new Set<string>(alreadyRegisteredIds);
    if (
      preselectedWorkshopId &&
      workshops.some((w) => w.workshopId === preselectedWorkshopId && w.isActive)
    ) {
      initial.add(preselectedWorkshopId);
    }
    return Array.from(initial);
  });
  const [error, setError] = useState('');

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    if (!file.type.startsWith('image/')) {
      setError('Select a JPG, PNG, or WebP image file.');
      return;
    }
    try {
      const compressed = await compressImageToDataUrl(file);
      setPhotoURL(compressed);
    } catch {
      setError('Could not process selected photo.');
    }
  };

  const toggleWorkshop = (ws: WorkshopWithStats) => {
    if (alreadyRegisteredIds.includes(ws.workshopId)) return;
    if (!ws.isActive) {
      setError(`${ws.title} is currently inactive.`);
      return;
    }
    if (selectedIds.includes(ws.workshopId)) {
      setSelectedIds((prev) => prev.filter((id) => id !== ws.workshopId));
      return;
    }
    if (ws.availableSeats <= 0) {
      setError(`${ws.title} is already full.`);
      return;
    }
    setError('');
    setSelectedIds((prev) => [...prev, ws.workshopId]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const newWorkshopIds = selectedIds.filter((id) => !alreadyRegisteredIds.includes(id));

    if (selectedIds.length === 0) {
      setError('Please select at least one workshop.');
      return;
    }

    try {
      if (existingUser) {
        onSubmitExisting({
          user: existingUser,
          fullName,
          mobile,
          college,
          course,
          academicYear,
          photoURL,
          workshopIds: newWorkshopIds.length > 0 ? newWorkshopIds : selectedIds,
        });
      } else {
        if (password.length < 6) {
          setError('Password must be at least 6 characters.');
          return;
        }
        onSubmitNew({
          fullName,
          email,
          password,
          mobile,
          college,
          course,
          academicYear,
          photoURL,
          workshopIds: selectedIds,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">
            {existingUser ? 'Register for Additional Workshops' : 'Participant Registration'}
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            {existingUser
              ? `Signed in as ${existingUser.email}`
              : 'Create your local demo participant pass and receive a unique QR code immediately.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="text-xs font-medium text-slate-400 hover:text-white"
        >
          Back
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-2xl border border-slate-800 bg-[#0b1224]/95 p-6 sm:p-8 shadow-2xl"
      >
        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-200">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Photo Upload */}
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-800 bg-slate-900/50 p-4">
          {photoURL ? (
            <img
              src={photoURL}
              alt="Profile preview"
              className="h-16 w-16 rounded-xl border border-cyan-500/40 object-cover"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-blue-600/20 text-blue-300 border border-blue-500/30">
              <Camera className="h-6 w-6" />
            </div>
          )}
          <div className="flex-1 min-w-[200px]">
            <p className="text-xs font-medium text-white">Participant Photograph (Optional)</p>
            <p className="text-[11px] text-slate-400">
              Stored locally in your browser and shown at the gate scanner before approving entry.
            </p>
            <input
              type="file"
              accept="image/*"
              onChange={handlePhotoChange}
              className="mt-2 block w-full text-xs text-slate-300 file:mr-3 file:rounded file:border-0 file:bg-slate-800 file:px-3 file:py-1.5 file:text-xs file:text-white"
            />
          </div>
        </div>

        {/* Participant Fields */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block text-xs text-slate-400">
            Full Name *
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Riya Deshpande"
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </label>
          <label className="block text-xs text-slate-400">
            Email Address *
            <input
              required
              disabled={Boolean(existingUser)}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="riya@college.edu"
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white disabled:bg-slate-950 disabled:text-slate-400 focus:border-cyan-500 focus:outline-none"
            />
          </label>
          {!existingUser && (
            <label className="block text-xs text-slate-400">
              Create Password *
              <input
                required
                minLength={6}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 6 characters"
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </label>
          )}
          <label className="block text-xs text-slate-400">
            Mobile Number *
            <input
              required
              type="tel"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="+91 9876543210"
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm font-mono text-white focus:border-cyan-500 focus:outline-none"
            />
          </label>
          <label className="block text-xs text-slate-400">
            College Name *
            <input
              required
              value={college}
              onChange={(e) => setCollege(e.target.value)}
              placeholder="Your college or institute"
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </label>
          <label className="block text-xs text-slate-400">
            Course *
            <input
              required
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              placeholder="e.g. B.Tech Computer Science"
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </label>
          <label className="block text-xs text-slate-400">
            Academic Year *
            <select
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-white focus:border-cyan-500 focus:outline-none"
            >
              <option>1st Year</option>
              <option>2nd Year</option>
              <option>3rd Year</option>
              <option>4th Year</option>
              <option>Postgraduate</option>
            </select>
          </label>
        </div>

        {/* Multi-workshop selection */}
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-white">Select Workshops (one or multiple)</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {workshops.map((ws) => {
              const already = alreadyRegisteredIds.includes(ws.workshopId);
              const selected = selectedIds.includes(ws.workshopId);
              const disabled = already || !ws.isActive || (ws.availableSeats <= 0 && !selected);
              return (
                <button
                  key={ws.workshopId}
                  type="button"
                  disabled={disabled}
                  onClick={() => toggleWorkshop(ws)}
                  className={`rounded-xl border p-4 text-left transition-colors disabled:opacity-50 ${
                    selected
                      ? 'border-cyan-500 bg-cyan-500/10'
                      : 'border-slate-800 bg-slate-900/50 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-[11px] text-cyan-300">
                        {ws.code} · {ws.date} · {ws.startTime}
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-white">{ws.title}</p>
                    </div>
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                        selected ? 'border-cyan-400 bg-cyan-500 text-white' : 'border-slate-600'
                      }`}
                    >
                      {selected && <Check className="h-3.5 w-3.5" />}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    {already
                      ? 'Already registered'
                      : !ws.isActive
                        ? 'Deactivated by admin'
                        : `${ws.availableSeats} seats left · ${ws.venue}`}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-800 pt-5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-700 px-4 py-2.5 text-xs font-medium text-slate-300 hover:text-white"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-lg bg-gradient-to-r from-blue-600 to-cyan-600 px-6 py-2.5 text-sm font-semibold text-white hover:from-blue-500 hover:to-cyan-500"
          >
            Complete Registration &amp; Generate QR Pass
          </button>
        </div>
      </form>
    </div>
  );
};
