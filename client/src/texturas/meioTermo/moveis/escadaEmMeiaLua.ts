/**
 * ESCADARIA EM MEIA-LUA (22/12/2026, item 16 do goal, família Muro de castelo): os degraus que se abrem em leque a partir de
 * uma porta, vistos de cima.
 *
 * ONDE VAI: a linha da parede é o lado de CIMA da pegada. O degrau mais alto é a SOLEIRA, uma fileira reta de lajes que encosta
 * na parede, da largura de uma porta; os outros dão a volta nela, um por fora do outro, cada um um tom mais escuro.
 *
 * ESTICAR É GANHAR DEGRAU: o degrau tem sempre perto de 0,4 casa de fundo, e a pegada maior leva mais deles (o estrado em
 * meia-lua só engorda os três que tem). As pedras são as de `apoioDasFiadasEmArco.ts`.
 *
 * Como lê a 25% de zoom: um leque claro no alto que escurece para fora, com um fio de luz em cada beira.
 */
import { hash } from '../../ruido'
import type { Forma, Ponto } from './formas'
import { contato, ruido, type Cena } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { liso, luzNaCoisa } from './apoioDosLivrosEPapeis'
import { levada } from './apoioDosCaixotes'
import { ESCURO_DA_PEDRA } from './apoioDasReferencias'
import { bloco, paraBaixo, porPedraTalhada, tonsDaRuina } from './apoioDaRuinaDePedra'
import { gastoDaPedra, limitar, vezes } from './apoioDosArcosDePedra'
import { formaEmArco, texturaEmArco, type Fiada, type PisoEmArco, type Volta } from './apoioDasFiadasEmArco'
import { daFace } from './apoioDoMuroDeCastelo'
import type { TonsDaPedra } from './pedraPartida'

/** Quanto do espelho do último degrau aparece no pé da tela (px): a pegada guarda este tanto em volta. */
export const PE = 2.8
/** O tom do piso, do degrau de cima ao de baixo, e o da soleira. */
const TOM_DE_CIMA = 0.52
const TOM_DE_BAIXO = -0.5
const TOM_DA_SOLEIRA = 0.4

export interface Escada {
  readonly feitio: Volta['feitio']
  /** O fundo da soleira, o de um degrau e o comprimento de uma pedra dele (px). */
  readonly soleira: number
  readonly degrau: number
  readonly pedra: number
  /** Quanto da largura é da soleira, no mínimo, e até quanto os arcos podem se abrir de lado (1 = redondos). */
  readonly porta: number
  readonly abre: number
  readonly sem: number
}

export interface EscadaPosta {
  readonly volta: Volta
  /** Da soleira à beira do último degrau (px) e quantos degraus são. */
  readonly raio: number
  readonly quantos: number
  readonly tons: TonsDaPedra
}

/** A medida da escada na pegada: quantos degraus cabem e o tanto que os arcos se apertam para a soleira ter a largura da porta. */
export function medirEscada(c: ContextoDoMovel, q: Escada): EscadaPosta {
  const largo = q.feitio === 'quarto' ? c.w - PE : c.hw - PE
  const raio = c.h - PE - q.soleira
  const kx = limitar((largo * (1 - q.porta)) / raio, 0.3, q.abre)
  return {
    volta: { x0: q.feitio === 'quarto' ? -c.hw : 0, y0: -c.hh, a: largo - kx * raio, s: q.soleira, kx, feitio: q.feitio },
    raio,
    quantos: Math.max(2, Math.round(raio / q.degrau)),
    tons: tonsDaRuina(c.m.pedra),
  }
}

/** Os degraus, do de cima ao de baixo, cada um um tom mais escuro. */
export function degrausEmArco(quantos: number, de: number, ate: number, pedra: number): Fiada[] {
  return Array.from({ length: quantos }, (_, i): Fiada => ({
    ate: de + ((ate - de) * (i + 1)) / quantos,
    tom: TOM_DE_CIMA + ((TOM_DE_BAIXO - TOM_DE_CIMA) * i) / Math.max(1, quantos - 1),
    degrau: true,
    pedra,
  }))
}

