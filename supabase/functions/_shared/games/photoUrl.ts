/**
 * Foto de perfil de la cuenta vinculada (Google / Facebook).
 *
 * La foto llega con el login OAuth: Supabase la trae en `user_metadata`
 * (Google `avatar_url`, Facebook `picture`) y el cliente la guarda en
 * localStorage; el servidor solo la acepta si pasa esta lista permitida.
 *
 * Puro y sin dependencias: lo usan el cliente (`src/lib`) y el servidor
 * (`src/games/roomService`, copiado a la Edge Function), así que la misma
 * regla vale en los dos lados.
 */

/** Máximo de caracteres de una URL de foto (las de Google/Facebook son cortas). */
export const MAX_PHOTO_URL_LENGTH = 500;

/**
 * Hosts de los que se acepta una foto de perfil: solo los dominios de
 * imágenes de Google y Facebook. La comparación es por host exacto o por
 * sufijo con punto, para que `evilgoogleusercontent.com` o
 * `lh3.googleusercontent.com.evil.com` no cuelen.
 */
const ALLOWED_PHOTO_HOSTS: { exact?: string; suffix?: string }[] = [
  { exact: 'lh3.googleusercontent.com' },
  { suffix: 'googleusercontent.com' },
  { exact: 'graph.facebook.com' },
  { suffix: 'fbcdn.net' },
  { exact: 'platform-lookaside.fbsbx.com' },
];

function isAllowedPhotoHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return ALLOWED_PHOTO_HOSTS.some(
    (rule) => (rule.exact !== undefined && host === rule.exact) || (rule.suffix !== undefined && host.endsWith(`.${rule.suffix}`)),
  );
}

/**
 * ¿Es una URL de foto aceptable? Solo `https` y solo de los hosts
 * permitidos. Cualquier otra cosa (http, `javascript:`, otro dominio,
 * demasiado larga, no es texto) se rechaza: quien la envía simplemente
 * no tiene foto.
 */
export function isValidPhotoUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > MAX_PHOTO_URL_LENGTH) return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return url.protocol === 'https:' && isAllowedPhotoHost(url.hostname);
}

/**
 * Saca la foto de los metadatos de la sesión de Supabase (`user_metadata`):
 * Google la trae en `avatar_url`; Facebook en `picture`, que puede ser una
 * URL directa o `{ data: { url } }`. Devuelve null si no hay foto o si la
 * que hay no pasa la lista permitida (p. ej. el proveedor cambió el
 * formato): sin foto, el juego muestra el avatar SVG de siempre.
 */
export function extractAccountPhotoUrl(metadata: unknown): string | null {
  if (typeof metadata !== 'object' || metadata === null) return null;
  const meta = metadata as Record<string, unknown>;
  if (isValidPhotoUrl(meta.avatar_url)) return meta.avatar_url;
  const picture = meta.picture;
  if (isValidPhotoUrl(picture)) return picture;
  if (typeof picture === 'object' && picture !== null) {
    const data = (picture as Record<string, unknown>).data;
    if (typeof data === 'object' && data !== null) {
      const url = (data as Record<string, unknown>).url;
      if (isValidPhotoUrl(url)) return url;
    }
  }
  return null;
}
