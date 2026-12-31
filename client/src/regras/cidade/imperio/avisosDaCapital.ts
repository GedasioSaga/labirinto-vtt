/** O QUE NÃO COUBE NA CAPITAL (P57): o monumento sem lugar não some calado. O recado do fim da obra diz quantos entraram, os tipos que faltaram e o que fazer. Pura. */
import type { EscolhasDoImperio, TipoDoMonumento } from '../../../types/mapa/imperio'
import { monumentosEmTexto } from '../emTexto'
import { MAIOR_TAMANHO, escolhasCompletas } from './estilos'
import { MONUMENTOS, filaDosMonumentos } from './monumentos'

const juntar = new Intl.ListFormat('pt-BR', { type: 'conjunction' })

/** `casas` = as da cheia; `null` = a comum. `postos` = os tipos que acharam lugar. */
export function avisosDaCapital(imperio: EscolhasDoImperio, casas: number | null, postos: readonly TipoDoMonumento[]): readonly string[] {
  const E = escolhasCompletas(imperio, casas)
  const ha = postos.length
  if (ha >= E.monumentos) return []
  const fila = filaDosMonumentos(E)
  if (ha === fila.length) return [`Com estes tipos a cidade tem ${ha === 1 ? 'só o palácio' : monumentosEmTexto(ha)}. Ligue templo, jardim ou mercado para ter mais: estes se repetem.`]
  const fora = [...new Set(fila)].filter((tipo) => !postos.includes(tipo)).map((tipo) => MONUMENTOS[tipo].nome.toLowerCase())
  const oQueFazer = casas === null && E.tamanho < MAIOR_TAMANHO ? 'Aumente a cidade para caber mais.' : 'Desligue algum tipo ou peça menos.'
  return [`Só ${ha === 1 ? 'coube o palácio' : `couberam ${monumentosEmTexto(ha)}`}${fora.length === 0 ? '' : `, sem ${juntar.format(fora)}`}. ${oQueFazer}`]
}
