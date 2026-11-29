import React, { useEffect, useState } from 'react';
import { Check, Plus, Search, Utensils, X } from 'lucide-react';
import { addCustomTkpiFood, searchTkpiFoods } from '../db/database';
import {
  calculateScaledNutrition,
  COOKING_METHOD_LABELS,
  inferCurrentMealType,
  MEAL_TYPE_LABELS,
  OIL_LEVEL_LABELS,
  supportsOilAdjustment,
} from '../lib/nutritionMath';
import type {
  CookingMethod,
  FoodCategory,
  FoodLogEntry,
  MealType,
  OilLevel,
  TkpiFood,
} from '../types/nutrition';

interface TkpiCatalogViewProps {
  selectedDate: string;
  onAddLog: (entry: FoodLogEntry) => Promise<void>;
}

const CATEGORIES: Array<'Semua' | FoodCategory> = [
  'Semua',
  'Makanan Pokok',
  'Lauk Hewani',
  'Lauk Nabati',
  'Sayuran & Kuah',
  'Gorengan & Jajanan',
  'Minuman & Sambal',
];

export const TkpiCatalogView: React.FC<TkpiCatalogViewProps> = ({ selectedDate, onAddLog }) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'Semua' | FoodCategory>('Semua');
  const [foods, setFoods] = useState<TkpiFood[]>([]);
  const [selectedFood, setSelectedFood] = useState<TkpiFood | null>(null);
  const [unitCount, setUnitCount] = useState<number>(1);
  const [grams, setGrams] = useState<number>(100);
  const [oilLevel, setOilLevel] = useState<OilLevel>('standard');
  const [mealType, setMealType] = useState<MealType>(inferCurrentMealType());
  const [showCustomModal, setShowCustomModal] = useState(false);

  // Custom food state
  const [customName, setCustomName] = useState('');
  const [customCategory, setCustomCategory] = useState<FoodCategory>('Lauk Hewani');
  const [customUnit, setCustomUnit] = useState('porsi');
  const [customUnitWeight, setCustomUnitWeight] = useState(100);
  const [customMethod, setCustomMethod] = useState<CookingMethod>('rebus');
  const [customCal, setCustomCal] = useState(180);
  const [customProt, setCustomProt] = useState(12);
  const [customCarb, setCustomCarb] = useState(15);
  const [customFat, setCustomFat] = useState(8);

  useEffect(() => {
    let active = true;
    searchTkpiFoods(query, category).then((result) => {
      if (active) setFoods(result);
    });
    return () => {
      active = false;
    };
  }, [query, category]);

  const openFoodSheet = (food: TkpiFood) => {
    setSelectedFood(food);
    setUnitCount(1);
    setGrams(food.unitWeightG);
    setOilLevel('standard');
    setMealType(inferCurrentMealType());
  };

  const handleUnitChange = (nextCount: number) => {
    if (!selectedFood) return;
    const safeCount = Math.max(0.25, Math.round(nextCount * 4) / 4);
    setUnitCount(safeCount);
    setGrams(Math.round(safeCount * selectedFood.unitWeightG));
  };

  const handleSaveSelected = async () => {
    if (!selectedFood) return;
    const scaled = calculateScaledNutrition(selectedFood.per100g, grams, selectedFood.cookingMethod, oilLevel);
    await onAddLog({
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      date: selectedDate,
      mealType,
      source: 'tkpi_manual',
      name: selectedFood.name,
      portionLabel: `${unitCount} ${selectedFood.defaultUnit}`,
      grams,
      cookingMethod: selectedFood.cookingMethod,
      oilLevel,
      basePer100g: selectedFood.per100g,
      ...scaled,
      createdAt: Date.now(),
    });
    setSelectedFood(null);
  };

  const handleCreateCustomFood = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;
    const factor = 100 / Math.max(10, customUnitWeight);
    const newFood: TkpiFood = {
      id: `custom-${Date.now()}`,
      name: customName.trim(),
      aliases: [customName.trim().toLowerCase()],
      category: customCategory,
      defaultUnit: customUnit.trim() || 'porsi',
      unitWeightG: Math.max(10, customUnitWeight),
      cookingMethod: customMethod,
      isCustom: true,
      per100g: {
        calories: Math.round(customCal * factor),
        protein: Math.round(customProt * factor * 10) / 10,
        carbs: Math.round(customCarb * factor * 10) / 10,
        fat: Math.round(customFat * factor * 10) / 10,
        fiber: 1,
        sugar: 1,
        sodiumMg: 250,
      },
    };
    await addCustomTkpiFood(newFood);
    const updated = await searchTkpiFoods(query, category);
    setFoods(updated);
    setShowCustomModal(false);
    setCustomName('');
    openFoodSheet(newFood);
  };

  return (
    <div className="space-y-5">
      {/* Header & Search */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">
              Katalog TKPI & Kuliner Indonesia
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              100% tersedia offline di perangkat · {foods.length} item siap dicatat dengan satuan porsi lokal
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCustomModal(true)}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Makanan Kustom</span>
          </button>
        </div>

        <div className="mt-4 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nasi goreng, ayam geprek, rendang, mendoan, soto..."
            className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-slate-50 pl-10 pr-4 text-sm text-slate-900 focus:border-emerald-700 focus:bg-white focus:outline-hidden dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        {/* Category Filter Tabs */}
        <div className="mt-3.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`min-h-[38px] rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                category === cat
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      {/* Food List */}
      <section className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
        {foods.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Tidak ditemukan makanan dengan kata kunci &ldquo;{query}&rdquo;.
            </p>
            <button
              type="button"
              onClick={() => setShowCustomModal(true)}
              className="mt-3 min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:border-slate-700 dark:text-emerald-400"
            >
              <Plus className="w-4 h-4" />
              <span>Tambahkan sebagai makanan kustom</span>
            </button>
          </div>
        ) : (
          foods.map((food) => {
            const unitCal = Math.round((food.per100g.calories * food.unitWeightG) / 100);
            return (
              <button
                key={food.id}
                type="button"
                onClick={() => openFoodSheet(food)}
                className="w-full min-h-[64px] px-5 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-slate-50 transition-colors dark:hover:bg-slate-800/60"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 shrink-0 dark:bg-slate-800 dark:text-slate-300">
                    <Utensils className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {food.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      1 {food.defaultUnit} ({food.unitWeightG}g) · {food.category} · {COOKING_METHOD_LABELS[food.cookingMethod]}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    {unitCal} kkal
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {food.per100g.calories} kkal/100g
                  </div>
                </div>
              </button>
            );
          })
        )}
      </section>

      {/* Portion Selector Bottom Sheet */}
      {selectedFood && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">{selectedFood.name}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  1 {selectedFood.defaultUnit} ≈ {selectedFood.unitWeightG}g · {COOKING_METHOD_LABELS[selectedFood.cookingMethod]}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedFood(null)}
                aria-label="Tutup"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              {/* Local unit quick multiplier */}
              <div>
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Jumlah Porsi ({selectedFood.defaultUnit})
                </span>
                <div className="grid grid-cols-4 gap-2">
                  {[0.5, 1, 1.5, 2].map((mult) => (
                    <button
                      key={mult}
                      type="button"
                      onClick={() => handleUnitChange(mult)}
                      className={`min-h-[42px] rounded-xl border text-xs font-semibold font-mono tabular-nums ${
                        unitCount === mult
                          ? 'border-emerald-700 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-200'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {mult}x
                    </button>
                  ))}
                </div>
              </div>

              {/* Exact Grams */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Berat Total (gram)
                </label>
                <input
                  type="number"
                  min={5}
                  max={2000}
                  value={grams}
                  onChange={(e) => {
                    const g = Math.max(5, Number(e.target.value) || 5);
                    setGrams(g);
                    setUnitCount(Math.round((g / selectedFood.unitWeightG) * 10) / 10);
                  }}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-bold font-mono tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              {supportsOilAdjustment(selectedFood.cookingMethod) && (
                <div>
                  <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Tingkat Minyak / Santan
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(['low', 'standard', 'oily'] as OilLevel[]).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setOilLevel(lvl)}
                        className={`min-h-[42px] rounded-xl border px-2 text-xs font-semibold ${
                          oilLevel === lvl
                            ? 'border-emerald-700 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-200'
                            : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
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
                  {(['sarapan', 'siang', 'malam', 'cemilan'] as MealType[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMealType(m)}
                      className={`min-h-[40px] rounded-xl border px-2 text-xs font-semibold ${
                        mealType === m
                          ? 'border-emerald-700 bg-emerald-700 text-white'
                          : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {MEAL_TYPE_LABELS[m]}
                    </button>
                  ))}
                </div>
              </div>

              {(() => {
                const scaled = calculateScaledNutrition(
                  selectedFood.per100g,
                  grams,
                  selectedFood.cookingMethod,
                  oilLevel
                );
                return (
                  <div className="rounded-xl bg-slate-50 p-3.5 flex items-center justify-between text-xs dark:bg-slate-950">
                    <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      P {scaled.protein}g · K {scaled.carbs}g · L {scaled.fat}g
                    </span>
                    <span className="text-base font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                      {scaled.calories} kkal
                    </span>
                  </div>
                );
              })()}

              <button
                type="button"
                onClick={handleSaveSelected}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 py-3 text-sm font-semibold text-white hover:bg-emerald-800"
              >
                <Check className="w-4 h-4" />
                <span>Catat ke {MEAL_TYPE_LABELS[mealType]}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Food Creation Modal */}
      {showCustomModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4 overflow-y-auto">
          <form
            onSubmit={handleCreateCustomFood}
            className="w-full max-w-md rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900 space-y-4"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Tambah Makanan Kustom</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Disimpan permanen secara offline di perangkat Anda
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCustomModal(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Nama Makanan</label>
              <input
                type="text"
                required
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Contoh: Nasi Liwet Teri"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Kategori</label>
                <select
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value as FoodCategory)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-2.5 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  {CATEGORIES.filter((c) => c !== 'Semua').map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Metode Masak</label>
                <select
                  value={customMethod}
                  onChange={(e) => setCustomMethod(e.target.value as CookingMethod)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-2.5 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  {(Object.keys(COOKING_METHOD_LABELS) as CookingMethod[]).map((m) => (
                    <option key={m} value={m}>
                      {COOKING_METHOD_LABELS[m]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Satuan Lokal</label>
                <input
                  type="text"
                  value={customUnit}
                  onChange={(e) => setCustomUnit(e.target.value)}
                  placeholder="porsi / potong"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Berat 1 Porsi (g)</label>
                <input
                  type="number"
                  min={10}
                  value={customUnitWeight}
                  onChange={(e) => setCustomUnitWeight(Number(e.target.value))}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm font-mono tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {[
                { label: 'Kalori', val: customCal, set: setCustomCal },
                { label: 'Prot (g)', val: customProt, set: setCustomProt },
                { label: 'Karbo (g)', val: customCarb, set: setCustomCarb },
                { label: 'Lemak (g)', val: customFat, set: setCustomFat },
              ].map((f) => (
                <div key={f.label}>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {f.label}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={f.val}
                    onChange={(e) => f.set(Number(e.target.value))}
                    className="w-full min-h-[42px] rounded-xl border border-slate-300 px-2 text-sm font-mono tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              ))}
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-emerald-700 py-3 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              Simpan ke Katalog Lokal
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
