import { useSyncExternalStore } from 'react';
import { getLanguage, subscribeLanguage, type Language } from './language';
import { dictionaries, type TranslationKey } from './strings';

export type { Language, TranslationKey };
export {
  LANGUAGE_STORAGE_KEY,
  getLanguage,
  localeFor,
  readStoredLanguage,
  reloadLanguageFromStorage,
  setLanguage,
  subscribeLanguage,
} from './language';

export type TranslateParams = Record<string, string | number>;

/**
 * Traduce una clave al idioma actual (o al indicado). Las plantillas usan
 * marcadores {nombre} que se rellenan con `params`; un marcador sin valor
 * se deja tal cual para que el fallo se vea en vez de esconder texto.
 */
export function translate(
  key: TranslationKey,
  params?: TranslateParams,
  language: Language = getLanguage(),
): string {
  const template = dictionaries[language][key] ?? dictionaries.es[key] ?? key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

/** Atajo para código fuera de React (lib/, avisos, errores). */
export const t = translate;

/** Idioma actual, reactivo: el componente se repinta al cambiarlo. */
export function useLanguage(): Language {
  return useSyncExternalStore(subscribeLanguage, getLanguage, getLanguage);
}

/**
 * Traductor para componentes: `const t = useT();` y luego `t('menu.play')`.
 * Suscribirse aquí es lo que hace que toda la pantalla cambie de idioma al
 * instante cuando se elige otro en Opciones.
 */
export function useT(): typeof translate {
  useLanguage();
  return translate;
}
