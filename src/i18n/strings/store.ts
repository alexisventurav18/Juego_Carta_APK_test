/**
 * Cadenas de store: claves con prefijo "store." en español e inglés, en paridad.
 * Cubre la Tienda, el diálogo de compra, la rueda diaria, el botón de
 * duplicar con anuncio y los nombres de los catálogos (dorsos, mesas,
 * fondos y temas musicales), que los catálogos guardan como labelKey/nameKey
 * y se traducen al pintar.
 */
export const es = {
  // Tienda
  "store.ariaLabel": "Tienda de cosméticos",
  "store.closeStore": "Cerrar la tienda",
  "store.intro":
    "Gana monedas jugando: Casino 100, Tres y Dos 80, Robaíto 70 y Cagao 60. +50 cada día y bonus por racha. Solo cambia cómo se ve el juego, nunca te da ventaja.",
  "store.freeCoins": "Monedas gratis",
  "store.todayCount": "{used}/{max} hoy",
  "store.freeCoinsHint":
    "Mira un anuncio y llévate +{amount} monedas. Máx. {max} al día.",
  "store.freeCoinsAdFailed":
    "No se pudo ver el anuncio completo: no se otorgaron monedas.",
  "store.freeCoinsGranted": "¡+{granted} monedas!",
  "store.freeCoinsLimitReachedNote": "Ya llegaste al límite de hoy.",
  "store.freeCoinsLimitAria": "Monedas gratis: límite de hoy alcanzado",
  "store.freeCoinsWatchAria":
    "Monedas gratis: ver un anuncio y ganar {amount} monedas, llevas {used} de {max} hoy",
  "store.loadingAd": "Cargando anuncio…",
  "store.todayLimitReached": "Límite de hoy alcanzado",
  "store.watchAdForCoins": "Ver anuncio · +{amount} monedas",
  "store.categoriesAria": "Categorías de la tienda",
  "store.tabCardBacks": "Dorsos de cartas",
  "store.tabTables": "Mesas",
  "store.tabHomeBackground": "Fondo de inicio",
  "store.hintCardBacks": "El diseño del reverso y de la cara de tus cartas.",
  "store.hintTables": "El tapete donde se juega la partida.",
  "store.hintHomeBackground": "El fondo de la pantalla principal.",
  "store.designsCount": "{count} diseños",
  "store.equippedMessage": "¡Equipado! Se ve en toda la app.",
  "store.missingCoinsMessage":
    "Te faltan {missing} monedas. Gana partidas para conseguirlas.",
  "store.itemUnavailable": "Ese artículo no está disponible.",
  "store.boughtAndEquipped": "¡Compraste y equipaste {label}!",
  "store.itemEquippedAria": "{label}: equipado",
  "store.itemEquipAria": "{label}: equipar",
  "store.itemBuyAria": "{label}: comprar por {price} monedas",
  "store.equipped": "Equipado",
  "store.locked": "Bloqueado",
  "store.free": "Gratis",
  "store.equip": "Equipar",
  "store.buyForPrice": "Comprar · {price}",
  "store.missingShort": "Te faltan {missing}",
  "store.alreadyYours":
    "Lo que ya tenías equipado sigue siendo tuyo, sin pagar nada.",

  // Diálogo de confirmación de compra
  "store.confirmPurchase": "Confirmar compra",
  "store.cancelPurchase": "Cancelar la compra",
  "store.buyQuestion": "¿Comprar «{label}» por {price} monedas?",
  "store.buyQuestionFree": "¿Comprar «{label}» por gratis?",
  "store.youHaveCoins": "Tienes {coins} monedas",
  "store.wouldHaveLeft": " · te quedarían {left}",
  "store.missingCoinsForItem": "Te faltan {short} monedas para «{label}».",
  "store.buyAndEquip": "Comprar y equipar",

  // Rueda diaria
  "store.dailyWheel": "Rueda diaria",
  "store.dailyWheelHint": "Gira y llévate monedas. Vuelve mañana por otra.",
  "store.wheelWon": "¡Te ganaste +{granted} monedas!",
  "store.streakOneDay": "Racha de {days} día: +{bonus} extra por tu racha",
  "store.streakManyDays": "Racha de {days} días: +{bonus} extra por tu racha",
  "store.achievementUnlocked":
    "¡Logro desbloqueado: {titles}! Reclámalo en Logros.",
  "store.doubledExtra": "¡Duplicado! +{doubled} monedas extra",
  "store.doubleAdFailed":
    "No se pudo ver el anuncio completo: no se duplicó nada. Puedes intentarlo de nuevo.",
  "store.double": "Duplicar",
  "store.letsPlay": "A jugar",
  "store.spinning": "Girando...",
  "store.spinWheel": "Girar la rueda",

  // Botón de duplicar con anuncio recompensado
  "store.doubleLimitAria":
    "{label}: límite de duplicados de hoy alcanzado ({max}/{max})",
  "store.doubleWatchAria":
    "{label}: ver un anuncio y duplicar {amount} monedas, llevas {used} de {max} hoy",

  // Dorsos de cartas
  "store.cardBackCacao": "Cacao",
  "store.cardBackAzul": "Azul",
  "store.cardBackRojo": "Rojo",
  "store.cardBackMaderaTurquesa": "Madera turquesa",
  "store.cardBackDominicanoAzul": "Dominicano azul",
  "store.cardBackDominicanoBandera": "Bandera dominicana",
  "store.cardBackLarimar": "Larimar",
  "store.cardBackAmbar": "Ámbar",
  "store.cardBackPalmaReal": "Palma real",
  "store.cardBackLarimarMar": "Larimar y mar",
  "store.cardBackCarnaval": "Carnaval",
  "store.cardBackCafetal": "Cafetal",
  "store.cardBackAmanecerCaribe": "Amanecer caribe",
  "store.cardBackArenaPlaya": "Arena de playa",
  "store.cardBackSelva": "Selva",
  "store.cardBackAtardecer": "Atardecer",
  "store.cardBackConchoClasico": "Concho clásico",
  "store.cardBackVelocidadNocturna": "Velocidad nocturna",
  "store.cardBackAventura4x4": "4x4 Aventura",
  "store.cardBackNavidadDominicana": "Navidad dominicana",

  // Mesas
  "store.tableMadera": "Madera",
  "store.tableVerde": "Fieltro verde",
  "store.tableAzul": "Fieltro azul",
  "store.tableRojo": "Fieltro rojo",
  "store.tableBandera": "Bandera",
  "store.tableTropical": "Tropical",
  "store.tableMarCaribe": "Mar Caribe",
  "store.tableCana": "Caña",
  "store.tableArenaPlaya": "Arena de playa",
  "store.tableSelva": "Selva",
  "store.tableAtardecer": "Atardecer",

  // Fondos de inicio
  "store.menuMadera": "Madera",
  "store.menuVerde": "Verde",
  "store.menuAzul": "Azul",
  "store.menuPlayaIlustrada": "Playa ilustrada",
  "store.menuAtardecerTropical": "Atardecer tropical",
  "store.menuFiestaTropical": "Fiesta tropical",
  "store.menuPalmeras": "Palmeras",
  "store.menuAmanecerCaribe": "Amanecer caribe",
  "store.menuCarnaval": "Carnaval",
  "store.menuCafetal": "Cafetal",

  // Temas musicales
  "store.musicLobby": "Bachata del menú",
  "store.musicCasino": "Bolero de Casino",
  "store.musicTresydos": "Brisa de Tres y Dos",
  "store.musicCagao": "Pícara de El Cagao",
  "store.musicRobaito": "Tropical de El Robaíto",
} as const;

