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

interface BeatWindow {
  startSec: number;
  endSec: number;
}

interface CachedIntroAudio {
  audioBase64: string;
  mimeType: string;
  provider: 'kokoro' | 'gemini';
  voice: string;
  durationSec: number;
  beatWindows?: BeatWindow[];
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

function findWavDataChunk(buf: Buffer): { dataOffset: number; dataSize: number } | null {
  if (buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF') return null;
  let offset = 12;
  while (offset + 8 <= buf.length) {
    const chunkId = buf.toString('ascii', offset, offset + 4);
    const chunkSize = buf.readUInt32LE(offset + 4);
    if (chunkId === 'data') {
      return {
        dataOffset: offset + 8,
        dataSize: Math.min(chunkSize, Math.max(0, buf.length - (offset + 8))),
      };
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }
  return { dataOffset: 44, dataSize: Math.max(0, buf.length - 44) };
}

function measureWavDurationSec(buf: Buffer): number {
  const chunk = findWavDataChunk(buf);
  if (!chunk) return 5.5;
  const byteRate = buf.readUInt32LE(28);
  if (!byteRate) return 5.5;
  return Math.max(1.0, +(chunk.dataSize / byteRate).toFixed(3));
}

function trimWavSilence(
  buf: Buffer,
  leadPadSec = 0.05,
  tailPadSec = 0.14
): { buffer: Buffer; trimmedLeadSec: number; durationSec: number } {
  const chunk = findWavDataChunk(buf);
  if (!chunk || chunk.dataSize < 1024) {
    return { buffer: buf, trimmedLeadSec: 0, durationSec: measureWavDurationSec(buf) };
  }

  const audioFormat = buf.readUInt16LE(20);
  const channels = Math.max(1, buf.readUInt16LE(22));
  const sampleRate = Math.max(8000, buf.readUInt32LE(24));
  const bitsPerSample = Math.max(8, buf.readUInt16LE(34));
  const byteRate = Math.max(1, buf.readUInt32LE(28));
  const bytesPerFrame = Math.max(1, channels * (bitsPerSample / 8));
  const totalFrames = Math.floor(chunk.dataSize / bytesPerFrame);
  const winFrames = Math.max(80, Math.floor(sampleRate * 0.01)); // 10ms resolution

  const rmsList: number[] = [];
  let peakRms = 0;

  for (let f = 0; f + winFrames <= totalFrames; f += winFrames) {
    let sumSq = 0;
    for (let k = 0; k < winFrames; k++) {
      const bytePos = chunk.dataOffset + (f + k) * bytesPerFrame;
      let sample = 0;
      if (audioFormat === 3 && bitsPerSample === 32) {
        sample = buf.readFloatLE(bytePos);
      } else if (bitsPerSample === 16) {
        sample = buf.readInt16LE(bytePos) / 32768;
      }
      sumSq += sample * sample;
    }
    const rms = Math.sqrt(sumSq / winFrames);
    rmsList.push(rms);
    if (rms > peakRms) peakRms = rms;
  }

  if (rmsList.length === 0 || peakRms <= 0.001) {
    return { buffer: buf, trimmedLeadSec: 0, durationSec: +(chunk.dataSize / byteRate).toFixed(3) };
  }

  const speechThreshold = Math.max(0.012, peakRms * 0.045);
  let firstWin = 0;
  while (firstWin < rmsList.length && rmsList[firstWin] < speechThreshold) {
    firstWin++;
  }
  let lastWin = rmsList.length - 1;
  while (lastWin > firstWin && rmsList[lastWin] < speechThreshold) {
    lastWin--;
  }

  if (firstWin >= rmsList.length) {
    return { buffer: buf, trimmedLeadSec: 0, durationSec: +(chunk.dataSize / byteRate).toFixed(3) };
  }

  const leadPadFrames = Math.floor(sampleRate * leadPadSec);
  const tailPadFrames = Math.floor(sampleRate * tailPadSec);
  const startFrame = Math.max(0, firstWin * winFrames - leadPadFrames);
  const endFrame = Math.min(totalFrames, (lastWin + 1) * winFrames + tailPadFrames);

  if (endFrame <= startFrame + winFrames) {
    return { buffer: buf, trimmedLeadSec: 0, durationSec: +(chunk.dataSize / byteRate).toFixed(3) };
  }

  const header = Buffer.from(buf.subarray(0, chunk.dataOffset));
  const pcmSlice = buf.subarray(
    chunk.dataOffset + startFrame * bytesPerFrame,
    chunk.dataOffset + endFrame * bytesPerFrame
  );
  const out = Buffer.concat([header, pcmSlice]);
  out.writeUInt32LE(out.length - 8, 4);
  if (chunk.dataOffset >= 4) {
    out.writeUInt32LE(pcmSlice.length, chunk.dataOffset - 4);
  }

  const trimmedLeadSec = +(startFrame / sampleRate).toFixed(3);
  const durationSec = Math.max(1.0, +(pcmSlice.length / byteRate).toFixed(3));
  return { buffer: out, trimmedLeadSec, durationSec };
}

function estimateSpokenWeights(lines: string[]): number[] {
  return lines.map((line) => {
    const normalized = line.replace(/\bLTC\b/g, 'L T C  ');
    const pauseMarks = (normalized.match(/[.,—?!]/g) ?? []).length;
    return Math.max(12, normalized.length + pauseMarks * 4 + 6);
  });
}

function buildProportionalBeatWindows(lines: string[], totalSec: number): BeatWindow[] {
  const weights = estimateSpokenWeights(lines);
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  let cursor = 0;
  return weights.map((w, idx) => {
    const startSec = +cursor.toFixed(3);
    cursor = idx === weights.length - 1 ? totalSec : cursor + (w / totalWeight) * totalSec;
    return { startSec, endSec: +cursor.toFixed(3) };
  });
}

function computeBeatWindowsFromWav(
  buf: Buffer,
  lines: string[],
  totalSec: number
): BeatWindow[] {
  const nBeats = lines.length;
  if (nBeats <= 1) return [{ startSec: 0, endSec: totalSec }];

  const chunk = findWavDataChunk(buf);
  if (!chunk || chunk.dataSize < 1024) {
    return buildProportionalBeatWindows(lines, totalSec);
  }

  const audioFormat = buf.readUInt16LE(20);
  const channels = Math.max(1, buf.readUInt16LE(22));
  const sampleRate = Math.max(8000, buf.readUInt32LE(24));
  const bitsPerSample = Math.max(8, buf.readUInt16LE(34));
  const bytesPerFrame = channels * (bitsPerSample / 8);
  const totalFrames = Math.floor(chunk.dataSize / bytesPerFrame);
  const frameWin = Math.max(160, Math.floor(sampleRate * 0.02)); // 20ms windows

  const rmsList: number[] = [];
  let peakRms = 0;

  for (let f = 0; f + frameWin <= totalFrames; f += frameWin) {
    let sumSq = 0;
    for (let k = 0; k < frameWin; k++) {
      const bytePos = chunk.dataOffset + (f + k) * bytesPerFrame;
      let sample = 0;
      if (audioFormat === 3 && bitsPerSample === 32) {
        sample = buf.readFloatLE(bytePos);
      } else if (bitsPerSample === 16) {
        sample = buf.readInt16LE(bytePos) / 32768;
      }
      sumSq += sample * sample;
    }
    const rms = Math.sqrt(sumSq / frameWin);
    rmsList.push(rms);
    if (rms > peakRms) peakRms = rms;
  }

  const threshold = Math.max(0.011, peakRms * 0.042);
  const valleys: { mid: number; len: number }[] = [];
  let startWin = -1;

  for (let i = 0; i < rmsList.length; i++) {
    if (rmsList[i] < threshold) {
      if (startWin < 0) startWin = i;
    } else if (startWin >= 0) {
      const len = (i - startWin) * 0.02;
      const mid = ((startWin + i) / 2) * 0.02;
      if (len >= 0.22 && mid > 1.8 && mid < totalSec - 1.8) {
        valleys.push({ mid, len });
      }
      startWin = -1;
    }
  }

  const weights = estimateSpokenWeights(lines);
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const expectedSegs = weights.map((w) => (w / totalWeight) * totalSec);
  const expectedBounds: number[] = [];
  let acc = 0;
  for (let i = 0; i < nBeats - 1; i++) {
    acc += expectedSegs[i];
    expectedBounds.push(acc);
  }

  // Pick optimal increasing silence-valley split points matching the beat script proportions
  const numBounds = nBeats - 1;
  if (valleys.length < numBounds) {
    return buildProportionalBeatWindows(lines, totalSec);
  }

  const boundTolerance = Math.max(4.5, totalSec * 0.18);

  // DP: dp[b][v] = best score placing boundary b (0..numBounds-1) at valley v
  const dp: number[][] = Array.from({ length: numBounds }, () =>
    new Array(valleys.length).fill(-Infinity)
  );
  const parent: number[][] = Array.from({ length: numBounds }, () =>
    new Array(valleys.length).fill(-1)
  );

  for (let v = 0; v < valleys.length; v++) {
    const exp = expectedBounds[0];
    if (valleys[v].mid >= expectedSegs[0] * 0.42 && valleys[v].mid <= expectedSegs[0] * 1.85) {
      dp[0][v] =
        Math.min(1.8, valleys[v].len) * 2.2 - Math.abs(valleys[v].mid - exp) * 0.45;
    }
  }

  for (let b = 1; b < numBounds; b++) {
    const exp = expectedBounds[b];
    const minSeg = expectedSegs[b] * 0.42;
    const maxSeg = expectedSegs[b] * 1.85;
    for (let v = b; v < valleys.length; v++) {
      if (Math.abs(valleys[v].mid - exp) > boundTolerance) continue;
      if (b === numBounds - 1) {
        const lastSeg = totalSec - valleys[v].mid;
        if (lastSeg < expectedSegs[nBeats - 1] * 0.45 || lastSeg > expectedSegs[nBeats - 1] * 1.75) {
          continue;
        }
      }
      const selfScore =
        Math.min(1.8, valleys[v].len) * 2.2 - Math.abs(valleys[v].mid - exp) * 0.45;
      for (let pv = b - 1; pv < v; pv++) {
        if (dp[b - 1][pv] === -Infinity) continue;
        const segLen = valleys[v].mid - valleys[pv].mid;
        if (segLen < minSeg || segLen > maxSeg) continue;
        const cand = dp[b - 1][pv] + selfScore;
        if (cand > dp[b][v]) {
          dp[b][v] = cand;
          parent[b][v] = pv;
        }
      }
    }
  }

  let bestLastV = -1;
  let bestScore = -Infinity;
  for (let v = numBounds - 1; v < valleys.length; v++) {
    if (dp[numBounds - 1][v] > bestScore) {
      bestScore = dp[numBounds - 1][v];
      bestLastV = v;
    }
  }

  if (bestLastV < 0) {
    return buildProportionalBeatWindows(lines, totalSec);
  }

  const chosenBounds = new Array<number>(numBounds);
  let curV = bestLastV;
  for (let b = numBounds - 1; b >= 0; b--) {
    chosenBounds[b] = +valleys[curV].mid.toFixed(3);
    curV = parent[b][curV];
  }

  const windows: BeatWindow[] = [];
  let prevT = 0;
  for (let i = 0; i < nBeats; i++) {
    const endT = i === nBeats - 1 ? +totalSec.toFixed(3) : chosenBounds[i];
    windows.push({ startSec: prevT, endSec: endT });
    prevT = endT;
  }
  return windows;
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
  return runSerializedTts(async () => {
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
      const trimmed = trimWavSilence(Buffer.from(wavArrayBuffer));
      return {
        audioBase64: trimmed.buffer.toString('base64'),
        mimeType: 'audio/wav',
        provider: 'kokoro',
        voice: `Kokoro-82M (${KOKORO_MALE_VOICE})`,
        durationSec: trimmed.durationSec,
      };
    } catch (err) {
      console.warn(
        'Kokoro-82M ONNX backup narration failed:',
        err instanceof Error ? err.message : err
      );
      return null;
    }
  });
}

async function synthesizeUnifiedWithKokoro(lines: string[]): Promise<CachedIntroAudio | null> {
  return runSerializedTts(async () => {
    try {
      const tts = await getKokoroTTS();
      const pcmParts: Buffer[] = [];
      let templateHeader: Buffer | null = null;
      const rawWindows: BeatWindow[] = [];
      let cursorSec = 0;

      for (const line of lines) {
        const rawAudio = await tts.generate(line, {
          voice: KOKORO_MALE_VOICE,
          speed: 1.04,
        });
        const wavAb = rawAudio.toWav();
        if (!wavAb || wavAb.byteLength <= 44) return null;
        const buf = Buffer.from(wavAb);
        const chunk = findWavDataChunk(buf);
        if (!chunk) return null;
        if (!templateHeader) {
          templateHeader = Buffer.from(buf.subarray(0, chunk.dataOffset));
        }
        const pcm = buf.subarray(chunk.dataOffset, chunk.dataOffset + chunk.dataSize);
        const byteRate = Math.max(1, buf.readUInt32LE(28));
        const dur = pcm.length / byteRate;
        rawWindows.push({ startSec: +cursorSec.toFixed(3), endSec: +(cursorSec + dur).toFixed(3) });
        cursorSec += dur;
        pcmParts.push(pcm);
      }

      if (!templateHeader || pcmParts.length === 0) return null;
      const totalPcmBytes = pcmParts.reduce((a, b) => a + b.length, 0);
      const rawConcat = Buffer.concat([templateHeader, ...pcmParts]);
      rawConcat.writeUInt32LE(rawConcat.length - 8, 4);
      rawConcat.writeUInt32LE(totalPcmBytes, templateHeader.length - 4);

      const trimmed = trimWavSilence(rawConcat);
      const windows = rawWindows.map((w, idx) => ({
        startSec: idx === 0 ? 0 : Math.max(0, +(w.startSec - trimmed.trimmedLeadSec).toFixed(3)),
        endSec:
          idx === rawWindows.length - 1
            ? trimmed.durationSec
            : Math.min(trimmed.durationSec, Math.max(0, +(w.endSec - trimmed.trimmedLeadSec).toFixed(3))),
      }));

      return {
        audioBase64: trimmed.buffer.toString('base64'),
        mimeType: 'audio/wav',
        provider: 'kokoro',
        voice: `Kokoro-82M (${KOKORO_MALE_VOICE})`,
        durationSec: trimmed.durationSec,
        beatWindows: windows,
      };
    } catch (err) {
      console.warn(
        'Kokoro-82M unified backup narration failed:',
        err instanceof Error ? err.message : err
      );
      return null;
    }
  });
}

async function callGeminiTTSOnce(
  model: 'gemini-3.8-flash-tts' | 'gemini-3.8-flash-lite-tts',
  text: string
): Promise<CachedIntroAudio | null> {
  if (!ttsAi) return null;

  const response = await ttsAi.models.generateContent({
    model,
    contents: [
      {
        role: 'user',
        parts: [
          {
            text,
            speechMetadata: {
              style:
                'Consistent, grounded, gritty deep male narrator speaking evenly across one continuous scene with clear brief pauses between paragraphs, without shifting tone or accent',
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
  if (!part?.data) return null;

  const trimmed = trimWavSilence(Buffer.from(part.data, 'base64'));
  return {
    audioBase64: trimmed.buffer.toString('base64'),
    mimeType: part.mimeType || 'audio/wav',
    provider: 'gemini',
    voice: `Fenrir (${model})`,
    durationSec: trimmed.durationSec,
  };
}

async function synthesizeWithGeminiTTS(text: string): Promise<CachedIntroAudio | null> {
  if (!ttsAi) return null;

  // Retry primary gemini-3.8-flash-tts once so transient hiccups never mix voices across beats
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await callGeminiTTSOnce('gemini-3.8-flash-tts', text);
      if (res) return res;
    } catch (err) {
      console.warn(
        `Gemini TTS (gemini-3.8-flash-tts attempt ${attempt + 1}) failed:`,
        err instanceof Error ? err.message : err
      );
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 450));
      }
    }
  }

  try {
    return await callGeminiTTSOnce('gemini-3.8-flash-lite-tts', text);
  } catch (err) {
    console.warn(
      'Gemini TTS (gemini-3.8-flash-lite-tts) failed:',
      err instanceof Error ? err.message : err
    );
    return null;
  }
}

function getOrSynthesizeUnifiedIntro(): Promise<CachedIntroAudio> {
  const lines = STORY_FLYOVER_BEATS.map((b) => b.line);
  const fullScript = lines.join('\n\n');
  const cacheKey = `unified-intro:fenrir-v3:${fullScript.length}`;
  const cached = audioCache.get(cacheKey);
  if (cached) return Promise.resolve(cached);

  const inFlight = pendingSyntheses.get(cacheKey);
  if (inFlight) return inFlight;

  const task = (async () => {
    const again = audioCache.get(cacheKey);
    if (again) return again;

    const geminiAudio = await synthesizeWithGeminiTTS(fullScript);
    if (geminiAudio) {
      const wavBuf = Buffer.from(geminiAudio.audioBase64, 'base64');
      const beatWindows = computeBeatWindowsFromWav(wavBuf, lines, geminiAudio.durationSec);
      const unified: CachedIntroAudio = { ...geminiAudio, beatWindows };
      audioCache.set(cacheKey, unified);
      return unified;
    }

    const kokoroUnified = await synthesizeUnifiedWithKokoro(lines);
    if (kokoroUnified) {
      audioCache.set(cacheKey, kokoroUnified);
      return kokoroUnified;
    }

    throw new Error('Unable to synthesize intro narration with Gemini TTS or Kokoro-82M.');
  })().finally(() => {
    pendingSyntheses.delete(cacheKey);
  });

  pendingSyntheses.set(cacheKey, task);
  return task;
}

function getOrSynthesizeBeat(text: string): Promise<CachedIntroAudio> {
  const cacheKey = `beat:fenrir-primary:${text}`;
  const cached = audioCache.get(cacheKey);
  if (cached) return Promise.resolve(cached);

  const inFlight = pendingSyntheses.get(cacheKey);
  if (inFlight) return inFlight;

  const task = (async () => {
    const again = audioCache.get(cacheKey);
    if (again) return again;

    const geminiAudio = await synthesizeWithGeminiTTS(text);
    if (geminiAudio) {
      audioCache.set(cacheKey, geminiAudio);
      return geminiAudio;
    }

    const kokoroAudio = await synthesizeWithKokoro(text);
    if (kokoroAudio) {
      audioCache.set(cacheKey, kokoroAudio);
      return kokoroAudio;
    }

    throw new Error('Unable to synthesize narration with Gemini TTS or Kokoro-82M.');
  })().finally(() => {
    pendingSyntheses.delete(cacheKey);
  });

  pendingSyntheses.set(cacheKey, task);
  return task;
}

async function prewarmIntroBeats() {
  try {
    await getOrSynthesizeUnifiedIntro();
  } catch {
    // Non-fatal; client falls back cleanly if TTS is unavailable
  }
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.post('/api/tts/intro-session', async (_req, res) => {
    try {
      const audio = await getOrSynthesizeUnifiedIntro();
      res.json(audio);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to synthesize intro narration.';
      res.status(502).json({ error: message });
    }
  });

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
