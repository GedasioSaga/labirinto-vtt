/**
 * OS PORTÕES DA MURALHA (P32), por cima da passarela: a porta de verdade está embaixo dela, onde ninguém a veria. Aberto, só
 * a fenda por onde a grade desce, que o pintor já fez; fechado, a grade de ferro; trancado, a grade com o cadeado. O mesmo
 * desenho no editor, na tela da jogadora e na imagem.
 */
import type { Graphics } from 'pixi.js'
import type { PortaoDePe } from '../../regras/cidade/portoes'
import { FENDA_DA_GRADE } from '../../texturas/cidade/pintorDaMuralha'
import { SELECTION_COLOR } from '../constants'
import { DOOR_LOCKED_COLOR, DOOR_PADLOCK_FILL } from '../drawDoors'

const FERRO = 0x3b3f46
const FERRO_CLARO = 0x8d949d
/** Medidas em casas da grade da cidade. */
const GROSSURA_DA_GRADE = 0.62
const ENTRE_BARRAS = 0.42
const BARRA = 0.13
const MOLDURA = 0.12
/** Quanto a grade fica para dentro do vão, de cada lado. */
const FOLGA_DO_BATENTE = 0.3
const CADEADO = 0.5

/** Desenha os portões em `g`, em casas da grade da cidade. `escolhido` = o que está na mão do mestre. */
export function desenharPortoes(g: Graphics, portoes: readonly PortaoDePe[], escolhido: string | null = null): void {
  g.clear()
  for (const { parede, x, y, giro, vao, largura } of portoes) {
    const [ux, uy] = [Math.cos(giro), Math.sin(giro)]
    const ponto = (u: number, v: number): { x: number; y: number } => ({ x: x + u * ux - v * uy, y: y + u * uy + v * ux })
    const caixa = (u0: number, v0: number, u1: number, v1: number): { x: number; y: number }[] => [ponto(u0, v0), ponto(u1, v0), ponto(u1, v1), ponto(u0, v1)]
    const meia = Math.max(0.4, vao / 2 - FOLGA_DO_BATENTE)
    if (parede.door?.open === false) {
      const [v0, v1] = [FENDA_DA_GRADE - GROSSURA_DA_GRADE / 2, FENDA_DA_GRADE + GROSSURA_DA_GRADE / 2]
      g.poly(caixa(-meia, v0, meia, v1)).fill({ color: 0x15171a, alpha: 0.78 })
      const quantas = Math.max(2, Math.round((meia * 2) / ENTRE_BARRAS))
      for (let k = 0; k <= quantas; k += 1) {
        const u = -meia + (k / quantas) * meia * 2
        g.poly(caixa(u - BARRA / 2, v0, u + BARRA / 2, v1)).fill(FERRO_CLARO)
      }
      for (const v of [v0, v1 - MOLDURA]) g.poly(caixa(-meia, v, meia, v + MOLDURA)).fill(FERRO)
      if (parede.door.locked) {
        const c = CADEADO
        const alca = ponto(0, FENDA_DA_GRADE - c * 0.42)
        g.circle(alca.x, alca.y, c * 0.42).stroke({ width: 0.13, color: DOOR_LOCKED_COLOR })
        g.poly(caixa(-c * 0.62, FENDA_DA_GRADE - c * 0.4, c * 0.62, FENDA_DA_GRADE + c * 0.62)).fill(DOOR_PADLOCK_FILL).stroke({ width: 0.13, color: DOOR_LOCKED_COLOR })
      }
    }
    if (parede.id === escolhido) g.poly(caixa(-vao / 2, -largura / 2 - 0.4, vao / 2, largura / 2 + 0.4)).stroke({ width: 0.2, color: SELECTION_COLOR })
  }
}
