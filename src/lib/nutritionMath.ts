import type {
  ActivityLevel,
  CookingMethod,
  FastingProtocol,
  FoodLogEntry,
  Gender,
  GoalType,
  MacroValues,
  MealType,
  OilLevel,
} from '../types/nutrition';

export const ACTIVITY_LABELS: Record<ActivityLevel, { label: string; desc: string; factor: number }> = {
  sedentary: { label: 'Kurang Aktif', desc: 'Kerja meja, minim olahraga', factor: 1.2 },
  light: { label: 'Aktif Ringan', desc: 'Jalan santai / olahraga 1–3x seminggu', factor: 1.375 },
  moderate: { label: 'Aktif Sedang', desc: 'Olahraga rutin 3–5x seminggu', factor: 1.55 },
  active: { label: 'Sangat Aktif', desc: 'Aktivitas fisik berat / 6–7x seminggu', factor: 1.725 },
};

export const GOAL_LABELS: Record<GoalType, { label: string; desc: string; delta: number }> = {
  lose: { label: 'Turun Berat Badan', desc: 'Defisit lembut ~450 kkal/hari', delta: -450 },
  maintain: { label: 'Jaga Berat Badan', desc: 'Seimbang sesuai kebutuhan harian', delta: 0 },
  gain: { label: 'Naik Massa Otot', desc: 'Surplus terkontrol ~350 kkal/hari', delta: 350 },
};

export const MEAL_TYPE_LABELS: Record<MealType, string> = {
  sarapan: 'Sarapan',
  siang: 'Makan Siang',
  malam: 'Makan Malam',
  cemilan: 'Cemilan',
};

export const COOKING_METHOD_LABELS: Record<CookingMethod, string> = {
  rebus: 'Rebus / Kukus',
  goreng: 'Goreng',
  santan: 'Bersantan / Gulai',
  bakar: 'Bakar / Panggang',
  tumis: 'Tumis',
  mentah: 'Segar / Mentah',
};

export const OIL_LEVEL_LABELS: Record<OilLevel, string> = {
  low: 'Ditiriskan / Air Fryer',
  standard: 'Standar',
  oily: 'Berminyak / Kuah Kental',
};

export const FASTING_PROTOCOLS: Record<
  FastingProtocol,
  { label: string; fastingHours: number; eatingHours: number; desc: string }
> = {
  '12:12': { label: '12:12', fastingHours: 12, eatingHours: 12, desc: 'Pemula · 12 jam puasa' },
  '16:8': { label: '16:8', fastingHours: 16, eatingHours: 8, desc: 'Populer · 16 jam puasa' },
  '17:7': { label: '17:7', fastingHours: 17, eatingHours: 7, desc: 'Menengah · 17 jam puasa' },
  '18:6': { label: '18:6', fastingHours: 18, eatingHours: 6, desc: 'Intensif · 18 jam puasa' },
  '20:4': { label: '20:4', fastingHours: 20, eatingHours: 4, desc: 'Warrior · 20 jam puasa' },
  custom: { label: 'Custom', fastingHours: 14, eatingHours: 10, desc: 'Atur durasi sendiri' },
};

export function getProtocolFastingHours(protocol: FastingProtocol, customHours: number): number {
  if (protocol === 'custom') {
    return Math.max(1, Math.min(48, customHours || 14));
  }
  return FASTING_PROTOCOLS[protocol].fastingHours;
}

export function formatDurationHms(ms: number): string {
  const safeSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;
  return [hours, minutes, seconds].map((v) => String(v).padStart(2, '0')).join(':');
}

