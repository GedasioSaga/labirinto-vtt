/**
 * O QUE A CONDIÇÃO PROÍBE, NA TELA DA JOGADORA (B36, 29/12/2026). A tela apaga sozinha o botão que o host recusaria, lendo
 * a condição pelo nome. Quando a regra mora numa técnica, ou é outra que não a do nome, o recorte diz o que vale:
 * - na ficha dela, e na condição posta por uma técnica que ela já lê: a lista do que a tela dela usa;
 * - em todo o resto: `'incertos'`, sempre igual. A tela não apaga botão nenhum, e quem responde é o host.
 * Quem põe é `seloNaCarta` (lib/batalha/daVista/cartas.ts); quem confere o que chegou, `lerSeloVisto`
 * (net/batalha/estadoDaBatalhaNoFio.ts); quem usa são os leitores de `lib/batalha/condicoes.ts` (`bloqueiosDoSelo`).
 *
 * Puro: sem React, Pixi, Tauri, rede nem store.
 */

import { bloqueiosDoSelo, saidasTiradas, type BloqueiosDoSelo, type BloqueiosNaTela, type SeloComARegra } from '../../lib/batalha/condicoes'
import { moraNaTecnica } from './regraDaFicha'

/** Os bloqueios que a tela dela confere, na ordem em que vão no fio. */
const QUE_A_TELA_USA = ['perdeVez', 'naoReage', 'naoDesvia', 'naoTecnica', 'soSimples', 'naoAlvo'] as const
const SAIDAS_QUE_O_NAO_DESVIA_TIRA = ['esquiva', 'contra'] as const

/** Só o que a tela dela usa: o resto da regra (o "Só mira quem pôs", o "Luta por quem pôs") é do host. */
function doQueATelaUsa(selo: SeloComARegra): BloqueiosDoSelo {
  const { lista, alvoMas } = bloqueiosDoSelo(selo)
  const tiradas = saidasTiradas([selo])
  const desviaTira = SAIDAS_QUE_O_NAO_DESVIA_TIRA.filter((saida) => tiradas.includes(saida))
  return {
    lista: QUE_A_TELA_USA.filter((bloqueio) => lista.includes(bloqueio)),
    ...(desviaTira.length === 0 ? {} : { desviaTira }),
    ...(alvoMas === undefined || !lista.includes('naoAlvo') ? {} : { alvoMas: { ...(alvoMas.area === false ? { area: false } : {}), ...(alvoMas.ajuda === false ? { ajuda: false } : {}) } }),
  }
}

/** Os bloqueios como vão a quem olha; `undefined` = a tela já os lê certo. `podeLer` = ver acima; `naTela` = o selo como a tela dela o leria sem este campo. */
export function bloqueiosParaATela(selo: SeloComARegra, podeLer: boolean, naTela: SeloComARegra): BloqueiosNaTela | undefined {
  const daRegra = doQueATelaUsa(selo)
  // As duas leituras montam os campos na mesma ordem: o texto igual é o bloqueio igual.
  if (!moraNaTecnica(selo) && JSON.stringify(daRegra) === JSON.stringify(doQueATelaUsa(naTela))) return undefined
  return podeLer ? daRegra : 'incertos'
}

/** Os bloqueios como chegaram pelo fio. Tortos, ou com o que esta versão não conhece (um host mais novo), viram incertos. */
export function bloqueiosLidos(cru: unknown): BloqueiosNaTela {
  if (typeof cru !== 'object' || cru === null || Object.keys(cru).some((chave) => !['lista', 'desviaTira', 'alvoMas'].includes(chave))) return 'incertos'
  const lista = soDaLista(Reflect.get(cru, 'lista'), QUE_A_TELA_USA)
  const doDesvia: unknown = Reflect.get(cru, 'desviaTira')
  const desviaTira = doDesvia === undefined ? undefined : soDaLista(doDesvia, SAIDAS_QUE_O_NAO_DESVIA_TIRA)
  const alvoMas = alvoMasLido(Reflect.get(cru, 'alvoMas'))
  if (lista === null || desviaTira === null || alvoMas === null) return 'incertos'
  return { lista, ...(desviaTira === undefined ? {} : { desviaTira }), ...(alvoMas === undefined ? {} : { alvoMas }) }
}

/** A lista inteira com itens conhecidos, sem repetir; `null` = torta. */
function soDaLista<Item extends string>(cru: unknown, conhecidos: readonly Item[]): Item[] | null {
  if (!Array.isArray(cru) || cru.length > conhecidos.length) return null
  const lidos = conhecidos.filter((item) => cru.includes(item))
  return lidos.length === cru.length ? lidos : null
}

/** O "não pode ser alvo, mas..." do fio: só o que foi desligado; `undefined` = ausente; `null` = torto. */
function alvoMasLido(cru: unknown): NonNullable<BloqueiosDoSelo['alvoMas']> | null | undefined {
  if (cru === undefined) return undefined
  if (typeof cru !== 'object' || cru === null || Object.entries(cru).some(([chave, valor]) => (chave !== 'area' && chave !== 'ajuda') || valor !== false)) return null
  return { ...('area' in cru ? { area: false } : {}), ...('ajuda' in cru ? { ajuda: false } : {}) }
}
