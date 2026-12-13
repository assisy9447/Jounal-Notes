import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import type { VoiceJournalExtraction, VoiceJournalRequest } from './src/types/voiceJournal';

const PORT = Number(process.env.PORT || 3000);
const MAX_AUDIO_BASE64_LEN = 12 * 1024 * 1024; // ~9 MB raw audio
const MAX_TEXT_LEN = 4000;

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
  'audio/mpeg',
  'audio/mp3',
  'audio/ogg',
  'audio/wav',
  'audio/x-wav',
  'audio/aac',
  'audio/flac',
]);

const VALID_TABS = new Set([
  'Today',
  'Work',
  'Calendar',
  'Groceries',
  'Self-care',
  'Fitness',
  '75 Hard',
  'Money',
]);

function normalizeMimeType(raw?: string): string {
  if (!raw || typeof raw !== 'string') return 'audio/webm';
  const base = raw.split(';')[0].trim().toLowerCase();
  if (base === 'video/webm') return 'audio/webm';
  if (base === 'audio/x-m4a' || base === 'audio/m4a') return 'audio/mp4';
  if (base === 'audio/x-wav') return 'audio/wav';
  return ALLOWED_AUDIO_MIMES.has(base) ? base : 'audio/webm';
}

function getGeminiClient(apiVersion?: string): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    ...(apiVersion ? { apiVersion } : {}),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const EXTRACTION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    summary: {
      type: Type.STRING,
      description: 'One concise plain-English sentence summarizing the items extracted from the user note.',
    },
    detectedLanguage: {
      type: Type.STRING,
      description: 'Detected language(s) of the note, e.g. "Malayalam", "Malayalam + English", or "English".',
    },
    englishTranslation: {
      type: Type.STRING,
      description: 'Natural English translation of the note if it contains Malayalam or another non-English language; omit or empty string if already pure English.',
    },
    tasks: {
      type: Type.ARRAY,
      description: 'Routine items, work tasks, reminders, schedule entries, self-care steps, or 75 Hard journal notes.',
      items: {
        type: Type.OBJECT,
        properties: {
          domain: {
            type: Type.STRING,
            enum: [
              'today_work',
              'today_fitness',
              'today_selfcare',
              'today_schedule',
              'today_coming_up',
              'reminder',
              'work_agenda',
              'work_carried',
              'work_upcoming',
              'cal_highlight',
              'sc_morning',
              'sc_night',
              'sc_hair',
              'sc_product',
              'hard75_note',
            ],
          },
          title: { type: Type.STRING },
          category: { type: Type.STRING },
          timeLabel: { type: Type.STRING },
          tag: { type: Type.STRING },
          done: { type: Type.BOOLEAN },
        },
        required: ['domain', 'title'],
      },
    },
    vitals: {
      type: Type.OBJECT,
      description: 'Updates to daily water cups, steps, sleep, or mood.',
      properties: {
        hasVitals: { type: Type.BOOLEAN },
        waterDelta: { type: Type.INTEGER },
        waterCurrent: { type: Type.INTEGER },
        stepsDelta: { type: Type.INTEGER },
        stepsCurrent: { type: Type.INTEGER },
        sleepHours: { type: Type.STRING },
        sleepQuality: { type: Type.STRING },
        mood: { type: Type.STRING },
      },
      required: ['hasVitals'],
    },
    events: {
      type: Type.ARRAY,
      description: 'Calendar events anchored to a date (YYYY-M-D).',
      items: {
        type: Type.OBJECT,
        properties: {
          dateKey: { type: Type.STRING, description: 'Format YYYY-M-D without leading zeros on month/day, e.g. 2026-12-14' },
          title: { type: Type.STRING },
          colorKey: { type: Type.STRING, enum: ['sand', 'sage', 'ink', 'blush'] },
        },
        required: ['dateKey', 'title', 'colorKey'],
      },
    },
    groceryItems: {
      type: Type.ARRAY,
      description: 'Groceries or shopping items to add to a shopping list.',
      items: {
        type: Type.OBJECT,
        properties: {
          listName: { type: Type.STRING },
          name: { type: Type.STRING },
          qty: { type: Type.INTEGER },
        },
        required: ['name', 'qty'],
      },
    },
    meals: {
      type: Type.ARRAY,
      description: 'Weekly lunch or dinner meal plan updates.',
      items: {
        type: Type.OBJECT,
        properties: {
          day: { type: Type.STRING, enum: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] },
          slot: { type: Type.STRING, enum: ['lunch', 'dinner'] },
          text: { type: Type.STRING },
        },
        required: ['day', 'slot', 'text'],
      },
    },
    workouts: {
      type: Type.ARRAY,
      description: 'Fitness workouts or exercise sessions.',
      items: {
        type: Type.OBJECT,
        properties: {
          day: { type: Type.STRING, description: 'Short weekday e.g. Mon, Tue, Wed, Thu, Fri, Sat, Sun' },
          title: { type: Type.STRING },
          duration: { type: Type.INTEGER, description: 'Duration in minutes' },
          calories: { type: Type.INTEGER, description: 'Estimated kcal burned' },
          completed: { type: Type.BOOLEAN },
          notes: { type: Type.STRING },
        },
        required: ['day', 'title', 'duration', 'calories', 'completed'],
      },
    },
    bodyMetrics: {
      type: Type.ARRAY,
      description: 'Body weight log entries in kg.',
      items: {
        type: Type.OBJECT,
        properties: {
          dateLabel: { type: Type.STRING },
          weightKg: { type: Type.NUMBER },
          note: { type: Type.STRING },
        },
        required: ['dateLabel', 'weightKg'],
      },
    },
    hard75: {
      type: Type.OBJECT,
      description: 'Updates to the 75 Hard daily rules or protocol settings.',
      properties: {
        hasUpdates: { type: Type.BOOLEAN },
        diet: { type: Type.BOOLEAN },
        workout1: { type: Type.BOOLEAN },
        workout2Outdoor: { type: Type.BOOLEAN },
        water: { type: Type.BOOLEAN },
        read10Pages: { type: Type.BOOLEAN },
        progressPhoto: { type: Type.BOOLEAN },
        waterBottlesDelta: { type: Type.INTEGER },
        dietPlan: { type: Type.STRING },
        currentBook: { type: Type.STRING },
        outdoorFocus: { type: Type.STRING },
      },
      required: ['hasUpdates'],
    },
    moneyRecords: {
      type: Type.ARRAY,
      description: 'Expenses, bills, or income entries.',
      items: {
        type: Type.OBJECT,
        properties: {
          kind: { type: Type.STRING, enum: ['expense', 'bill', 'income'] },
          title: { type: Type.STRING },
          category: { type: Type.STRING },
          method: { type: Type.STRING, enum: ['Card', 'Cash', 'Bank'] },
          amount: { type: Type.NUMBER },
          dateLabel: { type: Type.STRING },
          paid: { type: Type.BOOLEAN },
        },
        required: ['kind', 'title', 'category', 'method', 'amount', 'dateLabel', 'paid'],
      },
    },
  },
  required: [
    'summary',
    'tasks',
    'events',
    'groceryItems',
    'meals',
    'workouts',
    'bodyMetrics',
    'moneyRecords',
  ],
};

