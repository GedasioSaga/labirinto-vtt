import { caixaDaAgua, pontoNaAgua } from '../../../lib/agua/forma'
import { aguaDasRegioes } from '../../../lib/agua/regiaoDeAgua'
import { ehCaminhoSobreAAgua, naPonteDoPiso } from '../../../lib/agua/regra'
import { pisoDe } from '../../../lib/pisoDaEntidade'
import { pointInPolygonInclusive } from '../../../lib/roomNesting'
import type { Agua, MapData, Prop, Region } from '../../../types/map'
import type { ManchaDeGente } from '../../../types/mapa/manchaDeGente'
import type { Casa } from '../../gas'
import { espacoDaCasa, type EspacosDoPiso, espacosDoPiso } from './espacos'
import { casasNaGrade } from './mancha'

/*
 * QUE CASA É RUA (Cidade viva, B5): a mesma resposta no pincel (o que a pincelada aceita) e no passo (onde a gente pisa).
 * Vale a casa dentro do mapa, com o meio fora de toda Sala, inteira no aberto (ou, na rua cercada, inteira no lugar dela) e
 * fora da água, a da ferramenta Água e a Região com "É água" (`lib/agua/regiaoDeAgua.ts`). A ponte, o píer e o deck passam
 * por cima da água, menos na Alta. A água secreta não conta: a gente desviando do nada contaria à jogadora que ela existe.
 *
 * A pintura guardada não muda com o mapa: a casa construída por cima da rua sai desta conta sozinha, e apagada, volta.
 */

/** Por que a casa não é rua. */
export type MotivoDaRecusa = 'fora' | 'sala' | 'fechada' | 'agua'

export interface TerrenoDaRua {
  readonly espacos: EspacosDoPiso
  /** `null` = a casa é rua. `lugar`: 0 = a rua aberta; n = o lugar fechado (`espacos.ts`) da rua cercada. */
  readonly recusa: (coluna: number, linha: number, lugar: number) => MotivoDaRecusa | null
}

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

interface Terreno extends TerrenoDaRua {
  readonly piso: number
  readonly grid: number
  readonly regions: MapData['regions']
  readonly aguas: MapData['aguas']
  readonly pontes: readonly Prop[]
}
let terrenos: Terreno[] = []
/** Terrenos guardados: um por piso das cenas em uso. */
const GUARDADOS = 6

const pontesGuardadas = new WeakMap<MapData['props'], readonly Prop[]>()

/** As peças que são caminho sobre a água. O resto dos objetos muda o tempo todo e não refaz o terreno. */
function pontesDe(props: MapData['props']): readonly Prop[] {
  const antes = pontesGuardadas.get(props)
  if (antes !== undefined) return antes
  const pontes = props.filter(ehCaminhoSobreAAgua)
  pontesGuardadas.set(props, pontes)
  return pontes
}

const mesmas = (a: readonly Prop[], b: readonly Prop[]): boolean => a.length === b.length && a.every((p, i) => p === b[i])

interface SalaNoTerreno {
  readonly points: Region['points']
  readonly x0: number
  readonly y0: number
  readonly x1: number
  readonly y1: number
}

function salasDoPiso(regions: MapData['regions'], piso: number): SalaNoTerreno[] {
  return regions.flatMap((r) => {
    if (r.room === undefined || r.points.length < 3 || pisoDe(r) !== piso) return []
    const [xs, ys] = [r.points.map((p) => p.x), r.points.map((p) => p.y)]
    return [{ points: r.points, x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }]
  })
}

