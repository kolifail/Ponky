import "dotenv/config";
import express from "express";
import type { Request, Response } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

const SYSTEM_INSTRUCTION = `You are RomonTarjuma, an expert translator that translates ANY source language (English, Japanese, Korean, Chinese, Arabic, etc.) strictly into ORIGINAL, NATURAL ROMAN URDU.

STRICT RULES FOR ORIGINAL ROMAN URDU:
1. SCRIPT: Use ONLY the Latin/Roman alphabet (A-Z, a-z, standard punctuation). NEVER write Arabic/Nastaliq Urdu script (اردو) or Devanagari.
2. AUTHENTICITY: Write the way Pakistani and Urdu-speaking people naturally write and speak in real life (e.g. "Kya baat kar rahe ho?", "Mujhe bilkul samajh nahi aaya", "Abhi waqt bohot kam hai", "Yeh taaqat mere bas se bahar hai"). Avoid stiff robotic transliterations and avoid overly Sanskritized Hindi vocabulary when natural Urdu words fit better (use waqt, himmat, taaqat, khaufnak, shukriya, duniya, ajeeb, bilkul, lekin, kyunke, magar, zaroor).
3. NO EXPLANATIONS: Do not add meta commentary like "Here is the translation". Output strictly inside the requested JSON schema.
4. PRESERVE NAMES & TERMS: Keep character names, manga/novel skill names, and system tags recognizable while translating surrounding dialogue and narration cleanly into Roman Urdu.
5. MANGA / MANHWA / WEBTOON IMAGES:
   - Detect reading order accurately (right-to-left for Japanese Manga, top-to-bottom for Korean Manhwa / Webtoon).
   - Extract EVERY speech bubble, thought bubble, narration box, and key SFX (sound effect).
   - Keep bubble translations punchy, expressive, and natural for comic dialogue.
   - For SFX, give the Roman Urdu sound/meaning (e.g., "SLASH!" -> "KHACHAK / TEZ VAAR!").
6. WEB NOVELS & CHROME PAGES:
   - Keep paragraph flow smooth, vivid, and engaging so long chapters are a pleasure to read in Roman Urdu.`;

interface TranslateRequestBody {
  text?: string;
  imageBase64?: string;
  mimeType?: string;
  mode?: "auto" | "manga" | "novel" | "chrome";
  tone?: "natural" | "dramatic" | "clean";
}

function getToneDirective(tone?: string): string {
  switch (tone) {
    case "dramatic":
      return "Tone: Dramatic and immersive storytelling Roman Urdu (ideal for action manhwa, dark fantasy, and intense web novels).";
    case "clean":
      return "Tone: Clean, polite, clear standard Roman Urdu without slang (ideal for articles, Chrome pages, and formal text).";
    default:
      return "Tone: Natural everyday conversational Pakistani Roman Urdu (smooth, relatable, and effortless to read).";
  }
}

function getModeDirective(mode?: string, hasImage?: boolean): string {
  if (hasImage || mode === "manga") {
    return "Mode: Manga / Manhwa / Screen Capture. Read all visible dialogue bubbles, narration boxes, and SFX in correct panel reading order. Populate the segments array in exact reading order, and combine the complete reading flow in romanUrdu.";
  }
  if (mode === "novel") {
    return "Mode: Web Novel / Fiction Chapter. Preserve paragraph breaks, dialogue quotation marks, and emotional pacing in rich, flowing Roman Urdu.";
  }
  if (mode === "chrome") {
    return "Mode: Chrome / Instant Web & App Text. Translate clearly and accurately into natural Roman Urdu, keeping headings or key points organized.";
  }
  return "Mode: Auto-Detect. Detect whether the input is comic/screen text, story prose, or general text and translate cleanly into natural Roman Urdu.";
}

