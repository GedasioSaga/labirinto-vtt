import type { MapData, Prop } from '../../../types/map'
import type { FazerDaGente } from '../../../types/mapa/genteDeFundo'
import { mapaDoPiso } from '../../pisos'
import { movelServe } from '../jeitos/moveis'
import { type AceitaPonto, dentroDaSala, pontoQueServe, type SalaDaVida, sortearPontoNaSala } from '../sala'
import type { Ponto, Sorte } from '../tipos'

/**
 * O QUE A GENTE FAZ (R1.1 da rotina de NPC), o `ponto` do protótipo (`docs/design/imersao/rotina/gente.js`): para onde
 * cada figurante vai, por área.
 * - passeia: um ponto livre sorteado da sala.
 * - assiste: em meia roda na frente do que se vê (o objeto da sala mais perto do meio dela; sem objeto, o meio), de 1,8
 *   a 5,8 casas, olhando para lá, e fica 12 s.
 * - trabalha: ao lado de um objeto da sala (a bancada antes; sem ela, qualquer um), olhando para ele, e fica 7 s.
 * - fila: em fila na frente do balcão (até 9 por coluna), olhando para ele, e fica 12 s.
 * Sem lugar para o que faz (sala sem balcão, tudo ocupado), passeia. Puro: a sorte entra por parâmetro.
 */

export interface AlvoDoFazer {
  ponto: Ponto
  /** Para onde olha ao chegar, em radianos; ausente = como chegou. */
  olha?: number
  /** Quanto fica ali, em ms (sem isto, a espera comum do passeio). */
  esperaMs?: number
}

const TENTATIVAS = 14
const ESPERA_ASSISTINDO_MS = 12000
const ESPERA_TRABALHANDO_MS = 7000
/** A fila: uma pessoa a cada 0,8 casa, 9 por coluna, colunas a 0,9 casa. */
const PASSO_DA_FILA = 0.8
const POR_COLUNA = 9
const ENTRE_COLUNAS = 0.9

/** Os objetos da sala (no piso dela). */
function objetosDaSala(map: MapData, sala: SalaDaVida): Prop[] {
  return mapaDoPiso(map, sala.piso).props.filter((p) => dentroDaSala(sala, p))
}

/** O meio da caixa da sala. */
function meioDaSala(sala: SalaDaVida): Ponto {
  const xs = sala.sala.points.map((p) => p.x)
  const ys = sala.sala.points.map((p) => p.y)
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }
}

function assistir(map: MapData, sala: SalaDaVida, folga: number, sorte: Sorte, aceita: AceitaPonto | undefined): AlvoDoFazer | null {
  const meio = meioDaSala(sala)
  const objetos = objetosDaSala(map, sala)
  const foco = objetos.reduce<Ponto>((melhor, o) => (Math.hypot(o.x - meio.x, o.y - meio.y) < Math.hypot(melhor.x - meio.x, melhor.y - meio.y) ? o : melhor), objetos[0] ?? meio)
  const g = map.grid
  for (let k = 0; k < TENTATIVAS; k += 1) {
    const a = Math.PI * (0.08 + sorte() * 0.84)
    const d = (1.8 + sorte() * 4) * g
    const ponto = { x: foco.x + Math.cos(a) * d * 1.1, y: foco.y + 0.6 * g + Math.sin(a) * d }
    if (pontoQueServe(sala, ponto, folga, aceita)) return { ponto, olha: Math.atan2(foco.y - ponto.y, foco.x - ponto.x), esperaMs: ESPERA_ASSISTINDO_MS }
  }
  return null
}

function trabalhar(map: MapData, sala: SalaDaVida, folga: number, sorte: Sorte, aceita: AceitaPonto | undefined): AlvoDoFazer | null {
  const objetos = objetosDaSala(map, sala)
  const bancadas = objetos.filter((o) => movelServe(o, 'trabalha'))
  const lista = bancadas.length > 0 ? bancadas : objetos
  const g = map.grid
  for (let k = 0; k < TENTATIVAS && lista.length > 0; k += 1) {
    const o = lista[Math.floor(sorte() * lista.length)]
    if (o === undefined) continue
    const x = o.x - o.width / 2 - 0.5 * g + sorte() * (o.width + g)
    const y = sorte() < 0.5 ? o.y - o.height / 2 - 0.5 * g : o.y + o.height / 2 + 0.5 * g
    const ponto = { x, y }
    if (pontoQueServe(sala, ponto, folga, aceita)) return { ponto, olha: Math.atan2(o.y - y, o.x - x), esperaMs: ESPERA_TRABALHANDO_MS }
  }
  return null
}

function fila(map: MapData, sala: SalaDaVida, folga: number, sorte: Sorte, vez: number, aceita: AceitaPonto | undefined): AlvoDoFazer | null {
  const balcao = objetosDaSala(map, sala).find((o) => movelServe(o, 'atende'))
  if (balcao === undefined) return null
  const g = map.grid
  for (let k = 0; k < TENTATIVAS; k += 1) {
    const n = (vez + k) % (POR_COLUNA * 4)
    const coluna = Math.floor(n / POR_COLUNA)
    const x = balcao.x - coluna * ENTRE_COLUNAS * g + (sorte() - 0.5) * 0.2 * g
    const y = balcao.y + balcao.height / 2 + 0.7 * g + (n % POR_COLUNA) * PASSO_DA_FILA * g
    const ponto = { x, y }
    if (pontoQueServe(sala, ponto, folga, aceita)) return { ponto, olha: -Math.PI / 2, esperaMs: ESPERA_ASSISTINDO_MS }
  }
  return null
}

/**
 * Para onde o figurante vai agora, pelo que a área faz; `null` = nem passear dá (sala sem ponto livre). `aceita` é o
 * trecho que ele alcança (ou, ao nascer, o pedaço da porta): o ponto fora dele não serve. Ausente = todo ponto livre.
 */
export function alvoDoFazer(map: MapData, sala: SalaDaVida, fazer: FazerDaGente, folga: number, sorte: Sorte, vez: number, aceita?: AceitaPonto): AlvoDoFazer | null {
  const doFazer =
    fazer === 'assiste' ? assistir(map, sala, folga, sorte, aceita) : fazer === 'trabalha' ? trabalhar(map, sala, folga, sorte, aceita) : fazer === 'fila' ? fila(map, sala, folga, sorte, vez, aceita) : null
  if (doFazer !== null) return doFazer
  const ponto = sortearPontoNaSala(sala, folga, sorte, aceita)
  return ponto === null ? null : { ponto }
}
