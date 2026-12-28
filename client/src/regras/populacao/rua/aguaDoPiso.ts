import { caixaDaAgua, pontoNaAgua } from '../../../lib/agua/forma'
import { aguaDasRegioes } from '../../../lib/agua/regiaoDeAgua'
import { ehCaminhoSobreAAgua, naPonteDoPiso } from '../../../lib/agua/regra'
import { pisoDe } from '../../../lib/pisoDaEntidade'
import type { Agua, MapData, Prop } from '../../../types/map'

/*
 * A ÁGUA QUE A GENTE NÃO PISA (Cidade viva, B5; na Sala e nos moradores desde 28/12/2026): a da ferramenta Água e a da Região com
 * "É água" (`lib/agua/regiaoDeAgua.ts`), casa por casa. A ponte, o píer e o deck passam por cima dela, menos na Alta. A água secreta
 * não conta: a gente desviando do nada contaria à jogadora que ela existe.
 */

/** A casa tem água que a gente não pisa? */
export type AguaDoPiso = (coluna: number, linha: number) => boolean

/** Os pontos olhados em cada casa: o meio e o meio de cada quarto, em casas. */
const PONTOS_DA_CASA: readonly (readonly [number, number])[] = [[0.5, 0.5], [0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]

/** Que pontos da casa cada água molha, um bit por ponto; o bit `VISTA` diz que a conta já foi feita. A água é imutável: vale enquanto for a mesma. */
const VISTA = 1 << PONTOS_DA_CASA.length
const molhadas = new WeakMap<Agua, { grid: number; porCasa: Map<number, number> }>()

function molhaPontos(agua: Agua, grid: number, coluna: number, linha: number, chave: number): number {
  let guardada = molhadas.get(agua)
  if (guardada === undefined || guardada.grid !== grid) {
    guardada = { grid, porCasa: new Map() }
    molhadas.set(agua, guardada)
  }
  const antes = guardada.porCasa.get(chave)
  if (antes !== undefined) return antes
  let bits = VISTA
  PONTOS_DA_CASA.forEach(([dx, dy], k) => {
    if (pontoNaAgua(agua, grid, (coluna + dx) * grid, (linha + dy) * grid)) bits |= 1 << k
  })
  guardada.porCasa.set(chave, bits)
  return bits
}

const pontesGuardadas = new WeakMap<MapData['props'], readonly Prop[]>()

/** As peças que são caminho sobre a água. O resto dos objetos muda o tempo todo e não refaz a conta. */
function pontesDe(props: MapData['props']): readonly Prop[] {
  const antes = pontesGuardadas.get(props)
  if (antes !== undefined) return antes
  const pontes = props.filter(ehCaminhoSobreAAgua)
  pontesGuardadas.set(props, pontes)
  return pontes
}

const mesmas = (a: readonly Prop[], b: readonly Prop[]): boolean => a.length === b.length && a.every((p, i) => p === b[i])

interface Guardada {
  readonly piso: number
  readonly grid: number
  readonly largura: number
  readonly altura: number
  readonly regions: MapData['regions']
  readonly aguas: MapData['aguas']
  readonly pontes: readonly Prop[]
  readonly agua: AguaDoPiso | null
}
let guardadas: readonly Guardada[] = []
/** Contas guardadas: uma por piso das cenas em uso. */
const GUARDADAS = 6

function montar(map: MapData, piso: number, pontes: readonly Prop[], largura: number, altura: number): AguaDoPiso | null {
  const { grid } = map
  const aguas = (map.aguas ?? []).flatMap((agua) => (agua.secret === true || pisoDe(agua) !== piso ? [] : [{ agua, ...caixaDaAgua(agua, grid) }]))
  const naRegiaoDeAgua = aguaDasRegioes(map.regions, piso)
  if (aguas.length === 0 && naRegiaoDeAgua === null) return null
  const naPonteDaCasa = (coluna: number, linha: number, [dx, dy]: readonly [number, number]): boolean => naPonteDoPiso(pontes, piso, { x: (coluna + dx) * grid, y: (linha + dy) * grid })
  const responder = (coluna: number, linha: number, chave: number): boolean => {
    for (const a of aguas) {
      if (a.x0 > (coluna + 1) * grid || a.x1 < coluna * grid || a.y0 > (linha + 1) * grid || a.y1 < linha * grid) continue
      const bits = molhaPontos(a.agua, grid, coluna, linha, chave)
      if (bits === VISTA) continue
      const seca = PONTOS_DA_CASA.every((p, k) => (bits & (1 << k)) === 0 || (a.agua.nivel !== 'alta' && naPonteDaCasa(coluna, linha, p)))
      if (!seca) return true
    }
    return naRegiaoDeAgua !== null && PONTOS_DA_CASA.some((p) => naRegiaoDeAgua((coluna + p[0]) * grid, (linha + p[1]) * grid) && !naPonteDaCasa(coluna, linha, p))
  }
  /** Cada casa, guardada na primeira pergunta. 1 = seca; 2 = água. */
  const respostas = new Uint8Array(largura * altura)
  return (coluna, linha) => {
    if (coluna < 0 || linha < 0 || coluna >= largura || linha >= altura) return false
    const chave = linha * largura + coluna
    let resposta = respostas[chave] ?? 0
    if (resposta === 0) {
      resposta = responder(coluna, linha, chave) ? 2 : 1
      respostas[chave] = resposta
    }
    return resposta === 2
  }
}

/** A água do piso; `null` = não há. A MESMA função enquanto as águas, as Regiões e as pontes forem as mesmas. */
export function aguaDoPiso(map: MapData, piso: number): AguaDoPiso | null {
  const pontes = pontesDe(map.props)
  const [largura, altura] = [Math.ceil(map.width), Math.ceil(map.height)]
  const achada =
    guardadas.find((g) => g.piso === piso && g.grid === map.grid && g.largura === largura && g.altura === altura && g.regions === map.regions && g.aguas === map.aguas && mesmas(g.pontes, pontes)) ??
    { piso, grid: map.grid, largura, altura, regions: map.regions, aguas: map.aguas, pontes, agua: montar(map, piso, pontes, largura, altura) }
  guardadas = [achada, ...guardadas.filter((g) => g !== achada)].slice(0, GUARDADAS)
  return achada.agua
}
