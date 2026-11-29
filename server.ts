import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import {
  FOOD_ANALYSIS_SCHEMA,
  FOOD_DECOMPOSITION_SYSTEM_INSTRUCTION,
  GEMINI_MODEL,
  RECOMMENDATION_SCHEMA,
  RECOMMENDATION_SYSTEM_INSTRUCTION,
} from './src/lib/aiPrompts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

function getServerAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY belum tersedia di konfigurasi server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      model: GEMINI_MODEL,
      hasServerKey: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.post('/api/ai/scan-food', async (req, res) => {
    try {
      const { imageBase64, mimeType = 'image/jpeg', note = '' } = req.body ?? {};
      if (!imageBase64 || typeof imageBase64 !== 'string') {
        return res.status(400).json({ error: 'Gambar makanan (base64) wajib dikirim.' });
      }

      const ai = getServerAiClient();
      const promptText = note.trim()
        ? `Analisis foto makanan Indonesia ini dan pecah semua komponen lauk, nasi, kuah, sambal, atau minuman yang terlihat. Catatan tambahan pengguna: "${note.trim()}".`
        : 'Analisis foto makanan Indonesia ini dan pecah semua komponen lauk, nasi, kuah, sambal, atau minuman yang terlihat.';

      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: imageBase64,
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

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json(parsed);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Gagal memproses foto makanan dengan Gemini AI.';
      const status = message.includes('GEMINI_API_KEY') ? 503 : 500;
      return res.status(status).json({ error: message });
    }
  });

  app.post('/api/ai/parse-text', async (req, res) => {
    try {
      const { text } = req.body ?? {};
      if (!text || typeof text !== 'string' || !text.trim()) {
        return res.status(400).json({ error: 'Deskripsi makanan tidak boleh kosong.' });
      }

      const ai = getServerAiClient();
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: `Urai catatan makan bahasa Indonesia berikut menjadi daftar item nutrisi terstruktur sesuai porsi lokal:\n"${text.trim()}"`,
        config: {
          systemInstruction: FOOD_DECOMPOSITION_SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: FOOD_ANALYSIS_SCHEMA,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json(parsed);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Gagal mengurai teks makanan dengan Gemini AI.';
      const status = message.includes('GEMINI_API_KEY') ? 503 : 500;
      return res.status(status).json({ error: message });
    }
  });

  app.post('/api/ai/recommend', async (req, res) => {
    try {
      const {
        remainingCalories = 500,
        remainingProtein = 25,
        remainingCarbs = 60,
        remainingFat = 15,
        venueStyle = 'Warteg',
      } = req.body ?? {};

      const ai = getServerAiClient();
      const prompt = `Sisa anggaran nutrisi pengguna hari ini:
- Sisa Kalori: ${Math.max(150, Math.round(remainingCalories))} kkal
- Sisa Target Protein: ${Math.max(5, Math.round(remainingProtein))} g
- Sisa Target Karbohidrat: ${Math.max(10, Math.round(remainingCarbs))} g
- Sisa Target Lemak: ${Math.max(5, Math.round(remainingFat))} g
- Preferensi Tempat Makan: ${venueStyle}

Berikan 3 pilihan kombinasi menu Indonesia yang lezat, mudah ditemukan, dan pas dengan sisa kalori tersebut.`;

      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          systemInstruction: RECOMMENDATION_SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: RECOMMENDATION_SCHEMA,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json(parsed);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Gagal membuat rekomendasi menu dengan Gemini AI.';
      const status = message.includes('GEMINI_API_KEY') ? 503 : 500;
      return res.status(status).json({ error: message });
    }
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) return next();
        const patchedCode = result.code
          .replace(/transport\.connect\(createHMRHandler\(handleMessage\)\);?/g, '/* HMR transport disabled */')
          .replace(/setupForwardConsoleHandler\(transport,\s*forwardConsole\);?/g, '/* console forward disabled */');
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.send(patchedCode);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`KaloriNusantara AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
