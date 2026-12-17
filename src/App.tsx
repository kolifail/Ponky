import { useEffect, useState } from "react";
import { History, Languages, Smartphone } from "lucide-react";
import { ApkGuideView } from "./components/ApkGuideView";
import { FloatingScreenStudio } from "./components/FloatingScreenStudio";
import { HistoryView } from "./components/HistoryView";
import type { HistoryItem, TranslationMode, TranslationResult, TranslationTone } from "./types";

type NavTab = "demo" | "history" | "apk";
const HISTORY_KEY = "romontarjuma_history_v1";

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>("demo");
  const [tone, setTone] = useState<TranslationTone>("natural");
  const [bubbleEnabled, setBubbleEnabled] = useState(true);
  const [history, setHistory] = useState<HistoryItem[]>(() => {
    try {
      const saved = localStorage.getItem(HISTORY_KEY);
      return saved ? (JSON.parse(saved) as HistoryItem[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 40)));
    } catch {
      // Ignore storage errors
    }
  }, [history]);

  function handleTranslated(
    sourcePreview: string,
    mode: TranslationMode,
    usedTone: TranslationTone,
    result: TranslationResult,
    hasImage: boolean
  ) {
    const newItem: HistoryItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: Date.now(),
      mode,
      tone: usedTone,
      sourcePreview,
      hasImage,
      result,
    };
    setHistory((prev) => [newItem, ...prev].slice(0, 40));
  }

  return (
    <div className="min-h-screen bg-[#0B0F14] text-slate-100 flex flex-col">
      {/* Top Bar: 3-zone contract */}
      <header className="sticky top-0 z-30 h-14 md:h-16 bg-[#0B0F14]/90 backdrop-blur-md border-b border-white/[0.08]">
        <div className="mx-auto max-w-6xl h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab("demo")}
            className="text-lg font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            RomonTarjuma
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {(
              [
                { id: "demo", label: "Floating Translator" },
                { id: "history", label: "History" },
                { id: "apk", label: "Android APK" },
              ] as const
            ).map((nav) => (
              <button
                key={nav.id}
                type="button"
                onClick={() => setActiveTab(nav.id)}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors cursor-pointer ${
                  activeTab === nav.id
                    ? "text-emerald-400"
                    : "text-slate-400 hover:text-slate-100"
                }`}
              >
                {nav.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setBubbleEnabled((v) => !v)}
              className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                bubbleEnabled
                  ? "bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                  : "bg-[#18202B] text-slate-200 hover:bg-[#222C3A]"
              }`}
            >
              {bubbleEnabled ? "Floating: On" : "Floating: Off"}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-6 sm:py-8 pb-24 md:pb-12">
        {activeTab === "demo" && (
          <FloatingScreenStudio
            bubbleVisible={bubbleEnabled}
            tone={tone}
            onToneChange={setTone}
            onTranslated={handleTranslated}
          />
        )}
        {activeTab === "history" && (
          <HistoryView
            items={history}
            onDelete={(id) => setHistory((prev) => prev.filter((item) => item.id !== id))}
            onClearAll={() => setHistory([])}
          />
        )}
        {activeTab === "apk" && <ApkGuideView />}
      </main>

      {/* Mobile Bottom Tab Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#0B0F14]/95 backdrop-blur-md border-t border-white/[0.08]"
      >
        <div className="grid grid-cols-3 h-16 pb-safe">
          {(
            [
              { id: "demo", label: "Floating", Icon: Languages },
              { id: "history", label: "History", Icon: History },
              { id: "apk", label: "APK", Icon: Smartphone },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`min-h-[44px] flex flex-col items-center justify-center transition-colors cursor-pointer ${
                activeTab === id ? "text-emerald-400" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[11px] font-medium mt-1 whitespace-nowrap">{label}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
