import type { Graphics } from 'pixi.js'
import type { Prop } from '../types/map'
import { rotationToRadians } from '../lib/itemTransform'

/*
 * O COFRE ABERTO NO MAPA (23/12/2026): o vão escuro na frente, com um brilho do que está dentro, e a porta de ferro virada
 * para fora na dobradiça da direita. Desenho por cima da arte do cofre (`texturas/meioTermo/moveis/cofre.ts`), que é
 * fechada; o baú aberto segue como sempre, sem marca. Sai quase todo dentro da pegada do cofre, para não cobrir a ficha
 * que está na frente dele. No mestre vale o `conteudo.aberto`; na jogadora, o `abrivel` do recorte.
 */

const FERRO = 0x59636a
const FERRO_CLARO = 0x87929a
const CONTORNO = 0x1d2023
const VAO = 0x121416
const LATAO = 0xe0a44a
const BRILHO = 0xf2c14e

/** Em fração da largura e da altura do cofre, com o meio dele em 0: a porta desenhada na frente vai de -PORTA a +PORTA. */
const PORTA = 0.37
const TOPO_DO_VAO = 0.24
const FRENTE = 0.5
/** A folha aberta: até onde a ponta dela vai, para a direita e para a frente da dobradiça. */
const PONTA_X = 0.2
const PONTA_Y = 0.34
const GROSSURA_DA_FOLHA = 0.085

export function ehCofreAberto(prop: Pick<Prop, 'mobilia' | 'abrivel' | 'conteudo'>): boolean {
  return prop.mobilia === 'cofre' && (prop.abrivel === 'aberto' || prop.conteudo?.aberto !== undefined)
}

export function desenharCofreAberto(g: Graphics, prop: Pick<Prop, 'x' | 'y' | 'width' | 'height' | 'rotation'>): void {
  const angulo = rotationToRadians(prop.rotation)
  const [cos, sen] = [Math.cos(angulo), Math.sin(angulo)]
  const { width: w, height: h } = prop
  /** Da fração da pegada ao mapa, já girado. */
  const ponto = (fx: number, fy: number): [number, number] => [prop.x + fx * w * cos - fy * h * sen, prop.y + fx * w * sen + fy * h * cos]
  const forma = (...pontos: [number, number][]): number[] => pontos.flatMap(([fx, fy]) => ponto(fx, fy))
  const fio = Math.max(1, Math.min(w, h) * 0.03)

  g.poly(forma([-PORTA, TOPO_DO_VAO], [PORTA, TOPO_DO_VAO], [PORTA, FRENTE], [-PORTA, FRENTE])).fill({ color: VAO }).stroke({ width: fio, color: CONTORNO })
  // A prateleira e o brilho do que está guardado.
  g.poly(forma([-PORTA + 0.06, FRENTE - 0.09], [PORTA - 0.06, FRENTE - 0.09], [PORTA - 0.06, FRENTE - 0.05], [-PORTA + 0.06, FRENTE - 0.05])).fill({ color: BRILHO, alpha: 0.75 })
  g.poly(forma([-PORTA + 0.03, TOPO_DO_VAO + 0.03], [PORTA - 0.03, TOPO_DO_VAO + 0.03], [PORTA - 0.09, FRENTE - 0.03], [-PORTA + 0.09, FRENTE - 0.03])).fill({ color: BRILHO, alpha: 0.16 })
  // A folha, da dobradiça para fora.
  const [hx, hy] = [PORTA, FRENTE - 0.02]
  g.poly(forma([hx - GROSSURA_DA_FOLHA, hy], [hx + GROSSURA_DA_FOLHA * 0.6, hy - 0.05], [hx + PONTA_X, hy + PONTA_Y - 0.06], [hx + PONTA_X - GROSSURA_DA_FOLHA * 1.5, hy + PONTA_Y]))
    .fill({ color: FERRO })
    .stroke({ width: fio, color: CONTORNO, join: 'round' })
  const [ax, ay] = ponto(hx, hy + 0.03)
  const [bx, by] = ponto(hx + PONTA_X - 0.04, hy + PONTA_Y - 0.07)
  g.moveTo(ax, ay).lineTo(bx, by).stroke({ width: fio, color: FERRO_CLARO })
  const [dx, dy] = ponto(hx, hy)
  g.circle(dx, dy, Math.min(w, h) * 0.05).fill({ color: LATAO }).stroke({ width: fio * 0.7, color: CONTORNO })
}
