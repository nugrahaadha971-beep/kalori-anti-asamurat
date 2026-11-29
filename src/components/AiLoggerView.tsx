import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  Camera,
  Check,
  ImagePlus,
  Loader2,
  MessageSquareText,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { searchTkpiFoods } from '../db/database';
import { parseFoodText, recommendMeals, scanFoodImage } from '../lib/aiClient';
import { compressFoodImage, type CompressedImageResult } from '../lib/imageCompression';
import {
  calculateScaledNutrition,
  COOKING_METHOD_LABELS,
  inferCurrentMealType,
  MEAL_TYPE_LABELS,
  OIL_LEVEL_LABELS,
  summarizeLogs,
  supportsOilAdjustment,
} from '../lib/nutritionMath';
import type {
  AiDetectedItem,
  FoodLogEntry,
  MealComboRecommendation,
  MealType,
  OilLevel,
  TkpiFood,
  UserProfile,
} from '../types/nutrition';

interface AiLoggerViewProps {
  initialMode: 'photo' | 'text' | 'recommend';
  selectedDate: string;
  profile: UserProfile;
  logs: FoodLogEntry[];
  onSaveLogs: (entries: FoodLogEntry[]) => Promise<void>;
  onGoToProfile: () => void;
}

const TEXT_EXAMPLES = [
  'Sarapan bubur ayam komplit tanpa kacang dan sate usus 2 tusuk',
  'Nasi padang 1 centong, rendang sapi, gulai nangka, dan sambal ijo',
  'Nasi goreng kampung pakai telur ceplok plus es teh manis',
  'Makan siang warteg nasi putih, ayam goreng paha, tempe orek, dan tumis kangkung',
];

const VENUE_STYLES = ['Warteg', 'Nasi Padang', 'Angkringan / Kaki Lima', 'Masakan Rumah', 'Kantin / Bebas'];

