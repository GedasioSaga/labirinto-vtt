/**
 * QUAL ATMOSFERA VALE AGORA (31/12/2026): a da cena nesta hora, a da cena sempre, a do grupo nesta hora, a do grupo sempre. A do grupo só
 * entra em cena externa: ninguém quer a tempestade da cidade dentro da taverna. "Limpo" na cena vence a do grupo. Pura.
 */
import type { MapData, Periodo } from '../../types/map'
import type { AtmosferaNaTela, AtmosferaPorHora, EscolhaDaAtmosfera } from '../../types/mapa/atmosfera'
import { numerosNaTela, RECEITAS } from './receitas'

type CenaComAtmosfera = Pick<MapData, 'atmosfera' | 'externa'>

/** De onde veio a que vale: o painel diz, e a troca aos poucos é a do lugar dela. */
export interface AtmosferaQueVale {
  readonly escolha: EscolhaDaAtmosfera
  readonly de: 'cena' | 'grupo'
}

const naHora = (porHora: AtmosferaPorHora | undefined, periodo: Periodo): EscolhaDaAtmosfera | undefined => porHora?.[periodo] ?? porHora?.sempre

export function atmosferaQueVale(map: CenaComAtmosfera, doGrupo: AtmosferaPorHora | undefined, periodo: Periodo): AtmosferaQueVale | null {
  const daCena = naHora(map.atmosfera, periodo)
  if (daCena !== undefined) return { escolha: daCena, de: 'cena' }
  const doTodo = map.externa === true ? naHora(doGrupo, periodo) : undefined
  return doTodo === undefined ? null : { escolha: doTodo, de: 'grupo' }
}

const guardadas = new WeakMap<EscolhaDaAtmosfera, Map<string, AtmosferaNaTela>>()

/** O que se desenha dela; `null` = nenhuma. A mesma escolha devolve o MESMO objeto. */
export function atmosferaNaTela(map: CenaComAtmosfera, doGrupo: AtmosferaPorHora | undefined, periodo: Periodo): AtmosferaNaTela | null {
  const vale = atmosferaQueVale(map, doGrupo, periodo)
  if (vale === null) return null
  const { escolha, de } = vale
  const { desde, duraS } = (de === 'grupo' ? doGrupo : map.atmosfera) ?? {}
  const aosPoucos = desde !== undefined && duraS !== undefined && duraS > 0
  const chave = aosPoucos ? `${desde}:${duraS}` : ''
  const antes = guardadas.get(escolha)
  const pronta = antes?.get(chave)
  if (pronta !== undefined) return pronta
  const vento = RECEITAS[escolha.pronta].vento
  const { passo, escuro, nasSalas, patio } = escolha.jogo ?? {}
  const salasAte = nasSalas === true ? 0 : patio
  const nova: AtmosferaNaTela = {
    n: numerosNaTela(escolha),
    ...(vento === null ? {} : { ventoDaReceita: vento }),
    ...(passo === undefined ? {} : { passo }),
    ...(escuro === true ? { escuro } : {}),
    ...(salasAte === undefined ? {} : { salasAte }),
    ...(aosPoucos ? { desde, duraS } : {}),
  }
  guardadas.set(escolha, (antes ?? new Map<string, AtmosferaNaTela>()).set(chave, nova))
  return nova
}

const comElas = new WeakMap<MapData, { readonly vale: AtmosferaNaTela; readonly map: MapData }>()

/** O mapa com a atmosfera já resolvida em números (`atmosferaNaTela`), que é o que o desenho, o recorte e o passo leem. O mesmo par devolve o MESMO mapa. */
export function comAtmosferaNaTela(map: MapData, vale: AtmosferaNaTela | null): MapData {
  if (vale === null) return map
  const antes = comElas.get(map)
  if (antes !== undefined && antes.vale === vale) return antes.map
  const novo: MapData = { ...map, atmosferaNaTela: vale }
  comElas.set(map, { vale, map: novo })
  return novo
}
