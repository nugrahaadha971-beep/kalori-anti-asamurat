import { Type, type Schema } from '@google/genai';

export const GEMINI_MODEL = 'gemini-4-hydrogen';

export const FOOD_DECOMPOSITION_SYSTEM_INSTRUCTION = `Kamu adalah ahli gizi klinis dan pakar kuliner Indonesia (TKPI Kemenkes RI).
Tugasmu adalah mengurai makanan Indonesia—termasuk makanan campur dalam satu piring seperti Nasi Padang, Warteg, Soto, Gado-gado, Bubur Ayam, Angkringan, dan Gorengan—menjadi item-item terpisah secara akurat.

Aturan ketat:
1. Gunakan nama makanan yang spesifik khas Indonesia (contoh: "Nasi Putih", "Ayam Goreng Paha Bawah", "Rendang Daging Sapi", "Gulai Nangka Padang", "Sambal Ijo", "Tempe Orek").
2. Gunakan satuan porsi rumah tangga Indonesia yang alami (localUnit): "centong", "potong", "mangkuk", "tusuk", "bungkus", "sendok makan", "sendok sayur", "butir", "ekor", "buah", atau "gelas".
3. Berikan estimasi unitCount (angka, misal 1.5 atau 2) dan estimasi berat dalam gram (grams) yang realistis.
4. Tentukan cookingMethod dari salah satu nilai exact: "goreng", "santan", "bakar", "rebus", "tumis", atau "mentah".
5. Tentukan oilLevel awal dari salah satu nilai exact: "low", "standard", atau "oily".
6. Hitung estimasi calories (kkal), protein (g), carbs (g), fat (g), sugar (g), dan sodiumMg (mg) untuk porsi tersebut sesuai acuan TKPI Kemenkes + penyerapan minyak/santan.
7. Berikan confidenceScore (0-100). Jika makanan tertutup kuah kental/bumbu (seperti Rendang, Opor, Seblak) dan isinya ambigu, isi clarificationQuestion dengan 1 pertanyaan singkat dalam bahasa Indonesia (misal: "Terdeteksi kuah santan kental, apakah isinya daging sapi atau ayam?"); jika sudah jelas, isi string kosong "".`;

export const FOOD_ANALYSIS_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    dishSummary: {
      type: Type.STRING,
      description: 'Ringkasan singkat hidangan dalam bahasa Indonesia, misalnya "Nasi Rames Warteg Ayam Goreng".',
    },
    clarificationQuestion: {
      type: Type.STRING,
      description: 'Pertanyaan klarifikasi singkat jika isi kuah/bumbu ambigu, atau string kosong "" jika jelas.',
    },
    items: {
      type: Type.ARRAY,
      description: 'Daftar komponen makanan individual hasil dekomposisi.',
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          localUnit: { type: Type.STRING },
          unitCount: { type: Type.NUMBER },
          grams: { type: Type.NUMBER },
          cookingMethod: {
            type: Type.STRING,
            enum: ['goreng', 'santan', 'bakar', 'rebus', 'tumis', 'mentah'],
          },
          oilLevel: {
            type: Type.STRING,
            enum: ['low', 'standard', 'oily'],
          },
          calories: { type: Type.NUMBER },
          protein: { type: Type.NUMBER },
          carbs: { type: Type.NUMBER },
          fat: { type: Type.NUMBER },
          sugar: { type: Type.NUMBER },
          sodiumMg: { type: Type.NUMBER },
          confidenceScore: { type: Type.NUMBER },
        },
        required: [
          'name',
          'localUnit',
          'unitCount',
          'grams',
          'cookingMethod',
          'oilLevel',
          'calories',
          'protein',
          'carbs',
          'fat',
          'sugar',
          'sodiumMg',
          'confidenceScore',
        ],
      },
    },
  },
  required: ['dishSummary', 'clarificationQuestion', 'items'],
};

export const RECOMMENDATION_SYSTEM_INSTRUCTION = `Kamu adalah konsultan gizi harian Indonesia yang praktis dan ramah.
Berikan 3 rekomendasi kombinasi menu makanan Indonesia nyata (misal di Warteg, Rumah Makan Padang, Angkringan, Soto, atau Masakan Rumah) yang sesuai dengan sisa anggaran kalori dan target protein pengguna hari ini.
Pastikan setiap kombinasi terdiri dari komponen lauk yang bisa langsung dicatat dan total kalorinya mendekati namun tidak melampaui sisa kalori secara berlebihan.`;

export const RECOMMENDATION_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    combos: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          venue: { type: Type.STRING },
          rationale: { type: Type.STRING },
          totalCalories: { type: Type.NUMBER },
          protein: { type: Type.NUMBER },
          carbs: { type: Type.NUMBER },
          fat: { type: Type.NUMBER },
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                localUnit: { type: Type.STRING },
                unitCount: { type: Type.NUMBER },
                grams: { type: Type.NUMBER },
                cookingMethod: {
                  type: Type.STRING,
                  enum: ['goreng', 'santan', 'bakar', 'rebus', 'tumis', 'mentah'],
                },
                oilLevel: {
                  type: Type.STRING,
                  enum: ['low', 'standard', 'oily'],
                },
                calories: { type: Type.NUMBER },
                protein: { type: Type.NUMBER },
                carbs: { type: Type.NUMBER },
                fat: { type: Type.NUMBER },
                sugar: { type: Type.NUMBER },
                sodiumMg: { type: Type.NUMBER },
                confidenceScore: { type: Type.NUMBER },
              },
              required: [
                'name',
                'localUnit',
                'unitCount',
                'grams',
                'cookingMethod',
                'oilLevel',
                'calories',
                'protein',
                'carbs',
                'fat',
                'sugar',
                'sodiumMg',
                'confidenceScore',
              ],
            },
          },
        },
        required: ['title', 'venue', 'rationale', 'totalCalories', 'protein', 'carbs', 'fat', 'items'],
      },
    },
  },
  required: ['combos'],
};
