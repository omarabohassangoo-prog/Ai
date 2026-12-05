import { useState } from 'react';
import { Award, Download, Languages, Globe } from 'lucide-react';
import { DICTIONARIES, LANGUAGES, type AppLanguage } from '../types/i18n';

interface TopBarProps {
  onExportZip: () => void;
  isExporting: boolean;
  lang: AppLanguage;
  onLanguageChange: (lang: AppLanguage) => void;
  onOpenCertificate?: () => void;
}

export function TopBar({
  onExportZip,
  isExporting,
  lang,
  onLanguageChange,
  onOpenCertificate,
}: TopBarProps) {
  const [showDropdown, setShowDropdown] = useState(false);
  const currentLangInfo = LANGUAGES[lang] || LANGUAGES.ar;
  const t = DICTIONARIES[lang] || DICTIONARIES.ar;

  return (
    <header className="border-b border-slate-800/90 bg-[#0B111E]/95 backdrop-blur-sm sticky top-0 z-30">
      <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-4 sm:gap-6 px-4 sm:px-6 py-4">
        <a
          href="#top"
          className="font-display text-base font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0 sm:text-lg"
        >
          {lang === 'ar' ? 'منصة الذكاء الاصطناعي الفائق' : 'Super AI Platform'}
        </a>

        <nav
          aria-label="التنقل الرئيسي"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400"
        >
          <a
            href="#enterprise-b2b"
            className="text-sky-400 hover:text-sky-300 transition-colors whitespace-nowrap shrink-0 font-semibold"
          >
            {t.navEnterprise}
          </a>
          <a
            href="#metrics"
            className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
          >
            {t.navMetrics}
          </a>
          <a
            href="#neural-network"
            className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
          >
            {t.navCanvas}
          </a>
          <a
            href="#chat-panel"
            className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
          >
            {t.navChat}
          </a>
          <a
            href="#training-studio"
            className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
          >
            {t.navTraining}
          </a>
        </nav>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Official Quality Certificate & Stamp Button */}
          {onOpenCertificate && (
            <button
              type="button"
              onClick={onOpenCertificate}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 sm:px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 hover:border-amber-400 transition-colors cursor-pointer"
              title={t.certBadge}
            >
              <Award className="h-3.5 w-3.5 text-amber-400 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{t.certBadge}</span>
              <span className="sm:hidden">{t.certSealCenter}</span>
            </button>
          )}

          {/* 7 World Languages Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowDropdown((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 sm:px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Languages className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
              <span>{currentLangInfo.native}</span>
              <Globe className="h-3 w-3 text-slate-400 ml-0.5" aria-hidden="true" />
            </button>

            {showDropdown && (
              <div className="absolute left-0 sm:right-0 sm:left-auto mt-2 w-48 rounded-xl border border-slate-700 bg-[#0E1626] p-1.5 shadow-2xl z-50">
                <div className="px-3 py-1.5 text-[11px] font-medium text-slate-400 border-b border-slate-800">
                  Select Language / اختيار اللغة (7)
                </div>
                <div className="mt-1 space-y-0.5">
                  {(Object.keys(LANGUAGES) as AppLanguage[]).map((code) => {
                    const l = LANGUAGES[code];
                    const isSelected = code === lang;
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() => {
                          onLanguageChange(code);
                          setShowDropdown(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-sky-500/20 text-sky-200 font-bold'
                            : 'text-slate-300 hover:bg-slate-800 hover:text-slate-100'
                        }`}
                      >
                        <span>{l.native}</span>
                        <span className="font-mono text-[10px] text-slate-500 uppercase">
                          {code}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onExportZip}
            disabled={isExporting}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-3.5 sm:px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isExporting ? t.exporting : t.exportModel}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
