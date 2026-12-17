import { useRef, useState } from "react";
import {
  BookOpen,
  Check,
  Copy,
  Globe,
  Languages,
  Loader2,
  RotateCw,
  Smartphone,
  X,
} from "lucide-react";
import { translateToRomanUrdu, urlToBase64 } from "../lib/translatorApi";
import type { TranslationMode, TranslationResult, TranslationTone } from "../types";

interface FloatingScreenStudioProps {
  bubbleVisible: boolean;
  tone: TranslationTone;
  onToneChange: (tone: TranslationTone) => void;
  onTranslated: (
    sourcePreview: string,
    mode: TranslationMode,
    tone: TranslationTone,
    result: TranslationResult,
    hasImage: boolean
  ) => void;
}

type SimulatedAppId = "chrome_novel" | "manhwa" | "manga" | "chrome_web";

interface SimulatedApp {
  id: SimulatedAppId;
  tabLabel: string;
  appTitle: string;
  urlOrSource: string;
  mode: TranslationMode;
  imageUrl?: string;
  heading?: string;
  paragraphs?: string[];
}

const SIMULATED_APPS: SimulatedApp[] = [
  {
    id: "manhwa",
    tabLabel: "Manhwa App",
    appTitle: "Webtoon Reader",
    urlOrSource: "Episode 84 · Night of the Hunters",
    mode: "manga",
    imageUrl: "/src/assets/images/sample_manhwa_scene_1797513919694.jpg",
  },
  {
    id: "chrome_novel",
    tabLabel: "Chrome Novel",
    appTitle: "Chrome",
    urlOrSource: "novelfire.net/book/shadow-throne/chapter-42",
    mode: "novel",
    heading: "Chapter 42 — The Obsidian Gate",
    paragraphs: [
      '"Do not take another step forward," Aris warned, his grip tightening around the hilt of his fractured blade. The obsidian gate behind him hummed with an ancient pressure that made the night air feel heavy.',
      'System Alert: [Hidden Quest Triggered — Survive the Sovereign’s Trial for 3 minutes.]',
      'Kaen smirked and wiped the rain from his brow. "Three minutes? That is more than enough time to settle this."',
    ],
  },
  {
    id: "manga",
    tabLabel: "Manga App",
    appTitle: "Manga Reader",
    urlOrSource: "Vol. 12 · Chapter 108",
    mode: "manga",
    imageUrl: "/src/assets/images/sample_manga_page_1797513918490.jpg",
  },
  {
    id: "chrome_web",
    tabLabel: "Chrome Page",
    appTitle: "Chrome",
    urlOrSource: "en.wikipedia.org/wiki/Hydrothermal_vent",
    mode: "chrome",
    heading: "Deep-Sea Hydrothermal Ecosystems",
    paragraphs: [
      "Scientists discovered that deep-sea hydrothermal vents support thriving ecosystems without any sunlight. Specialized microbes convert chemical energy from mineral-rich water into nutrients, forming the base of an extraordinary underwater food web.",
      "Even under crushing ocean pressure and near-freezing darkness, giant tube worms and blind shrimp flourish around these volcanic vents.",
    ],
  },
];

