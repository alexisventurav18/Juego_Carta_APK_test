import { useEffect, useMemo, useState, type CSSProperties } from 'react';
// Import relativo (no `@/`): el runner de tests no resuelve el alias y
// este componente se prueba con renderToStaticMarkup (ver accountPhoto.test.ts).
import { decodeAvatar } from '../../games/avatar';
import AvatarSvg from './AvatarSvg';

interface AvatarProps {
  /** Código del avatar (ver games/avatar.ts). */
  code: string;
  /**
   * Foto de perfil de la cuenta vinculada (Google/Facebook), si el jugador
   * eligió mostrarla. Cuando existe se pinta la foto; si falla la carga
   * (sin internet, enlace roto) se vuelve al avatar SVG de siempre.
   */
  photoUrl?: string;
  className?: string;
  style?: CSSProperties;
  title?: string;
}

/** Foto de perfil redonda. El tamaño y el aro los define quien la usa mediante `className`. */
export default function Avatar({ code, photoUrl, className = '', style, title }: AvatarProps) {
  const [photoFailed, setPhotoFailed] = useState(false);
  // Otra foto (otro jugador, o cambió la de la cuenta): se vuelve a intentar.
  useEffect(() => {
    setPhotoFailed(false);
  }, [photoUrl]);
  const config = useMemo(() => decodeAvatar(code), [code]);
  const frame = `block shrink-0 overflow-hidden rounded-full ${className}`;
  if (photoUrl && !photoFailed) {
    return (
      <span className={frame} style={style} title={title}>
        <img
          src={photoUrl}
          alt=""
          draggable={false}
          referrerPolicy="no-referrer"
          onError={() => setPhotoFailed(true)}
          className="block h-full w-full object-cover"
        />
      </span>
    );
  }
  if (!config) return null;
  return (
    <span className={frame} style={style} title={title}>
      <AvatarSvg config={config} title={title} className="block h-full w-full" />
    </span>
  );
}
