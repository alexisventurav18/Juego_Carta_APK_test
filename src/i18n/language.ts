/**
 * Idioma de la interfaz (español por defecto, inglés opcional).
 *
 * Mismo patrón que soundPrefs: un store de módulo con suscriptores, para que
 * tanto los componentes React (vía useLanguage/useT en ./index) como el
 * código fuera de React (lib/, avisos, errores) lean el mismo valor y el
 * cambio se aplique al instante sin recargar. La elección se recuerda en
 * localStorage; sin elección guardada se juega en español, como siempre.
 */

export type Language = 'es' | 'en';

export const LANGUAGE_STORAGE_KEY = 'cartas-dominicanas:language';

const listeners = new Set<() => void>();

function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** Lee el idioma guardado; cualquier valor que no sea 'en' cae a español. */
export function readStoredLanguage(): Language {
  try {
    return storage()?.getItem(LANGUAGE_STORAGE_KEY) === 'en' ? 'en' : 'es';
  } catch {
    return 'es';
  }
}

let current: Language = readStoredLanguage();

function applyDocumentLang(language: Language): void {
  try {
    if (typeof document !== 'undefined') document.documentElement.lang = language;
  } catch {
    // Sin DOM (tests): no hay nada que actualizar.
  }
}

applyDocumentLang(current);

export function getLanguage(): Language {
  return current;
}

export function setLanguage(language: Language): void {
  current = language;
  try {
    storage()?.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    // Si no se puede guardar (modo privado, cuota), el idioma vale igual
    // para esta sesión.
  }
  applyDocumentLang(language);
  for (const listener of listeners) listener();
}

/** Vuelve a leer el idioma guardado (arranque y tests de persistencia). */
export function reloadLanguageFromStorage(): Language {
  current = readStoredLanguage();
  applyDocumentLang(current);
  for (const listener of listeners) listener();
  return current;
}

export function subscribeLanguage(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Locale para fechas y números según el idioma elegido. */
export function localeFor(language: Language = current): string {
  return language === 'en' ? 'en-US' : 'es-DO';
}
