/**
 * Textos del diálogo de confirmación al salir de una sala. Es puro (sin
 * imports) para que las pruebas lo importen directamente y para que el
 * harness pueda renderizar cada variante sin montar una sala.
 *
 * Regla: TODA salida de una sala pasa por este diálogo. Cancelar no hace
 * nada: ni sale, ni dispara anuncios, ni toca el servidor.
 *
 * Los textos salen del diccionario i18n al pedirlos (idioma actual); en
 * español son exactamente los de siempre.
 */
import { t } from '../i18n';
export type LeaveConfirmKind = 'waiting' | 'online' | 'offline';

export interface LeaveConfirmContent {
  title: string;
  message: string;
  confirmLabel: string;
}

export function leaveConfirmContent(kind: LeaveConfirmKind, finished: boolean): LeaveConfirmContent {
  if (kind === 'waiting') {
    return {
      title: t('room.leaveRoomTitle'),
      message: t('room.leaveWaitingMessage'),
      confirmLabel: t('common.exit'),
    };
  }
  if (kind === 'online') {
    return finished
      ? {
          title: t('room.leaveRoomTitle'),
          message: t('room.leaveFinishedOnlineMessage'),
          confirmLabel: t('common.exit'),
        }
      : {
          title: t('room.leaveMatchTitle'),
          message: t('room.leaveOnlineMessage'),
          confirmLabel: t('room.leaveMatchButton'),
        };
  }
  return finished
    ? {
        title: t('room.leaveMatchTitle'),
        message: t('room.leaveFinishedOfflineMessage'),
        confirmLabel: t('common.exit'),
      }
    : {
        title: t('room.leaveMatchTitle'),
        message: t('room.leaveOfflineMessage'),
        confirmLabel: t('common.exit'),
      };
}
