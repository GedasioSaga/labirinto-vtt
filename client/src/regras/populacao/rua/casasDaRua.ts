import { pisoDe } from '../../../lib/pisoDaEntidade'
import { pointInPolygonInclusive } from '../../../lib/roomNesting'
import { casaLeveNoPonto, casasDoMapa, type CidadeDePe } from '../../cidade/paredes'
import type { MapData, Region } from '../../../types/map'
import type { ManchaDeGente } from '../../../types/mapa/manchaDeGente'
import type { Casa } from '../../gas'
import { type AguaDoPiso, aguaDoPiso } from './aguaDoPiso'
import { espacoDaCasa, type EspacosDoPiso, espacosDoPiso } from './espacos'
import { casasNaGrade } from './mancha'

/*
 * QUE CASA É RUA (Cidade viva, B5): a mesma resposta no pincel (o que a pincelada aceita) e no passo (onde a gente pisa).
 * Vale a casa dentro do mapa, com o meio fora de toda Sala, inteira no aberto (ou, na rua cercada, inteira no lugar dela) e
 * fora da água (`aguaDoPiso.ts`, a mesma conta da Sala).
 *
 * A pintura guardada não muda com o mapa: a casa construída por cima da rua sai desta conta sozinha, e apagada, volta.
 */

/** Por que a casa não é rua. */
export type MotivoDaRecusa = 'fora' | 'sala' | 'fechada' | 'agua'

export interface TerrenoDaRua {
  /** As casas leves do bairro: debaixo de um telhado não é rua. */
  readonly cidade: CidadeDePe | null
  readonly espacos: EspacosDoPiso
  /** `null` = a casa é rua. `lugar`: 0 = a rua aberta; n = o lugar fechado (`espacos.ts`) da rua cercada. */
  readonly recusa: (coluna: number, linha: number, lugar: number) => MotivoDaRecusa | null
}

interface Terreno extends TerrenoDaRua {
  readonly piso: number
  readonly grid: number
  readonly regions: MapData['regions']
  readonly agua: AguaDoPiso | null
}
let terrenos: Terreno[] = []
/** Terrenos guardados: um por piso das cenas em uso. */
const GUARDADOS = 6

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

function montar(map: MapData, piso: number, espacos: EspacosDoPiso, agua: AguaDoPiso | null, cidade: CidadeDePe | null): Terreno {
  const { grid } = map
  const [largura, altura] = [Math.ceil(map.width), Math.ceil(map.height)]
  const salas = salasDoPiso(map.regions, piso)
  /** O que a Sala e a água dizem de cada casa, guardado na primeira pergunta. 1 = nada contra; 2 = Sala; 3 = água; 4 = telhado. */
  const respostas = new Uint8Array(largura * altura)
  const responder = (coluna: number, linha: number): number => {
    const meio = { x: (coluna + 0.5) * grid, y: (linha + 0.5) * grid }
    if (salas.some((s) => meio.x >= s.x0 && meio.x <= s.x1 && meio.y >= s.y0 && meio.y <= s.y1 && pointInPolygonInclusive(meio, s.points))) return 2
    if (cidade !== null && casaLeveNoPonto(map, meio) !== null) return 4
    return agua?.(coluna, linha) === true ? 3 : 1
  }
  return {
    piso, grid, regions: map.regions, agua, espacos, cidade,
    recusa: (coluna, linha, lugar) => {
      if (coluna < 0 || linha < 0 || coluna >= largura || linha >= altura) return 'fora'
      const chave = linha * largura + coluna
      let resposta = respostas[chave] ?? 0
      if (resposta === 0) {
        resposta = responder(coluna, linha)
        respostas[chave] = resposta
      }
      if (resposta === 2) return 'sala'
      if (resposta === 4 || espacoDaCasa(espacos, coluna, linha) !== lugar) return 'fechada'
      return resposta === 3 ? 'agua' : null
    },
  }
}

/** O terreno do piso, guardado enquanto as paredes, as Salas, as águas e as pontes forem as mesmas. */
export function terrenoDaRua(map: MapData, piso: number): TerrenoDaRua {
  const espacos = espacosDoPiso(map, piso)
  const agua = aguaDoPiso(map, piso)
  const cidade = piso === 0 ? casasDoMapa(map) : null
  const achado = terrenos.find((t) => t.espacos === espacos && t.piso === piso && t.grid === map.grid && t.regions === map.regions && t.agua === agua && t.cidade === cidade) ?? montar(map, piso, espacos, agua, cidade)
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