/** O corpo da escada: a sombra no chão, o espelho do último degrau e o piso de fiadas. */
export function porDegraus(c: ContextoDoMovel, cena: Cena, volta: Volta, fiadas: readonly Fiada[], tons: TonsDaPedra, o: Pick<PisoEmArco, 'sem' | 'sobPatamar' | 'gasto' | 'faltam' | 'riscos' | 'musgos'>): void {
  const forma = formaEmArco(volta, fiadas[fiadas.length - 1].ate)
  // No meio da sala o espelho aparece em qualquer giro; encostada, de costas para quem olha, embaixo dela está a parede.
  const [dx, dy] = volta.feitio === 'inteira' ? paraBaixo(c.giro).map((v) => v * PE) : daFace(c.giro, PE)
  const pe: Forma = levada(forma, { x: dx, y: dy, ang: 0 })
  cena.sombras.push(contato(pe, 0.34), { forma: pe, z: 9, forca: 0.34, suave: 1.8 })
  cena.partes.push(
    c.peca(pe, liso(vezes(tons[0], 0.74)), { bisel: 0, contorno: 0.1, semente: o.sem, textura: (_u, _v, x, y, _p, s) => { s[3] += ruido(x * 0.3, y * 0.3) * 0.2 } }),
    c.peca(forma, c.m.pedra, { tabua: 0, bisel: 0, contorno: 0.08, semente: 1 + (o.sem % 997), textura: texturaEmArco(c, { volta, fiadas, tons, ...o }) }),
  )
}

/** Meia junta da soleira (px), a largura de uma laje dela e o fundo a partir do qual ela ganha outra fileira. */
const MEIA_JUNTA = 0.45
const LAJE = 24
const FILEIRA = 32

/** A soleira: uma ou duas fileiras de lajes retas, rentes à parede, as mais claras da escada. */
export function porSoleira(c: ContextoDoMovel, cena: Cena, { volta, tons }: EscadaPosta, sem: number, gasto = 0.3): void {
  const [x0, x1] = volta.feitio === 'quarto' ? [volta.x0, volta.x0 + volta.a] : [volta.x0 - volta.a, volta.x0 + volta.a]
  const filas = Math.max(1, Math.round(volta.s / FILEIRA))
  const laje = Math.max(LAJE, (volta.s / filas) * 0.95)
  const luz = luzNaCoisa(c.giro, 0)
  for (let f = 0; f < filas; f += 1) {
    const [ya, yb] = [volta.y0 + (volta.s * f) / filas, volta.y0 + (volta.s * (f + 1)) / filas]
    const quantas = Math.max(1, Math.round((x1 - x0) / laje) + (f % 2))
    const corte = (k: number): number => x0 + ((x1 - x0) * k) / quantas + (k === 0 || k === quantas ? 0 : (hash(k, sem + f, 4851) - 0.5) * 5)
    for (let k = 0; k < quantas; k += 1) {
      const [xa, xb] = [corte(k) + MEIA_JUNTA, corte(k + 1) - MEIA_JUNTA]
      const [ma, mb] = [(xb - xa) / 2, (yb - ya) / 2 - MEIA_JUNTA]
      const daqui = sem + f * 11 + k
      const g = gastoDaPedra(ma, mb, daqui, luz, tons, gasto)
      const pontos: Ponto[] = bloco(ma, mb, daqui, 0.35)
      porPedraTalhada(c, cena, { x: (xa + xb) / 2, y: (ya + yb) / 2, ang: 0, pontos, tons, mat: c.m.pedra, sem: daqui, luz: TOM_DA_SOLEIRA, chanfro: 1.05, canto: 0.8, roida: 0.35, lascas: g.lascas, riscos: g.riscos })
    }
  }
}

/** A escada de sempre: o fundo de um degrau (px), que é o que a esticada respeita, e a soleira de uma porta. */
export const DE_QUATRO: Escada = { feitio: 'meia', soleira: 17, degrau: 23, pedra: 33, porta: 0.26, abre: 1.05, sem: 201 }

export const montarEscadaEmMeiaLua: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DA_PEDRA
  const posta = medirEscada(c, DE_QUATRO)
  porDegraus(c, cena, posta.volta, degrausEmArco(posta.quantos, 0, posta.raio, DE_QUATRO.pedra), posta.tons, { sem: DE_QUATRO.sem, sobPatamar: true })
  porSoleira(c, cena, posta, 230)
}
