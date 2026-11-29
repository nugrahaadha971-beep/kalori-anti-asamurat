import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Camera,
  MessageSquareText,
  Pencil,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  calculateScaledNutrition,
  COOKING_METHOD_LABELS,
  deriveBasePer100g,
  getRecentDates,
  MEAL_TYPE_LABELS,
  OIL_LEVEL_LABELS,
  summarizeLogs,
  supportsOilAdjustment,
} from '../lib/nutritionMath';
import type {
  FastingProtocol,
  FastingSession,
  FoodLogEntry,
  MealType,
  OilLevel,
  UserProfile,
} from '../types/nutrition';
import { FastingWindowCard } from './FastingWindowCard';

interface DashboardViewProps {
  profile: UserProfile;
  selectedDate: string;
  onSelectDate: (date: string) => void;
  logs: FoodLogEntry[];
  activeFastingSession: FastingSession | null;
  recentFastingSessions: FastingSession[];
  onChangeFastingProtocol: (protocol: FastingProtocol, customHours: number) => Promise<void>;
  onStartFasting: (params: {
    protocol: FastingProtocol;
    customHours: number;
    startTime?: number;
    targetEndTime?: number;
  }) => Promise<void>;
  onCompleteFasting: (sessionId: string, actualEndTime?: number) => Promise<void>;
  onUpdateFastingTimes: (
    sessionId: string,
    updates: { protocol?: FastingProtocol; startTime: number; targetEndTime: number }
  ) => Promise<void>;
  onUpdateLog: (entry: FoodLogEntry) => Promise<void>;
  onDeleteLog: (id: string) => Promise<void>;
  onNavigateToAi: (mode: 'photo' | 'text' | 'recommend', mealType?: MealType) => void;
  onNavigateToCatalog: () => void;
}

const MEAL_ORDER: MealType[] = ['sarapan', 'siang', 'malam', 'cemilan'];