export function formatClockTimeId(ts: number): string {
  return new Date(ts).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDayClockId(ts: number): string {
  const date = new Date(ts);
  const todayIso = getTodayIsoDate();
  const targetIso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const timeStr = formatClockTimeId(ts);
  if (targetIso === todayIso) return `Hari ini, ${timeStr}`;
  const dayLabel = date.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' });
  return `${dayLabel}, ${timeStr}`;
}

export function toLocalDateTimeInputValue(ts: number): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day}T${hh}:${mm}`;
}

export function fromLocalDateTimeInputValue(val: string): number | null {
  if (!val) return null;
  const parsed = new Date(val).getTime();
  return Number.isNaN(parsed) ? null : parsed;
}

export function calculateTdeeTargets(params: {
  gender: Gender;
  age: number;
  weightKg: number;
  heightCm: number;
  activityLevel: ActivityLevel;
  goal: GoalType;
}) {
  const { gender, age, weightKg, heightCm, activityLevel, goal } = params;
  const bmr =
    gender === 'male'
      ? 10 * weightKg + 6.25 * heightCm - 5 * age + 5
      : 10 * weightKg + 6.25 * heightCm - 5 * age - 161;

  const tdee = Math.round(bmr * ACTIVITY_LABELS[activityLevel].factor);
  const rawTarget = tdee + GOAL_LABELS[goal].delta;
  const minSafe = gender === 'male' ? 1400 : 1200;
  const dailyCalorieTarget = Math.max(minSafe, Math.round(rawTarget / 10) * 10);

  const proteinTargetG = Math.round(
    Math.min(Math.max(weightKg * (goal === 'gain' ? 1.7 : 1.35), (dailyCalorieTarget * 0.2) / 4), (dailyCalorieTarget * 0.3) / 4)
  );
  const fatTargetG = Math.round((dailyCalorieTarget * 0.27) / 9);
  const carbsTargetG = Math.max(80, Math.round((dailyCalorieTarget - proteinTargetG * 4 - fatTargetG * 9) / 4));

  return {
    bmr: Math.round(bmr),
    tdee,
    dailyCalorieTarget,
    proteinTargetG,
    carbsTargetG,
    fatTargetG,
  };
}

export function supportsOilAdjustment(method: CookingMethod): boolean {
  return method === 'goreng' || method === 'tumis' || method === 'santan';
}

export function calculateScaledNutrition(
  per100g: MacroValues,
  grams: number,
  cookingMethod: CookingMethod,
  oilLevel: OilLevel
): {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  sugar: number;
  sodiumMg: number;
} {
  const ratio = Math.max(0, grams) / 100;
  const baseProtein = per100g.protein * ratio;
  const baseCarbs = per100g.carbs * ratio;
  const baseFat = per100g.fat * ratio;
  const baseSugar = per100g.sugar * ratio;
  const baseSodium = per100g.sodiumMg * ratio;

  let fatMultiplier = 1;
  if (supportsOilAdjustment(cookingMethod)) {
    if (oilLevel === 'low') fatMultiplier = 0.68;
    else if (oilLevel === 'oily') fatMultiplier = 1.32;
  }

  const adjustedFat = baseFat * fatMultiplier;
  const fatDeltaKcal = (adjustedFat - baseFat) * 9;
  const adjustedCalories = Math.max(0, per100g.calories * ratio + fatDeltaKcal);

  return {
    calories: Math.round(adjustedCalories),
    protein: Math.round(baseProtein * 10) / 10,
    carbs: Math.round(baseCarbs * 10) / 10,
    fat: Math.round(adjustedFat * 10) / 10,
    sugar: Math.round(baseSugar * 10) / 10,
    sodiumMg: Math.round(baseSodium),
  };
}

export function deriveBasePer100g(item: {
  grams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  sugar: number;
  sodiumMg: number;
}): MacroValues {
  const safeGrams = Math.max(1, item.grams);
  const factor = 100 / safeGrams;
  return {
    calories: Math.round(item.calories * factor),
    protein: Math.round(item.protein * factor * 10) / 10,
    carbs: Math.round(item.carbs * factor * 10) / 10,
    fat: Math.round(item.fat * factor * 10) / 10,
    fiber: 0,
    sugar: Math.round(item.sugar * factor * 10) / 10,
    sodiumMg: Math.round(item.sodiumMg * factor),
  };
}

export function summarizeLogs(logs: FoodLogEntry[]) {
  return logs.reduce(
    (acc, item) => ({
      calories: acc.calories + item.calories,
      protein: Math.round((acc.protein + item.protein) * 10) / 10,
      carbs: Math.round((acc.carbs + item.carbs) * 10) / 10,
      fat: Math.round((acc.fat + item.fat) * 10) / 10,
      sugar: Math.round((acc.sugar + item.sugar) * 10) / 10,
      sodiumMg: acc.sodiumMg + item.sodiumMg,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0, sugar: 0, sodiumMg: 0 }
  );
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getRecentDates(days = 7): Array<{ iso: string; dayShort: string; dayNum: string; isToday: boolean }> {
  const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  const todayIso = getTodayIsoDate();
  const list: Array<{ iso: string; dayShort: string; dayNum: string; isToday: boolean }> = [];

  for (let i = days - 1; i >= 0; i--) {
    const dt = new Date();
    dt.setDate(dt.getDate() - i);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    const iso = `${y}-${m}-${d}`;
    list.push({
      iso,
      dayShort: dayNames[dt.getDay()],
      dayNum: String(dt.getDate()),
      isToday: iso === todayIso,
    });
  }
  return list;
}

export function inferCurrentMealType(): MealType {
  const hour = new Date().getHours();
  if (hour >= 4 && hour < 10) return 'sarapan';
  if (hour >= 10 && hour < 15) return 'siang';
  if (hour >= 17 && hour < 22) return 'malam';
  return 'cemilan';
}
