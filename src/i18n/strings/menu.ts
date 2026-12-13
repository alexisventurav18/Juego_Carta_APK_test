/** Cadenas de menu: claves con prefijo "menu." en español e inglés, en paridad. */
export const es = {
  'menu.achievements': 'Logros',
  'menu.achievementsProgress': 'Logros: {unlocked} de {total} desbloqueados',
  'menu.achievementsReadyMany': 'Logros, tienes {count} logros listos para reclamar',
  'menu.achievementsReadyOne': 'Logros, tienes {count} logro listo para reclamar',
  'menu.achievementsTitle': 'Logros y racha diaria',
  'menu.backToMenu': 'Volver al menú',
  'menu.botCaptionOneOnOne': 'Uno contra uno',
  'menu.botCaptionPlayers': '{count} jugadores en la mesa, contándote a ti.',
  'menu.botCaptionTeams': '2 contra 2 por equipos',
  'menu.botsInGame': 'Cantidad de bots en {game}',
  'menu.cancelSearch': 'Cancelar búsqueda',
  'menu.chooseGame': 'Elige tu juego y a la mesa',
  'menu.createRoom': 'Crear sala',
  'menu.creating': 'Creando...',
  'menu.dailyWheelTitle': 'Rueda diaria: gira y gana monedas',
  'menu.editAvatar': 'Editar mi avatar',
  'menu.errorBody':
    'La pantalla tuvo un problema y no se pudo mostrar. Inténtalo de nuevo o vuelve al menú.',
  'menu.errorTitle': 'Algo salió mal',
  'menu.errorWindowClosed': 'Esa ventana tuvo un problema y se cerró.',
  'menu.essentials': 'Lo esencial',
  'menu.exitFullscreen': 'Salir de pantalla completa',
  'menu.friendsPendingMany': 'Amigos, tienes {count} avisos pendientes',
  'menu.friendsPendingOne': 'Amigos, tienes {count} aviso pendiente',
  'menu.friendsTitle': 'Amigos: solicitudes, invitaciones y salas privadas',
  'menu.fullscreen': 'Pantalla completa',
  'menu.gamepadConnected': 'Mando conectado',
  'menu.genericError': 'Algo salió mal. Inténtalo de nuevo.',
  'menu.join': 'Unirse',
  'menu.joinRoomButton': 'Entrar a la sala',
  'menu.joinRoomHint': 'Escribe el código que te compartieron.',
  'menu.joinRoomTitle': 'Unirse a una sala',
  'menu.joining': 'Entrando...',
  'menu.learnToPlay': 'Aprende a jugar',
  'menu.learnToPlayGame': 'Aprende a jugar {game}',
  'menu.levelProgress':
    'Nivel {level}, {xp} de {needed} XP para el siguiente nivel',
  'menu.levelShort': 'Nv.',
  'menu.levelTitle': 'Mi nivel y experiencia',
  'menu.matchmakingCount': '{found} de {max} jugadores en la mesa',
  'menu.matchmakingDealing': 'Repartiendo las cartas',
  'menu.matchmakingPlayers': 'Buscando jugadores',
  'menu.matchmakingShuffling': 'Barajando el mazo',
  'menu.matchmakingTable': 'Buscando mesa',
  'menu.maxLevel': 'Nivel máximo',
  'menu.missions': 'Misiones',
  'menu.missionsReadyMany': 'Misiones, tienes {count} misiones listas para reclamar',
  'menu.missionsReadyOne': 'Misiones, tienes {count} misión lista para reclamar',
  'menu.missionsTitle': 'Misiones diarias y semanales',
  'menu.nameRequired': 'Escribe tu nombre para continuar.',
  'menu.playAgainstBotMany': 'Jugar {game} contra {count} bots',
  'menu.playAgainstBotOne': 'Jugar {game} contra {count} bot',
  'menu.playOnline': 'Jugar online',
  'menu.quickPlay': 'Jugar rápido',
  'menu.quickPlayTitleMany': 'Jugar rápido: {game} contra {count} bots',
  'menu.quickPlayTitleOne': 'Jugar rápido: {game} contra {count} bot',
  'menu.rankingAria': 'Ranking de la temporada',
  'menu.rankingTitle': 'Ranking: los mejores de la temporada',
  'menu.roomCode': 'Código de la sala',
  'menu.roomCodeRequired': 'Escribe el código de la sala.',
  'menu.rotateBody':
    'Cartas Dominicanas se juega en horizontal: así caben la mesa, los rivales y tus cartas. Pon el teléfono de lado para seguir.',
  'menu.rotateBodyCagao':
    'El Cagao se juega en horizontal: así caben la mesa, los rivales y tus cartas. Pon el teléfono de lado para seguir jugando.',
  'menu.rotateDevice': 'Gira tu dispositivo',
  'menu.rules': 'Reglas',
  'menu.rulesOf': 'Reglas de {game}',
  'menu.searching': 'Buscando...',
  'menu.spinDailyWheel': 'Girar la rueda diaria',
  'menu.splashCoins': 'Preparando tus monedas…',
  'menu.splashDealing': 'Repartiendo la mesa…',
  'menu.splashLoadingAria': 'Cargando Cartas Dominicanas',
  'menu.splashPlay': '¡A jugar!',
  'menu.splashShuffling': 'Barajando las cartas…',
  'menu.storeAria': 'Tienda, tienes {coins} monedas',
  'menu.storeTitle': 'Tienda: dorsos, mesas y fondos',
  'menu.streakSuffixMany': ', racha de {days} días',
  'menu.streakSuffixOne': ', racha de {days} día',
  'menu.switchPlayer': 'Cambiar jugador',
  'menu.tournamentEndsIn': 'Torneo de {game} · termina en {countdown}{points}',
  'menu.tournamentFinished': 'Torneo de {game} terminado{rank} · ver resultados',
  'menu.tournamentStartsIn': 'Torneo de {game} · empieza en {countdown}',
  'menu.tournamentYourPoints': ' · tus puntos: {points}',
  'menu.tournamentYourRank': ' · quedaste #{rank}',
  'menu.understood': 'Entendido',
  'menu.wheel': 'Rueda',
  'menu.yourName': 'Tu nombre',
  // Reglas de los 4 modos (texto de games/index.ts, compartido con el servidor):
  // se mapean por modo e índice al pintarlas en el Lobby.
  'menu.quickRulesCasino1':
    'Captura: juega una carta de tu mano y llévate cartas de la mesa del mismo valor, o cuyo total sea ese valor.',
  'menu.quickRulesCasino2':
    'Suma: junta tu carta con cartas de la mesa para formar una suma, y llévatela después con otra carta de ese valor.',
  'menu.quickRulesCasino3': 'Gana el primer equipo que llegue a 21 puntos.',
  'menu.quickRulesCasino4':
    'Zona de Cierre: con 17 puntos o más solo sumas con las mayorías que te faltan para llegar a 21 exactos.',
  'menu.rulesCasino1':
    'Se usa la baraja americana de 52 cartas. Con 4 jugadores, las parejas son los que se sientan frente a frente.',
  'menu.rulesCasino2':
    'Cada jugador recibe 4 cartas y se ponen 4 boca arriba en el centro. Al empezar, un sorteo elige quién reparte (contra bots, un volado de cara o cruz); el reparto rota cada ronda. Los Ases, el 10 de diamantes, el 2 de picas y las espadas salen menos en la mano inicial.',
  'menu.rulesCasino3':
    'Valores: del 2 al 10 su número, J vale 11, Q vale 12, K vale 13 y el As vale 1 o 14.',
  'menu.rulesCasino4':
    'En tu turno juega una carta de tu mano para llevarte cartas de la mesa: una carta suelta del mismo valor, o cartas sueltas que sumen el valor de tu carta. También puedes llevarte varios grupos de cartas sueltas (pares) si cada grupo suma el valor de tu carta, como K con Q y A.',
  'menu.rulesCasino5':
    'Si ya formaste una combinación y en tu turno no puedes formar ni capturar algo nuevo, debes llevarte tu propia combinación. Si no has formado nada, puedes dejar tu carta en la mesa aunque haya capturas posibles.',
  'menu.rulesCasino6':
    'Sumatoria: une tu carta con cartas sueltas de la mesa; su valor es la suma de todas. Pares: tu carta y las demás cartas sueltas suman el valor de una carta suelta de la mesa, y se agrupan con ella. En ambos casos debe quedarte en mano una carta de ese valor.',
  'menu.rulesCasino7':
    'Para subir una sumatoria, usa una carta de tu mano: su valor aumenta con esa carta. Cualquier jugador puede ampliarla con su carta y cartas sueltas de la mesa. Si tienes en mano otra carta del mismo valor que la sumatoria, puedes convertirla en pares y llevártela después con la última carta de ese valor. Si en la mesa hay una carta suelta de ese mismo valor, puedes unirla en el mismo turno para formar pares. A un par no se le cambia el valor: solo puedes sumarle una carta de su mismo valor, o tu carta junto con cartas sueltas que den justo ese valor (2 y 3 sobre un par de 5), si te queda otra de ese valor en mano. Cualquier jugador puede llevarse una sumatoria o un par ajeno, solo o junto con otras cartas que completen el valor de su carta. Mientras tengas una combinación tuya en la mesa, no puedes gastar tu última carta de cierre en otra jugada que no sea llevártela o reforzarla.',
  'menu.rulesCasino8':
    'Si te llevas todas las cartas de la mesa haces un virao (1 punto). Si el rival tiene viraos, en lugar de ganar uno le quitas uno suyo. Solo acumulas viraos cuando el rival no tiene ninguno. La última jugada de la ronda no cuenta como virao.',
  'menu.rulesCasino9':
    'Al terminar una ronda, solo el repartidor de la siguiente puede iniciarla con su botón; si el repartidor es un bot, la inicia sola tras una pausa.',
  'menu.rulesCasino10':
    'Puntos por ronda: 3 por la mayoría de cartas, 2 por el 10 de diamantes, 1 por el 2 de picas, 1 por la mayoría de picas y 1 por cada as.',
  'menu.rulesCasino11': 'Gana el primer equipo que llegue a 21 puntos.',
  'menu.rulesCasino12':
    'Cierre obligatorio: cuando un equipo empieza una ronda con 17 puntos o más, los ases, el Gran Casino, el Dueño y los viraos dejan de sumarle. Solo puede ganar con la mayoría de cartas (3 puntos) y la mayoría de picas (1 punto), y únicamente la que le falte para llegar a 21 exactos.',
  'menu.rulesCasino13':
    'Si con 17 puntos consigue solo una de las dos, suma lo logrado y debe conseguir la otra en las rondas siguientes: 17 + mayoría de cartas = 20, y le falta la mayoría de picas; 17 + mayoría de picas = 18, y le falta la mayoría de cartas. Con 19 o 20 puntos le falta la mayoría de picas.',
  'menu.rulesCasino14':
    'Si los dos equipos completan sus 21 en la misma ronda, gana el que tenga más puntos y, de empatar, el que más puntos hizo en esa ronda.',
  'menu.quickRulesTresYDos1':
    'Cada turno robas una carta (del Monte o del Pozo) y botas otra al Pozo: siempre te quedas con 5.',
  'menu.quickRulesTresYDos2': 'Cantas 3 y 2 cuando tu mano es una tercia y un par, como K-K-K-8-8.',
  'menu.quickRulesTresYDos3': 'Si robas del Pozo, no puedes botar esa misma carta en ese turno.',
  'menu.quickRulesTresYDos4': 'Gana la partida quien primero cante {wins} rondas.',
  'menu.rulesTresYDos1':
    'Se usa la baraja americana de 52 cartas. Pueden jugar de 2 a 4 personas, cada una por su cuenta.',
  'menu.rulesTresYDos2':
    'Cada ronda reparte 5 cartas a cada jugador y pone una boca arriba para empezar el Pozo. El resto forma el Monte, boca abajo. Empieza el jugador que está después del que reparte, y el reparto rota en cada ronda.',
  'menu.rulesTresYDos3':
    'En tu turno primero robas: la carta de arriba del Monte o la de arriba del Pozo. Con 6 cartas en la mano, botas una al Pozo. Mientras no hayas robado no puedes botar.',
  'menu.rulesTresYDos4':
    'Si tomaste la carta del Pozo, no puedes botar esa misma carta en ese turno. Si la robaste del Monte, puedes botar cualquiera de tus 6.',
  'menu.rulesTresYDos5':
    'Ganas la ronda cuando, al botar, te quedan 5 cartas que forman una tercia y un par (tres iguales y dos iguales): eso es cantar el 3 y 2. Cuatro iguales más una distinta no cuenta.',
  'menu.rulesTresYDos6':
    'Si el Monte se acaba, las cartas del Pozo (menos la de arriba) se barajan y forman un Monte nuevo.',
  'menu.rulesTresYDos7':
    'Cada 3 y 2 vale una ronda ganada. Gana la partida el primero que llegue a {wins} rondas. Entre rondas, solo el que reparte la siguiente puede iniciarla; si es un bot, la inicia sola tras una pausa.',
  'menu.quickRulesCagao1':
    'Se juega con 49 cartas: la baraja sin tres de los Ases. El A♠ no tiene pareja: es El Cagao.',
  'menu.quickRulesCagao2': 'Al empezar, todos bajan sus pares (dos cartas del mismo número).',
  'menu.quickRulesCagao3':
    'En tu turno le robas una carta, a ciegas, al jugador que elijas. Si hace par con una tuya, bajas las dos.',
  'menu.quickRulesCagao4':
    'Te salvas cuando te quedas sin cartas. Pierde el último que se queda con El Cagao.',
  'menu.rulesCagao1':
    'Se usa la baraja americana de 52 cartas sin los Ases de corazones, diamantes y tréboles: quedan 49 cartas. El único As que queda, el A♠, no tiene pareja y es El Cagao. Pueden jugar de 2 a 6 personas.',
  'menu.rulesCagao2':
    'Se reparte todo el mazo, una carta a la vez. Algunos jugadores se quedan con una carta más, y eso es normal.',
  'menu.rulesCagao3':
    'Antes de empezar, todos bajan los pares que tengan: dos cartas del mismo número, sin importar el palo. Tú los bajas tocando una carta que tenga pareja o arrastrándola al centro de la mesa (también está el botón para bajar todos de una vez); los bots lo hacen solos. Si tienes tres iguales, bajas dos y te quedas con la otra. Nadie roba hasta que todos terminen.',
  'menu.rulesCagao4':
    'Empieza el jugador que está después del que reparte. En tu turno miras las cartas boca abajo del jugador que elijas (cualquiera que todavía tenga cartas) y jalas una sin saber cuál es.',
  'menu.rulesCagao5':
    'Si la carta que robaste hace par con una de tu mano, bajas las dos al momento. Si no, se queda en tu mano. Cuando te roban a ti, tu mano se baraja sola para que nadie sepa dónde quedó cada carta.',
  'menu.rulesCagao6':
    'Quien se queda sin cartas se salva y sale del juego: ya no roba ni le roban.',
  'menu.rulesCagao7':
    'La partida termina cuando solo queda un jugador con cartas. Esa persona tiene El Cagao (el A♠) y pierde.',
  'menu.quickRulesRobaito1':
    'Juega una carta: te llevas las cartas de la mesa del mismo número, y tu carta queda arriba de tu paquete.',
  'menu.quickRulesRobaito2':
    'Si tu carta iguala la de arriba del paquete de un rival, ¡le robas el paquete entero!',
  'menu.quickRulesRobaito3': 'Si no igualas nada, tu carta se queda en la mesa.',
  'menu.quickRulesRobaito4': 'Gana quien termine con más cartas en su paquete.',
  'menu.rulesRobaito1':
    'Se usa la baraja americana de 52 cartas, sin comodines. Solo importa el número de la carta (A, 2 al 10, J, Q, K); el palo no cuenta. Pueden jugar de 2 a 4 personas, cada una por su cuenta.',
  'menu.rulesRobaito2':
    'Cada jugador recibe 4 cartas boca abajo (solo tú ves las tuyas) y se ponen 4 boca arriba en el centro de la mesa. El resto forma el mazo. Un sorteo elige quién reparte y empieza el jugador que le sigue.',
  'menu.rulesRobaito3':
    'En tu turno juegas una carta de tu mano. Si en la mesa hay una o más cartas de ese mismo número, te las llevas todas, y tu carta queda encima de tu paquete.',
  'menu.rulesRobaito4':
    'Cada jugador tiene su paquete boca arriba junto a él: solo se ve la última carta que entró (la de arriba) y cuántas cartas tiene en total. Si tu carta iguala la de arriba del paquete de un rival, le robas el paquete completo: lo juntas con el tuyo y tu carta queda arriba. Tu propio paquete no se roba.',
  'menu.rulesRobaito5':
    'Si tu carta iguala cartas de la mesa y también la cima de uno o más paquetes rivales, te llevas todo en la misma jugada. Es obligatorio: si tu carta puede capturar, captura.',
  'menu.rulesRobaito6': 'Si tu carta no iguala nada, la botas al centro de la mesa, boca arriba.',
  'menu.rulesRobaito7':
    'Cuando todos se quedan sin cartas y todavía hay mazo, se reparten 4 cartas nuevas a cada jugador (la mesa no recibe cartas nuevas).',
  'menu.rulesRobaito8':
    'Al terminar el mazo y jugarse las últimas cartas, las que queden sueltas en la mesa son del último jugador que se llevó cartas o robó un paquete.',
  'menu.rulesRobaito9':
    'Gana quien tenga más cartas en su paquete. Si dos o más tienen la misma cantidad, hay empate.',
} as const;