export const DashboardView: React.FC<DashboardViewProps> = ({
  profile,
  selectedDate,
  onSelectDate,
  logs,
  activeFastingSession,
  recentFastingSessions,
  onChangeFastingProtocol,
  onStartFasting,
  onCompleteFasting,
  onUpdateFastingTimes,
  onUpdateLog,
  onDeleteLog,
  onNavigateToAi,
  onNavigateToCatalog,
}) => {
  const recentDates = useMemo(() => getRecentDates(7), []);
  const totals = useMemo(() => summarizeLogs(logs), [logs]);
  const [editingEntry, setEditingEntry] = useState<FoodLogEntry | null>(null);
  const [editGrams, setEditGrams] = useState<number>(100);
  const [editOil, setEditOil] = useState<OilLevel>('standard');
  const [editMealType, setEditMealType] = useState<MealType>('siang');

  const remainingCalories = profile.dailyCalorieTarget - totals.calories;
  const calProgress = Math.min(100, Math.round((totals.calories / Math.max(1, profile.dailyCalorieTarget)) * 100));
  const isNearOrOver = totals.calories >= profile.dailyCalorieTarget * 0.95;

  const ringRadius = 58;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (calProgress / 100) * ringCircumference;

  const openEditor = (entry: FoodLogEntry) => {
    setEditingEntry(entry);
    setEditGrams(entry.grams);
    setEditOil(entry.oilLevel);
    setEditMealType(entry.mealType);
  };

  const editedPreview = useMemo(() => {
    if (!editingEntry) return null;
    const base =
      editingEntry.basePer100g ??
      deriveBasePer100g({
        grams: editingEntry.grams,
        calories: editingEntry.calories,
        protein: editingEntry.protein,
        carbs: editingEntry.carbs,
        fat: editingEntry.fat,
        sugar: editingEntry.sugar,
        sodiumMg: editingEntry.sodiumMg,
      });
    return calculateScaledNutrition(base, editGrams, editingEntry.cookingMethod, editOil);
  }, [editingEntry, editGrams, editOil]);

  const handleSaveEdit = async () => {
    if (!editingEntry || !editedPreview) return;
    const base =
      editingEntry.basePer100g ??
      deriveBasePer100g({
        grams: editingEntry.grams,
        calories: editingEntry.calories,
        protein: editingEntry.protein,
        carbs: editingEntry.carbs,
        fat: editingEntry.fat,
        sugar: editingEntry.sugar,
        sodiumMg: editingEntry.sodiumMg,
      });

    await onUpdateLog({
      ...editingEntry,
      grams: Math.max(5, Math.round(editGrams)),
      oilLevel: editOil,
      mealType: editMealType,
      basePer100g: base,
      ...editedPreview,
    });
    setEditingEntry(null);
  };

  return (
    <div className="space-y-6">
      {/* Horizontal 7-Day Date Scroller */}
      <div className="flex items-center justify-between gap-2 overflow-x-auto no-scrollbar pb-1">
        {recentDates.map((d) => {
          const active = d.iso === selectedDate;
          return (
            <button
              key={d.iso}
              type="button"
              onClick={() => onSelectDate(d.iso)}
              className={`flex-1 min-w-[48px] min-h-[56px] flex flex-col items-center justify-center rounded-xl border transition-colors ${
                active
                  ? 'border-emerald-700 bg-emerald-700 text-white shadow-xs dark:border-emerald-600 dark:bg-emerald-600'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <span className={`text-[11px] font-medium ${active ? 'text-emerald-100' : 'text-slate-500 dark:text-slate-400'}`}>
                {d.isToday ? 'Hari Ini' : d.dayShort}
              </span>
              <span className="text-sm font-bold font-mono tabular-nums mt-0.5">{d.dayNum}</span>
            </button>
          );
        })}
      </div>

      {/* Main 2-Column Desktop Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Summary Ring, Macros, Fasting Window */}
        <div className="lg:col-span-5 space-y-5">
          {/* Calorie Budget Card */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">Ringkasan Kalori</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Target {profile.dailyCalorieTarget} kkal · {profile.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateToAi('recommend')}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:border-slate-700 dark:text-emerald-400 dark:hover:bg-emerald-950/40 whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Ide Lauk</span>
              </button>
            </div>

            <div className="mt-5 flex items-center gap-6">
              {/* SVG Calorie Ring */}
              <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
                <svg className="w-36 h-36 -rotate-90" viewBox="0 0 140 140" aria-hidden="true">
                  <circle
                    cx="70"
                    cy="70"
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="12"
                    className="text-slate-100 dark:text-slate-800"
                  />
                  <circle
                    cx="70"
                    cy="70"
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    className={`transition-all duration-300 ${
                      isNearOrOver ? 'text-amber-500' : 'text-emerald-700 dark:text-emerald-500'
                    }`}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
                  <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white leading-none">
                    {Math.abs(remainingCalories)}
                  </span>
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-1">
                    {remainingCalories >= 0 ? 'kkal tersisa' : 'kkal berlebih'}
                  </span>
                </div>
              </div>

              {/* Consumed vs Target Metrics */}
              <div className="flex-1 space-y-3">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Asupan Masuk</div>
                  <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                    {totals.calories} <span className="text-xs font-normal text-slate-500">kkal</span>
                  </div>
                </div>
                <div className="border-t border-slate-100 dark:border-slate-800 pt-2.5">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Status Harian</div>
                  <div
                    className={`text-xs font-semibold mt-0.5 ${
                      remainingCalories < 0
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {remainingCalories < 0
                      ? 'Sedikit di atas target · seimbangkan di makan berikutnya'
                      : calProgress >= 85
                        ? 'Mendekati target harian'
                        : 'Masih dalam jalur seimbang'}
                  </div>
                </div>
              </div>
            </div>

            {/* Macronutrients Progress Bars */}
            <div className="mt-6 grid grid-cols-3 gap-3 pt-5 border-t border-slate-100 dark:border-slate-800">
              {[
                {
                  label: 'Karbohidrat',
                  value: totals.carbs,
                  target: profile.carbsTargetG,
                  barColor: 'bg-amber-500',
                },
                {
                  label: 'Protein',
                  value: totals.protein,
                  target: profile.proteinTargetG,
                  barColor: 'bg-emerald-700 dark:bg-emerald-500',
                },
                {
                  label: 'Lemak',
                  value: totals.fat,
                  target: profile.fatTargetG,
                  barColor: 'bg-sky-600',
                },
              ].map((m) => {
                const pct = Math.min(100, Math.round((m.value / Math.max(1, m.target)) * 100));
                return (
                  <div key={m.label}>
                    <div className="text-xs font-medium text-slate-600 dark:text-slate-400 truncate">
                      {m.label}
                    </div>
                    <div className="mt-1 text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                      {m.value}
                      <span className="text-xs font-normal text-slate-500">/{m.target}g</span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div className={`h-full rounded-full ${m.barColor}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Sugar & Sodium Micronutrient Awareness */}
            <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
              <div className="font-mono tabular-nums">
                Gula:{' '}
                <span
                  className={
                    totals.sugar > 50
                      ? 'font-semibold text-amber-700 dark:text-amber-400'
                      : 'font-semibold text-slate-900 dark:text-white'
                  }
                >
                  {totals.sugar}g
                </span>{' '}
                / 50g
              </div>
              <div className="font-mono tabular-nums">
                Natrium:{' '}
                <span
                  className={
                    totals.sodiumMg > 2000
                      ? 'font-semibold text-amber-700 dark:text-amber-400'
                      : 'font-semibold text-slate-900 dark:text-white'
                  }
                >
                  {totals.sodiumMg}mg
                </span>{' '}
                / 2000mg
              </div>
            </div>
          </section>

          {/* Intermittent Fasting Window Card */}
          <FastingWindowCard
            profile={profile}
            activeSession={activeFastingSession}
            recentSessions={recentFastingSessions}
            onChangeProtocol={onChangeFastingProtocol}
            onStartFasting={onStartFasting}
            onCompleteFasting={onCompleteFasting}
            onUpdateSessionTimes={onUpdateFastingTimes}
          />
        </div>

        {/* Right Column: Quick Log Bar & Meal Timeline */}
        <div className="lg:col-span-7 space-y-5">
          {/* 3-Tap Quick Logging Hub */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Catat Makan Cepat</h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">Pilih cara tercepat</span>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => onNavigateToAi('photo')}
                className="min-h-[72px] flex flex-col items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-3 text-white transition-colors hover:bg-emerald-800"
              >
                <Camera className="w-5 h-5" />
                <span className="text-xs font-semibold whitespace-nowrap">Foto Piring AI</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateToAi('text')}
                className="min-h-[72px] flex flex-col items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                <MessageSquareText className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
                <span className="text-xs font-semibold whitespace-nowrap">Ketik Santai</span>
              </button>
              <button
                type="button"
                onClick={onNavigateToCatalog}
                className="min-h-[72px] flex flex-col items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                <BookOpen className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                <span className="text-xs font-semibold whitespace-nowrap">TKPI Offline</span>
              </button>
            </div>
          </section>

          {/* Meal Timeline */}
          <section className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Catatan Makan</h2>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {logs.length} item · {totals.calories} kkal
              </span>
            </div>

            {logs.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Belum ada catatan makan pada tanggal ini.
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Potret piring makan Anda atau ketik menu seperti &ldquo;nasi rames ayam goreng + es teh manis&rdquo;.
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigateToAi('photo')}
                    className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Foto Makanan Sekarang</span>
                  </button>
                  <button
                    type="button"
                    onClick={onNavigateToCatalog}
                    className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  >
                    <span>Cari di Katalog TKPI</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {MEAL_ORDER.map((mealKey) => {
                  const mealLogs = logs.filter((l) => l.mealType === mealKey);
                  if (mealLogs.length === 0) return null;
                  const mealCals = mealLogs.reduce((s, x) => s + x.calories, 0);

                  return (
                    <div key={mealKey} className="p-5">
                      <div className="flex items-center justify-between mb-3">
                        <h3 className="text-xs font-bold tracking-wide text-slate-500 dark:text-slate-400">
                          {MEAL_TYPE_LABELS[mealKey]}
                        </h3>
                        <span className="text-xs font-semibold font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {mealCals} kkal
                        </span>
                      </div>

                      <div className="space-y-3">
                        {mealLogs.map((entry) => (
                          <div key={entry.id} className="flex items-start justify-between gap-3 py-1">
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                                {entry.name}
                              </div>
                              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5">
                                <span>{entry.portionLabel}</span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">{entry.grams}g</span>
                                <span aria-hidden="true">·</span>
                                <span>{COOKING_METHOD_LABELS[entry.cookingMethod]}</span>
                                {supportsOilAdjustment(entry.cookingMethod) && entry.oilLevel !== 'standard' && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>{OIL_LEVEL_LABELS[entry.oilLevel]}</span>
                                  </>
                                )}
                              </div>
                              <div className="mt-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                                P {entry.protein}g · K {entry.carbs}g · L {entry.fat}g
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <span className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-white mr-1">
                                {entry.calories} <span className="text-[11px] font-normal text-slate-500">kkal</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => openEditor(entry)}
                                aria-label={`Edit ${entry.name}`}
                                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteLog(entry.id)}
                                aria-label={`Hapus ${entry.name}`}
                                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-amber-50 hover:text-amber-700 dark:hover:bg-amber-950/50 dark:hover:text-amber-400"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Edit Log Bottom Sheet / Modal */}
      {editingEntry && editedPreview && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">{editingEntry.name}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Sesuaikan berat gram, waktu makan, atau tingkat minyak
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingEntry(null)}
                aria-label="Tutup"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Berat Porsi (gram)
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditGrams((g) => Math.max(10, g - 25))}
                    className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 flex items-center justify-center font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  >
                    -25
                  </button>
                  <input
                    type="number"
                    min={5}
                    max={2000}
                    value={editGrams}
                    onChange={(e) => setEditGrams(Math.max(5, Number(e.target.value) || 5))}
                    className="flex-1 min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-center text-sm font-bold font-mono tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setEditGrams((g) => Math.min(2000, g + 25))}
                    className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 flex items-center justify-center font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  >
                    +25
                  </button>
                </div>
              </div>

              {supportsOilAdjustment(editingEntry.cookingMethod) && (
                <div>
                  <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Tingkat Minyak / Santan
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(['low', 'standard', 'oily'] as OilLevel[]).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setEditOil(lvl)}
                        className={`min-h-[44px] rounded-xl border px-2 py-2 text-xs font-semibold transition-colors ${
                          editOil === lvl
                            ? 'border-emerald-700 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-200'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {OIL_LEVEL_LABELS[lvl]}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Waktu Makan
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {MEAL_ORDER.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setEditMealType(m)}
                      className={`min-h-[40px] rounded-xl border px-2 text-xs font-semibold transition-colors ${
                        editMealType === m
                          ? 'border-emerald-700 bg-emerald-700 text-white'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {MEAL_TYPE_LABELS[m]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 p-3.5 flex items-center justify-between text-xs dark:bg-slate-950">
                <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  P {editedPreview.protein}g · K {editedPreview.carbs}g · L {editedPreview.fat}g
                </span>
                <span className="text-base font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                  {editedPreview.calories} kkal
                </span>
              </div>

              <button
                type="button"
                onClick={handleSaveEdit}
                className="w-full min-h-[48px] rounded-xl bg-emerald-700 py-3 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors"
              >
                Simpan Perubahan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
