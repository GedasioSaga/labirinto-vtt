import type { EfeitosDasFichas } from '../../../lib/condicoes/efeitosNaFicha'
import type { MapData, Token } from '../../../types/map'

/**
 * OS EFEITOS DAS CONDIÇÕES no editor (22/12/2026, item 31): a condição que muda a visão, a luz e o tamanho da ficha, com as
 * pastilhas lidas das stores da aventura. NEUTRO até a frente F (item 31) encher: nenhuma ficha tem efeito.
 */
export function efeitosNoEditor(_map: MapData): EfeitosDasFichas | undefined {
  return undefined
}

/** O tamanho com que a ficha está desenhada agora (o clique e a régua usam o mesmo do desenho). */
export function tamanhoNoEditor(token: Token): number {
  return token.size
}
