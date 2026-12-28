/**
 * O TREM VIVO (28/12/2026): a viagem de um trem na memória do relógio (`stores/trensStore.ts`), quem pode ir nele e o que um tique muda no
 * mapa de uma cena. Saiu do `trensStore` sem mudar nada.
 */
import type { LugarDoTrem } from '../../regras/ferrovia/acompanhar'
import type { CarroNaCena, QuemVai, TremNaCena } from '../../regras/ferrovia/naCena'
import type { Percurso } from '../../regras/ferrovia/percurso'
import type { EstadoDoTrem, PorqueParado } from '../../regras/ferrovia/trem'
import { fichasNaCamadaDoJogador } from '../../lib/nevoa/escondidoDosJogadores'
import type { MapData, RegionPoint, Token, Trilho } from '../../types/map'
import type { Trem } from '../../types/mapa/trens'
import { useVidaStore } from '../vidaStore'

export interface Passageiro extends QuemVai {
  /** O último lugar que o trem deu a ela: outro lugar no mapa = alguém a moveu. */
  x: number
  y: number
}

export interface TremVivo {
  sceneId: string
  trem: Trem
  percurso: Percurso
  /** As linhas de que o percurso saiu. */
  trilhos: readonly Trilho[]
  grid: number
  estado: EstadoDoTrem
  carros: readonly CarroNaCena[]
  /** Onde a frente estava no tique de antes, para o desenho ir de um ao outro, e a hora deste. */
  sDeAntes: number
  quando: number
  /** Quem vai em cima do trem que anda; parado, a conta é do mapa. */
  bordo: readonly Passageiro[]
  /** Quem ficou debaixo do trem que parou, e onde: enquanto estiver ali, não está a bordo. */
  naoVao: ReadonlyMap<string, RegionPoint>
  /** Parou por causa desta ficha. */
  bloqueio: { tokenId: string; nome: string } | null
  /** Tem marcha e não anda, sem ser por alguém no trilho. */
  porque: PorqueParado | null
  /** O lugar que está no mapa. */
  guardado: LugarDoTrem
}

export const comoCena = (vivo: TremVivo): TremNaCena => ({ trem: vivo.trem, piso: vivo.percurso.piso, andando: vivo.estado.v > 0, quando: vivo.quando, carros: vivo.carros, bordo: vivo.bordo })

export const deJogadora = (t: Token): boolean => t.playerCharacter === true || useVidaStore.getState().fichasDosJogadores.has(t.id)

/** O NPC vai no trem que as jogadoras não veem, e some com ele. A ficha de jogadora, não: levada, ela saberia do trem. */
export const podeIr = (t: Token, escondido: boolean): boolean => !escondido || !deJogadora(t)

/** As fichas que os jogadores podem ver, por mapa: nem escondida, nem secreta, nem numa camada que eles não veem. */
const aVistaNoMapa = new WeakMap<MapData, ReadonlySet<string>>()

export function fichasAVista(map: MapData): ReadonlySet<string> {
  let ids = aVistaNoMapa.get(map)
  if (ids === undefined) {
    ids = new Set(fichasNaCamadaDoJogador(map).flatMap((t) => (t.hidden === true || t.secret === true ? [] : [t.id])))
    aVistaNoMapa.set(map, ids)
  }
  return ids
}

/** O que um tique muda no mapa de uma cena. Tudo absoluto, menos `levadas`: a mesma mudança entra em cada passo do desfazer. */
export interface MudancaDaCena {
  fichas: Map<string, { x: number; y: number }>
  /** Quem a linha mudada levou, de onde e com que linhas. Só nos passos assim: no de antes da mudança a ficha já está no vagão da linha dele. */
  levadas: Map<string, { x: number; y: number; de: { x: number; y: number }; trilhos: readonly Trilho[] }>
  /** O trem do túnel em que a ficha está; `null` = saiu dele. */
  tunel: Map<string, string | null>
  /** O lugar de cada trem, e as linhas em que ele foi medido. */
  trens: Map<string, { lugar: LugarDoTrem; trilhos: readonly Trilho[] }>
}

export const semMudanca = (): MudancaDaCena => ({ fichas: new Map(), levadas: new Map(), tunel: new Map(), trens: new Map() })

/** A ficha em pé em cima do morro do túnel não está no trilho. */
export function noMorro({ percurso, grid }: TremVivo, ficha: { x: number; y: number }): boolean {
  if (percurso.tunel.length === 0) return false
  const { xy, s } = percurso.linha
  let melhor = Infinity
  let aqui = 0
  for (let i = 0; i < s.length; i += 2) {
    const d = Math.hypot(xy[i * 2] - ficha.x, xy[i * 2 + 1] - ficha.y)
    if (d < melhor) [melhor, aqui] = [d, s[i]]
  }
  return melhor < 4 * grid && percurso.tunel.some(([a, b]) => aqui >= a && aqui <= b)
}
