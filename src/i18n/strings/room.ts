/**
 * Cadenas de room: claves con prefijo "room." en español e inglés, en paridad.
 *
 * OJO: los mensajes predefinidos y emojis del chat de sala NO viven aquí:
 * se envían a otros jugadores tal cual, con su sabor dominicano, y quedan
 * en español en `src/lib/roomChat.ts`. Aquí solo va el texto de la interfaz
 * que los rodea.
 */
export const es = {
  // Sala en espera y matchmaking (WaitingRoom)
  'room.searchingPlayers': 'Buscando jugadores en línea…',
  'room.matchmakingBotsNote': 'Si no se llena, se completa con bots y la partida empieza sola.',
  'room.fillingWithBots': 'Completando la mesa con bots…',
  'room.cancelSearch': 'Cancelar búsqueda',
  'room.roomOfGame': 'Sala de {game}',
  'room.shareCodeHint': 'Comparte este código con tus amigos para que entren.',
  'room.codeCopied': 'Código copiado',
  'room.copyCode': 'Copiar código',
  'room.shareInvite': 'Compartir invitación',
  'room.inviteShared': 'Invitación compartida',
  'room.codeSharedNoUrl': 'Código compartido; configura el enlace público para incluir una URL',
  'room.linkAndCodeCopied': 'Enlace y código copiados',
  'room.codeCopiedNoUrl': 'Código copiado; configura el enlace público para compartir una URL',
  'room.shareFailed': 'No se pudo compartir. Copia el código de la sala.',
  'room.copyInviteFailed': 'No se pudo copiar la invitación.',
  'room.shareTextWithUrl': '¡Juega {game} conmigo! Código: {code}',
  'room.shareTextNoUrl': '¡Juega {game} conmigo! Código de la sala: {code}',
  'room.shareTitle': 'Invitación a {game}',
  'room.players': 'Jugadores',
  'room.playersOfMax': '{count} de {max}',
  'room.waitingPlayer': 'Esperando jugador...',
  'room.enoughPlayers': 'Ya hay suficientes jugadores. Cuando estén listos, empiecen.',
  'room.playersNeeded': 'Para empezar se necesitan {label}.',
  'room.dealing': 'Repartiendo...',
  'room.startMatch': 'Empezar partida',
  'room.waitingHostStart': 'Esperando a que {name} empiece la partida.',
  'room.host': 'Anfitrión',

  // Vista de sala (RoomView)
  'room.genericError': 'Algo salió mal. Inténtalo de nuevo.',
  'room.loadRoomFailed': 'No se pudo cargar la sala. Revisa tu conexión.',
  'room.loadingRoom': 'Cargando sala...',
  'room.notInRoom': 'No estás en esta sala.',
  'room.gameNeedsPlayers': 'Este juego necesita {label}.',
  'room.roomLabel': '{game} · Sala {code}',
  'room.playAnother': 'Jugar otra partida',
  'room.closeNotice': 'Cerrar aviso',
  'room.rematchInviteText': '{name} te invita a la revancha de {game}',
  'room.joining': 'Entrando…',
  'room.joinRematch': 'Unirse a la revancha',
  'room.dismiss': 'Descartar',
  'room.leaving': 'Saliendo…',
  'room.leaveRoomButton': 'Salir de la sala',
  'room.connected': 'Conectado al servidor',
  'room.offlineRetrying': 'Sin conexión. Reintentando...',
  'room.connecting': 'Conectando al servidor...',
  'room.backHome': 'Volver al inicio',

  // Partida sin conexión contra bots (OfflineBotGame)
  'room.offlineRoomLabel': '{game} · contra bots · sin conexión',

  // Chat de mesa: solo la interfaz; los mensajes predefinidos no se traducen
  'room.chatTitle': 'Chat de mesa',
  'room.closeChat': 'Cerrar chat',
  'room.openChat': 'Abrir chat',
  'room.chatSections': 'Secciones del chat',
  'room.messagesTab': 'Mensajes',
  'room.sendEmoji': 'Enviar {emoji}',
  'room.quickMessagesLabel': 'Mensajes rápidos',

  // Confirmación al salir (leaveConfirm)
  'room.leaveRoomTitle': '¿Salir de la sala?',
  'room.leaveWaitingMessage': 'Se liberará tu asiento y saldrás de la sala.',
  'room.leaveFinishedOnlineMessage': 'Saldrás de la sala y volverás al menú.',
  'room.leaveMatchTitle': '¿Salir de la partida?',
  'room.leaveOnlineMessage': 'Un bot tomará tu lugar y la partida seguirá sin ti. No podrás volver a esta partida.',
  'room.leaveMatchButton': 'Salir de la partida',
  'room.leaveFinishedOfflineMessage': 'Saldrás de la partida y volverás al menú.',
  'room.leaveOfflineMessage': 'Saldrás de la partida. Tu progreso en esta partida se perderá.',

  // Aviso de abandono (abandonedPlayers)
  'room.abandonNoticeOne': '{name} abandonó la partida. Un bot ocupa su lugar.',
  'room.abandonNoticeMany': '{names} y {last} abandonaron la partida. Un bot ocupa el lugar de cada uno.',

  // Aviso del sistema (notify)
  'room.yourTurn': '¡Es tu turno!',

  // Errores que crea el cliente (rooms)
  'room.serverUnreachable': 'No se pudo contactar con el servidor de partidas. Revisa tu conexión e inténtalo de nuevo.',
  'room.unexpectedResponse': 'Respuesta inesperada del servidor.',
} as const;