export const en: Record<keyof typeof es, string> = {
  // Tienda
  "store.ariaLabel": "Cosmetics store",
  "store.closeStore": "Close the store",
  "store.intro":
    "Earn coins by playing: Casino 100, Tres y Dos 80, Robaíto 70 and Cagao 60. +50 every day plus a streak bonus. It only changes how the game looks, never gives you an advantage.",
  "store.freeCoins": "Free coins",
  "store.todayCount": "{used}/{max} today",
  "store.freeCoinsHint":
    "Watch an ad and get +{amount} coins. Max {max} per day.",
  "store.freeCoinsAdFailed": "The ad didn't finish: no coins were granted.",
  "store.freeCoinsGranted": "+{granted} coins!",
  "store.freeCoinsLimitReachedNote": "You've reached today's limit.",
  "store.freeCoinsLimitAria": "Free coins: today's limit reached",
  "store.freeCoinsWatchAria":
    "Free coins: watch an ad and earn {amount} coins, {used} of {max} used today",
  "store.loadingAd": "Loading ad…",
  "store.todayLimitReached": "Today's limit reached",
  "store.watchAdForCoins": "Watch ad · +{amount} coins",
  "store.categoriesAria": "Store categories",
  "store.tabCardBacks": "Card backs",
  "store.tabTables": "Tables",
  "store.tabHomeBackground": "Home background",
  "store.hintCardBacks": "The design on the back and face of your cards.",
  "store.hintTables": "The felt you play the match on.",
  "store.hintHomeBackground": "The background of the home screen.",
  "store.designsCount": "{count} designs",
  "store.equippedMessage": "Equipped! It shows across the whole app.",
  "store.missingCoinsMessage":
    "You're {missing} coins short. Win matches to earn them.",
  "store.itemUnavailable": "That item isn't available.",
  "store.boughtAndEquipped": "You bought and equipped {label}!",
  "store.itemEquippedAria": "{label}: equipped",
  "store.itemEquipAria": "{label}: equip",
  "store.itemBuyAria": "{label}: buy for {price} coins",
  "store.equipped": "Equipped",
  "store.locked": "Locked",
  "store.free": "Free",
  "store.equip": "Equip",
  "store.buyForPrice": "Buy · {price}",
  "store.missingShort": "Need {missing} more",
  "store.alreadyYours":
    "Whatever you already had equipped is still yours, at no cost.",

  // Diálogo de confirmación de compra
  "store.confirmPurchase": "Confirm purchase",
  "store.cancelPurchase": "Cancel the purchase",
  "store.buyQuestion": "Buy “{label}” for {price} coins?",
  "store.buyQuestionFree": "Buy “{label}” for free?",
  "store.youHaveCoins": "You have {coins} coins",
  "store.wouldHaveLeft": " · you would have {left} left",
  "store.missingCoinsForItem": "You're {short} coins short for “{label}”.",
  "store.buyAndEquip": "Buy and equip",

  // Rueda diaria
  "store.dailyWheel": "Daily wheel",
  "store.dailyWheelHint":
    "Spin and take home some coins. Come back tomorrow for another spin.",
  "store.wheelWon": "You won +{granted} coins!",
  "store.streakOneDay": "{days}-day streak: +{bonus} extra for your streak",
  "store.streakManyDays": "{days}-day streak: +{bonus} extra for your streak",
  "store.achievementUnlocked":
    "Achievement unlocked: {titles}! Claim it in Achievements.",
  "store.doubledExtra": "Doubled! +{doubled} extra coins",
  "store.doubleAdFailed":
    "The ad didn't finish: nothing was doubled. You can try again.",
  "store.double": "Double",
  "store.letsPlay": "Let's play",
  "store.spinning": "Spinning...",
  "store.spinWheel": "Spin the wheel",

  // Botón de duplicar con anuncio recompensado
  "store.doubleLimitAria":
    "{label}: today's doubling limit reached ({max}/{max})",
  "store.doubleWatchAria":
    "{label}: watch an ad and double {amount} coins, {used} of {max} used today",

  // Dorsos de cartas
  "store.cardBackCacao": "Cacao Classic",
  "store.cardBackAzul": "Blue",
  "store.cardBackRojo": "Red",
  "store.cardBackMaderaTurquesa": "Turquoise Wood",
  "store.cardBackDominicanoAzul": "Dominican Blue",
  "store.cardBackDominicanoBandera": "Dominican Flag",
  "store.cardBackLarimar": "Larimar Stone",
  "store.cardBackAmbar": "Amber",
  "store.cardBackPalmaReal": "Royal Palm",
  "store.cardBackLarimarMar": "Larimar & Sea",
  "store.cardBackCarnaval": "Carnival",
  "store.cardBackCafetal": "Coffee Farm",
  "store.cardBackAmanecerCaribe": "Caribbean Sunrise",
  "store.cardBackArenaPlaya": "Beach Sand",
  "store.cardBackSelva": "Jungle",
  "store.cardBackAtardecer": "Sunset",
  "store.cardBackConchoClasico": "Classic Concho",
  "store.cardBackVelocidadNocturna": "Night Speed",
  "store.cardBackAventura4x4": "4x4 Adventure",
  "store.cardBackNavidadDominicana": "Dominican Christmas",

  // Mesas
  "store.tableMadera": "Wood",
  "store.tableVerde": "Green Felt",
  "store.tableAzul": "Blue Felt",
  "store.tableRojo": "Red Felt",
  "store.tableBandera": "Flag",
  "store.tableTropical": "Tropical Table",
  "store.tableMarCaribe": "Caribbean Sea",
  "store.tableCana": "Sugarcane",
  "store.tableArenaPlaya": "Beach Sand",
  "store.tableSelva": "Jungle",
  "store.tableAtardecer": "Sunset",

  // Fondos de inicio
  "store.menuMadera": "Wood",
  "store.menuVerde": "Green",
  "store.menuAzul": "Blue",
  "store.menuPlayaIlustrada": "Illustrated Beach",
  "store.menuAtardecerTropical": "Tropical Sunset",
  "store.menuFiestaTropical": "Tropical Party",
  "store.menuPalmeras": "Palm Trees",
  "store.menuAmanecerCaribe": "Caribbean Sunrise",
  "store.menuCarnaval": "Carnival",
  "store.menuCafetal": "Coffee Farm",

  // Temas musicales
  "store.musicLobby": "Menu Bachata",
  "store.musicCasino": "Casino Bolero",
  "store.musicTresydos": "Tres y Dos Breeze",
  "store.musicCagao": "Cheeky El Cagao",
  "store.musicRobaito": "El Robaíto Tropical",
};
