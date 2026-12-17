import { CheckCircle2, Smartphone } from "lucide-react";

export function ApkGuideView() {
  const steps = [
    {
      num: "01.",
      title: "App ko GitHub par Sync karein",
      detail:
        "AI Studio ke upar wale GitHub icon se is poore project ko apni GitHub repository mein push karein. Humne asli Native Android floating overlay app aur automatic APK build workflow pehle hi shamil kar diya hai.",
    },
    {
      num: "02.",
      title: "GitHub Actions se APK Download karein",
      detail:
        "Apni GitHub repository khol kar Actions tab mein jayein. 'Build Android APK' run complete hone par neeche Artifacts section mein se RomonTarjuma-APK zip download karke extract karein aur app-debug.apk phone par install karein.",
    },
    {
      num: "03.",
      title: "Floating Button Permissions On karein",
      detail:
        "Android app khol kar 'Display Over Other Apps' aur 'Screen Capture' permission allow karein, aur apna published backend server URL save karein. Ab Chrome, Manga reader, ya Web Novel khol kar floating button dabayein aur instant Roman Urdu payein.",
    },
  ];

  const capabilities = [
    "Chrome, Tachiyomi/Mihon, Webtoon aur kisi bhi app ke upar floating button (SYSTEM_ALERT_WINDOW)",
    "Ek tap par screen capture karke Manga/Manhwa speech bubbles aur Web Novel pages ki instant Roman Urdu translation",
    "In-app Text & Screenshot translator bhi shamil hai offline-ready controls ke sath",
  ];

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-50 sm:text-3xl text-balance">
          Android Floating Overlay APK Guide
        </h1>
        <p className="mt-1.5 text-sm text-slate-400 max-w-2xl">
          Doosri apps (Chrome, Manga, Manhwa, Web Novels) ke upar asli floating button chalane ke liye is project mein mukammal Native Android Kotlin code aur GitHub Actions APK builder tayyar hai.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {steps.map((step) => (
          <div
            key={step.num}
            className="rounded-2xl bg-[#131922] border border-white/[0.08] p-5 flex flex-col justify-between"
          >
            <div>
              <div className="text-xs font-mono text-emerald-400 tabular-nums">{step.num}</div>
              <h2 className="mt-2 text-base font-semibold text-slate-100">{step.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{step.detail}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl bg-[#131922] border border-white/[0.08] p-5 sm:p-6">
        <div className="flex items-center gap-2.5 text-slate-100 font-semibold text-base">
          <Smartphone className="w-5 h-5 text-emerald-400 shrink-0" />
          <span>Android APK mein Kya Shamil Hai</span>
        </div>

        <ul className="mt-4 space-y-3">
          {capabilities.map((cap, idx) => (
            <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-300">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{cap}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