function montar(map: MapData, piso: number, espacos: EspacosDoPiso, pontes: readonly Prop[]): Terreno {
  const { grid } = map
  const [largura, altura] = [Math.ceil(map.width), Math.ceil(map.height)]
  const salas = salasDoPiso(map.regions, piso)
  const aguas = (map.aguas ?? []).flatMap((agua) => (agua.secret === true || pisoDe(agua) !== piso ? [] : [{ agua, ...caixaDaAgua(agua, grid) }]))
  const naRegiaoDeAgua = aguaDasRegioes(map.regions, piso)
  /** O que a Sala e a água dizem de cada casa, guardado na primeira pergunta. 1 = nada contra; 2 = Sala; 3 = água. */
  const respostas = new Uint8Array(largura * altura)
  const naPonteDaCasa = (coluna: number, linha: number, [dx, dy]: readonly [number, number]): boolean => naPonteDoPiso(pontes, piso, { x: (coluna + dx) * grid, y: (linha + dy) * grid })
  const responder = (coluna: number, linha: number, chave: number): number => {
    const meio = { x: (coluna + 0.5) * grid, y: (linha + 0.5) * grid }
    if (salas.some((s) => meio.x >= s.x0 && meio.x <= s.x1 && meio.y >= s.y0 && meio.y <= s.y1 && pointInPolygonInclusive(meio, s.points))) return 2
    for (const a of aguas) {
      if (a.x0 > (coluna + 1) * grid || a.x1 < coluna * grid || a.y0 > (linha + 1) * grid || a.y1 < linha * grid) continue
      const bits = molhaPontos(a.agua, grid, coluna, linha, chave)
      if (bits === VISTA) continue
      const seca = PONTOS_DA_CASA.every((p, k) => (bits & (1 << k)) === 0 || (a.agua.nivel !== 'alta' && naPonteDaCasa(coluna, linha, p)))
      if (!seca) return 3
    }
    if (naRegiaoDeAgua !== null && PONTOS_DA_CASA.some((p) => naRegiaoDeAgua((coluna + p[0]) * grid, (linha + p[1]) * grid) && !naPonteDaCasa(coluna, linha, p))) return 3
    return 1
  }
  return {
    piso, grid, regions: map.regions, aguas: map.aguas, pontes, espacos,
    recusa: (coluna, linha, lugar) => {
      if (coluna < 0 || linha < 0 || coluna >= largura || linha >= altura) return 'fora'
      const chave = linha * largura + coluna
      let resposta = respostas[chave] ?? 0
      if (resposta === 0) {
        resposta = responder(coluna, linha, chave)
        respostas[chave] = resposta
      }
      if (resposta === 2) return 'sala'
      if (espacoDaCasa(espacos, coluna, linha) !== lugar) return 'fechada'
      return resposta === 3 ? 'agua' : null
    },
  }
}

/** O terreno do piso, guardado enquanto as paredes, as Salas, as águas e as pontes forem as mesmas. */
export function terrenoDaRua(map: MapData, piso: number): TerrenoDaRua {
  const espacos = espacosDoPiso(map, piso)
  const pontes = pontesDe(map.props)
  const achado = terrenos.find((t) => t.espacos === espacos && t.piso === piso && t.grid === map.grid && t.regions === map.regions && t.aguas === map.aguas && mesmas(t.pontes, pontes)) ?? montar(map, piso, espacos, pontes)
  terrenos = [achado, ...terrenos.filter((t) => t !== achado)].slice(0, GUARDADOS)
  return achado
}

export interface CasasQueValem {
  readonly terreno: TerrenoDaRua
  readonly casas: readonly Casa[]
}
const valem = new WeakMap<ManchaDeGente, CasasQueValem>()

/** O lugar da rua cercada: aquele em que está a maior parte das casas dela. A casa feita dentro do pátio é outro lugar. */
function lugarDaCercada(espacos: EspacosDoPiso, casas: readonly Casa[]): number {
  const votos = new Map<number, number>()
  for (const [c, l] of casas) {
    const lugar = espacoDaCasa(espacos, c, l)
    if (lugar >= 0) votos.set(lugar, (votos.get(lugar) ?? 0) + 1)
  }
  let melhor = 0
  for (const [lugar, n] of votos) if (n > (votos.get(melhor) ?? 0)) melhor = lugar
  return melhor
}

/** As casas pintadas que são rua AGORA. O mesmo mapa por baixo devolve o MESMO objeto. */
export function casasQueValem(map: MapData, mancha: ManchaDeGente): CasasQueValem {
  const terreno = terrenoDaRua(map, pisoDe(mancha))
  const antes = valem.get(mancha)
  if (antes !== undefined && antes.terreno === terreno) return antes
  const pintadas = casasNaGrade(mancha, map.grid)
  const lugar = mancha.cercada === true ? lugarDaCercada(terreno.espacos, pintadas) : 0
  const feitas = { terreno, casas: pintadas.filter(([c, l]) => terreno.recusa(c, l, lugar) === null) }
  valem.set(mancha, feitas)
  return feitas
}
