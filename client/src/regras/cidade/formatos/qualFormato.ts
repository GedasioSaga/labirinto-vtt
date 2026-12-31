/** QUE FORMATO A CIDADE TEM: qual planta a faz, se ela tem castelo e se há água por dentro. Sozinho num arquivo porque quase tudo pergunta. Puro. */
import type { EscolhasDaCidade } from '../../../types/mapa/cidade'
import type { TipoDaCidade } from '../../../types/mapa/cidadeDoMar'
import type { EscolhasDoFormato, FormatoDaCidade } from '../../../types/mapa/formatoDaCidade'
import { comprimento, curto } from '../contas'
import { MONUMENTOS } from '../imperio/monumentos'

export const MAIS_BAIRROS = 9
/** O raio do chão do castelo no tamanho de catálogo, em casas. */
export const RAIO_DO_CASTELO = MONUMENTOS.castelo.w / 2
/** A roda em volta do palácio: a primeira rua passa por fora das quinas dele. */
export const RAIO_DO_PALACIO = curto(comprimento(MONUMENTOS.palacio.w, MONUMENTOS.palacio.d) / 2 + 4)

/** Nestes o castelo faz parte do formato; nos outros é escolha. */
const COM_CASTELO: readonly FormatoDaCidade[] = ['circulos', 'degraus', 'fortaleza']
export const temCastelo = ({ castelo, qual }: Pick<EscolhasDoFormato, 'castelo' | 'qual'>): boolean => castelo ?? COM_CASTELO.includes(qual)
/** Nestes dois a muralha é o próprio formato. */
const SEMPRE_MURADOS: readonly FormatoDaCidade[] = ['degraus', 'fortaleza']
export const sempreMurado = (qual: FormatoDaCidade): boolean => SEMPRE_MURADOS.includes(qual)

/** O formato que a planta desta cidade segue; `undefined` = a cidade de sempre, feita como antes. */
export const formatoDe = ({ tipo, formato }: Pick<EscolhasDaCidade, 'tipo' | 'formato'>): EscolhasDoFormato | undefined => (tipo === undefined || tipo === 'imperio' ? formato : undefined)
/** A capital que nasce num formato: não tem a avenida, o canal nem o aqueduto da de sempre. */
export const ehCapital = (tipo: TipoDaCidade | undefined): boolean => tipo === 'imperio'

const SEMPRE_COM_AGUA: readonly FormatoDaCidade[] = ['rio', 'volta', 'fortaleza', 'peninsula', 'separados']
/** Há rio, lago, canal, abismo ou mar nesta planta? */
export function aguaNoFormato({ qual, rios, anel, lago, abismo }: EscolhasDoFormato): boolean {
  const quantosRios = rios ?? (qual === 'circulos' ? 1 : 0)
  if (SEMPRE_COM_AGUA.includes(qual) || (anel ?? qual === 'circulos')) return true
  if (qual === 'degraus') return abismo
  return lago || quantosRios > 0
}