export const AiLoggerView: React.FC<AiLoggerViewProps> = ({
  initialMode,
  selectedDate,
  profile,
  logs,
  onSaveLogs,
  onGoToProfile,
}) => {
  const [mode, setMode] = useState<'photo' | 'text' | 'recommend'>(initialMode);
  const [mealType, setMealType] = useState<MealType>(inferCurrentMealType());

  // Photo scanner state
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const [compressedImg, setCompressedImg] = useState<CompressedImageResult | null>(null);
  const [photoNote, setPhotoNote] = useState('');

  // Text logger state
  const [textInput, setTextInput] = useState('');

  // Shared AI result / review state
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [dishSummary, setDishSummary] = useState('');
  const [clarification, setClarification] = useState<string | null>(null);
  const [reviewItems, setReviewItems] = useState<AiDetectedItem[]>([]);
  const [resultSource, setResultSource] = useState<'ai_photo' | 'ai_text'>('ai_photo');
  const [usedMode, setUsedMode] = useState<'proxy' | 'byok' | null>(null);

  // Swap with TKPI modal state
  const [swapTargetId, setSwapTargetId] = useState<string | null>(null);
  const [swapQuery, setSwapQuery] = useState('');
  const [swapResults, setSwapResults] = useState<TkpiFood[]>([]);

  // Recommendation state
  const [venueStyle, setVenueStyle] = useState('Warteg');
  const [combos, setCombos] = useState<MealComboRecommendation[]>([]);

  const totals = useMemo(() => summarizeLogs(logs), [logs]);
  const remainingCalories = profile.dailyCalorieTarget - totals.calories;
  const remainingProtein = profile.proteinTargetG - totals.protein;
  const remainingCarbs = profile.carbsTargetG - totals.carbs;
  const remainingFat = profile.fatTargetG - totals.fat;

  const reviewTotals = useMemo(
    () =>
      reviewItems.reduce(
        (acc, item) => ({
          calories: acc.calories + item.calories,
          protein: Math.round((acc.protein + item.protein) * 10) / 10,
          carbs: Math.round((acc.carbs + item.carbs) * 10) / 10,
          fat: Math.round((acc.fat + item.fat) * 10) / 10,
        }),
        { calories: 0, protein: 0, carbs: 0, fat: 0 }
      ),
    [reviewItems]
  );

  const handleFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    try {
      const compressed = await compressFoodImage(file);
      setCompressedImg(compressed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses foto.');
    }
  };

  const handleAnalyzePhoto = async () => {
    if (!compressedImg) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await scanFoodImage({
        imageBase64: compressedImg.base64,
        mimeType: compressedImg.mimeType,
        note: photoNote,
      });
      setDishSummary(res.dishSummary);
      setClarification(res.clarificationQuestion);
      setReviewItems(res.items);
      setResultSource('ai_photo');
      setUsedMode(res.usedMode);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Analisis foto gagal.');
    } finally {
      setLoading(false);
    }
  };

  const handleAnalyzeText = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!textInput.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await parseFoodText(textInput);
      setDishSummary(res.dishSummary);
      setClarification(res.clarificationQuestion);
      setReviewItems(res.items);
      setResultSource('ai_text');
      setUsedMode(res.usedMode);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengurai teks makanan.');
    } finally {
      setLoading(false);
    }
  };

  const handleFetchRecommendations = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await recommendMeals({
        remainingCalories,
        remainingProtein,
        remainingCarbs,
        remainingFat,
        venueStyle,
      });
      setCombos(res.combos);
      setUsedMode(res.usedMode);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat rekomendasi menu.');
    } finally {
      setLoading(false);
    }
  };

  const updateItemGrams = (tempId: string, nextGrams: number) => {
    const safeGrams = Math.max(5, Math.min(2500, Math.round(nextGrams)));
    setReviewItems((prev) =>
      prev.map((item) => {
        if (item.tempId !== tempId) return item;
        const ratio = safeGrams / Math.max(1, item.grams);
        const scaled = calculateScaledNutrition(item.basePer100g, safeGrams, item.cookingMethod, item.oilLevel);
        return {
          ...item,
          grams: safeGrams,
          unitCount: Math.max(0.25, Math.round(item.unitCount * ratio * 10) / 10),
          ...scaled,
        };
      })
    );
  };

  const updateItemOil = (tempId: string, nextOil: OilLevel) => {
    setReviewItems((prev) =>
      prev.map((item) => {
        if (item.tempId !== tempId) return item;
        const scaled = calculateScaledNutrition(item.basePer100g, item.grams, item.cookingMethod, nextOil);
        return {
          ...item,
          oilLevel: nextOil,
          ...scaled,
        };
      })
    );
  };

  const removeReviewItem = (tempId: string) => {
    setReviewItems((prev) => prev.filter((item) => item.tempId !== tempId));
  };

  const openSwapModal = async (tempId: string, initialSearch: string) => {
    setSwapTargetId(tempId);
    const seedQ = initialSearch.split(' ').slice(0, 2).join(' ');
    setSwapQuery(seedQ);
    const matches = await searchTkpiFoods(seedQ);
    setSwapResults(matches.length > 0 ? matches : await searchTkpiFoods(''));
  };

  const handleSwapSearch = async (q: string) => {
    setSwapQuery(q);
    setSwapResults(await searchTkpiFoods(q));
  };

  const applySwapFood = (food: TkpiFood) => {
    if (!swapTargetId) return;
    setReviewItems((prev) =>
      prev.map((item) => {
        if (item.tempId !== swapTargetId) return item;
        const grams = food.unitWeightG;
        const scaled = calculateScaledNutrition(food.per100g, grams, food.cookingMethod, 'standard');
        return {
          ...item,
          name: food.name,
          localUnit: food.defaultUnit,
          unitCount: 1,
          grams,
          cookingMethod: food.cookingMethod,
          oilLevel: 'standard',
          basePer100g: food.per100g,
          confidenceScore: 100,
          ...scaled,
        };
      })
    );
    setSwapTargetId(null);
  };

  const handleSaveReviewItems = async () => {
    if (reviewItems.length === 0) return;
    const now = Date.now();
    const entries: FoodLogEntry[] = reviewItems.map((item, idx) => ({
      id: `log-${now}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      date: selectedDate,
      mealType,
      source: resultSource,
      name: item.name,
      portionLabel: `${item.unitCount} ${item.localUnit}`,
      grams: item.grams,
      cookingMethod: item.cookingMethod,
      oilLevel: item.oilLevel,
      calories: item.calories,
      protein: item.protein,
      carbs: item.carbs,
      fat: item.fat,
      sugar: item.sugar,
      sodiumMg: item.sodiumMg,
      basePer100g: item.basePer100g,
      createdAt: now + idx,
    }));

    await onSaveLogs(entries);
    setReviewItems([]);
    setCompressedImg(null);
    setPhotoNote('');
    setTextInput('');
    setClarification(null);
  };

  const handleLogCombo = async (combo: MealComboRecommendation) => {
    const now = Date.now();
    const entries: FoodLogEntry[] = combo.items.map((item, idx) => ({
      id: `log-${now}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      date: selectedDate,
      mealType,
      source: 'ai_recommend',
      name: item.name,
      portionLabel: `${item.unitCount} ${item.localUnit}`,
      grams: item.grams,
      cookingMethod: item.cookingMethod,
      oilLevel: item.oilLevel,
      calories: item.calories,
      protein: item.protein,
      carbs: item.carbs,
      fat: item.fat,
      sugar: item.sugar,
      sodiumMg: item.sodiumMg,
      basePer100g: item.basePer100g,
      createdAt: now + idx,
    }));
    await onSaveLogs(entries);
  };

  return (
    <div className="space-y-6">
      {/* Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80">
          {[
            { id: 'photo' as const, label: 'Foto AI Snap', icon: Camera },
            { id: 'text' as const, label: 'Ketik Santai', icon: MessageSquareText },
            { id: 'recommend' as const, label: 'Ide Menu', icon: Sparkles },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setMode(tab.id);
                  setErrorMsg(null);
                }}
                className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Meal Type Target */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(['sarapan', 'siang', 'malam', 'cemilan'] as MealType[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMealType(m)}
              className={`min-h-[38px] rounded-xl border px-3 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                mealType === m
                  ? 'border-emerald-700 bg-emerald-700 text-white'
                  : 'border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {MEAL_TYPE_LABELS[m]}
            </button>
          ))}
        </div>
      </div>

      {/* Error Banner */}
      {errorMsg && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 dark:border-amber-800 dark:bg-amber-950/60">
          <div className="flex items-start gap-2.5 text-sm text-amber-900 dark:text-amber-200">
            <AlertCircle className="w-5 h-5 shrink-0 text-amber-700 dark:text-amber-400 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
          {errorMsg.includes('BYOK') && (
            <button
              type="button"
              onClick={onGoToProfile}
              className="min-h-[40px] rounded-xl bg-amber-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-800 whitespace-nowrap shrink-0"
            >
              Atur API Key
            </button>
          )}
        </div>
      )}

      {/* === MODE 1: PHOTO SCANNER === */}
      {mode === 'photo' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Pindai Foto Piring Makanan
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Gambar otomatis dikompresi maks. 800px sebelum dianalisis agar hemat kuota.
              </p>
            </div>

            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFilePicked}
              className="hidden"
            />
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              onChange={handleFilePicked}
              className="hidden"
            />

            {compressedImg ? (
              <div className="space-y-3">
                <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-950">
                  <img
                    src={compressedImg.previewDataUrl}
                    alt="Pratinjau makanan"
                    className="w-full h-56 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setCompressedImg(null)}
                    aria-label="Hapus foto"
                    className="absolute top-2.5 right-2.5 min-h-[36px] min-w-[36px] rounded-full bg-slate-950/70 text-white flex items-center justify-center hover:bg-slate-950"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  Siap dianalisis · {compressedImg.width}×{compressedImg.height}px · {compressedImg.sizeKb} KB
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="min-h-[120px] flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-emerald-700/40 bg-emerald-50/50 p-4 text-emerald-800 hover:bg-emerald-50 transition-colors dark:border-emerald-500/40 dark:bg-emerald-950/30 dark:text-emerald-300"
                >
                  <Camera className="w-7 h-7" />
                  <span className="text-xs font-semibold">Buka Kamera</span>
                </button>
                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="min-h-[120px] flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-slate-700 hover:bg-slate-100 transition-colors dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                >
                  <ImagePlus className="w-7 h-7" />
                  <span className="text-xs font-semibold">Pilih dari Galeri</span>
                </button>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Catatan Tambahan (Opsional)
              </label>
              <input
                type="text"
                value={photoNote}
                onChange={(e) => setPhotoNote(e.target.value)}
                placeholder="Mis. kuah soto santan, nasi setengah porsi"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <button
              type="button"
              onClick={handleAnalyzePhoto}
              disabled={!compressedImg || loading}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 py-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>{loading ? 'Mengurai Piring Makanan...' : 'Analisis Foto dengan AI'}</span>
            </button>
          </section>

          <div className="lg:col-span-7">
            <ReviewPanel
              dishSummary={dishSummary}
              clarification={clarification}
              items={reviewItems}
              totals={reviewTotals}
              mealType={mealType}
              usedMode={usedMode}
              onUpdateGrams={updateItemGrams}
              onUpdateOil={updateItemOil}
              onRemoveItem={removeReviewItem}
              onOpenSwap={openSwapModal}
              onSaveAll={handleSaveReviewItems}
            />
          </div>
        </div>
      )}

      {/* === MODE 2: TEXT LOGGER === */}
      {mode === 'text' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Catat Pakai Bahasa Sehari-hari
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Tulis menu makanan Anda seperti mengobrol biasa, termasuk singkatan seperti nasgor atau burayam.
              </p>
            </div>

            <form onSubmit={handleAnalyzeText} className="space-y-3">
              <textarea
                rows={4}
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="Contoh: Tadi siang makan nasi padang rendang, daun singkong, sambal ijo, plus es teh tawar"
                className="w-full rounded-xl border border-slate-300 bg-white p-3.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-hidden dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
              <button
                type="submit"
                disabled={!textInput.trim() || loading}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 py-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>{loading ? 'Mengurai Menu...' : 'Hitung Kalori & Makro'}</span>
              </button>
            </form>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">
                Contoh Cepat (Ketuk untuk isi):
              </div>
              <div className="space-y-1.5">
                {TEXT_EXAMPLES.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => setTextInput(ex)}
                    className="w-full min-h-[40px] text-left rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    &ldquo;{ex}&rdquo;
                  </button>
                ))}
              </div>
            </div>
          </section>

          <div className="lg:col-span-7">
            <ReviewPanel
              dishSummary={dishSummary}
              clarification={clarification}
              items={reviewItems}
              totals={reviewTotals}
              mealType={mealType}
              usedMode={usedMode}
              onUpdateGrams={updateItemGrams}
              onUpdateOil={updateItemOil}
              onRemoveItem={removeReviewItem}
              onOpenSwap={openSwapModal}
              onSaveAll={handleSaveReviewItems}
            />
          </div>
        </div>
      )}

      {/* === MODE 3: REMAINING CALORIE RECOMMENDATIONS === */}
      {mode === 'recommend' && (
        <div className="space-y-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Rekomendasi Lauk Sesuai Sisa Kalori
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                  Sisa Kalori: {Math.max(0, remainingCalories)} kkal · Sisa Protein: {Math.max(0, Math.round(remainingProtein))}g
                </p>
              </div>
              <button
                type="button"
                onClick={handleFetchRecommendations}
                disabled={loading}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>{loading ? 'Menyusun Paket Menu...' : 'Cari Kombinasi Menu'}</span>
              </button>
            </div>

            <div className="mt-4 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {VENUE_STYLES.map((style) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => setVenueStyle(style)}
                  className={`min-h-[38px] rounded-xl px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    venueStyle === style
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {style}
                </button>
              ))}
            </div>
          </section>

          {combos.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Pilih gaya tempat makan di atas lalu tekan &ldquo;Cari Kombinasi Menu&rdquo;.
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                AI akan menyusun 3 paket lauk nyata yang pas dengan sisa kalori harian Anda.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {combos.map((combo, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col justify-between dark:border-slate-800 dark:bg-slate-900"
                >
                  <div>
                    <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      {combo.venue}
                    </div>
                    <h3 className="mt-1 text-base font-bold text-slate-900 dark:text-white">
                      {combo.title}
                    </h3>
                    <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {combo.rationale}
                    </p>

                    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                      {combo.items.map((it) => (
                        <div key={it.tempId} className="flex items-center justify-between text-xs gap-2">
                          <span className="text-slate-800 dark:text-slate-200 truncate">
                            {it.name} ({it.unitCount} {it.localUnit})
                          </span>
                          <span className="font-mono tabular-nums text-slate-500 shrink-0">
                            {it.calories} kkal
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-5 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-baseline justify-between mb-3">
                      <span className="text-xs font-mono tabular-nums text-slate-500">
                        P {combo.protein}g · K {combo.carbs}g · L {combo.fat}g
                      </span>
                      <span className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                        {combo.totalCalories} kkal
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleLogCombo(combo)}
                      className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      <Check className="w-4 h-4" />
                      <span>Catat Paket ke {MEAL_TYPE_LABELS[mealType]}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Swap with TKPI Modal */}
      {swapTargetId && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900 max-h-[82vh] flex flex-col">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Tukar dengan Item TKPI Lokal
              </h3>
              <button
                type="button"
                onClick={() => setSwapTargetId(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-3 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={swapQuery}
                onChange={(e) => handleSwapSearch(e.target.value)}
                placeholder="Cari item TKPI pengganti..."
                className="w-full min-h-[42px] rounded-xl border border-slate-300 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div className="mt-3 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {swapResults.slice(0, 20).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => applySwapFood(f)}
                  className="w-full min-h-[52px] py-2.5 px-2 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg"
                >
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">{f.name}</div>
                    <div className="text-xs text-slate-500">
                      1 {f.defaultUnit} ({f.unitWeightG}g) · {f.category}
                    </div>
                  </div>
                  <span className="text-xs font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    {Math.round((f.per100g.calories * f.unitWeightG) / 100)} kkal
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface ReviewPanelProps {
  dishSummary: string;
  clarification: string | null;
  items: AiDetectedItem[];
  totals: { calories: number; protein: number; carbs: number; fat: number };
  mealType: MealType;
  usedMode: 'proxy' | 'byok' | null;
  onUpdateGrams: (tempId: string, nextGrams: number) => void;
  onUpdateOil: (tempId: string, nextOil: OilLevel) => void;
  onRemoveItem: (tempId: string) => void;
  onOpenSwap: (tempId: string, name: string) => void;
  onSaveAll: () => void;
}

const ReviewPanel: React.FC<ReviewPanelProps> = ({
  dishSummary,
  clarification,
  items,
  totals,
  mealType,
  usedMode,
  onUpdateGrams,
  onUpdateOil,
  onRemoveItem,
  onOpenSwap,
  onSaveAll,
}) => {
  if (items.length === 0) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
          Hasil Dekomposisi Piring Akan Muncul di Sini
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Setiap lauk dapat disesuaikan berat gram, tingkat penyerapan minyak goreng/santan, atau ditukar dengan data TKPI lokal sebelum disimpan.
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Hasil Analisis AI · {usedMode === 'byok' ? 'Mode BYOK Lokal' : 'Proxy Server'}
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">{dishSummary}</h3>
        </div>
        <div className="text-right shrink-0">
          <div className="text-lg font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {totals.calories} kkal
          </div>
          <div className="text-[11px] font-mono tabular-nums text-slate-500">
            P {totals.protein}g · K {totals.carbs}g · L {totals.fat}g
          </div>
        </div>
      </div>

      {clarification && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-200">
          <strong>Klarifikasi:</strong> {clarification} Gunakan tombol <strong>Tukar TKPI</strong> di item terkait bila perlu koreksi jenis daging/kuah.
        </div>
      )}

      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {items.map((item) => (
          <div key={item.tempId} className="py-3.5 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 dark:text-white">{item.name}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {item.unitCount} {item.localUnit} · {COOKING_METHOD_LABELS[item.cookingMethod]} · Keyakinan {item.confidenceScore}%
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <span className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-white mr-1">
                  {item.calories} kkal
                </span>
                <button
                  type="button"
                  onClick={() => onOpenSwap(item.tempId, item.name)}
                  title="Tukar dengan item TKPI"
                  className="min-h-[36px] inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                >
                  <ArrowLeftRight className="w-3 h-3" />
                  <span>Tukar</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveItem(item.tempId)}
                  aria-label={`Hapus ${item.name}`}
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-amber-50 hover:text-amber-700"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateGrams(item.tempId, item.grams - 25)}
                  className="min-h-[36px] min-w-[40px] rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                >
                  -25g
                </button>
                <input
                  type="number"
                  min={5}
                  max={2000}
                  value={item.grams}
                  onChange={(e) => onUpdateGrams(item.tempId, Number(e.target.value) || 5)}
                  className="w-20 min-h-[36px] rounded-lg border border-slate-300 bg-white px-2 text-center text-xs font-bold font-mono tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => onUpdateGrams(item.tempId, item.grams + 25)}
                  className="min-h-[36px] min-w-[40px] rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                >
                  +25g
                </button>
              </div>

              {supportsOilAdjustment(item.cookingMethod) && (
                <div className="flex items-center gap-1">
                  {(['low', 'standard', 'oily'] as OilLevel[]).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => onUpdateOil(item.tempId, lvl)}
                      className={`min-h-[34px] rounded-lg border px-2 text-[11px] font-semibold transition-colors ${
                        item.oilLevel === lvl
                          ? 'border-emerald-700 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-200'
                          : 'border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400'
                      }`}
                    >
                      {lvl === 'low' ? 'Tiriskan' : lvl === 'standard' ? 'Standar' : 'Berminyak'}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              P {item.protein}g · K {item.carbs}g · L {item.fat}g · Gula {item.sugar}g · Natrium {item.sodiumMg}mg
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={onSaveAll}
        className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 py-3 text-sm font-semibold text-white hover:bg-emerald-800"
      >
        <Check className="w-4 h-4" />
        <span>Simpan {items.length} Item ke {MEAL_TYPE_LABELS[mealType]}</span>
      </button>
    </section>
  );
};
