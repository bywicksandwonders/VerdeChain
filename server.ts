import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const IS_PROD = process.env.NODE_ENV === 'production';
const PORT = IS_PROD ? Number(process.env.PORT || 3000) : 3000;

// Dedicated module-scope TTS client using v1beta (required for speechMetadata & speechConfig)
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
  provider: 'finevoice' | 'gemini';
  voice: string;
}

const audioCache = new Map<string, CachedIntroAudio>();
let cachedRhythmKadeId: string | null = process.env.FINEVOICE_VOICE_ID || null;

async function resolveFineVoiceRhythmKadeId(apiKey: string): Promise<string> {
  if (cachedRhythmKadeId) return cachedRhythmKadeId;
  try {
    const res = await fetch('https://apis.finevoice.ai/v1/voices', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json',
      },
    });
    if (res.ok) {
      const data = (await res.json()) as {
        data?: Array<{ voiceId?: string; id?: string; name?: string; title?: string }>;
        voices?: Array<{ voiceId?: string; id?: string; name?: string; title?: string }>;
      };
      const list = data.voices || data.data || [];
      const match = list.find((v) => {
        const label = `${v.name || ''} ${v.title || ''}`.toLowerCase();
        return label.includes('rhythm kade') || label.includes('rhythm_kade');
      });
      if (match?.voiceId || match?.id) {
        cachedRhythmKadeId = (match.voiceId || match.id)!;
        return cachedRhythmKadeId;
      }
    }
  } catch {
    // Fallback to slug name if voice directory endpoint differs
  }
  return 'Rhythm Kade';
}

async function synthesizeWithFineVoice(text: string): Promise<CachedIntroAudio | null> {
  const apiKey = process.env.FINEVOICE_API_KEY?.trim();
  if (!apiKey) return null;

  const voiceId = await resolveFineVoiceRhythmKadeId(apiKey);
  const endpoints: Array<{
    url: string;
    headers: Record<string, string>;
    body: Record<string, unknown>;
  }> = [
    {
      url: 'https://apis.finevoice.ai/v1/text-to-speech',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: {
        text,
        voiceId,
        voice: 'Rhythm Kade',
        model: 'finevoice-v1',
        format: 'mp3',
      },
    },
    {
      url: 'https://converter.fineshare.com/api/v1/text-to-speech',
      headers: {
        'x-api-key': apiKey,
        'Content-Type': 'application/json',
      },
      body: {
        text,
        voiceId,
        voiceName: 'Rhythm Kade',
        format: 'mp3',
      },
    },
  ];

  for (const ep of endpoints) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 14000);
      const res = await fetch(ep.url, {
        method: 'POST',
        headers: ep.headers,
        body: JSON.stringify(ep.body),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!res.ok) continue;

      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('audio/')) {
        const arrBuf = await res.arrayBuffer();
        if (arrBuf.byteLength > 256) {
          return {
            audioBase64: Buffer.from(arrBuf).toString('base64'),
            mimeType: contentType.split(';')[0] || 'audio/mpeg',
            provider: 'finevoice',
            voice: 'Rhythm Kade (FineVoice.ai)',
          };
        }
      } else {
        const payload = (await res.json()) as {
          audio?: string;
          audioBase64?: string;
          audioUrl?: string;
          data?: { audioUrl?: string; audio?: string };
        };
        const inlineB64 = payload.audioBase64 || payload.audio || payload.data?.audio;
        if (inlineB64) {
          return {
            audioBase64: inlineB64.replace(/^data:audio\/[^;]+;base64,/, ''),
            mimeType: 'audio/mpeg',
            provider: 'finevoice',
            voice: 'Rhythm Kade (FineVoice.ai)',
          };
        }
        const remoteUrl = payload.audioUrl || payload.data?.audioUrl;
        if (remoteUrl) {
          const audioRes = await fetch(remoteUrl);
          if (audioRes.ok) {
            const arrBuf = await audioRes.arrayBuffer();
            if (arrBuf.byteLength > 256) {
              return {
                audioBase64: Buffer.from(arrBuf).toString('base64'),
                mimeType: audioRes.headers.get('content-type')?.split(';')[0] || 'audio/mpeg',
                provider: 'finevoice',
                voice: 'Rhythm Kade (FineVoice.ai)',
              };
            }
          }
        }
      }
    } catch {
      // Try next FineVoice endpoint or fall back to Gemini TTS
    }
  }

  return null;
}

async function synthesizeWithGeminiTTS(text: string): Promise<CachedIntroAudio> {
  if (!ttsAi) {
    throw new Error('No GEMINI_API_KEY configured for Gemini TTS fallback.');
  }

  const response = await ttsAi.models.generateContent({
    model: 'gemini-3.8-flash-lite-tts',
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
          prebuiltVoiceConfig: { voiceName: 'Charon' },
        },
      },
    },
  });

  const part = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
  if (!part?.data) {
    throw new Error('Gemini TTS returned no audio data.');
  }

  return {
    audioBase64: part.data,
    mimeType: part.mimeType || 'audio/wav',
    provider: 'gemini',
    voice: 'Charon (Gemini TTS fallback)',
  };
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.post('/api/tts/intro', async (req, res) => {
    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!rawText || rawText.length > 2500) {
      res.status(400).json({ error: 'Intro narration script is required.' });
      return;
    }

    const cacheKey = `${process.env.FINEVOICE_API_KEY ? 'fv' : 'gem'}:${rawText}`;
    const cached = audioCache.get(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    try {
      const fvAudio = await synthesizeWithFineVoice(rawText);
      if (fvAudio) {
        audioCache.set(cacheKey, fvAudio);
        res.json(fvAudio);
        return;
      }

      const geminiAudio = await synthesizeWithGeminiTTS(rawText);
      audioCache.set(cacheKey, geminiAudio);
      res.json(geminiAudio);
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
  });
}

createApp();
