const PREFIXO = 'casas-'

/** A zona dos moradores das casas de um mapa no censo (pelo id do mapa, que não muda quando ele vira cena de uma aventura). Nasce na cidade só quando o mestre fala com um deles. */
export const zonaDasCasas = (mapaId: string): string => `${PREFIXO}${mapaId}`

/** A zona é só a lista de quem mora nas casas de um mapa, e não um pedaço da cidade. */
export const eZonaDasCasas = (zonaId: string): boolean => zonaId.startsWith(PREFIXO)