function sanitizeExtraction(raw: Partial<VoiceJournalExtraction>): VoiceJournalExtraction {
  const detectedLanguage =
    typeof raw.detectedLanguage === 'string' && raw.detectedLanguage.trim()
      ? raw.detectedLanguage.trim().slice(0, 60)
      : undefined;
  const englishTranslation =
    typeof raw.englishTranslation === 'string' && raw.englishTranslation.trim()
      ? raw.englishTranslation.trim().slice(0, 1000)
      : undefined;

  return {
    summary: typeof raw.summary === 'string' && raw.summary.trim() ? raw.summary.trim() : 'Captured voice note.',
    detectedLanguage,
    englishTranslation,
    tasks: Array.isArray(raw.tasks) ? raw.tasks.slice(0, 15) : [],
    vitals: raw.vitals && raw.vitals.hasVitals ? raw.vitals : undefined,
    events: Array.isArray(raw.events) ? raw.events.slice(0, 10) : [],
    groceryItems: Array.isArray(raw.groceryItems) ? raw.groceryItems.slice(0, 20) : [],
    meals: Array.isArray(raw.meals) ? raw.meals.slice(0, 10) : [],
    workouts: Array.isArray(raw.workouts) ? raw.workouts.slice(0, 8) : [],
    bodyMetrics: Array.isArray(raw.bodyMetrics) ? raw.bodyMetrics.slice(0, 5) : [],
    hard75: raw.hard75 && raw.hard75.hasUpdates ? raw.hard75 : undefined,
    moneyRecords: Array.isArray(raw.moneyRecords) ? raw.moneyRecords.slice(0, 12) : [],
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '14mb' }));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Voice Journal AI endpoint (Audio transcription + structured routing extraction)
  app.post('/api/voice-journal', async (req, res) => {
    try {
      const body = (req.body ?? {}) as Partial<VoiceJournalRequest>;
      const activeTab =
        typeof body.activeTab === 'string' && VALID_TABS.has(body.activeTab)
          ? body.activeTab
          : 'Today';
      const currentDateIso =
        typeof body.currentDateIso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.currentDateIso)
          ? body.currentDateIso
          : new Date().toISOString().slice(0, 10);
      const existingListNames = Array.isArray(body.existingListNames)
        ? body.existingListNames
            .filter((n): n is string => typeof n === 'string')
            .map((n) => n.trim().slice(0, 80))
            .slice(0, 15)
        : [];

      const languageMode =
        body.languageMode === 'ml' || body.languageMode === 'en' ? body.languageMode : 'auto';

      let transcript = typeof body.text === 'string' ? body.text.trim() : '';

      if (transcript.length > MAX_TEXT_LEN) {
        res.status(400).json({ error: 'Input text is too long (max 4,000 characters).' });
        return;
      }

      if (!transcript && typeof body.audioBase64 === 'string' && body.audioBase64.trim().length > 0) {
        if (body.audioBase64.length > MAX_AUDIO_BASE64_LEN) {
          res.status(413).json({ error: 'Audio recording is too large. Please keep clips under 2 minutes.' });
          return;
        }
        const cleanBase64 = body.audioBase64.trim();
        if (!/^[A-Za-z0-9+/=]+$/.test(cleanBase64)) {
          res.status(400).json({ error: 'Invalid audio payload.' });
          return;
        }
        const rawBytes = Buffer.from(cleanBase64, 'base64');
        if (rawBytes.length < 512) {
          res.status(422).json({
            error: 'Recording was too short. Hold the mic button while speaking, then release.',
          });
          return;
        }

        // gemini-3.5-transcribe requires v1beta on @google/genai 3.x (which defaults to v1)
        const transcribeAi = getGeminiClient('v1beta');
        const mimeType = normalizeMimeType(body.mimeType);
        const transcribePrompt =
          languageMode === 'ml'
            ? 'Transcribe this personal voice journal recording in Malayalam (മലയാളം). Preserve any English words or numbers spoken naturally (Manglish). Output only the plain transcript with no extra commentary.'
            : languageMode === 'en'
              ? 'Transcribe this personal voice journal recording accurately in English plain text. Output only the transcript.'
              : 'Transcribe this personal voice journal recording accurately. The speaker may speak in Malayalam (മലയാളം), English, or a natural mix of Malayalam and English (Manglish). Auto-detect the spoken language(s), transcribe Malayalam words in Malayalam script (മലയാളം) and English words in English, and preserve all numbers, amounts, times, and names accurately. Output only the plain transcript.';

        const audioPart = {
          inlineData: {
            mimeType,
            data: cleanBase64,
          },
        };

        try {
          const transcribeResp = await transcribeAi.models.generateContent({
            model: 'gemini-3.5-transcribe',
            contents: {
              parts: [audioPart, { text: transcribePrompt }],
            },
          });
          transcript = (transcribeResp.text ?? '').trim();
        } catch (transcribeErr) {
          const tMsg = transcribeErr instanceof Error ? transcribeErr.message : String(transcribeErr);
          if (tMsg.includes('INVALID_ARGUMENT') || tMsg.includes('empty, corrupted, or malformed')) {
            res.status(422).json({
              error: 'Could not read that audio clip. Hold the mic button a moment longer while speaking, then release.',
            });
            return;
          }
          console.warn('[voice-journal] gemini-3.5-transcribe fallback triggered:', tMsg);
          const fallbackAi = getGeminiClient();
          const fallbackResp = await fallbackAi.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: {
              parts: [audioPart, { text: transcribePrompt }],
            },
            config: {
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          });
          transcript = (fallbackResp.text ?? '').trim();
        }

        if (!transcript) {
          res.status(422).json({
            error: 'Could not hear any speech in the recording. Please hold the mic, speak clearly, and release.',
          });
          return;
        }
      }

      if (!transcript) {
        res.status(400).json({ error: 'Please record audio or enter a journal note first.' });
        return;
      }

      const ai = getGeminiClient();
      const systemInstruction = `You are the multilingual AI voice router for "Journal notes", a personal routine tracker with 8 sections: Today, Work, Calendar, Groceries, Self-care, Fitness, 75 Hard, and Money.
You natively understand English, Malayalam (മലയാളം), and Manglish (Malayalam written in Latin script or mixed with English).
Given a user's spoken or typed note, detect the language(s), translate internally if Malayalam/Manglish is used, and extract EVERY concrete item into the appropriate structured fields so the app can automatically add them to the right tabs.
Guidelines:
- Today's date is ${currentDateIso}. Active tab the user currently has open: "${activeTab}".
- Existing grocery lists: ${existingListNames.length > 0 ? existingListNames.join(', ') : 'None (create a sensible list name like "Weekly Groceries")'}.
- Always fill "detectedLanguage" (e.g., "Malayalam", "Malayalam + English", or "English"). If the transcript includes Malayalam or Manglish, provide a clear natural "englishTranslation".
- Write extracted item titles in clean, natural English (keeping well-known Malayalam food or proper names naturally, e.g., "Puttu & Kadala", "Chaya", "Appam").
- Understand common Malayalam / Manglish routine phrases:
  * Water (വെള്ളം, ഗ്ലാസ് വെള്ളം, കുടിച്ചു, vellam) -> vitals.waterDelta / vitals.waterCurrent (and hard75.water if 1 gallon / 4 liters).
  * Steps / walking (സ്റ്റെപ്പ്, നടന്നു, നടത്തം, nadannu) -> vitals.stepsDelta / vitals.stepsCurrent or workouts.
  * Money (രൂപ, roopa, rs, ചെലവായി, ചെലവ്, വാങ്ങി, ശമ്പളം, ബിൽ, kitti) -> moneyRecords (extract numeric amount faithfully).
  * Groceries (പലചരക്ക്, സാധനങ്ങൾ, പാൽ, മുട്ട, അരി, പച്ചക്കറി, പഴം, ഉള്ളി, തക്കാളി, pal, mutta, ari) -> groceryItems.
  * Meals (ഉച്ചഭക്ഷണം, രാത്രി ഭക്ഷണം, ലഞ്ച്, ഡിന്നർ, ഭക്ഷണം) -> meals.
  * Workouts (വ്യായാമം, ജിം, ഓടി, ഓട്ടം, യോഗ, വർക്കൗട്ട്, gym, oodi) -> workouts & hard75.
  * 75 Hard (75 ഹാർഡ്, 10 പേജ് വായിച്ചു, പുറത്ത് വർക്കൗട്ട്, ഡയറ്റ്, ഫോട്ടോ, പുസ്തകം) -> hard75.
  * Tasks / reminders / schedule / events (ഓർമ്മിപ്പിക്കണം, നാളെ, മീറ്റിംഗ്, ജോലി, ഡോക്ടർ, call cheyyanam) -> tasks or events.
- Route work tasks to "work_agenda" (today), "work_upcoming" (next 7 days), or "today_work".
- Route reminders to "reminder"; time-blocked schedule items to "today_schedule"; upcoming appointments to "events" (with dateKey formatted YYYY-M-D without leading zeros, e.g. 2026-12-14) or "today_coming_up".
- Route water/steps/sleep/mood updates to "vitals".
- Route groceries/ingredients to "groceryItems" and planned meals to "meals" (Mon-Sat, lunch/dinner).
- Route skincare/hair/self-care items to "sc_morning", "sc_night", "sc_hair", "sc_product", or "today_selfcare".
- Route gym workouts/runs/cardio to "workouts" (estimate sensible calories if omitted) AND set matching booleans in "hard75" if 75 Hard is mentioned.
- Route body weight entries (convert lbs to kg if user gives lbs) to "bodyMetrics".
- Route expenses, bills, or income to "moneyRecords" (default method "Card" for expenses, "Bank" for bills/income; dateLabel e.g. "Dec 12" or "Today").
- If the note is a general personal reflection, journal thought, or 75 Hard reflection that doesn't fit another bucket, add it as a task with domain "hard75_note" (or "reminder" if actionable).
- Only populate fields that are clearly mentioned in the user's note. Never invent unrelated items.`;

      const extractResp = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `User voice journal transcript:\n"${transcript}"`,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: EXTRACTION_SCHEMA,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const jsonText = (extractResp.text ?? '{}').trim();
      const parsed = JSON.parse(jsonText) as Partial<VoiceJournalExtraction>;
      const extraction = sanitizeExtraction(parsed);

      res.json({ transcript, extraction });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unexpected server error';
      if (msg.includes('GEMINI_API_KEY')) {
        res.status(503).json({
          error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }
      if (msg.includes('INVALID_ARGUMENT') || msg.includes('empty, corrupted, or malformed')) {
        res.status(422).json({
          error: 'Could not read that audio clip. Please hold the mic button while speaking, then release.',
        });
        return;
      }
      if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
        res.status(429).json({
          error: 'Gemini API rate limit reached. Please wait a moment and try again.',
        });
        return;
      }
      console.error('[voice-journal] Error:', msg);
      res.status(500).json({
        error: 'Unable to process voice note right now. Please try again.',
      });
    }
  });

  const httpServer = http.createServer(app);

  // Frontend serving: Vite middleware in dev, static dist in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: !disableHmr,
        ws: disableHmr ? false : { server: httpServer },
        watch: disableHmr ? null : {},
      },
      appType: 'spa',
    });

    if (disableHmr) {
      app.get('/@vite/client', (_req, res) => {
        res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  const noop = () => {};
  return {
    data: {},
    accept: noop,
    acceptExports: noop,
    dispose: noop,
    prune: noop,
    invalidate: noop,
    on: noop,
    off: noop,
    send: noop,
  };
}
export function injectQuery(url) {
  return url;
}
export class ErrorOverlay extends HTMLElement {}
`);
      });
    }

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(import.meta.dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('App build not found.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Journal notes server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