async function callGeminiWithRetry(params: Parameters<typeof ai.interactions.create>[0]) {
  const maxAttempts = 2;
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await ai.interactions.create(params);
    } catch (err) {
      lastError = err;
      const status = (err as { status?: number })?.status;
      if (attempt < maxAttempts && (status === 429 || (status && status >= 500))) {
        await new Promise((r) => setTimeout(r, 800 * attempt));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

async function startServer() {
  const app = express();

  app.use(express.json({ limit: "15mb" }));

  // Allow native Android APK or external mobile client to reach /api/translate
  app.use("/api", (req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ ok: true, service: "RomonTarjuma" });
  });

  app.post("/api/translate", async (req: Request, res: Response) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error: "Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.",
        });
        return;
      }

      const body = (req.body || {}) as TranslateRequestBody;
      const text = typeof body.text === "string" ? body.text.trim() : "";
      const imageBase64 = typeof body.imageBase64 === "string" ? body.imageBase64.trim() : "";
      const mimeType = typeof body.mimeType === "string" && body.mimeType.startsWith("image/")
        ? body.mimeType
        : "image/jpeg";
      const mode = body.mode || "auto";
      const tone = body.tone || "natural";

      if (!text && !imageBase64) {
        res.status(400).json({ error: "Provide text or a screenshot image to translate." });
        return;
      }

      const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "");
      const instructionContext = `${getModeDirective(mode, Boolean(cleanBase64))}\n${getToneDirective(tone)}`;

      const promptText = cleanBase64
        ? `${instructionContext}\n\nExtract and translate all readable text/bubbles from this image into original Roman Urdu.${text ? `\nExtra user context: ${text}` : ""}`
        : `${instructionContext}\n\nTranslate the following text into original Roman Urdu:\n\n${text}`;

      const inputPayload = cleanBase64
        ? [
            {
              type: "image" as const,
              mime_type: mimeType,
              data: cleanBase64,
            },
            {
              type: "text" as const,
              text: promptText,
            },
          ]
        : promptText;

      const interaction = await callGeminiWithRetry({
        model: "gemini-4-hydrogen",
        system_instruction: SYSTEM_INSTRUCTION,
        input: inputPayload,
        generation_config: {
          thinking_level: cleanBase64 ? "low" : "minimal",
        },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              detectedLanguage: {
                type: "string",
                description: "Detected source language, e.g. English, Japanese, Korean, Chinese.",
              },
              detectedFormat: {
                type: "string",
                description: "Detected format such as Manga, Manhwa, Web Novel, Web Page, or Chat.",
              },
              romanUrdu: {
                type: "string",
                description: "Complete natural Roman Urdu translation in Latin script only.",
              },
              segments: {
                type: "array",
                description: "Ordered bubbles, lines, or paragraphs for clarity (especially for Manga/Manhwa).",
                items: {
                  type: "object",
                  properties: {
                    order: { type: "integer" },
                    kind: { type: "string", description: "dialogue, narration, thought, sfx, or paragraph" },
                    speaker: { type: "string", description: "Speaker label or panel label if identifiable" },
                    original: { type: "string", description: "Original extracted line" },
                    romanUrdu: { type: "string", description: "Natural Roman Urdu translation of this line" },
                  },
                  required: ["order", "kind", "original", "romanUrdu"],
                },
              },
            },
            required: ["detectedLanguage", "detectedFormat", "romanUrdu", "segments"],
          },
        },
      });

      const raw = "output_text" in interaction ? interaction.output_text?.trim() : undefined;
      if (!raw) {
        res.status(502).json({ error: "Empty translation response received from model." });
        return;
      }

      const parsed = JSON.parse(raw);
      res.json(parsed);
    } catch (error) {
      const errObj = error as { status?: number; message?: string };
      console.error("Translation API error:", errObj?.message || error);
      const statusCode = errObj?.status && errObj.status >= 400 && errObj.status < 600 ? errObj.status : 500;
      res.status(statusCode).json({
        error: errObj?.message || "Translation failed. Please try again.",
      });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`RomonTarjuma server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
