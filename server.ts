import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface HistoricalEntryInput {
  date?: string;
  invNo?: string;
  narration?: string;
  debit?: string;
  credit?: string;
  remark?: string;
}

interface SuggestNarrationBody {
  company?: string;
  entry?: {
    date?: string;
    invNo?: string;
    debit?: string;
    credit?: string;
    remark?: string;
    partialNarration?: string;
  };
  history?: HistoricalEntryInput[];
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY_MISSING');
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

async function generateWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = msg.includes('429') || msg.includes('503') || msg.includes('UNAVAILABLE');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 400 * Math.pow(2, attempt)));
    }
  }
  throw lastErr;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/suggest-narration', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as SuggestNarrationBody;
      const company = typeof body.company === 'string' ? body.company.slice(0, 120) : '';
      const entry = body.entry ?? {};
      const history = Array.isArray(body.history) ? body.history.slice(-60) : [];

      let ai: GoogleGenAI;
      try {
        ai = getGeminiClient();
      } catch {
        res.status(503).json({
          error:
            'Gemini API key is not configured. Please verify GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const cleanHistory = history
        .filter((h) => h && (h.narration || h.debit || h.credit || h.remark))
        .map((h) => ({
          date: String(h.date ?? '').slice(0, 20),
          invNo: String(h.invNo ?? '').slice(0, 30),
          narration: String(h.narration ?? '').slice(0, 140),
          debit: String(h.debit ?? '').slice(0, 24),
          credit: String(h.credit ?? '').slice(0, 24),
          remark: String(h.remark ?? '').slice(0, 160),
        }));

      const targetEntry = {
        date: String(entry.date ?? '').slice(0, 20),
        invNo: String(entry.invNo ?? '').slice(0, 30),
        debit: String(entry.debit ?? '').slice(0, 24),
        credit: String(entry.credit ?? '').slice(0, 24),
        remark: String(entry.remark ?? '').slice(0, 160),
        partialNarration: String(entry.partialNarration ?? '').slice(0, 140),
      };

      const prompt = [
        `Company / Account: ${company || 'General Business Ledger'}`,
        '',
        'Historical Ledger Entries (chronological patterns):',
        cleanHistory.length > 0
          ? JSON.stringify(cleanHistory, null, 2)
          : 'No prior entries yet — infer standard Pakistani/commercial accounting narration.',
        '',
        'New / Current Entry to Categorize:',
        JSON.stringify(targetEntry, null, 2),
        '',
        'Instructions:',
        '- Study the historical narrations, debit vs credit patterns, invoice numbers, and bank/cheque remarks.',
        '- Prefer the exact narration style and uppercase naming conventions used in the historical entries (for example: "PAYMENT TRANSFER IN BAHL" for credit bank/cheque transfers, "SALES" for debit sales invoices, etc.).',
        '- Note: Use "TRANSFER" rather than "RECEIVED" if both appear or when generating bank payment narrations.',
        '- Return 1 primary suggestedNarration, 2 to 3 distinct helpful alternatives, a confidence level ("high" | "medium" | "low"), and a concise 1-sentence reason referencing the historical pattern.',
      ].join('\n');

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction:
              'You are a precision accounting categorization assistant. Output strict JSON matching the schema. Keep narrations concise, uppercase accounting-style, and directly aligned with the ledger history.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                suggestedNarration: {
                  type: Type.STRING,
                  description: 'Best matching narration string for this ledger entry.',
                },
                alternatives: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: '2 to 3 alternative narration suggestions.',
                },
                confidence: {
                  type: Type.STRING,
                  description: 'One of: high, medium, low.',
                },
                reason: {
                  type: Type.STRING,
                  description: 'Short 1-sentence explanation based on historical patterns.',
                },
              },
              required: ['suggestedNarration', 'alternatives', 'confidence', 'reason'],
            },
          },
        })
      );

      const rawText = (response.text ?? '').trim();
      const parsed = JSON.parse(rawText || '{}') as {
        suggestedNarration?: string;
        alternatives?: string[];
        confidence?: string;
        reason?: string;
      };

      res.json({
        suggestedNarration: String(parsed.suggestedNarration ?? '').trim(),
        alternatives: Array.isArray(parsed.alternatives)
          ? parsed.alternatives.map((a) => String(a).trim()).filter(Boolean).slice(0, 4)
          : [],
        confidence:
          parsed.confidence === 'high' ||
          parsed.confidence === 'medium' ||
          parsed.confidence === 'low'
            ? parsed.confidence
            : 'medium',
        reason: String(parsed.reason ?? '').trim(),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to generate narration suggestion.';
      console.error('AI suggest-narration error:', msg);
      if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
        res.status(403).json({
          error: 'Gemini API key was rejected. Please verify your key in Settings > Secrets.',
        });
        return;
      }
      if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error: 'AI suggestion quota temporarily exceeded. Please wait a moment and try again.',
        });
        return;
      }
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/verify-receipt', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        imageDataUrl?: string;
        expectedAmount?: number;
        currency?: string;
      };
      const rawUrl = typeof body.imageDataUrl === 'string' ? body.imageDataUrl.trim() : '';
      const match = rawUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
      if (!match || rawUrl.length > 2_000_000) {
        res.status(400).json({
          error: 'Invalid or oversized receipt image. Please attach a JPEG, PNG, or WebP photo.',
        });
        return;
      }

      const mimeType = match[1];
      const base64Data = match[2];
      const currencyHint =
        typeof body.currency === 'string' && body.currency.trim()
          ? body.currency.trim().slice(0, 12)
          : 'PKR';
      const expectedHint =
        typeof body.expectedAmount === 'number' && Number.isFinite(body.expectedAmount) && body.expectedAmount > 0
          ? body.expectedAmount
          : null;

      let ai: GoogleGenAI;
      try {
        ai = getGeminiClient();
      } catch {
        res.status(503).json({
          error:
            'AI receipt recognition is unavailable because GEMINI_API_KEY is not configured. Enter the receipt Total Amount manually.',
        });
        return;
      }

      const prompt = [
        'Inspect this receipt, bill, bank deposit slip, or invoice image carefully.',
        'Extract the final grand total / net payable amount shown on the receipt.',
        `Expected currency context: ${currencyHint}${expectedHint !== null ? `, user entered amount: ${expectedHint}` : ''}.`,
        'Rules:',
        '- If you find a clear final total (Grand Total / Net Total / Total Amount / Amount Paid), set hasTotal=true and detectedTotal to that numeric value (no commas or currency symbols).',
        '- Ignore phone numbers, invoice numbers, tax IDs, or reference codes.',
        '- If the image is blurry, not a receipt, or no total amount is legible, set hasTotal=false and detectedTotal=0.',
        '- Also extract currencyFound (e.g. PKR, USD, EUR, GBP, AED), merchantName, detectedDate (YYYY-MM-DD if legible else empty string), confidence ("high" | "medium" | "low"), and a concise 1-sentence summary.',
      ].join('\n');

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: base64Data,
                },
              },
              { text: prompt },
            ],
          },
          config: {
            systemInstruction:
              'You are an accounting receipt OCR and expense verification specialist. Output strict JSON matching the schema.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                hasTotal: {
                  type: Type.BOOLEAN,
                  description: 'True if a final total amount was clearly read on the receipt.',
                },
                detectedTotal: {
                  type: Type.NUMBER,
                  description: 'Numeric grand total from the receipt, or 0 if illegible.',
                },
                currencyFound: {
                  type: Type.STRING,
                  description: 'Detected 3-letter currency code or symbol if present, else empty string.',
                },
                merchantName: {
                  type: Type.STRING,
                  description: 'Store, vendor, or bank name found on the receipt, else empty string.',
                },
                detectedDate: {
                  type: Type.STRING,
                  description: 'Receipt date in YYYY-MM-DD if legible, else empty string.',
                },
                confidence: {
                  type: Type.STRING,
                  description: 'One of: high, medium, low.',
                },
                summary: {
                  type: Type.STRING,
                  description: 'Concise 1-sentence summary of what was read from the receipt.',
                },
              },
              required: [
                'hasTotal',
                'detectedTotal',
                'currencyFound',
                'merchantName',
                'detectedDate',
                'confidence',
                'summary',
              ],
            },
          },
        })
      );

      const rawText = (response.text ?? '').trim();
      const parsed = JSON.parse(rawText || '{}') as {
        hasTotal?: boolean;
        detectedTotal?: number;
        currencyFound?: string;
        merchantName?: string;
        detectedDate?: string;
        confidence?: string;
        summary?: string;
      };

      const numericTotal =
        parsed.hasTotal &&
        typeof parsed.detectedTotal === 'number' &&
        Number.isFinite(parsed.detectedTotal) &&
        parsed.detectedTotal > 0
          ? Math.round(parsed.detectedTotal * 100) / 100
          : null;

      res.json({
        detectedTotal: numericTotal,
        currencyFound: String(parsed.currencyFound ?? '').trim().slice(0, 12),
        merchantName: String(parsed.merchantName ?? '').trim().slice(0, 100),
        detectedDate: String(parsed.detectedDate ?? '').trim().slice(0, 20),
        confidence:
          parsed.confidence === 'high' ||
          parsed.confidence === 'medium' ||
          parsed.confidence === 'low'
            ? parsed.confidence
            : 'low',
        summary: String(parsed.summary ?? '').trim().slice(0, 240),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to analyze receipt image.';
      console.error('AI verify-receipt error:', msg);
      if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
        res.status(403).json({
          error: 'Gemini API key was rejected. Enter the receipt Total Amount manually.',
        });
        return;
      }
      if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error: 'AI receipt scanner quota exceeded. Enter the receipt Total Amount manually.',
        });
        return;
      }
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/suggest-category', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        narration?: string;
        kind?: 'debit' | 'credit';
        remark?: string;
        amount?: number;
        categories?: string[];
      };

      const narration = typeof body.narration === 'string' ? body.narration.trim().slice(0, 400) : '';
      if (narration.length < 2) {
        res.status(400).json({ error: 'Please provide at least 2 characters of narration text.' });
        return;
      }

      const defaultCategories = [
        'Utilities',
        'Stationery',
        'Food',
        'Supplies & Inventory',
        'Rent & Facility',
        'Transport & Logistics',
        'Salaries & Wages',
        'Bank & Transfer Fees',
        'Tax & Government',
        'Marketing & Sales',
        'Other Expense',
      ];
      const allowedCategories =
        Array.isArray(body.categories) && body.categories.length > 0
          ? body.categories.map((c) => String(c).trim()).filter(Boolean).slice(0, 20)
          : defaultCategories;

      let ai: GoogleGenAI;
      try {
        ai = getGeminiClient();
      } catch {
        res.status(503).json({
          error: 'Gemini API key is not configured. Please verify GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const remark = typeof body.remark === 'string' ? body.remark.trim().slice(0, 240) : '';
      const kind = body.kind === 'credit' ? 'credit' : 'debit';
      const amount =
        typeof body.amount === 'number' && Number.isFinite(body.amount) && body.amount > 0
          ? body.amount
          : null;

      const prompt = [
        'Categorize this business ledger/expense entry into the single best category from the allowed list.',
        `Allowed Categories: ${JSON.stringify(allowedCategories)}`,
        `Narration: ${narration}`,
        remark ? `Remark / Bank Note: ${remark}` : '',
        `Entry Direction: ${kind === 'debit' ? 'Expense / You Gave (Debit)' : 'Income / You Got (Credit)'}`,
        amount !== null ? `Amount: ${amount}` : '',
        'Rules:',
        '- Choose suggestedCategory strictly from Allowed Categories.',
        '- Examples: electricity/internet/water/gas/phone bills -> "Utilities"; pens/paper/toner/printing/office supplies -> "Stationery"; lunch/tea/chai/coffee/meals/snacks -> "Food".',
        '- Provide 1 to 3 helpful alternative categories from Allowed Categories, a confidence ("high" | "medium" | "low"), and a concise 1-sentence reason.',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction:
              'You are an expert business expense auto-categorizer. Output strict JSON matching the schema and always select categories strictly from the provided Allowed Categories list.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                suggestedCategory: {
                  type: Type.STRING,
                  description: 'Exact category string chosen from Allowed Categories.',
                },
                alternatives: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: '1 to 3 alternative categories from Allowed Categories.',
                },
                confidence: {
                  type: Type.STRING,
                  description: 'One of: high, medium, low.',
                },
                reason: {
                  type: Type.STRING,
                  description: 'Concise 1-sentence reason referencing the narration text.',
                },
              },
              required: ['suggestedCategory', 'alternatives', 'confidence', 'reason'],
            },
          },
        })
      );

      const rawText = (response.text ?? '').trim();
      const parsed = JSON.parse(rawText || '{}') as {
        suggestedCategory?: string;
        alternatives?: string[];
        confidence?: string;
        reason?: string;
      };

      const rawSuggested = String(parsed.suggestedCategory ?? '').trim();
      const matchedSuggested =
        allowedCategories.find((c) => c.toLowerCase() === rawSuggested.toLowerCase()) ||
        allowedCategories[allowedCategories.length - 1];

      const matchedAlternatives = Array.isArray(parsed.alternatives)
        ? parsed.alternatives
            .map((alt) =>
              allowedCategories.find((c) => c.toLowerCase() === String(alt).trim().toLowerCase())
            )
            .filter((c): c is string => Boolean(c) && c !== matchedSuggested)
            .slice(0, 3)
        : [];

      res.json({
        suggestedCategory: matchedSuggested,
        alternatives: matchedAlternatives,
        confidence:
          parsed.confidence === 'high' ||
          parsed.confidence === 'medium' ||
          parsed.confidence === 'low'
            ? parsed.confidence
            : 'medium',
        reason: String(parsed.reason ?? '').trim().slice(0, 220),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to suggest category.';
      console.error('AI suggest-category error:', msg);
      if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
        res.status(403).json({
          error: 'Gemini API key was rejected. Please verify your key in Settings > Secrets.',
        });
        return;
      }
      if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error: 'AI category quota temporarily exceeded. Please wait a moment and try again.',
        });
        return;
      }
      res.status(500).json({ error: msg });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
