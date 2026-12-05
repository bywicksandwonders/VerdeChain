import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { KokoroTTS } from 'kokoro-js';

import { STORY_FLYOVER_BEATS } from './src/data/story.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const IS_PROD = process.env.NODE_ENV === 'production';
const PORT = IS_PROD ? Number(process.env.PORT || 3000) : 3000;

const KOKORO_MODEL_ID = 'onnx-community/Kokoro-82M-v1.0-ONNX';
// Top-rated deep dramatic American male narrator in Kokoro-82M ('am_fenrir')
const KOKORO_MALE_VOICE = 'am_fenrir' as const;

// Dedicated module-scope TTS fallback client using v1beta (required for speechMetadata & speechConfig)
const ttsAi = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

interface CachedIntroAudio {
  audioBase64: string;
  mimeType: string;
  provider: 'kokoro' | 'gemini';
  voice: string;
  durationSec: number;
}

const audioCache = new Map<string, CachedIntroAudio>();
const pendingSyntheses = new Map<string, Promise<CachedIntroAudio>>();
let kokoroLoadPromise: Promise<KokoroTTS> | null = null;
let ttsSerialChain: Promise<void> = Promise.resolve();

function runSerializedTts<T>(task: () => Promise<T>): Promise<T> {
  const next = ttsSerialChain.then(task, task);
  ttsSerialChain = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

function measureWavDurationSec(buf: Buffer): number {
  if (buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF') {
    return 5.5;
  }
  const byteRate = buf.readUInt32LE(28);
  if (!byteRate) return 5.5;

  let offset = 12;
  while (offset + 8 <= buf.length) {
    const chunkId = buf.toString('ascii', offset, offset + 4);
    const chunkSize = buf.readUInt32LE(offset + 4);
    if (chunkId === 'data') {
      const clampedBytes = Math.min(chunkSize, Math.max(0, buf.length - (offset + 8)));
      return Math.max(1.0, +(clampedBytes / byteRate).toFixed(3));
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }
  return Math.max(1.0, +((buf.length - 44) / byteRate).toFixed(3));
}

async function getKokoroTTS(): Promise<KokoroTTS> {
  if (!kokoroLoadPromise) {
    kokoroLoadPromise = KokoroTTS.from_pretrained(KOKORO_MODEL_ID, {
      dtype: 'q8',
      device: 'cpu',
    }).catch((err) => {
      kokoroLoadPromise = null;
      throw err;
    });
  }
  return kokoroLoadPromise;
}

async function synthesizeWithKokoro(text: string): Promise<CachedIntroAudio | null> {
  try {
    const tts = await getKokoroTTS();
    const rawAudio = await tts.generate(text, {
      voice: KOKORO_MALE_VOICE,
      speed: 1.04,
    });
    const wavArrayBuffer = rawAudio.toWav();
    if (!wavArrayBuffer || wavArrayBuffer.byteLength <= 256) {
      return null;
    }
    const wavBuf = Buffer.from(wavArrayBuffer);
    return {
      audioBase64: wavBuf.toString('base64'),
      mimeType: 'audio/wav',
      provider: 'kokoro',
      voice: `Kokoro-82M (${KOKORO_MALE_VOICE})`,
      durationSec: measureWavDurationSec(wavBuf),
    };
  } catch (err) {
    console.warn(
      'Kokoro-82M ONNX narration failed, attempting Gemini TTS fallback:',
      err instanceof Error ? err.message : err
    );
    return null;
  }
}

async function synthesizeWithGeminiTTS(text: string): Promise<CachedIntroAudio> {
  if (!ttsAi) {
    throw new Error('Kokoro-82M model unavailable and no GEMINI_API_KEY configured for fallback.');
  }

  const response = await ttsAi.models.generateContent({
    model: 'gemini-3.8-flash-tts',
    contents: [
      {
        role: 'user',
        parts: [
          {
            text,
            speechMetadata: {
              style:
                'Grounded, gritty, calm cinematic narrator recounting a homecoming across a faded 1990s brick neighborhood',
            },
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: 'Fenrir' },
        },
      },
    },
  });

  const part = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
  if (!part?.data) {
    throw new Error('Gemini TTS returned no audio data.');
  }

  const wavBuf = Buffer.from(part.data, 'base64');
  return {
    audioBase64: part.data,
    mimeType: part.mimeType || 'audio/wav',
    provider: 'gemini',
    voice: 'Fenrir (Gemini TTS fallback)',
    durationSec: measureWavDurationSec(wavBuf),
  };
}

function getOrSynthesizeBeat(text: string): Promise<CachedIntroAudio> {
  const cacheKey = `beat:${KOKORO_MALE_VOICE}:${text}`;
  const cached = audioCache.get(cacheKey);
  if (cached) return Promise.resolve(cached);

  const inFlight = pendingSyntheses.get(cacheKey);
  if (inFlight) return inFlight;

  const task = runSerializedTts(async () => {
    const again = audioCache.get(cacheKey);
    if (again) return again;

    const kokoroAudio = await synthesizeWithKokoro(text);
    if (kokoroAudio) {
      audioCache.set(cacheKey, kokoroAudio);
      return kokoroAudio;
    }

    const geminiAudio = await synthesizeWithGeminiTTS(text);
    audioCache.set(cacheKey, geminiAudio);
    return geminiAudio;
  }).finally(() => {
    pendingSyntheses.delete(cacheKey);
  });

  pendingSyntheses.set(cacheKey, task);
  return task;
}

async function prewarmIntroBeats() {
  for (const beat of STORY_FLYOVER_BEATS) {
    try {
      await getOrSynthesizeBeat(beat.line);
      await new Promise((resolve) => setTimeout(resolve, 60));
    } catch {
      break;
    }
  }
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.post('/api/tts/beat', async (req, res) => {
    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!rawText || rawText.length > 600) {
      res.status(400).json({ error: 'Beat narration line is required.' });
      return;
    }

    try {
      const audio = await getOrSynthesizeBeat(rawText);
      res.json(audio);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to synthesize beat narration.';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/tts/intro', async (req, res) => {
    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!rawText || rawText.length > 2500) {
      res.status(400).json({ error: 'Intro narration script is required.' });
      return;
    }

    try {
      const audio = await getOrSynthesizeBeat(rawText);
      res.json(audio);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to synthesize intro narration.';
      res.status(502).json({ error: message });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    // HMR is disabled in the preview iframe; serve a clean WebSocket-free @vite/client
    // so dev CSS injection works without opening failing port-24678 WebSocket connections.
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(
        [
          'const sheetsMap = new Map();',
          'export function updateStyle(id, content) {',
          '  let style = sheetsMap.get(id);',
          '  if (!style) {',
          '    style = document.createElement("style");',
          '    style.setAttribute("type", "text/css");',
          '    style.setAttribute("data-vite-dev-id", id);',
          '    style.textContent = content;',
          '    document.head.appendChild(style);',
          '  } else {',
          '    style.textContent = content;',
          '  }',
          '  sheetsMap.set(id, style);',
          '}',
          'export function removeStyle(id) {',
          '  const style = sheetsMap.get(id);',
          '  if (style) {',
          '    document.head.removeChild(style);',
          '    sheetsMap.delete(id);',
          '  }',
          '}',
          'export function createHotContext() {',
          '  return {',
          '    data: {},',
          '    accept() {},',
          '    acceptDeps() {},',
          '    acceptExports() {},',
          '    dispose() {},',
          '    prune() {},',
          '    decline() {},',
          '    invalidate() {},',
          '    on() {},',
          '    off() {},',
          '    send() {},',
          '  };',
          '}',
          'export function injectQuery(url) {',
          '  return url;',
          '}',
          'export class ErrorOverlay {}',
        ].join('\n')
      );
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VerdeChain server listening on http://0.0.0.0:${PORT}`);
    setTimeout(() => {
      void prewarmIntroBeats();
    }, 350);
  });
}

createApp();