export const en: Record<keyof typeof es, string> = {
  'menu.achievements': 'Achievements',
  'menu.achievementsProgress': 'Achievements: {unlocked} of {total} unlocked',
  'menu.achievementsReadyMany': 'Achievements, you have {count} achievements ready to claim',
  'menu.achievementsReadyOne': 'Achievements, you have {count} achievement ready to claim',
  'menu.achievementsTitle': 'Achievements and daily streak',
  'menu.backToMenu': 'Back to the menu',
  'menu.botCaptionOneOnOne': 'One on one',
  'menu.botCaptionPlayers': '{count} players at the table, including you.',
  'menu.botCaptionTeams': '2 vs 2 team play',
  'menu.botsInGame': 'Number of bots in {game}',
  'menu.cancelSearch': 'Cancel search',
  'menu.chooseGame': 'Pick your game and take a seat',
  'menu.createRoom': 'Create room',
  'menu.creating': 'Creating...',
  'menu.dailyWheelTitle': 'Daily wheel: spin and win coins',
  'menu.editAvatar': 'Edit my avatar',
  'menu.errorBody':
    "The screen ran into a problem and couldn't be shown. Try again or go back to the menu.",
  'menu.errorTitle': 'Something went wrong',
  'menu.errorWindowClosed': 'That window ran into a problem and was closed.',
  'menu.essentials': 'The basics',
  'menu.exitFullscreen': 'Exit full screen',
  'menu.friendsPendingMany': 'Friends, you have {count} pending notifications',
  'menu.friendsPendingOne': 'Friends, you have {count} pending notification',
  'menu.friendsTitle': 'Friends: requests, invites and private rooms',
  'menu.fullscreen': 'Full screen',
  'menu.gamepadConnected': 'Controller connected',
  'menu.genericError': 'Something went wrong. Please try again.',
  'menu.join': 'Join',
  'menu.joinRoomButton': 'Join the room',
  'menu.joinRoomHint': 'Enter the code you were given.',
  'menu.joinRoomTitle': 'Join a room',
  'menu.joining': 'Joining...',
  'menu.learnToPlay': 'Learn to play',
  'menu.learnToPlayGame': 'Learn to play {game}',
  'menu.levelProgress': 'Level {level}, {xp} of {needed} XP to the next level',
  'menu.levelShort': 'Lv.',
  'menu.levelTitle': 'My level and experience',
  'menu.matchmakingCount': '{found} of {max} players at the table',
  'menu.matchmakingDealing': 'Dealing the cards',
  'menu.matchmakingPlayers': 'Looking for players',
  'menu.matchmakingShuffling': 'Shuffling the deck',
  'menu.matchmakingTable': 'Looking for a table',
  'menu.maxLevel': 'Max level',
  'menu.missions': 'Missions',
  'menu.missionsReadyMany': 'Missions, you have {count} missions ready to claim',
  'menu.missionsReadyOne': 'Missions, you have {count} mission ready to claim',
  'menu.missionsTitle': 'Daily and weekly missions',
  'menu.nameRequired': 'Enter your name to continue.',
  'menu.playAgainstBotMany': 'Play {game} against {count} bots',
  'menu.playAgainstBotOne': 'Play {game} against {count} bot',
  'menu.playOnline': 'Play online',
  'menu.quickPlay': 'Quick play',
  'menu.quickPlayTitleMany': 'Quick play: {game} against {count} bots',
  'menu.quickPlayTitleOne': 'Quick play: {game} against {count} bot',
  'menu.rankingAria': 'Season ranking',
  'menu.rankingTitle': 'Ranking: the best players of the season',
  'menu.roomCode': 'Room code',
  'menu.roomCodeRequired': 'Enter the room code.',
  'menu.rotateBody':
    'Cartas Dominicanas is played in landscape: that is how the table, your opponents and your cards fit. Turn your phone sideways to continue.',
  'menu.rotateBodyCagao':
    'El Cagao is played in landscape: that is how the table, your opponents and your cards fit. Turn your phone sideways to keep playing.',
  'menu.rotateDevice': 'Rotate your device',
  'menu.rules': 'Rules',
  'menu.rulesOf': '{game} rules',
  'menu.searching': 'Searching...',
  'menu.spinDailyWheel': 'Spin the daily wheel',
  'menu.splashCoins': 'Getting your coins ready…',
  'menu.splashDealing': 'Setting up the table…',
  'menu.splashLoadingAria': 'Loading Cartas Dominicanas',
  'menu.splashPlay': "Let's play!",
  'menu.splashShuffling': 'Shuffling the cards…',
  'menu.storeAria': 'Store, you have {coins} coins',
  'menu.storeTitle': 'Store: card backs, tables and backgrounds',
  'menu.streakSuffixMany': ', {days}-day streak',
  'menu.streakSuffixOne': ', {days}-day streak',
  'menu.switchPlayer': 'Switch player',
  'menu.tournamentEndsIn': '{game} tournament · ends in {countdown}{points}',
  'menu.tournamentFinished': '{game} tournament finished{rank} · see results',
  'menu.tournamentStartsIn': '{game} tournament · starts in {countdown}',
  'menu.tournamentYourPoints': ' · your points: {points}',
  'menu.tournamentYourRank': ' · you placed #{rank}',
  'menu.understood': 'Got it',
  'menu.wheel': 'Wheel',
  'menu.yourName': 'Your name',
  // Reglas de los 4 modos (texto de games/index.ts, compartido con el servidor):
  // se mapean por modo e índice al pintarlas en el Lobby.
  'menu.quickRulesCasino1':
    'Capture: play a card from your hand and take table cards of the same value, or whose total equals that value.',
  'menu.quickRulesCasino2':
    'Sum: combine your card with cards on the table to form a sum, and take it later with another card of that value.',
  'menu.quickRulesCasino3': 'The first team to reach 21 points wins.',
  'menu.quickRulesCasino4':
    'Closing Zone: with 17 points or more, you only score with the majorities you still need to reach exactly 21.',
  'menu.rulesCasino1':
    'A standard 52-card deck is used. With 4 players, partners sit across from each other.',
  'menu.rulesCasino2':
    'Each player gets 4 cards and 4 are placed face up in the center. At the start, a draw chooses who deals (against bots, a coin flip); the deal rotates each round. Aces, the 10 of diamonds, the 2 of spades and spades come up less often in the opening hand.',
  'menu.rulesCasino3':
    'Values: 2 through 10 are worth their number, J is worth 11, Q 12, K 13, and the Ace 1 or 14.',
  'menu.rulesCasino4':
    "On your turn, play a card from your hand to take cards from the table: a single loose card of the same value, or loose cards that add up to your card's value. You can also take several groups of loose cards (pairs) if each group adds up to your card's value, like a K with Q and A.",
  'menu.rulesCasino5':
    'If you have already formed a build and on your turn you cannot form or capture anything new, you must take your own build. If you have not formed anything, you may leave your card on the table even if captures are available.',
  'menu.rulesCasino6':
    'Sum: combine your card with loose cards on the table; its value is the sum of them all. Pairs: your card and the other loose cards add up to the value of a loose card on the table, and are grouped with it. In both cases, you must keep a card of that value in your hand.',
  'menu.rulesCasino7':
    "To raise a sum, use a card from your hand: its value increases by that card. Any player can extend it with their card and loose cards from the table. If you hold another card of the same value as the sum, you can turn it into pairs and take it later with the last card of that value. If there is a loose card of that same value on the table, you can join it in the same turn to form pairs. A pair's value cannot be changed: you can only add a card of the same value to it, or your card together with loose cards that add up to exactly that value (2 and 3 on a pair of 5), if you still hold another card of that value. Any player can take someone else's sum or pair, on its own or together with other cards that complete their card's value. While you have a build of your own on the table, you cannot spend your last closing card on any play other than taking it or reinforcing it.",
  'menu.rulesCasino8':
    'If you take every card on the table, you make a sweep (virao, 1 point). If your opponent has sweeps, instead of gaining one you take one of theirs away. You only accumulate sweeps when your opponent has none. The last play of the round does not count as a sweep.',
  'menu.rulesCasino9':
    'When a round ends, only the next dealer can start it with their button; if the dealer is a bot, it starts on its own after a pause.',
  'menu.rulesCasino10':
    'Points per round: 3 for the most cards, 2 for the 10 of diamonds, 1 for the 2 of spades, 1 for the most spades, and 1 for each Ace.',
  'menu.rulesCasino11': 'The first team to reach 21 points wins.',
  'menu.rulesCasino12':
    'Mandatory closing: when a team starts a round with 17 points or more, Aces, the Big Casino, the Little Casino and sweeps no longer score for it. It can only win with the most cards (3 points) and the most spades (1 point), and only the one it still needs to reach exactly 21.',
  'menu.rulesCasino13':
    'If with 17 points it gets only one of the two, it scores what it earned and must get the other in later rounds: 17 + most cards = 20, and it still needs the most spades; 17 + most spades = 18, and it still needs the most cards. With 19 or 20 points, it needs the most spades.',
  'menu.rulesCasino14':
    'If both teams complete their 21 in the same round, the one with more points wins and, if tied, the one that scored more points in that round.',
  'menu.quickRulesTresYDos1':
    'Each turn you draw a card (from the stock pile or the discard pile) and discard another to the discard pile: you always keep 5.',
  'menu.quickRulesTresYDos2':
    'You call the 3 and 2 when your hand is three of a kind and a pair, like K-K-K-8-8.',
  'menu.quickRulesTresYDos3':
    'If you draw from the discard pile, you cannot discard that same card on that turn.',
  'menu.quickRulesTresYDos4': 'The first player to call {wins} rounds wins the match.',
  'menu.rulesTresYDos1':
    'A standard 52-card deck is used. 2 to 4 people can play, each on their own.',
  'menu.rulesTresYDos2':
    'Each round deals 5 cards to each player and places one face up to start the discard pile. The rest forms the stock pile, face down. The player after the dealer goes first, and the deal rotates each round.',
  'menu.rulesTresYDos3':
    'On your turn you draw first: the top card of the stock pile or the top card of the discard pile. With 6 cards in hand, you discard one to the discard pile. You cannot discard before drawing.',
  'menu.rulesTresYDos4':
    'If you took the discard pile card, you cannot discard that same card on that turn. If you drew it from the stock pile, you can discard any of your 6.',
  'menu.rulesTresYDos5':
    'You win the round when, after discarding, your remaining 5 cards form three of a kind and a pair (three alike and two alike): that is calling the 3 and 2. Four alike plus a different card does not count.',
  'menu.rulesTresYDos6':
    'If the stock pile runs out, the discard pile cards (except the top one) are shuffled and form a new stock pile.',
  'menu.rulesTresYDos7':
    'Each 3 and 2 is worth one round won. The first player to reach {wins} rounds wins the match. Between rounds, only the next dealer can start it; if it is a bot, it starts on its own after a pause.',
  'menu.quickRulesCagao1':
    'Played with 49 cards: the deck without three of the Aces. The A♠ has no pair: it is El Cagao.',
  'menu.quickRulesCagao2':
    'At the start, everyone lays down their pairs (two cards of the same rank).',
  'menu.quickRulesCagao3':
    'On your turn, you blindly steal a card from the player you choose. If it pairs with one of yours, you lay both down.',
  'menu.quickRulesCagao4':
    'You are safe when you run out of cards. The last player left holding El Cagao loses.',
  'menu.rulesCagao1':
    'A standard 52-card deck is used without the Aces of hearts, diamonds and clubs: 49 cards remain. The only Ace left, the A♠, has no pair and is El Cagao. 2 to 6 people can play.',
  'menu.rulesCagao2':
    'The whole deck is dealt out, one card at a time. Some players end up with one extra card, and that is normal.',
  'menu.rulesCagao3':
    'Before starting, everyone lays down any pairs they have: two cards of the same rank, regardless of suit. You lay yours down by tapping a card that has a pair or dragging it to the center of the table (there is also a button to lay them all down at once); bots do it on their own. If you have three alike, you lay down two and keep the other. Nobody steals until everyone is done.',
  'menu.rulesCagao4':
    'The player after the dealer goes first. On your turn, you look at the face-down cards of the player you choose (anyone who still has cards) and pull one without knowing which it is.',
  'menu.rulesCagao5':
    'If the card you stole pairs with one in your hand, you lay both down right away. If not, it stays in your hand. When someone steals from you, your hand is shuffled automatically so nobody knows where each card ended up.',
  'menu.rulesCagao6':
    'Whoever runs out of cards is safe and leaves the game: they no longer steal or get stolen from.',
  'menu.rulesCagao7':
    'The match ends when only one player still has cards. That person holds El Cagao (the A♠) and loses.',
  'menu.quickRulesRobaito1':
    'Play a card: you take the table cards of the same rank, and your card goes on top of your pile.',
  'menu.quickRulesRobaito2':
    "If your card matches the top card of a rival's pile, you steal their whole pile!",
  'menu.quickRulesRobaito3': 'If you match nothing, your card stays on the table.',
  'menu.quickRulesRobaito4': 'Whoever ends with the most cards in their pile wins.',
  'menu.rulesRobaito1':
    "A standard 52-card deck is used, with no jokers. Only the card's rank matters (A, 2 to 10, J, Q, K); suit does not count. 2 to 4 people can play, each on their own.",
  'menu.rulesRobaito2':
    'Each player gets 4 face-down cards (only you see yours) and 4 are placed face up in the center of the table. The rest forms the draw pile. A draw chooses who deals, and the player after them goes first.',
  'menu.rulesRobaito3':
    'On your turn, you play a card from your hand. If there are one or more cards of that same rank on the table, you take them all, and your card goes on top of your pile.',
  'menu.rulesRobaito4':
    "Each player has their pile face up next to them: only the last card added (the top one) and how many cards it holds in total are visible. If your card matches the top card of a rival's pile, you steal the whole pile: you merge it with yours and your card goes on top. Your own pile cannot be stolen.",
  'menu.rulesRobaito5':
    'If your card matches table cards and also the top of one or more rival piles, you take everything in the same play. It is mandatory: if your card can capture, it captures.',
  'menu.rulesRobaito6':
    'If your card matches nothing, you discard it to the center of the table, face up.',
  'menu.rulesRobaito7':
    'When everyone runs out of cards and the draw pile still has cards, 4 new cards are dealt to each player (the table gets no new cards).',
  'menu.rulesRobaito8':
    'When the draw pile is finished and the last cards have been played, any cards left loose on the table go to the last player who took cards or stole a pile.',
  'menu.rulesRobaito9':
    'Whoever has the most cards in their pile wins. If two or more have the same number, it is a tie.',
};
