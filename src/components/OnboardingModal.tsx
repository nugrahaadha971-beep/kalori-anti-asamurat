import React, { useMemo, useState } from 'react';
import { ArrowRight, Calculator, Check } from 'lucide-react';
import {
  ACTIVITY_LABELS,
  calculateTdeeTargets,
  GOAL_LABELS,
} from '../lib/nutritionMath';
import type { ActivityLevel, Gender, GoalType, UserProfile } from '../types/nutrition';

interface OnboardingModalProps {
  initialProfile: UserProfile;
  onComplete: (updated: Partial<UserProfile>) => Promise<void>;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({ initialProfile, onComplete }) => {
  const [name, setName] = useState(initialProfile.name === 'Sahabat Nusantara' ? '' : initialProfile.name);
  const [gender, setGender] = useState<Gender>(initialProfile.gender);
  const [age, setAge] = useState(initialProfile.age);
  const [weightKg, setWeightKg] = useState(initialProfile.weightKg);
  const [heightCm, setHeightCm] = useState(initialProfile.heightCm);
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(initialProfile.activityLevel);
  const [goal, setGoal] = useState<GoalType>(initialProfile.goal);
  const [saving, setSaving] = useState(false);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onComplete({
        name: name.trim() || 'Sahabat Nusantara',
        gender,
        age: Math.max(12, Math.min(90, age || 25)),
        weightKg: Math.max(30, Math.min(200, weightKg || 65)),
        heightCm: Math.max(120, Math.min(220, heightCm || 168)),
        activityLevel,
        goal,
        dailyCalorieTarget: preview.dailyCalorieTarget,
        proteinTargetG: preview.proteinTargetG,
        carbsTargetG: preview.carbsTargetG,
        fatTargetG: preview.fatTargetG,
        onboardingCompleted: true,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-xl rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center gap-2.5 text-emerald-700 dark:text-emerald-400">
          <Calculator className="w-5 h-5" />
          <span className="text-xs font-semibold tracking-wide">Target Gizi Harian</span>
        </div>

        <h2 className="mt-2 text-xl sm:text-2xl font-bold text-slate-900 dark:text-white text-balance">
          Atur kebutuhan kalori harian Anda
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Data ini disimpan lokal di perangkat Anda untuk menghitung TDEE dan menyesuaikan rekomendasi menu Nusantara.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Nama Panggilan (Opsional)
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Adha"
              className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-hidden dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Jenis Kelamin
              </span>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                {(['male', 'female'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGender(g)}
                    className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                      gender === g
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                    }`}
                  >
                    {g === 'male' ? 'Pria' : 'Wanita'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Usia (tahun)
              </label>
              <input
                type="number"
                min={12}
                max={90}
                value={age}
                onChange={(e) => setAge(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-mono tabular-nums text-slate-900 focus:border-emerald-700 focus:outline-hidden dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Berat Badan (kg)
              </label>
              <input
                type="number"
                min={30}
                max={200}
                value={weightKg}
                onChange={(e) => setWeightKg(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-mono tabular-nums text-slate-900 focus:border-emerald-700 focus:outline-hidden dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Tinggi Badan (cm)
              </label>
              <input
                type="number"
                min={120}
                max={220}
                value={heightCm}
                onChange={(e) => setHeightCm(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-mono tabular-nums text-slate-900 focus:border-emerald-700 focus:outline-hidden dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Tingkat Aktivitas Harian
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(ACTIVITY_LABELS) as ActivityLevel[]).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setActivityLevel(lvl)}
                  className={`min-h-[48px] text-left rounded-xl border p-2.5 transition-colors ${
                    activityLevel === lvl
                      ? 'border-emerald-700 bg-emerald-50/70 text-slate-900 dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
                  }`}
                >
                  <div className="text-xs font-semibold">{ACTIVITY_LABELS[lvl].label}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {ACTIVITY_LABELS[lvl].desc}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Tujuan Utama
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(GOAL_LABELS) as GoalType[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGoal(g)}
                  className={`min-h-[48px] text-left rounded-xl border p-2.5 transition-colors ${
                    goal === g
                      ? 'border-emerald-700 bg-emerald-50/70 text-slate-900 dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
                  }`}
                >
                  <div className="text-xs font-semibold">{GOAL_LABELS[g].label}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {GOAL_LABELS[g].desc}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Estimasi Target Harian (TDEE {preview.tdee} kkal)
              </span>
              <span className="text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {preview.dailyCalorieTarget} kkal
              </span>
            </div>
            <div className="mt-2 flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
              <span>Protein {preview.proteinTargetG} g</span>
              <span aria-hidden="true">·</span>
              <span>Karbo {preview.carbsTargetG} g</span>
              <span aria-hidden="true">·</span>
              <span>Lemak {preview.fatTargetG} g</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-60"
            >
              <Check className="w-4 h-4" />
              <span>Simpan Target & Mulai</span>
            </button>
            <button
              type="button"
              onClick={() => onComplete({ onboardingCompleted: true })}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <span>Lewati</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
