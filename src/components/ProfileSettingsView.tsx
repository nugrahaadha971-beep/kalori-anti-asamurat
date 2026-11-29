import React, { useMemo, useState } from 'react';
import { Check, Eye, EyeOff, KeyRound, Moon, Sun, Trash2 } from 'lucide-react';
import {
  ACTIVITY_LABELS,
  calculateTdeeTargets,
  GOAL_LABELS,
} from '../lib/nutritionMath';
import type { ActivityLevel, Gender, GoalType, UserProfile } from '../types/nutrition';
import { PWAInstallButton } from './PWAInstallButton';

interface ProfileSettingsViewProps {
  profile: UserProfile;
  onSaveProfile: (updates: Partial<UserProfile>) => Promise<void>;
}

export const ProfileSettingsView: React.FC<ProfileSettingsViewProps> = ({
  profile,
  onSaveProfile,
}) => {
  const [name, setName] = useState(profile.name);
  const [gender, setGender] = useState<Gender>(profile.gender);
  const [age, setAge] = useState(profile.age);
  const [weightKg, setWeightKg] = useState(profile.weightKg);
  const [heightCm, setHeightCm] = useState(profile.heightCm);
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(profile.activityLevel);
  const [goal, setGoal] = useState<GoalType>(profile.goal);

  // BYOK state
  const [byokInput, setByokInput] = useState(profile.byokApiKey);
  const [showKey, setShowKey] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);

  const preview = useMemo(
    () =>
      calculateTdeeTargets({
        gender,
        age: Math.max(12, Math.min(90, age || 25)),
        weightKg: Math.max(30, Math.min(200, weightKg || 65)),
        heightCm: Math.max(120, Math.min(220, heightCm || 168)),
        activityLevel,
        goal,
      }),
    [gender, age, weightKg, heightCm, activityLevel, goal]
  );

  const showToast = (msg: string) => {
    setSavedFeedback(msg);
    setTimeout(() => setSavedFeedback(null), 3000);
  };

  const handleSaveTdee = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveProfile({
      name: name.trim() || 'Sahabat Nusantara',
      gender,
      age,
      weightKg,
      heightCm,
      activityLevel,
      goal,
      dailyCalorieTarget: preview.dailyCalorieTarget,
      proteinTargetG: preview.proteinTargetG,
      carbsTargetG: preview.carbsTargetG,
      fatTargetG: preview.fatTargetG,
      onboardingCompleted: true,
    });
    showToast('Target TDEE dan makronutrisi berhasil diperbarui.');
  };

  const handleSaveByok = async () => {
    await onSaveProfile({ byokApiKey: byokInput.trim() });
    showToast(
      byokInput.trim()
        ? 'Gemini API Key (BYOK) disimpan lokal di IndexedDB.'
        : 'BYOK dihapus. Aplikasi kembali menggunakan Proxy Server.'
    );
  };

  const handleClearByok = async () => {
    setByokInput('');
    await onSaveProfile({ byokApiKey: '' });
    showToast('Kunci BYOK dihapus dari penyimpanan lokal.');
  };

  const toggleTheme = async () => {
    const nextTheme = profile.theme === 'dark' ? 'light' : 'dark';
    await onSaveProfile({ theme: nextTheme });
  };

  const isByokActive = Boolean(profile.byokApiKey.trim());

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: TDEE & Profile Form */}
      <section className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-lg font-bold text-slate-900 dark:text-white">Profil & Kalkulator TDEE</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Perhitungan menggunakan rumus Mifflin-St Jeor dan disimpan otomatis di IndexedDB perangkat.
        </p>

        {savedFeedback && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300">
            {savedFeedback}
          </div>
        )}

        <form onSubmit={handleSaveTdee} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Nama Panggilan
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Jenis Kelamin
              </span>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                {(['male', 'female'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGender(g)}
                    className={`min-h-[38px] rounded-lg text-xs font-semibold ${
                      gender === g
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {g === 'male' ? 'Pria' : 'Wanita'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Usia (thn)
              </label>
              <input
                type="number"
                min={12}
                max={90}
                value={age}
                onChange={(e) => setAge(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-mono tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Berat (kg)
              </label>
              <input
                type="number"
                min={30}
                max={200}
                value={weightKg}
                onChange={(e) => setWeightKg(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-mono tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Tinggi (cm)
              </label>
              <input
                type="number"
                min={120}
                max={220}
                value={heightCm}
                onChange={(e) => setHeightCm(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-mono tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Aktivitas Harian
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(ACTIVITY_LABELS) as ActivityLevel[]).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setActivityLevel(lvl)}
                  className={`min-h-[46px] text-left rounded-xl border p-2.5 ${
                    activityLevel === lvl
                      ? 'border-emerald-700 bg-emerald-50/70 text-slate-900 dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-white'
                      : 'border-slate-200 text-slate-700 dark:border-slate-800 dark:text-slate-300'
                  }`}
                >
                  <div className="text-xs font-semibold">{ACTIVITY_LABELS[lvl].label}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{ACTIVITY_LABELS[lvl].desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Tujuan Target
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(GOAL_LABELS) as GoalType[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGoal(g)}
                  className={`min-h-[46px] text-left rounded-xl border p-2.5 ${
                    goal === g
                      ? 'border-emerald-700 bg-emerald-50/70 text-slate-900 dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-white'
                      : 'border-slate-200 text-slate-700 dark:border-slate-800 dark:text-slate-300'
                  }`}
                >
                  <div className="text-xs font-semibold">{GOAL_LABELS[g].label}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
            <div className="flex items-baseline justify-between">
              <span className="text-xs text-slate-600 dark:text-slate-400">
                BMR {preview.bmr} kkal · TDEE {preview.tdee} kkal
              </span>
              <span className="text-lg font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {preview.dailyCalorieTarget} kkal / hari
              </span>
            </div>
            <div className="mt-1.5 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
              Protein {preview.proteinTargetG}g · Karbo {preview.carbsTargetG}g · Lemak {preview.fatTargetG}g
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 py-3 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            <Check className="w-4 h-4" />
            <span>Simpan Target Gizi</span>
          </button>
        </form>
      </section>

      {/* Right: Dual-Mode AI BYOK & PWA Appearance */}
      <div className="lg:col-span-5 space-y-5">
        {/* Dual-Mode AI BYOK Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Koneksi AI (BYOK Opsional)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Mode aktif: {isByokActive ? 'BYOK Lokal (Mandiri)' : 'Proxy Server Terkelola'} · Model gemini-4-hydrogen
                </p>
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Di web preview, fitur AI otomatis berjalan melalui proxy server. Jika Anda memasang aplikasi sebagai{' '}
            <strong>Android APK mandiri</strong> atau ingin memakai kuota pribadi, masukkan Gemini API Key di bawah ini
            (disimpan lokal di IndexedDB perangkat).
          </p>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Gemini API Key (BYOK)
            </label>
            <div className="relative flex items-center">
              <input
                type={showKey ? 'text' : 'password'}
                value={byokInput}
                onChange={(e) => setByokInput(e.target.value)}
                placeholder="AIzaSy... (opsional)"
                autoComplete="off"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white pl-3.5 pr-11 text-sm font-mono dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
              <button
                type="button"
                onClick={() => setShowKey((s) => !s)}
                aria-label={showKey ? 'Sembunyikan API Key' : 'Tampilkan API Key'}
                className="absolute right-1.5 min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSaveByok}
              className="flex-1 min-h-[44px] rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
            >
              Simpan Kunci BYOK
            </button>
            {isByokActive && (
              <button
                type="button"
                onClick={handleClearByok}
                aria-label="Hapus kunci BYOK"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-amber-50 hover:text-amber-700 dark:border-slate-700 dark:text-slate-300"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </section>

        {/* Appearance & PWA Install Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Tampilan & Aplikasi</h2>

          <div className="flex items-center justify-between gap-3 py-1">
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">Tema Tampilan</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {profile.theme === 'dark' ? 'Mode Gelap Aktif' : 'Mode Terang Aktif'}
              </div>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {profile.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              <span>{profile.theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}</span>
            </button>
          </div>

          <PWAInstallButton variant="full" />
        </section>
      </div>
    </div>
  );
};
