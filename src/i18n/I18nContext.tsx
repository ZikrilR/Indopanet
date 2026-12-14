import React, { createContext, useContext } from 'react';
import { getTranslations, Language, TranslationSchema } from './translations';

interface I18nContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: TranslationSchema;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'id',
  setLang: () => {},
  t: getTranslations('id'),
});

export const I18nProvider: React.FC<{
  lang: Language;
  onChangeLang: (lang: Language) => void;
  children: React.ReactNode;
}> = ({ lang, onChangeLang, children }) => {
  const t = getTranslations(lang);
  return (
    <I18nContext.Provider value={{ lang, setLang: onChangeLang, t }}>
      {children}
    </I18nContext.Provider>
  );
};

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
