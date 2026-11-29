import React, { useEffect, useState } from 'react';
import { Clock, Pencil, Play, Square, X } from 'lucide-react';
import {
  FASTING_PROTOCOLS,
  formatDayClockId,
  formatDurationHms,
  fromLocalDateTimeInputValue,
  getProtocolFastingHours,
  toLocalDateTimeInputValue,
} from '../lib/nutritionMath';
import type { FastingProtocol, FastingSession, UserProfile } from '../types/nutrition';

interface FastingWindowCardProps {
  profile: UserProfile;
  activeSession: FastingSession | null;
  recentSessions: FastingSession[];
  onChangeProtocol: (protocol: FastingProtocol, customHours: number) => Promise<void>;
  onStartFasting: (params: {
    protocol: FastingProtocol;
    customHours: number;
    startTime?: number;
    targetEndTime?: number;
  }) => Promise<void>;
  onCompleteFasting: (sessionId: string, actualEndTime?: number) => Promise<void>;
  onUpdateSessionTimes: (
    sessionId: string,
    updates: { protocol?: FastingProtocol; startTime: number; targetEndTime: number }
  ) => Promise<void>;
}

const PROTOCOL_KEYS: FastingProtocol[] = ['12:12', '16:8', '17:7', '18:6', '20:4', 'custom'];

