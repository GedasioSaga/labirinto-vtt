import type { MapData, Token } from '../../types/map'
import type { VidaDaFicha } from '../../types/mapa/vida'

/**
 * "PASSAR PARA O DIA DELE" (R2.1 da rotina de NPC): a mudança da ficha, pura. A store do mapa (`stores/mapa/fatiaDaVida.ts`)
 * a aplica com desfazer. A ficha antiga e a ronda antiga ficam como estão (o caminho, o posto da rotina, a patrulha):
 * enquanto ela tem `vida`, a rotina e a patrulha a pulam (`naCena.ts`, `paradasComAsFichasComVida`); tirada a vida, voltam
 * a valer sem nada a refazer. Nada muda no que o jogador vê: o `Token.vida` não sai no recorte.
 */

/** O mapa com a ficha `tokenId` trocada por `mudar`; nada a mudar (ficha que não existe, mesma ficha): o MESMO mapa. */
function comFicha(map: MapData, tokenId: string, mudar: (token: Token) => Token): MapData {
  let mudou = false
  const tokens = map.tokens.map((token) => {
    if (token.id !== tokenId) return token
    const nova = mudar(token)
    if (nova !== token) mudou = true
    return nova
  })
  return mudou ? { ...map, tokens } : map
}

/** A ficha passa para o dia dela com `vida` (sem vida ainda: a vida mínima, que passeia na sala dela, como no R0). */
export function comVidaNaFicha(map: MapData, tokenId: string, vida: VidaDaFicha = {}): MapData {
  return comFicha(map, tokenId, (token) => (token.vida === vida ? token : { ...token, vida }))
}

/** A ficha sai do dia dela: volta a ser a de antes, com a rotina e a ronda que já tinha, e sem o balão que o guarda dizia. */
export function semVidaNaFicha(map: MapData, tokenId: string): MapData {
  return comFicha(map, tokenId, (token) => {
    if (token.vida === undefined) return token
    const { vida: _vida, fala: _fala, falaPor: _causa, ...semVida } = token
    return semVida
  })
}
