import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type Language = 'vi' | 'en';

interface LanguageContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  tx: (vi: string, en: string) => string;
}

const LANG_STORAGE_KEY = 'take_ownership_lang';

const DEFAULT_VALUE: LanguageContextValue = {
  lang: 'vi',
  setLang: () => {},
  toggleLang: () => {},
  tx: (vi: string) => vi,
};

const LanguageContext = createContext<LanguageContextValue>(DEFAULT_VALUE);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>(() => {
    try {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
      return saved === 'en' ? 'en' : 'vi';
    } catch {
      return 'vi';
    }
  });

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // Ignore storage errors
    }
  }, [lang]);

  const setLang = useCallback((next: Language) => setLangState(next), []);
  const toggleLang = useCallback(() => setLangState((prev) => (prev === 'vi' ? 'en' : 'vi')), []);
  const tx = useCallback((vi: string, en: string) => (lang === 'en' ? en : vi), [lang]);
  const value = useMemo(() => ({ lang, setLang, toggleLang, tx }), [lang, setLang, toggleLang, tx]);

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useI18n(): LanguageContextValue {
  return useContext(LanguageContext);
}
