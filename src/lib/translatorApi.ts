import type { TranslationMode, TranslationResult, TranslationTone } from "../types";

export interface TranslatePayload {
  text?: string;
  imageBase64?: string;
  mimeType?: string;
  mode: TranslationMode;
  tone: TranslationTone;
}

export async function translateToRomanUrdu(payload: TranslatePayload): Promise<TranslationResult> {
  const response = await fetch("/api/translate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data?.error || "Translation failed. Please try again.");
  }
  return data as TranslationResult;
}

export async function urlToBase64(imageUrl: string): Promise<{ base64: string; mimeType: string }> {
  const res = await fetch(imageUrl);
  const blob = await res.blob();
  const mimeType = blob.type || "image/jpeg";
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const base64 = result.includes(",") ? result.split(",")[1] : result;
      resolve({ base64, mimeType });
    };
    reader.onerror = () => reject(new Error("Could not read image data."));
    reader.readAsDataURL(blob);
  });
}

export function fileToBase64(file: File): Promise<{ base64: string; mimeType: string; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const previewUrl = typeof reader.result === "string" ? reader.result : "";
      const base64 = previewUrl.includes(",") ? previewUrl.split(",")[1] : previewUrl;
      resolve({ base64, mimeType: file.type || "image/jpeg", previewUrl });
    };
    reader.onerror = () => reject(new Error("Could not read selected file."));
    reader.readAsDataURL(file);
  });
}