export const en: Record<keyof typeof es, string> = {
  // Sala en espera y matchmaking (WaitingRoom)
  'room.searchingPlayers': 'Searching for players online…',
  'room.matchmakingBotsNote': "If it doesn't fill up, bots will join and the match starts on its own.",
  'room.fillingWithBots': 'Filling the table with bots…',
  'room.cancelSearch': 'Cancel search',
  'room.roomOfGame': '{game} room',
  'room.shareCodeHint': 'Share this code with your friends so they can join.',
  'room.codeCopied': 'Code copied',
  'room.copyCode': 'Copy code',
  'room.shareInvite': 'Share invitation',
  'room.inviteShared': 'Invitation shared',
  'room.codeSharedNoUrl': 'Code shared; set up the public link to include a URL',
  'room.linkAndCodeCopied': 'Link and code copied',
  'room.codeCopiedNoUrl': 'Code copied; set up the public link to share a URL',
  'room.shareFailed': 'Could not share. Copy the room code.',
  'room.copyInviteFailed': 'Could not copy the invitation.',
  'room.shareTextWithUrl': 'Play {game} with me! Code: {code}',
  'room.shareTextNoUrl': 'Play {game} with me! Room code: {code}',
  'room.shareTitle': '{game} invitation',
  'room.players': 'Players',
  'room.playersOfMax': '{count} of {max}',
  'room.waitingPlayer': 'Waiting for a player...',
  'room.enoughPlayers': "There are enough players. Start when you're ready.",
  'room.playersNeeded': 'Starting needs {label}.',
  'room.dealing': 'Dealing...',
  'room.startMatch': 'Start match',
  'room.waitingHostStart': 'Waiting for {name} to start the match.',
  'room.host': 'Host',

  // Vista de sala (RoomView)
  'room.genericError': 'Something went wrong. Try again.',
  'room.loadRoomFailed': 'Could not load the room. Check your connection.',
  'room.loadingRoom': 'Loading room...',
  'room.notInRoom': 'You are not in this room.',
  'room.gameNeedsPlayers': 'This game needs {label}.',
  'room.roomLabel': '{game} · Room {code}',
  'room.playAnother': 'Play another match',
  'room.closeNotice': 'Close notice',
  'room.rematchInviteText': '{name} invites you to a {game} rematch',
  'room.joining': 'Joining…',
  'room.joinRematch': 'Join the rematch',
  'room.dismiss': 'Dismiss',
  'room.leaving': 'Leaving…',
  'room.leaveRoomButton': 'Leave the room',
  'room.connected': 'Connected to the server',
  'room.offlineRetrying': 'Offline. Retrying...',
  'room.connecting': 'Connecting to the server...',
  'room.backHome': 'Back to home',

  // Partida sin conexión contra bots (OfflineBotGame)
  'room.offlineRoomLabel': '{game} · against bots · offline',

  // Chat de mesa: solo la interfaz; los mensajes predefinidos no se traducen
  'room.chatTitle': 'Table chat',
  'room.closeChat': 'Close chat',
  'room.openChat': 'Open chat',
  'room.chatSections': 'Chat sections',
  'room.messagesTab': 'Messages',
  'room.sendEmoji': 'Send {emoji}',
  'room.quickMessagesLabel': 'Quick messages',

  // Confirmación al salir (leaveConfirm)
  'room.leaveRoomTitle': 'Leave the room?',
  'room.leaveWaitingMessage': 'Your seat will be freed and you will leave the room.',
  'room.leaveFinishedOnlineMessage': 'You will leave the room and return to the menu.',
  'room.leaveMatchTitle': 'Leave the match?',
  'room.leaveOnlineMessage': 'A bot will take your place and the match will continue without you. You will not be able to return to this match.',
  'room.leaveMatchButton': 'Leave the match',
  'room.leaveFinishedOfflineMessage': 'You will leave the match and return to the menu.',
  'room.leaveOfflineMessage': 'You will leave the match. Your progress in this match will be lost.',

  // Aviso de abandono (abandonedPlayers)
  'room.abandonNoticeOne': '{name} left the match. A bot takes their place.',
  'room.abandonNoticeMany': '{names} and {last} left the match. A bot takes each of their places.',

  // Aviso del sistema (notify)
  'room.yourTurn': "It's your turn!",

  // Errores que crea el cliente (rooms)
  'room.serverUnreachable': 'Could not reach the match server. Check your connection and try again.',
  'room.unexpectedResponse': 'Unexpected response from the server.',
};
