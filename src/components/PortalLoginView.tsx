import React from 'react';
import {
  ArrowRight,
  Calendar,
  Clock,
  MapPin,
  QrCode,
  ScanLine,
  ShieldCheck,
  User,
} from 'lucide-react';
import { HERO_BG_IMAGE } from '../data/initialData';
import type { UserRole, WorkshopWithStats } from '../types';

interface Props {
  workshops: WorkshopWithStats[];
  onSelectPortal: (role: UserRole) => void;
  onStartRegistration: (preselectedWorkshopId?: string) => void;
}

const PORTALS: Array<{
  role: UserRole;
  title: string;
  subtitle: string;
  description: string;
  accentBorder: string;
  accentText: string;
  iconBg: string;
  glowHover: string;
  Icon: React.FC<{ className?: string }>;
}> = [
  {
    role: 'admin',
    title: 'Admin Login',
    subtitle: 'Organization Organizer',
    description:
      'Manage workshops, view all registered participants, assign gate organizers, and review attendance reports.',
    accentBorder: 'hover:border-violet-500/75',
    accentText: 'text-violet-300',
    iconBg: 'bg-violet-500/15 text-violet-300 border-violet-500/35',
    glowHover: 'hover:shadow-violet-950/60',
    Icon: ShieldCheck,
  },
  {
    role: 'organizer',
    title: 'Gate Login',
    subtitle: 'Entry Verification',
    description:
      'Access your assigned workshop scanner to verify QR passes using the camera and prevent duplicate entry.',
    accentBorder: 'hover:border-cyan-500/75',
    accentText: 'text-cyan-300',
    iconBg: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35',
    glowHover: 'hover:shadow-cyan-950/60',
    Icon: ScanLine,
  },
  {
    role: 'student',
    title: 'Participant Login',
    subtitle: 'Student Portal',
    description:
      'Register for workshops, track your check-in status, and access your personalized digital QR event pass.',
    accentBorder: 'hover:border-blue-500/75',
    accentText: 'text-blue-300',
    iconBg: 'bg-blue-500/15 text-blue-300 border-blue-500/35',
    glowHover: 'hover:shadow-blue-950/60',
    Icon: QrCode,
  },
];

export const PortalLoginView: React.FC<Props> = ({
  workshops,
  onSelectPortal,
  onStartRegistration,
}) => {
  const activeWorkshops = workshops.filter((w) => w.isActive);

  return (
    <div className="relative overflow-hidden">
      {/* Subtle atmospheric background */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[560px] overflow-hidden">
        <img
          src={HERO_BG_IMAGE}
          alt=""
          className="h-full w-full object-cover opacity-20 mix-blend-screen"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#060913]/60 via-[#060913]/85 to-[#060913]" />
        <div className="absolute -top-24 left-1/4 h-72 w-72 rounded-full bg-blue-600/20 blur-3xl" />
        <div className="absolute -top-12 right-1/4 h-72 w-72 rounded-full bg-violet-600/20 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-7xl px-6 py-12 lg:py-16 space-y-16">
        {/* Hero Title */}
        <div className="mx-auto max-w-3xl text-center">
          <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Campus Event Pass &amp;{' '}
            <span className="bg-gradient-to-r from-blue-400 via-cyan-300 to-violet-400 bg-clip-text text-transparent">
              Check-In Desk
            </span>
          </h1>
          <p className="mt-4 text-sm sm:text-base text-slate-300">
            Choose your portal below to sign in and continue.
          </p>
        </div>

        {/* Exactly Three Fully Clickable Login Cards */}
        <section className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {PORTALS.map((portal) => {
            const Icon = portal.Icon;
            return (
              <div
                key={portal.role}
                role="button"
                tabIndex={0}
                onClick={() => onSelectPortal(portal.role)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectPortal(portal.role);
                  }
                }}
                className={`group cursor-pointer flex flex-col justify-between rounded-2xl border border-slate-800/90 bg-[#0b1224]/90 p-7 text-left backdrop-blur-md shadow-xl transition-all duration-300 hover:-translate-y-1.5 hover:bg-[#0f1936]/95 hover:shadow-2xl focus:outline-none focus:ring-2 focus:ring-cyan-500 ${portal.accentBorder} ${portal.glowHover}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <div
                      className={`flex h-12 w-12 items-center justify-center rounded-xl border ${portal.iconBg}`}
                    >
                      <Icon className="h-6 w-6" />
                    </div>
                    <ArrowRight
                      className={`h-5 w-5 text-slate-600 transition-all group-hover:translate-x-1 ${portal.accentText}`}
                    />
                  </div>
                  <h2 className="mt-6 text-xl font-bold text-white">{portal.title}</h2>
                  <p className={`mt-1 text-xs font-semibold ${portal.accentText}`}>
                    {portal.subtitle}
                  </p>
                  <p className="mt-3 text-xs leading-relaxed text-slate-400">
                    {portal.description}
                  </p>
                </div>

                <div
                  className={`mt-6 inline-flex items-center gap-1.5 text-xs font-semibold ${portal.accentText} group-hover:text-white transition-colors`}
                >
                  Open {portal.title}
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </div>
              </div>
            );
          })}
        </section>

        {/* Available Workshops Preview */}
        <section className="space-y-6 pt-6 border-t border-slate-800/80">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-cyan-400">
                Available Workshops
              </p>
              <h2 className="mt-1 text-2xl font-bold text-white">
                {activeWorkshops.length} Active Technical Workshops
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {activeWorkshops.map((ws) => (
              <article
                key={ws.workshopId}
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-800/90 bg-[#0b1224]/90 shadow-xl transition-all duration-300 hover:-translate-y-1 hover:border-blue-500/45"
              >
                <div className="relative h-48 overflow-hidden bg-slate-900">
                  <img
                    src={ws.imageURL}
                    alt={ws.title}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0b1224] via-[#0b1224]/25 to-transparent" />
                  <div className="absolute bottom-3 left-5 right-5 flex items-center justify-between text-xs">
                    <span className="font-mono font-semibold text-cyan-300">{ws.code}</span>
                    <span
                      className={`font-mono font-medium tabular-nums ${
                        ws.availableSeats <= 0 ? 'text-red-300' : 'text-emerald-300'
                      }`}
                    >
                      {ws.availableSeats <= 0
                        ? 'Full'
                        : `${ws.availableSeats} / ${ws.capacity} seats left`}
                    </span>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-5 space-y-4">
                  <div>
                    <h3 className="text-lg font-semibold text-white">{ws.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                      {ws.description}
                    </p>
                    <div className="mt-3 grid grid-cols-1 gap-1.5 border-y border-slate-800/80 py-3 text-[11px] text-slate-300 sm:grid-cols-2">
                      <span className="inline-flex items-center gap-1.5">
                        <User className="h-3.5 w-3.5 text-blue-400 shrink-0" />
                        <span className="truncate">{ws.instructor}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                        <span className="tabular-nums">{ws.date}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-violet-400 shrink-0" />
                        <span className="tabular-nums">
                          {ws.startTime}–{ws.endTime} ({ws.duration})
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                        <span className="truncate">{ws.venue}</span>
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[11px] text-slate-400 truncate">
                      Prerequisites: <span className="text-slate-300">{ws.prerequisites}</span>
                    </span>
                    <button
                      type="button"
                      disabled={ws.availableSeats <= 0}
                      onClick={() => onStartRegistration(ws.workshopId)}
                      className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-40 whitespace-nowrap shrink-0"
                    >
                      Register
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
