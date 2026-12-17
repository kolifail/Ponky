export type TranslationMode = "auto" | "manga" | "novel" | "chrome";
export type TranslationTone = "natural" | "dramatic" | "clean";
export type AppTab = "text" | "manga" | "history" | "apk";

export interface TranslationSegment {
  order: number;
  kind: string;
  speaker?: string;
  original: string;
  romanUrdu: string;
}

export interface TranslationResult {
  detectedLanguage: string;
  detectedFormat: string;
  romanUrdu: string;
  segments: TranslationSegment[];
}

export interface HistoryItem {
  id: string;
  timestamp: number;
  mode: TranslationMode;
  tone: TranslationTone;
  sourcePreview: string;
  hasImage: boolean;
  result: TranslationResult;
}