export const FastingWindowCard: React.FC<FastingWindowCardProps> = ({
  profile,
  activeSession,
  recentSessions,
  onChangeProtocol,
  onStartFasting,
  onCompleteFasting,
  onUpdateSessionTimes,
}) => {
  const [now, setNow] = useState(() => Date.now());
  const [showCustomHours, setShowCustomHours] = useState(profile.fastingProtocol === 'custom');
  const [customHoursInput, setCustomHoursInput] = useState(profile.customFastingHours || 14);

  // Edit / Custom start modal state
  const [editModalMode, setEditModalMode] = useState<'edit_active' | 'custom_start' | null>(null);
  const [startInput, setStartInput] = useState('');
  const [endInput, setEndInput] = useState('');
  const [modalProtocol, setModalProtocol] = useState<FastingProtocol>(profile.fastingProtocol);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const isFasting = activeSession?.status === 'fasting';
  const activeProtocol = isFasting ? activeSession.protocol : profile.fastingProtocol;
  const targetHours = getProtocolFastingHours(activeProtocol, profile.customFastingHours);

  const elapsedMs = isFasting ? Math.max(0, now - activeSession.startTime) : 0;
  const totalTargetMs = isFasting
    ? Math.max(60_000, activeSession.targetEndTime - activeSession.startTime)
    : targetHours * 3600 * 1000;
  const remainingMs = isFasting ? activeSession.targetEndTime - now : 0;
  const progressPct = isFasting ? Math.min(100, Math.round((elapsedMs / totalTargetMs) * 100)) : 0;
  const targetReached = isFasting && remainingMs <= 0;

  const lastCompleted = recentSessions[0] ?? null;
  const lastCompletedHours = lastCompleted?.actualEndTime
    ? Math.round(((lastCompleted.actualEndTime - lastCompleted.startTime) / 3600000) * 10) / 10
    : null;

  const handleSelectProtocol = async (proto: FastingProtocol) => {
    setShowCustomHours(proto === 'custom');
    const hrs = proto === 'custom' ? customHoursInput : FASTING_PROTOCOLS[proto].fastingHours;
    await onChangeProtocol(proto, hrs);
    if (isFasting && activeSession) {
      const nextEnd = activeSession.startTime + hrs * 3600 * 1000;
      await onUpdateSessionTimes(activeSession.id, {
        protocol: proto,
        startTime: activeSession.startTime,
        targetEndTime: nextEnd,
      });
    }
  };

  const handleSaveCustomHours = async (hrs: number) => {
    const safeHrs = Math.max(1, Math.min(48, hrs || 14));
    setCustomHoursInput(safeHrs);
    await onChangeProtocol('custom', safeHrs);
    if (isFasting && activeSession) {
      await onUpdateSessionTimes(activeSession.id, {
        protocol: 'custom',
        startTime: activeSession.startTime,
        targetEndTime: activeSession.startTime + safeHrs * 3600 * 1000,
      });
    }
  };

  const openEditModal = (mode: 'edit_active' | 'custom_start') => {
    if (mode === 'edit_active' && activeSession) {
      setModalProtocol(activeSession.protocol);
      setStartInput(toLocalDateTimeInputValue(activeSession.startTime));
      setEndInput(toLocalDateTimeInputValue(activeSession.targetEndTime));
    } else {
      const currentNow = Date.now();
      const hrs = getProtocolFastingHours(profile.fastingProtocol, profile.customFastingHours);
      setModalProtocol(profile.fastingProtocol);
      setStartInput(toLocalDateTimeInputValue(currentNow));
      setEndInput(toLocalDateTimeInputValue(currentNow + hrs * 3600 * 1000));
    }
    setEditModalMode(mode);
  };

  const handleStartInputChange = (val: string) => {
    setStartInput(val);
    const parsedStart = fromLocalDateTimeInputValue(val);
    if (parsedStart) {
      const hrs = getProtocolFastingHours(modalProtocol, customHoursInput);
      setEndInput(toLocalDateTimeInputValue(parsedStart + hrs * 3600 * 1000));
    }
  };

  const handleSaveTimeModal = async (e: React.FormEvent) => {
    e.preventDefault();
    const startTs = fromLocalDateTimeInputValue(startInput);
    const endTs = fromLocalDateTimeInputValue(endInput);
    if (!startTs || !endTs || endTs <= startTs) return;

    if (editModalMode === 'edit_active' && activeSession) {
      await onUpdateSessionTimes(activeSession.id, {
        protocol: modalProtocol,
        startTime: startTs,
        targetEndTime: endTs,
      });
    } else if (editModalMode === 'custom_start') {
      await onStartFasting({
        protocol: modalProtocol,
        customHours: customHoursInput,
        startTime: startTs,
        targetEndTime: endTs,
      });
    }
    setEditModalMode(null);
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      {/* Header & Phase Status */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              isFasting
                ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
            }`}
          >
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Jendela Puasa</h3>
            <div
              className={`text-xs font-semibold mt-0.5 ${
                isFasting
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {isFasting ? 'Sedang Puasa' : 'Jendela Makan'}
              <span className="text-slate-400 font-normal"> · </span>
              <span className="text-slate-500 dark:text-slate-400 font-normal font-mono tabular-nums">
                {activeProtocol === 'custom' ? `Custom ${targetHours}j` : activeProtocol}
              </span>
            </div>
          </div>
        </div>

        {isFasting ? (
          <button
            type="button"
            onClick={() => openEditModal('edit_active')}
            className="min-h-[38px] inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Edit Jam</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => openEditModal('custom_start')}
            className="min-h-[38px] inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Atur Shift</span>
          </button>
        )}
      </div>

      {/* Timer Display & Progress Bar */}
      {isFasting && activeSession ? (
        <div className="mt-4 space-y-3">
          <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3.5 dark:bg-slate-950">
            <div>
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Waktu Berjalan</div>
              <div className="mt-0.5 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {formatDurationHms(elapsedMs)}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {targetReached ? 'Target Tercapai' : 'Sisa Menuju Buka'}
              </div>
              <div
                className={`mt-0.5 text-lg font-bold font-mono tabular-nums ${
                  targetReached
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                {targetReached ? `+${formatDurationHms(Math.abs(remainingMs))}` : formatDurationHms(remainingMs)}
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums mb-1.5">
              <span>Mulai: {formatDayClockId(activeSession.startTime)}</span>
              <span>{progressPct}%</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  targetReached ? 'bg-emerald-700 dark:bg-emerald-500' : 'bg-amber-500'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              Target buka: {formatDayClockId(activeSession.targetEndTime)}
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-4 rounded-xl bg-slate-50 p-3.5 dark:bg-slate-950">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Siap memulai sesi puasa berikutnya
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {lastCompleted && lastCompletedHours !== null
                  ? `Sesi terakhir: ${lastCompletedHours} jam (${lastCompleted.protocol})`
                  : 'Pilih protokol di bawah lalu tekan Mulai Puasa'}
              </div>
            </div>
            <span className="text-sm font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 shrink-0">
              {targetHours} jam
            </span>
          </div>
        </div>
      )}

      {/* Protocol Picker */}
      <div className="mt-4">
        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
          Protokol Puasa
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
          {PROTOCOL_KEYS.map((key) => {
            const active = activeProtocol === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleSelectProtocol(key)}
                className={`min-h-[36px] rounded-xl border px-2 py-1 text-xs font-semibold font-mono tabular-nums transition-colors ${
                  active
                    ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
                }`}
              >
                {FASTING_PROTOCOLS[key].label}
              </button>
            );
          })}
        </div>

        {(showCustomHours || activeProtocol === 'custom') && (
          <div className="mt-2.5 flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-800">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Durasi puasa custom (jam)
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min={1}
                max={48}
                value={customHoursInput}
                onChange={(e) => handleSaveCustomHours(Number(e.target.value))}
                className="w-16 min-h-[34px] rounded-lg border border-slate-300 bg-white px-2 text-center text-xs font-bold font-mono tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
              <span className="text-xs text-slate-500">jam</span>
            </div>
          </div>
        )}
      </div>

      {/* Quick Action Button */}
      <div className="mt-4">
        {isFasting && activeSession ? (
          <button
            type="button"
            onClick={() => onCompleteFasting(activeSession.id)}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-amber-700"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
            <span>Selesai Puasa (Mulai Makan)</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() =>
              onStartFasting({
                protocol: profile.fastingProtocol,
                customHours: customHoursInput,
              })
            }
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-800"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Mulai Puasa Sekarang</span>
          </button>
        )}
      </div>

      {/* Shift-Flexible Edit Time Modal */}
      {editModalMode && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4">
          <form
            onSubmit={handleSaveTimeModal}
            className="w-full max-w-md rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {editModalMode === 'edit_active'
                    ? 'Sesuaikan Jam Puasa'
                    : 'Mulai Puasa Sesuai Jadwal Shift'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Atur jam mulai dan target selesai agar sesuai jadwal kerja Anda.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditModalMode(null)}
                aria-label="Tutup"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Jam Mulai Puasa
              </label>
              <input
                type="datetime-local"
                required
                value={startInput}
                onChange={(e) => handleStartInputChange(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-mono tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Target Selesai (Jam Buka Puasa)
              </label>
              <input
                type="datetime-local"
                required
                value={endInput}
                onChange={(e) => setEndInput(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-mono tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  const back2h = Date.now() - 2 * 3600 * 1000;
                  handleStartInputChange(toLocalDateTimeInputValue(back2h));
                }}
                className="min-h-[40px] rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              >
                Mulai 2 jam lalu
              </button>
              <button
                type="button"
                onClick={() => {
                  const d = new Date();
                  d.setHours(20, 0, 0, 0);
                  if (d.getTime() > Date.now()) d.setDate(d.getDate() - 1);
                  handleStartInputChange(toLocalDateTimeInputValue(d.getTime()));
                }}
                className="min-h-[40px] rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              >
                Jam 20:00 terakhir
              </button>
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-emerald-700 py-3 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              {editModalMode === 'edit_active' ? 'Simpan Perubahan Jam' : 'Mulai Puasa dengan Jam Ini'}
            </button>
          </form>
        </div>
      )}
    </section>
  );
};
