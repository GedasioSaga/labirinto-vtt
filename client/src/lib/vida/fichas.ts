import type { MapData } from '../../types/map'
import type { Andarilho } from '../caminhamento/andarilho'
import { raioDaFicha } from '../caminhamento/daFicha'
import { folgaDaParede } from '../caminhamento/malha'
import { type MotorDosNpcs, type PortaDoNpc, TiqueDosNpcs } from '../caminhamento/tiqueDosNpcs'
import { pisoDe } from '../pisos'
import { estaCongelada } from '../../regras/congelado'
import { salaDaVida, salaOnde, sortearPontoNaSala } from './sala'
import { MAIOR_PASSO_DA_VIDA_MS, PASSO_DA_VIDA_MS, type Ponto, type Sorte, VELOCIDADE_DA_FICHA_COM_VIDA } from './tipos'

/**
 * A FICHA COM VIDA (R0.1): no motor mínimo ela passeia na sala dela como o figurante —
 * sorteia um ponto livre, anda até lá pelo motor dos NPCs (`TiqueDosNpcs`, o mesmo da
 * rotina e da patrulha: contorna fichas, abre a porta destrancada e a fecha atrás),
 * espera e sorteia outro. Os jeitos e o dia (R2) trocam o "para onde"; o andar fica.
 *
 * O estado de cada uma (a sala, o alvo, o trecho, a espera) é da sessão: mora no
 * `vidaStore`, nunca na ficha nem no arquivo. Puro: sai a lista de movimentos e de
 * portas para quem aplica (uma mudança do mapa por cena).
 */
export interface FichaComVida {
  /** A sala onde ela passeia, achada uma vez; `null` = fora de toda Sala (fica parada). */
  sala: string | null
  alvo: Ponto | null
  andarilho?: Andarilho
  esperaAte: number
  /** Para onde ela olha (radianos, 0 = leste), pelo último passo: o cone do R0.3 sai daqui. */
  ang?: number
}

export type FichasComVida = ReadonlyMap<string, FichaComVida>

/** Uma ficha com vida no lugar novo. */
export interface MovimentoDaVida {
  tokenId: string
  x: number
  y: number
}

export interface EntradaDasFichas {
  sceneId: string
  map: MapData
  fichas: FichasComVida
  agora: number
  dtMs: number
  sorte: Sorte
  motor: MotorDosNpcs
  /** Fichas que não andam agora (um jogador segura, o mestre arrasta). */
  paradas: ReadonlySet<string>
}

export interface TiqueDasFichas {
  movimentos: MovimentoDaVida[]
  portas: PortaDoNpc[]
  fichas: Map<string, FichaComVida>
}

const ESPERA_SEM_SALA_MS = 3000
const ESPERA_DEPOIS_DE_DESISTIR_MS = 2000
const ESPERA_NO_PONTO_MIN_MS = 2000
const ESPERA_NO_PONTO_SORTEIO_MS = 7000

/** O nome do pedido de caminho da ficha com vida na agenda do motor (a rotina e a patrulha usam outros). */
export function chaveDaVida(tokenId: string): string {
  return `vida:${tokenId}`
}

/** As fichas com vida desta cena andam um tique. Ficha sem vida não é olhada. */
export function passoDasFichasComVida(e: EntradaDasFichas): TiqueDasFichas {
  const movimentos: MovimentoDaVida[] = []
  const fichas = new Map<string, FichaComVida>()
  const mundo = new TiqueDosNpcs(e.motor, e.agora)
  const passo = (e.map.grid * VELOCIDADE_DA_FICHA_COM_VIDA * Math.min(Math.max(e.dtMs, PASSO_DA_VIDA_MS), MAIOR_PASSO_DA_VIDA_MS)) / 1000
  for (const token of e.map.tokens) {
    if (token.vida === undefined) continue
    const antes = e.fichas.get(token.id)
    const estado: FichaComVida = antes ?? { sala: token.vida.sala ?? salaOnde(e.map, token, pisoDe(token)), alvo: null, esperaAte: 0 }
    fichas.set(token.id, estado)
    if (e.paradas.has(token.id) || estaCongelada(token) || e.agora < estado.esperaAte) continue
    const sala = estado.sala === null ? null : salaDaVida(e.map, estado.sala)
    if (sala === null) {
      fichas.set(token.id, { ...estado, esperaAte: e.agora + ESPERA_SEM_SALA_MS })
      continue
    }
    const alvo = estado.alvo ?? sortearPontoNaSala(sala, folgaDaParede(raioDaFicha(token, e.map.grid), e.map.grid), e.sorte)
    if (alvo === null) {
      fichas.set(token.id, { ...estado, esperaAte: e.agora + ESPERA_SEM_SALA_MS })
      continue
    }
    const tique = mundo.andar(chaveDaVida(token.id), e.sceneId, e.map, token.id, alvo, estado.andarilho, passo)
    if (tique === null) continue
    const andou = tique.para.x !== token.x || tique.para.y !== token.y
    if (andou) movimentos.push({ tokenId: token.id, x: tique.para.x, y: tique.para.y })
    const ang = andou ? Math.atan2(tique.para.y - token.y, tique.para.x - token.x) : estado.ang
    if (tique.situacao === 'chegou' || tique.situacao === 'desistiu') {
      const espera = tique.situacao === 'chegou' ? (ESPERA_NO_PONTO_MIN_MS + e.sorte() * ESPERA_NO_PONTO_SORTEIO_MS) : ESPERA_DEPOIS_DE_DESISTIR_MS
      // O trecho acabado fica: o próximo herda dele as portas que ela deixou abertas atrás de si.
      fichas.set(token.id, { sala: estado.sala, alvo: null, andarilho: tique.andarilho, esperaAte: e.agora + espera, ang })
      continue
    }
    fichas.set(token.id, { sala: estado.sala, alvo, andarilho: tique.andarilho, esperaAte: estado.esperaAte, ang })
  }
  return { movimentos, portas: mundo.portas, fichas }
}

/** O mapa com as fichas com vida nos lugares novos; nada a mudar: o MESMO mapa (serve de `transform`). */
export function comFichasMovidas(map: MapData, movimentos: readonly MovimentoDaVida[]): MapData {
  if (movimentos.length === 0) return map
  const porFicha = new Map(movimentos.map((m): [string, MovimentoDaVida] => [m.tokenId, m]))
  let mudou = false
  const tokens = map.tokens.map((token) => {
    const m = porFicha.get(token.id)
    if (m === undefined || (token.x === m.x && token.y === m.y)) return token
    mudou = true
    return { ...token, x: m.x, y: m.y }
  })
  return mudou ? { ...map, tokens } : map
}
