import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download } from 'lucide-react';
import type { UserProfile, Workshop } from '../types';

interface Props {
  user: UserProfile;
  workshops: Workshop[];
}

export const DigitalEventPass: React.FC<Props> = ({ user, workshops }) => {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  useEffect(() => {
    let active = true;
    if (!user.qrToken) return;
    QRCode.toDataURL(user.qrToken, {
      width: 360,
      margin: 2,
      color: { dark: '#060913', light: '#ffffff' },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [user.qrToken]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -y * 7, ry: x * 9 });
  };

  const handleDownloadPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 560;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 960, 560);
    grad.addColorStop(0, '#070b18');
    grad.addColorStop(0.55, '#0e1b3b');
    grad.addColorStop(1, '#1d1847');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 960, 560);

    ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 24, 912, 512);

    ctx.fillStyle = '#22d3ee';
    ctx.font = '600 18px sans-serif';
    ctx.fillText('QUADRANT DIGITAL EVENT PASS', 60, 78);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 38px sans-serif';
    ctx.fillText(user.fullName, 60, 144);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '20px sans-serif';
    ctx.fillText(`${user.college} · ${user.course} (${user.academicYear})`, 60, 182);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 20px monospace';
    ctx.fillText(`ID: ${user.participantId}`, 60, 232);
    ctx.fillStyle = '#60a5fa';
    ctx.font = '16px monospace';
    ctx.fillText(`QR TOKEN: ${user.qrToken}`, 60, 264);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 15px sans-serif';
    ctx.fillText('REGISTERED WORKSHOPS', 60, 326);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '18px sans-serif';
    workshops.slice(0, 5).forEach((w, idx) => {
      ctx.fillText(`${w.code} · ${w.title} (${w.date} ${w.startTime})`, 60, 362 + idx * 32);
    });

    if (qrDataUrl) {
      const qrImg = new Image();
      qrImg.onload = () => {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(634, 132, 264, 264);
        ctx.drawImage(qrImg, 646, 144, 240, 240);
        const a = document.createElement('a');
        a.href = canvas.toDataURL('image/png');
        a.download = `${user.participantId || 'workshop'}-pass.png`;
        a.click();
      };
      qrImg.src = qrDataUrl;
    }
  };

  return (
    <div className="perspective-1200 w-full">
      <div
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
        style={{
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          transition: 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
        className="relative overflow-hidden rounded-2xl border border-cyan-500/35 bg-gradient-to-br from-[#0b1224] via-[#101f44] to-[#1a1542] p-6 sm:p-7 shadow-2xl shadow-blue-950/50"
      >
        <div className="relative z-10 flex flex-col gap-6 sm:flex-row sm:items-stretch sm:justify-between">
          <div className="flex flex-1 flex-col justify-between gap-4 min-w-0">
            <div>
              <div className="flex items-center gap-2">
                <p className="text-xs font-semibold tracking-wider text-cyan-300 uppercase">
                  Quadrant Digital Event Pass
                </p>
                {user.isSample && (
                  <span className="rounded border border-violet-500/40 bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-medium text-violet-200">
                    Sample
                  </span>
                )}
              </div>
              <div className="mt-4 flex items-center gap-4">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.fullName}
                    className="h-16 w-16 shrink-0 rounded-xl border border-cyan-400/40 object-cover"
                  />
                ) : (
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-lg font-semibold text-white">
                    {user.fullName.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <h2 className="truncate text-xl font-semibold text-white">{user.fullName}</h2>
                  <p className="truncate text-xs text-slate-300">{user.college}</p>
                  <p className="truncate text-xs text-slate-400">
                    {user.course} · {user.academicYear}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 border-t border-slate-700/70 pt-3 text-xs">
              <div>
                <p className="text-slate-400">Participant ID</p>
                <p className="mt-0.5 font-mono font-semibold text-white tabular-nums">
                  {user.participantId}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Mobile</p>
                <p className="mt-0.5 font-mono text-slate-200 tabular-nums">{user.mobile}</p>
              </div>
            </div>

            <div className="space-y-1.5 text-xs">
              <p className="text-slate-400">Registered Workshops ({workshops.length})</p>
              {workshops.map((w) => (
                <p key={w.workshopId} className="truncate text-slate-100">
                  <span className="font-mono text-cyan-300">{w.code}</span>
                  <span className="mx-1.5 text-slate-600">·</span>
                  {w.title}
                </p>
              ))}
            </div>
          </div>

          <div className="flex flex-col items-center justify-center rounded-xl border border-slate-700/70 bg-[#060913]/85 p-4 sm:w-56 shrink-0">
            <div className="rounded-lg bg-white p-2 shadow-lg">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR code for ${user.participantId}`}
                  className="h-40 w-40 object-contain"
                />
              ) : (
                <div className="h-40 w-40 animate-pulse rounded bg-slate-200" />
              )}
            </div>
            <p className="mt-2.5 font-mono text-[11px] text-cyan-300 tabular-nums text-center break-all">
              {user.qrToken}
            </p>
          </div>
        </div>

        <div className="relative z-10 mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-700/70 pt-4">
          <p className="text-xs text-slate-400">
            Present this QR code at the assigned workshop gate scanner.
          </p>
          <button
            type="button"
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:from-blue-500 hover:to-cyan-500 transition-colors whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Download Pass PNG
          </button>
        </div>
      </div>
    </div>
  );
};
