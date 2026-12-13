import { t, type TranslationKey } from '../i18n';
import { dictionaries } from '../i18n/strings';
import { es as serverMessagesEs } from '../i18n/strings/server';

/**
 * El servidor responde en español: los mensajes conocidos se mapean a claves
 * i18n (strings/server.ts) para mostrarlos en el idioma elegido. Un mensaje
 * que no esté en el mapa se devuelve tal cual.
 */
const SERVER_MESSAGE_KEYS = new Map<string, TranslationKey>(
  Object.entries(serverMessagesEs).map(([key, message]) => [message, key as TranslationKey]),
);

export function translateServerMessage(message: string): string {
  const key = SERVER_MESSAGE_KEYS.get(message.trim());
  return key ? t(key) : message;
}

/**
 * ¿Es este mensaje el error del servidor de esta clave, venga en español
 * (texto crudo del servidor) o ya traducido por serverErrorMessage? Las
 * comparaciones de lógica (error fatal, identidad rotada) deben usar esto
 * en vez de comparar contra el literal en español, que en inglés no casa.
 */
export function matchesServerMessage(message: string, key: TranslationKey): boolean {
  const text = message.trim();
  return text === dictionaries.es[key] || text === dictionaries.en[key];
}

/**
 * Extrae el mensaje real del servidor de un error de `supabase.functions.invoke`.
 *
 * Cuando una Edge Function rechaza la petición, supabase-js lanza un
 * `FunctionsHttpError` con el mensaje genérico "Edge Function returned a non-2xx
 * status code" y la `Response` en `context`: el mensaje útil (p. ej. "Esta sala ya
 * no existe.") viene en el cuerpo como `{ error: '...' }`. Si no hay mensaje del
 * servidor —o el fallo es de red— se devuelve null para que quien llama use el
 * mensaje genérico de "sin conexión".
 */
export async function serverErrorMessage(error: unknown): Promise<string | null> {
  if (!error || typeof error !== 'object') return null;
  const err = error as { message?: unknown; context?: unknown };
  const context = err.context as
    | { json?: () => Promise<unknown>; text?: () => Promise<string> }
    | undefined;
  if (context && typeof context.json === 'function') {
    try {
      const body = await context.json();
      if (body && typeof body === 'object') {
        const message = (body as { error?: unknown }).error;
        if (typeof message === 'string' && message.trim()) return translateServerMessage(message);
      }
    } catch {
      // Cuerpo no-JSON o ya consumido: se intenta leerlo como texto.
      if (typeof context.text === 'function') {
        try {
          const text = await context.text();
          if (text.trim()) return translateServerMessage(text);
        } catch {
          // Sin cuerpo legible: se sigue con el mensaje del error.
        }
      }
    }
  }
  if (typeof err.message === 'string' && err.message.trim()) {
    // El mensaje genérico de estado HTTP y los fallos de red no dicen nada útil
    // al jugador: para esos casos se usa el mensaje genérico de "sin conexión".
    if (/non-2xx/i.test(err.message)) return null;
    if (/failed to send a request|failed to fetch|network/i.test(err.message)) return null;
    return translateServerMessage(err.message);
  }
  return null;
}
