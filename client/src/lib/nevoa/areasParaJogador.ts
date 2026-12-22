/**
 * AS ÁREAS PRESAS QUE A JOGADORA VÊ (22/12/2026, item 32; `Token.areas`): só as casas à vista AGORA e a cor, com id opaco.
 * Nunca o nome, a dona, a forma nem a pergunta ao mestre. Pura. VAZIA até a frente G encher.
 */
import type { MapData, RegionPoint } from '../../types/map'
import type { AreaVista } from '../../types/mapa/areaPresa'

export interface ContextoDasAreas {
  /** A área e o giro, de quem manda. Já sem o que mora na zona oculta. */
  mapaInteiro: MapData
  /** O pacote desta jogadora: de onde saem a posição, quem está nele e as paredes da conta. */
  recorte: MapData
  /** Vulto e ficha disfarçada: a área diria quem é. */
  semDono: ReadonlySet<string>
  piso: number
  /** À vista agora. A sala secreta fechada e a zona oculta contam como chão comum: um buraco na nuvem desenharia o segredo. */
  aVista: (ponto: RegionPoint) => boolean
}

/** `undefined` = nenhuma (o campo nem sai). */
export function areasParaJogador(_ctx: ContextoDasAreas): AreaVista[] | undefined {
  return undefined
}
