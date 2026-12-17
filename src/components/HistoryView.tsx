import { useState } from "react";
import { Check, Copy, Trash2 } from "lucide-react";
import type { HistoryItem } from "../types";

interface HistoryViewProps {
  items: HistoryItem[];
  onDelete: (id: string) => void;
  onClearAll: () => void;
}

export function HistoryView({ items, onDelete, onClearAll }: HistoryViewProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function handleCopy(id: string, text: string) {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-50 sm:text-3xl">
            Saved Translations
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            Aapke pichle web novels, Chrome snippets, aur manga panels yahan browser mein mehfooz rehte hain.
          </p>
        </div>

        {items.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-medium text-red-300 bg-[#131922] border border-white/[0.08] hover:bg-red-500/10 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear All
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl bg-[#131922] border border-white/[0.08] p-10 text-center">
          <p className="text-sm font-medium text-slate-300">Abhi koi translation save nahi hai</p>
          <p className="mt-1 text-xs text-slate-500">
            Jab aap koi novel chapter ya manga page translate karenge, woh yahan automatic save ho jayega.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {items.map((item) => (
            <article
              key={item.id}
              className="flex flex-col justify-between rounded-2xl bg-[#131922] border border-white/[0.08] p-4 sm:p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-3 text-xs text-slate-400 pb-2.5 border-b border-white/[0.06]">
                  <span className="truncate">
                    {item.result.detectedLanguage} · {item.result.detectedFormat}
                  </span>
                  <span className="tabular-nums shrink-0 text-slate-500">
                    {new Date(item.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>

                <p className="mt-3 text-xs text-slate-400 line-clamp-2">{item.sourcePreview}</p>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-100 line-clamp-5 whitespace-pre-wrap">
                  {item.result.romanUrdu}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopy(item.id, item.result.romanUrdu)}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium text-slate-200 bg-[#1B2330] hover:bg-[#232D3D] cursor-pointer"
                >
                  {copiedId === item.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedId === item.id ? "Copied" : "Copy"}
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(item.id)}
                  aria-label="Delete translation item"
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-300 hover:bg-white/[0.05] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
