/**
 * As VERSÕES da pilha torta de caixotes (22/12/2026, item 16 do goal): a 1ª, o trio em estrela, é o desenho de
 * `../pilhaTortaDeCaixotes.ts`. Cada monte é a lista das coisas dele, do chão para o alto; quem desenha é `montarMonte`.
 *
 * - QUINA: sete caixotes com o lado de cima e o da esquerda retos, para encostar no canto da sala; a frente desce em degraus.
 * - TORRE: quatro caixotes cada vez menores, cada um num giro e mais para o canto da luz, e dois caídos ao pé.
 * - COM BARRIS: caixotes e dois barris em pé, um em cada ponta do monte.
 * - SAQUEADA: três caixotes abertos com a palha para fora, uma tampa atravessada por cima e outra no chão, sem uma tábua.
 */
import { montarMonte, type Coisa } from '../pilhaTortaDeCaixotes'
import type { VersoesDesenhadas } from '.'

const QUINA: readonly Coisa[] = [
  { tipo: 'cruz', x: -0.62, y: -0.567, meio: 0.424, topo: 0.5, tom: 0.8 },
  { tipo: 'travessas', x: 0.07, y: -0.623, meio: 0.368, topo: 0.45, tom: 0.82, escura: true },
  { tipo: 'cruz', x: 0.678, y: -0.679, meio: 0.312, topo: 0.4, tom: 0.92 },
  { tipo: 'travessas', x: -0.66, y: 0.234, meio: 0.379, topo: 0.42, tom: 0.88 },
  { tipo: 'aberto', x: 0.02, y: 0.2, ang: 0.26, meio: 0.41, topo: 0.44, tom: 0.92, escura: true, palha: true },
  { tipo: 'cruz', x: -0.33, y: -0.2, ang: 0.46, meio: 0.346, topo: 0.95, degrau: 0.45, tom: 1.03 },
  { tipo: 'travessas', x: 0.38, y: -0.4, ang: -0.34, meio: 0.3, topo: 0.85, degrau: 0.4, tom: 1.02 },
]

const TORRE: readonly Coisa[] = [
  { tipo: 'travessas', x: 0.65, y: -0.52, ang: 0.5, meio: 0.27, topo: 0.32, tom: 0.96 },
  { tipo: 'cruz', x: 0.13, y: 0.16, ang: -0.1, meio: 0.58, topo: 0.36, tom: 0.76, escura: true },
  { tipo: 'travessas', x: 0.03, y: 0.04, ang: 0.24, meio: 0.5, topo: 0.62, degrau: 0.26, tom: 0.86 },
  { tipo: 'cruz', x: -0.08, y: -0.1, ang: -0.3, meio: 0.42, topo: 0.84, degrau: 0.24, tom: 0.96, escura: true },
  { tipo: 'cruz', x: -0.17, y: -0.24, ang: 0.36, meio: 0.33, topo: 1.02, degrau: 0.2, tom: 1.04 },
  { tipo: 'aberto', x: -0.66, y: 0.6, ang: -0.28, meio: 0.28, topo: 0.32, tom: 0.98 },
]

const COM_BARRIS: readonly Coisa[] = [
  { tipo: 'cruz', x: -0.5, y: -0.38, ang: 0.07, meio: 0.48, topo: 0.5, tom: 0.84 },
  { tipo: 'travessas', x: 0.3, y: -0.5, ang: -0.16, meio: 0.42, topo: 0.46, tom: 0.86, escura: true },
  { tipo: 'barril', x: -0.62, y: 0.55, ang: 0.5, meio: 0.36, topo: 0.6, tom: 1 },
  { tipo: 'cruz', x: 0.09, y: 0.34, ang: 0.34, meio: 0.45, topo: 0.55, degrau: 0.1, tom: 0.98 },
  { tipo: 'barril', x: 0.7, y: 0.16, ang: -0.7, meio: 0.36, topo: 0.62, tom: 1.02, escura: true },
  { tipo: 'travessas', x: -0.1, y: -0.32, ang: -0.52, meio: 0.32, topo: 0.92, degrau: 0.42, tom: 1.03 },
]

const SAQUEADA: readonly Coisa[] = [
  { tipo: 'palha', x: 0.24, y: 0.72, ang: 0.5, meio: 0.32, topo: 0, tom: 0.9 },
  { tipo: 'aberto', x: -0.52, y: -0.36, ang: -0.14, meio: 0.47, topo: 0.5, tom: 0.88, palha: true },
  { tipo: 'aberto', x: 0.35, y: -0.4, ang: 0.26, meio: 0.43, topo: 0.46, tom: 0.92, escura: true },
  { tipo: 'aberto', x: -0.28, y: 0.52, ang: 0.4, meio: 0.36, topo: 0.4, tom: 1, palha: true },
  { tipo: 'tampa', x: 0.54, y: 0.46, ang: 0.5, meio: 0.36, topo: 0.05, tom: 0.96, falta: 3 },
  { tipo: 'tampa', x: -0.08, y: -0.24, ang: -0.6, meio: 0.4, topo: 0.55, degrau: 0.08, tom: 1.02, falta: -1 },
]

export const versoesDaPilhaTortaDeCaixotes: VersoesDesenhadas = {
  quina: (c, cena) => montarMonte(c, cena, QUINA),
  torre: (c, cena) => montarMonte(c, cena, TORRE),
  comBarris: (c, cena) => montarMonte(c, cena, COM_BARRIS),
  saqueada: (c, cena) => montarMonte(c, cena, SAQUEADA),
}
