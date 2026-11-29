export type Gender = 'male' | 'female';

export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active';

export type GoalType = 'lose' | 'maintain' | 'gain';

export type MealType = 'sarapan' | 'siang' | 'malam' | 'cemilan';

export type CookingMethod = 'rebus' | 'goreng' | 'santan' | 'bakar' | 'tumis' | 'mentah';

export type OilLevel = 'low' | 'standard' | 'oily';

export type FoodSource = 'ai_photo' | 'ai_text' | 'tkpi_manual' | 'ai_recommend';

export type FastingProtocol = '12:12' | '16:8' | '17:7' | '18:6' | '20:4' | 'custom';

export type FastingStatus = 'fasting' | 'completed';

export type FoodCategory =
  | 'Makanan Pokok'
  | 'Lauk Hewani'
  | 'Lauk Nabati'
  | 'Sayuran & Kuah'
  | 'Gorengan & Jajanan'
  | 'Minuman & Sambal';

export interface MacroValues {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  sodiumMg: number;
}

export interface UserProfile {
  id: 'default';
  name: string;
  gender: Gender;
  age: number;
  weightKg: number;
  heightCm: number;
  activityLevel: ActivityLevel;
  goal: GoalType;
  dailyCalorieTarget: number;
  proteinTargetG: number;
  carbsTargetG: number;
  fatTargetG: number;
  fastingProtocol: FastingProtocol;
  customFastingHours: number;
  byokApiKey: string;
  theme: 'light' | 'dark';
  onboardingCompleted: boolean;
  updatedAt: number;
}

export interface TkpiFood {
  id: string;
  name: string;
  aliases: string[];
  category: FoodCategory;
  per100g: MacroValues;
  defaultUnit: string;
  unitWeightG: number;
  cookingMethod: CookingMethod;
  isCustom?: boolean;
}

export interface FoodLogEntry {
  id: string;
  date: string; // YYYY-MM-DD
  mealType: MealType;
  source: FoodSource;
  name: string;
  portionLabel: string;
  grams: number;
  cookingMethod: CookingMethod;
  oilLevel: OilLevel;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  sugar: number;
  sodiumMg: number;
  basePer100g?: MacroValues;
  createdAt: number;
}

export interface FastingSession {
  id: string;
  protocol: FastingProtocol;
  startTime: number; // Unix timestamp ms
  targetEndTime: number; // Unix timestamp ms
  actualEndTime: number | null; // Unix timestamp ms when ended
  status: FastingStatus;
}

export interface AiDetectedItem {
  tempId: string;
  name: string;
  localUnit: string;
  unitCount: number;
  grams: number;
  cookingMethod: CookingMethod;
  oilLevel: OilLevel;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  sugar: number;
  sodiumMg: number;
  confidenceScore: number;
  basePer100g: MacroValues;
}

export interface AiAnalysisResult {
  dishSummary: string;
  clarificationQuestion: string | null;
  items: AiDetectedItem[];
  usedMode: 'proxy' | 'byok';
}

export interface MealComboRecommendation {
  title: string;
  venue: string;
  rationale: string;
  totalCalories: number;
  protein: number;
  carbs: number;
  fat: number;
  items: AiDetectedItem[];
}

export interface AiRecommendationResult {
  combos: MealComboRecommendation[];
  usedMode: 'proxy' | 'byok';
}
