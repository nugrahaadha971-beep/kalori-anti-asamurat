import { getProfile } from '../db/database';
import type {
  AiAnalysisResult,
  AiDetectedItem,
  AiRecommendationResult,
  CookingMethod,
  MealComboRecommendation,
  OilLevel,
} from '../types/nutrition';
import {
  FOOD_ANALYSIS_SCHEMA,
  FOOD_DECOMPOSITION_SYSTEM_INSTRUCTION,
  GEMINI_MODEL,
  RECOMMENDATION_SCHEMA,
  RECOMMENDATION_SYSTEM_INSTRUCTION,
} from './aiPrompts';
import { deriveBasePer100g } from './nutritionMath';

interface RawAiItem {
  name?: string;
  localUnit?: string;
  unitCount?: number;
  grams?: number;
  cookingMethod?: string;
  oilLevel?: string;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  sugar?: number;
  sodiumMg?: number;
  confidenceScore?: number;
}

const VALID_METHODS: CookingMethod[] = ['goreng', 'santan', 'bakar', 'rebus', 'tumis', 'mentah'];
const VALID_OILS: OilLevel[] = ['low', 'standard', 'oily'];

function normalizeItem(raw: RawAiItem, idx: number): AiDetectedItem {
  const grams = Math.max(5, Math.round(Number(raw.grams) || 100));
  const unitCount = Math.max(0.25, Math.round((Number(raw.unitCount) || 1) * 10) / 10);
  const cookingMethod: CookingMethod = VALID_METHODS.includes(raw.cookingMethod as CookingMethod)
    ? (raw.cookingMethod as CookingMethod)
    : 'rebus';
  const oilLevel: OilLevel = VALID_OILS.includes(raw.oilLevel as OilLevel)
    ? (raw.oilLevel as OilLevel)
    : 'standard';

  const calories = Math.max(0, Math.round(Number(raw.calories) || 0));
  const protein = Math.max(0, Math.round((Number(raw.protein) || 0) * 10) / 10);
  const carbs = Math.max(0, Math.round((Number(raw.carbs) || 0) * 10) / 10);
  const fat = Math.max(0, Math.round((Number(raw.fat) || 0) * 10) / 10);
  const sugar = Math.max(0, Math.round((Number(raw.sugar) || 0) * 10) / 10);
  const sodiumMg = Math.max(0, Math.round(Number(raw.sodiumMg) || 0));
  const confidenceScore = Math.min(100, Math.max(20, Math.round(Number(raw.confidenceScore) || 85)));

  return {
    tempId: `ai-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    name: (raw.name || 'Makanan Indonesia').trim(),
    localUnit: (raw.localUnit || 'porsi').trim(),
    unitCount,
    grams,
    cookingMethod,
    oilLevel,
    calories,
    protein,
    carbs,
    fat,
    sugar,
    sodiumMg,
    confidenceScore,
    basePer100g: deriveBasePer100g({ grams, calories, protein, carbs, fat, sugar, sodiumMg }),
  };
}

function isStandaloneCapacitorEnv(): boolean {
  if (typeof window === 'undefined') return false;
  const proto = window.location.protocol;
  return proto === 'capacitor:' || proto === 'file:' || Boolean((window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.());
}

async function callClientByokGemini(apiKey: string, payload: {
  mode: 'scan' | 'text' | 'recommend';
  imageBase64?: string;
  mimeType?: string;
  note?: string;
  text?: string;
  remainingCalories?: number;
  remainingProtein?: number;
  remainingCarbs?: number;
  remainingFat?: number;
  venueStyle?: string;
}) {
  const { GoogleGenAI, ThinkingLevel } = await import('@google/genai');
  const ai = new GoogleGenAI({ apiKey });

  if (payload.mode === 'scan') {
    const promptText = payload.note?.trim()
      ? `Analisis foto makanan Indonesia ini dan pecah semua komponen lauk, nasi, kuah, sambal, atau minuman yang terlihat. Catatan tambahan pengguna: "${payload.note.trim()}".`
      : 'Analisis foto makanan Indonesia ini dan pecah semua komponen lauk, nasi, kuah, sambal, atau minuman yang terlihat.';

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: payload.mimeType || 'image/jpeg',
              data: payload.imageBase64 || '',
            },
          },
          { text: promptText },
        ],
      },
      config: {
        systemInstruction: FOOD_DECOMPOSITION_SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: FOOD_ANALYSIS_SCHEMA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });
    return JSON.parse((response.text ?? '{}').trim());
  }

  if (payload.mode === 'text') {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: `Urai catatan makan bahasa Indonesia berikut menjadi daftar item nutrisi terstruktur sesuai porsi lokal:\n"${(payload.text || '').trim()}"`,
      config: {
        systemInstruction: FOOD_DECOMPOSITION_SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: FOOD_ANALYSIS_SCHEMA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });
    return JSON.parse((response.text ?? '{}').trim());
  }

  const recPrompt = `Sisa anggaran nutrisi pengguna hari ini:
- Sisa Kalori: ${Math.max(150, Math.round(payload.remainingCalories ?? 500))} kkal
- Sisa Target Protein: ${Math.max(5, Math.round(payload.remainingProtein ?? 25))} g
- Sisa Target Karbohidrat: ${Math.max(10, Math.round(payload.remainingCarbs ?? 60))} g
- Sisa Target Lemak: ${Math.max(5, Math.round(payload.remainingFat ?? 15))} g
- Preferensi Tempat Makan: ${payload.venueStyle || 'Warteg'}

Berikan 3 pilihan kombinasi menu Indonesia yang lezat, mudah ditemukan, dan pas dengan sisa kalori tersebut.`;

  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: recPrompt,
    config: {
      systemInstruction: RECOMMENDATION_SYSTEM_INSTRUCTION,
      responseMimeType: 'application/json',
      responseSchema: RECOMMENDATION_SCHEMA,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });
  return JSON.parse((response.text ?? '{}').trim());
}

async function postToProxy(endpoint: string, body: unknown) {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('PROXY_UNAVAILABLE');
  }

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `Permintaan AI gagal (${res.status})`);
  }
  return data;
}

export async function scanFoodImage(params: {
  imageBase64: string;
  mimeType: string;
  note?: string;
}): Promise<AiAnalysisResult> {
  if (!navigator.onLine) {
    throw new Error('Perangkat sedang offline. Gunakan tab Katalog TKPI untuk mencatat makanan tanpa internet.');
  }

  const profile = await getProfile();
  const byok = profile.byokApiKey.trim();

  if (byok) {
    const raw = await callClientByokGemini(byok, { mode: 'scan', ...params });
    return {
      dishSummary: raw.dishSummary || 'Hasil Analisis Foto',
      clarificationQuestion: raw.clarificationQuestion?.trim() || null,
      items: Array.isArray(raw.items) ? raw.items.map(normalizeItem) : [],
      usedMode: 'byok',
    };
  }

  if (isStandaloneCapacitorEnv()) {
    throw new Error('Mode APK standalone memerlukan Gemini API Key (BYOK). Silakan isi di menu Profil & Pengaturan.');
  }

  try {
    const raw = await postToProxy('/api/ai/scan-food', params);
    return {
      dishSummary: raw.dishSummary || 'Hasil Analisis Foto',
      clarificationQuestion: raw.clarificationQuestion?.trim() || null,
      items: Array.isArray(raw.items) ? raw.items.map(normalizeItem) : [],
      usedMode: 'proxy',
    };
  } catch (err) {
    if (err instanceof Error && (err.message === 'PROXY_UNAVAILABLE' || err.message.includes('Failed to fetch'))) {
      throw new Error('Server proxy tidak tersedia. Masukkan Gemini API Key (BYOK) di menu Profil untuk menjalankan AI langsung.');
    }
    throw err;
  }
}

export async function parseFoodText(text: string): Promise<AiAnalysisResult> {
  if (!navigator.onLine) {
    throw new Error('Perangkat sedang offline. Gunakan tab Katalog TKPI untuk pencatatan offline.');
  }

  const profile = await getProfile();
  const byok = profile.byokApiKey.trim();

  if (byok) {
    const raw = await callClientByokGemini(byok, { mode: 'text', text });
    return {
      dishSummary: raw.dishSummary || 'Hasil Uraian Catatan Makan',
      clarificationQuestion: raw.clarificationQuestion?.trim() || null,
      items: Array.isArray(raw.items) ? raw.items.map(normalizeItem) : [],
      usedMode: 'byok',
    };
  }

  if (isStandaloneCapacitorEnv()) {
    throw new Error('Mode APK standalone memerlukan Gemini API Key (BYOK). Silakan isi di menu Profil & Pengaturan.');
  }

  try {
    const raw = await postToProxy('/api/ai/parse-text', { text });
    return {
      dishSummary: raw.dishSummary || 'Hasil Uraian Catatan Makan',
      clarificationQuestion: raw.clarificationQuestion?.trim() || null,
      items: Array.isArray(raw.items) ? raw.items.map(normalizeItem) : [],
      usedMode: 'proxy',
    };
  } catch (err) {
    if (err instanceof Error && (err.message === 'PROXY_UNAVAILABLE' || err.message.includes('Failed to fetch'))) {
      throw new Error('Server proxy tidak tersedia. Masukkan Gemini API Key (BYOK) di menu Profil untuk menjalankan AI langsung.');
    }
    throw err;
  }
}

export async function recommendMeals(params: {
  remainingCalories: number;
  remainingProtein: number;
  remainingCarbs: number;
  remainingFat: number;
  venueStyle: string;
}): Promise<AiRecommendationResult> {
  if (!navigator.onLine) {
    throw new Error('Perangkat sedang offline. Fitur rekomendasi AI membutuhkan koneksi internet.');
  }

  const profile = await getProfile();
  const byok = profile.byokApiKey.trim();

  const formatCombos = (rawCombos: unknown[]): MealComboRecommendation[] =>
    rawCombos.map((c: unknown) => {
      const combo = c as Record<string, unknown>;
      const items = Array.isArray(combo.items) ? combo.items.map((item, i) => normalizeItem(item as RawAiItem, i)) : [];
      return {
        title: String(combo.title || 'Paket Menu Nusantara'),
        venue: String(combo.venue || params.venueStyle),
        rationale: String(combo.rationale || ''),
        totalCalories: Math.round(Number(combo.totalCalories) || items.reduce((s, x) => s + x.calories, 0)),
        protein: Math.round(Number(combo.protein) || items.reduce((s, x) => s + x.protein, 0)),
        carbs: Math.round(Number(combo.carbs) || items.reduce((s, x) => s + x.carbs, 0)),
        fat: Math.round(Number(combo.fat) || items.reduce((s, x) => s + x.fat, 0)),
        items,
      };
    });

  if (byok) {
    const raw = await callClientByokGemini(byok, { mode: 'recommend', ...params });
    return {
      combos: Array.isArray(raw.combos) ? formatCombos(raw.combos) : [],
      usedMode: 'byok',
    };
  }

  if (isStandaloneCapacitorEnv()) {
    throw new Error('Mode APK standalone memerlukan Gemini API Key (BYOK). Silakan isi di menu Profil & Pengaturan.');
  }

  try {
    const raw = await postToProxy('/api/ai/recommend', params);
    return {
      combos: Array.isArray(raw.combos) ? formatCombos(raw.combos) : [],
      usedMode: 'proxy',
    };
  } catch (err) {
    if (err instanceof Error && (err.message === 'PROXY_UNAVAILABLE' || err.message.includes('Failed to fetch'))) {
      throw new Error('Server proxy tidak tersedia. Masukkan Gemini API Key (BYOK) di menu Profil untuk menjalankan AI langsung.');
    }
    throw err;
  }
}
