/**
 * O CASCO POUSADO BARRA (30/12/2026): o dirigível, o balão e o planador no chão seguram quem anda a pé, como um navio parado. No ar, ninguém os
 * sente. Vale para o passo de quem joga, dentro e fora da batalha; o mestre atravessa, como nos objetos. Quem está em cima dele (a bordo, ou
 * embaixo quando ele desceu) nunca fica preso, e quem voa ou escala passa por cima pela mesma altura do objeto parado. Os lados viram parede com
 * o id de objeto, e a recusa sai "Objeto no caminho". Pura.
 */
import { PREFIXO_DO_ID } from '../../lib/obstaculosDeObjeto'
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { MapData, RegionPoint, Token, Wall } from '../../types/map'
import { alturaDoObjetoQueBarra, alturaQueElaPassa } from '../movimento/alturaDoQueBarra'
import type { FichaQueAnda } from '../movimento/jeito'
import { cantosDoCorpo, pontoNoCorpo, temCorpo, type FichaComCorpo } from './corpo'
import { estaNoAr, fichasNoAr, podeVoar } from './noAr'

type MapaComFichas = Pick<MapData, 'tokens' | 'grid'>

/** Os que seguram `ficha`. `vistos`: as fichas que quem anda tem na tela; o casco que ela não vê não segura, porque a recusa contaria que existe. */
function cascosNoCaminho(map: MapaComFichas, ficha: FichaQueAnda, vistos: readonly Token[]): (Token & FichaComCorpo)[] {
  const passa = alturaQueElaPassa(ficha)
  const pousados = vistos
    .filter(temCorpo)
    .filter((v) => podeVoar(v) && !estaNoAr(v) && v.id !== ficha.id && pisoDe(v) === pisoDe(ficha) && alturaDoObjetoQueBarra(v.corpo.objeto) > passa && !pontoNoCorpo(v, map.grid, ficha))
  return pousados.length === 0 || fichasNoAr(map).has(ficha.id) ? [] : pousados
}

/** Onde estão os cascos que a seguram, num texto só: a conta guardada de quem desenha o alcance muda com ele. */
export function chaveDosCascos(map: MapaComFichas, ficha: FichaQueAnda, vistos: readonly Token[] = map.tokens): string {
  return cascosNoCaminho(map, ficha, vistos).map((v) => [v.id, v.x, v.y, v.rotation ?? 0].join(',')).join(';')
}

const guardadas = new WeakMap<Wall[], { chave: string; paredes: Wall[] }>()

/** `walls` com os lados dos cascos pousados. Nenhum no caminho: a MESMA lista; os mesmos no mesmo lugar: a mesma de antes, porque a malha guarda conta por ela. */
export function comOsCascos(walls: Wall[], map: MapaComFichas, ficha: FichaQueAnda, vistos: readonly Token[] = map.tokens): Wall[] {
  const cascos = cascosNoCaminho(map, ficha, vistos)
  if (cascos.length === 0) return walls
  const chave = chaveDosCascos(map, ficha, vistos)
  const pronta = guardadas.get(walls)
  if (pronta?.chave === chave) return pronta.paredes
  const paredes = [...walls, ...cascos.flatMap((v) => ladosDoCasco(v, map.grid))]
  guardadas.set(walls, { chave, paredes })
  return paredes
}

function ladosDoCasco(veiculo: Token & FichaComCorpo, grid: number): Wall[] {
  const cantos = cantosDoCorpo(veiculo, grid)
  const piso = pisoDe(veiculo)
  return cantos.map((a, i): Wall => {
    const b = cantos[(i + 1) % cantos.length] ?? a
    return { id: `${PREFIXO_DO_ID}casco:${veiculo.id}:${i}`, x1: a.x, y1: a.y, x2: b.x, y2: b.y, blocksLight: false, blocksMove: true, door: null, ...(piso === 0 ? {} : { piso }) }
  })
}

/** O ponto cai embaixo de um casco pousado que a segura? */
export const cascoNoPonto = (map: MapaComFichas, ficha: FichaQueAnda, ponto: RegionPoint): boolean => cascosNoCaminho(map, ficha, map.tokens).some((v) => pontoNoCorpo(v, map.grid, ponto))