export function FloatingScreenStudio({
  bubbleVisible,
  tone,
  onToneChange,
  onTranslated,
}: FloatingScreenStudioProps) {
  const [activeAppId, setActiveAppId] = useState<SimulatedAppId>("manhwa");
  const [selectedMode, setSelectedMode] = useState<TranslationMode>("auto");
  const [bubbleSide, setBubbleSide] = useState<"right" | "left">("right");
  const [loading, setLoading] = useState(false);
  const [overlayOpen, setOverlayOpen] = useState(false);
  const [result, setResult] = useState<TranslationResult | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [showSegments, setShowSegments] = useState(true);
  const screenRef = useRef<HTMLDivElement | null>(null);

  const activeApp = SIMULATED_APPS.find((a) => a.id === activeAppId) ?? SIMULATED_APPS[0];

  async function handleFloatingButtonTap() {
    if (loading) return;
    setLoading(true);
    setError("");
    setOverlayOpen(true);

    try {
      const effectiveMode: TranslationMode =
        selectedMode === "auto" ? activeApp.mode : selectedMode;

      let res: TranslationResult;
      if (activeApp.imageUrl) {
        const encoded = await urlToBase64(activeApp.imageUrl);
        res = await translateToRomanUrdu({
          imageBase64: encoded.base64,
          mimeType: encoded.mimeType,
          mode: effectiveMode,
          tone,
        });
        onTranslated(
          `${activeApp.appTitle} — ${activeApp.urlOrSource}`,
          effectiveMode,
          tone,
          res,
          true
        );
      } else {
        const screenContent = `${activeApp.heading ?? ""}\n\n${(activeApp.paragraphs ?? []).join("\n\n")}`.trim();
        res = await translateToRomanUrdu({
          text: screenContent,
          mode: effectiveMode,
          tone,
        });
        onTranslated(
          `${activeApp.heading ?? activeApp.appTitle}`,
          effectiveMode,
          tone,
          res,
          false
        );
      }

      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Screen translation fail ho gayi.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCopy() {
    if (!result) return;
    const text =
      showSegments && result.segments.length > 0
        ? result.segments
            .map((s) => `${s.order}. ${s.speaker ? `[${s.speaker}] ` : ""}${s.romanUrdu}`)
            .join("\n")
        : result.romanUrdu;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-50 sm:text-3xl text-balance">
            Floating Screen Roman Urdu Translator
          </h1>
          <p className="mt-1.5 text-sm text-slate-400 max-w-2xl">
            Koi text ya image paste karne ki zaroorat nahi—bas neeche screen par maujood floating button dabayein aur Chrome, Manga, Manhwa, ya Web Novel ko foran Original Roman Urdu mein dekhein.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
          <span>One-Tap Screen Capture</span>
          <span aria-hidden="true">·</span>
          <span>100% Original Roman Urdu</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        {/* Left/Center: Live App Screen + Floating Button Overlay */}
        <div className="lg:col-span-7 flex flex-col rounded-2xl bg-[#131922] border border-white/[0.08] p-4 sm:p-5">
          {/* App Switcher Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-white/[0.06]">
            <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Choose app screen">
              {SIMULATED_APPS.map((app) => (
                <button
                  key={app.id}
                  type="button"
                  role="tab"
                  aria-selected={activeAppId === app.id}
                  onClick={() => {
                    setActiveAppId(app.id);
                    setOverlayOpen(false);
                    setResult(null);
                    setError("");
                  }}
                  className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeAppId === app.id
                      ? "bg-emerald-500 text-slate-950 font-semibold"
                      : "bg-[#1B2330] text-slate-300 hover:text-white hover:bg-[#232D3D]"
                  }`}
                >
                  {app.tabLabel}
                </button>
              ))}
            </div>

            <span className="text-xs text-slate-500 hidden sm:inline">
              Tap green orb on screen
            </span>
          </div>

          {/* Phone / App Viewport */}
          <div
            ref={screenRef}
            className="mt-4 relative flex-1 min-h-[500px] sm:min-h-[540px] rounded-2xl bg-[#0B0F14] border border-white/[0.08] overflow-hidden flex flex-col"
          >
            {/* App Top Bar (Chrome / Reader bar) */}
            <div className="px-4 py-3 bg-[#10161F] border-b border-white/[0.06] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                {activeApp.imageUrl ? (
                  <BookOpen className="w-4 h-4 text-slate-400 shrink-0" />
                ) : (
                  <Globe className="w-4 h-4 text-slate-400 shrink-0" />
                )}
                <span className="text-xs font-semibold text-slate-200 whitespace-nowrap">
                  {activeApp.appTitle}
                </span>
                <span className="text-xs text-slate-500 truncate">{activeApp.urlOrSource}</span>
              </div>
              <span className="text-[11px] font-mono text-slate-500 tabular-nums shrink-0">
                100%
              </span>
            </div>

            {/* Active App Content */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              {activeApp.imageUrl ? (
                <div className="flex items-center justify-center h-full">
                  <img
                    src={activeApp.imageUrl}
                    alt={activeApp.urlOrSource}
                    referrerPolicy="no-referrer"
                    className="max-h-[450px] w-auto rounded-lg object-contain"
                  />
                </div>
              ) : (
                <article className="max-w-xl mx-auto space-y-4 py-2">
                  <h2 className="text-lg sm:text-xl font-bold text-slate-100 leading-snug">
                    {activeApp.heading}
                  </h2>
                  {activeApp.paragraphs?.map((para, idx) => (
                    <p key={idx} className="text-[15px] leading-[1.7] text-slate-300">
                      {para}
                    </p>
                  ))}
                </article>
              )}
            </div>

            {/* Floating Button Right On Top of the App Screen */}
            {bubbleVisible && !overlayOpen && (
              <button
                type="button"
                onClick={() => void handleFloatingButtonTap()}
                aria-label="Tap floating button to translate screen"
                className={`absolute bottom-6 ${
                  bubbleSide === "right" ? "right-4" : "left-4"
                } z-20 group flex items-center gap-2.5 min-h-[52px] px-4 py-3 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-2xl shadow-black/70 active:scale-95 transition-all cursor-pointer`}
              >
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Languages className="w-5 h-5" />
                )}
                <span className="whitespace-nowrap">Translate Screen</span>
              </button>
            )}

            {/* Floating Bottom Overlay Sheet (Rendered on top of Chrome / Reader) */}
            {overlayOpen && (
              <div className="absolute inset-x-3 bottom-3 z-30 rounded-2xl bg-[#131922]/95 backdrop-blur-md border border-emerald-500/30 shadow-2xl p-4">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/[0.08]">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-emerald-400">Original Roman Urdu</div>
                    {result && (
                      <div className="text-[11px] text-slate-400 truncate">
                        {result.detectedLanguage} · {result.detectedFormat}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {result && result.segments.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setShowSegments((v) => !v)}
                        className="min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-medium text-slate-300 bg-[#1B2330] hover:bg-[#242F40] cursor-pointer"
                      >
                        {showSegments ? "Paragraph" : "Bubbles"}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => void handleFloatingButtonTap()}
                      aria-label="Re-scan screen"
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-emerald-400 hover:bg-white/[0.06] cursor-pointer"
                    >
                      <RotateCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
                    </button>
                    {result && (
                      <button
                        type="button"
                        onClick={() => void handleCopy()}
                        aria-label="Copy translation"
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-200 hover:bg-white/[0.06] cursor-pointer"
                      >
                        {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setOverlayOpen(false)}
                      aria-label="Close overlay"
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 max-h-52 overflow-y-auto pr-1">
                  {loading ? (
                    <div className="space-y-2.5 py-2">
                      <div className="h-3.5 w-3/4 rounded bg-white/[0.08] animate-pulse" />
                      <div className="h-3.5 w-full rounded bg-white/[0.08] animate-pulse" />
                      <div className="h-3.5 w-2/3 rounded bg-white/[0.08] animate-pulse" />
                    </div>
                  ) : error ? (
                    <p className="text-xs text-red-300 py-1">{error}</p>
                  ) : result ? (
                    showSegments && result.segments.length > 0 ? (
                      <div className="space-y-2.5">
                        {result.segments.map((seg, idx) => (
                          <div key={`${seg.order}-${idx}`} className="text-sm leading-relaxed">
                            <span className="font-mono text-xs text-emerald-400 mr-1.5 tabular-nums">
                              {String(seg.order).padStart(2, "0")}.
                            </span>
                            {seg.speaker && (
                              <span className="text-xs font-semibold text-slate-400 mr-1.5">
                                {seg.speaker}:
                              </span>
                            )}
                            <span className="text-slate-100">{seg.romanUrdu}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm leading-relaxed text-slate-100 whitespace-pre-wrap">
                        {result.romanUrdu}
                      </p>
                    )
                  ) : null}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Floating Engine Control Panel */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          <div className="rounded-2xl bg-[#131922] border border-white/[0.08] p-5 space-y-5">
            <div>
              <h2 className="text-base font-semibold text-slate-100">
                Floating Button Controls
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Yeh settings aapki APK mein har app (Chrome, Webtoon, Tachiyomi, Novel sites) ke upar kaam karti hain.
              </p>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-300">Capture Mode</div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: "auto", label: "Auto Detect" },
                    { id: "manga", label: "Manga & Manhwa" },
                    { id: "novel", label: "Web Novel" },
                    { id: "chrome", label: "Chrome / Web" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedMode(item.id)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium transition-colors text-left cursor-pointer ${
                      selectedMode === item.id
                        ? "bg-emerald-500 text-slate-950 font-semibold"
                        : "bg-[#1B2330] text-slate-300 hover:bg-[#232D3D]"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-300">Roman Urdu Style</div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "natural", label: "Natural" },
                    { id: "dramatic", label: "Story" },
                    { id: "clean", label: "Clean" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onToneChange(item.id)}
                    className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                      tone === item.id
                        ? "bg-[#222C3A] text-emerald-300 border border-emerald-500/40"
                        : "bg-[#1B2330] text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-300">Floating Edge Dock</div>
              <div className="grid grid-cols-2 gap-2">
                {(["left", "right"] as const).map((side) => (
                  <button
                    key={side}
                    type="button"
                    onClick={() => setBubbleSide(side)}
                    className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-medium capitalize transition-colors cursor-pointer ${
                      bubbleSide === side
                        ? "bg-[#222C3A] text-emerald-300 border border-emerald-500/40"
                        : "bg-[#1B2330] text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {side} Edge
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-[#131922] border border-white/[0.08] p-5 flex-1 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                <Smartphone className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Phone Par Asli Floating Button Kaise Chalega</span>
              </div>
              <ol className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-400">
                <li>
                  <span className="font-mono text-emerald-400 mr-1.5">01.</span>
                  Android APK mein "Display Over Other Apps" aur "Screen Capture" on karein.
                </li>
                <li>
                  <span className="font-mono text-emerald-400 mr-1.5">02.</span>
                  Chrome, Webtoon, ya Novel app kholein—screen ke kinare floating button nazar aayega.
                </li>
                <li>
                  <span className="font-mono text-emerald-400 mr-1.5">03.</span>
                  Ek tap karein: button khud screen scan karke neeche Original Roman Urdu dikha dega.
                </li>
              </ol>
            </div>

            <button
              type="button"
              onClick={() => void handleFloatingButtonTap()}
              disabled={loading}
              className="mt-5 w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Languages className="w-4 h-4" />}
              {loading ? "Screen Scan Ho Raha Hai..." : "Abhi Floating Button Test Karein"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
