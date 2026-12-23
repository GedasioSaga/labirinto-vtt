import { type GestoDoPreparo } from '../../../regras/alquimia/tabela'
import { TIGELA, type EventoDaEtapa } from '../sim'
import { claro, escuro, roda, corDaMistura, type Pincel, TAU } from './pincel'
import { fundo } from './fundos'

/** O QUE VOA: pó, respingo e fagulha (só enfeite; o sorteio é da tela), e a camada de pó que fica no pilão. */

interface Particula {
  x: number
  y: number
  vx: number
  vy: number
  v: number
  dura: number
  g: number
  r: number
  cor: string
  a?: number
  cresce?: number
}
type ParticulaSolta = Partial<Particula> & Pick<Particula, 'x' | 'y' | 'cor'>

let particulas: Particula[] = []

const solta = (n: number, faz: (i: number) => ParticulaSolta): void => {
  for (let i = 0; i < n && particulas.length < 160; i += 1) particulas.push({ v: 0, dura: 0.6, g: 0, r: 2, vx: 0, vy: 0, ...faz(i) })
}

export function anda(dt: number): void {
  for (const p of particulas) {
    p.v += dt
    p.vy += p.g * dt
    p.x += p.vx * dt
    p.y += p.vy * dt
  }
  particulas = particulas.filter((p) => p.v < p.dura)
}

export function pintaParticulas(c: Pincel): void {
  for (const p of particulas) {
    const t = p.v / p.dura
    c.globalAlpha = (p.a ?? 0.9) * (1 - t)
    c.fillStyle = p.cor
    roda(c, p.x, p.y, p.r * (1 + (p.cresce ?? 0) * t))
    c.fill()
  }
  c.globalAlpha = 1
}

export let poCamada: HTMLCanvasElement | null = null

export function comeca(tipo: GestoDoPreparo, escala: number): void {
  particulas = []
  if (tipo === 'moer') {
    poCamada = document.createElement('canvas')
    poCamada.width = 480
    poCamada.height = 480
  }
  fundo(tipo, escala)
}

/** O que cada evento da simulação faz na tela. */
export function reage(ev: EventoDaEtapa, ids: readonly string[], calmo: boolean): void {
  const { x = 0, y = 0 } = ev
  const cor = corDaMistura(ids), n = calmo ? 0.3 : 1, r = Math.random
  if (ev.tipo === 'po') solta(12 * n, () => ({ x: x, y: y, vx: (r() - 0.5) * 150, vy: (r() - 0.5) * 150, r: 3, cor: claro(cor, 0.2), dura: 0.5, a: 0.6, cresce: 2 }))
  if (ev.tipo === 'quebrou') solta(16 * n, () => ({ x: x, y: y, vx: (r() - 0.5) * 320, vy: (r() - 0.5) * 320, r: 3.4, cor: r() < 0.5 ? '#2c1c12' : '#6f7a35', dura: 0.55 }))
  if (ev.tipo === 'limpo') solta(8 * n, () => ({ x: x + (r() - 0.5) * 20, y: y, vx: (r() - 0.5) * 90, vy: -60 - r() * 90, g: 420, r: 2.4, cor: claro(cor, 0.35), dura: 0.45 }))
  if (ev.tipo === 'turvo') solta(14 * n, () => ({ x: x + (r() - 0.5) * 30, y: y, vx: (r() - 0.5) * 130, vy: -40 - r() * 60, r: 5, cor: '#4a4230', dura: 0.8, a: 0.7, cresce: 1.4 }))
  if (ev.tipo === 'chao') solta(5 * n, () => ({ x: x, y: y, vx: (r() - 0.5) * 140, vy: -30 - r() * 50, g: 380, r: 2, cor: ev.turvo ? '#5a503a' : cor, dura: 0.35 }))
  if (ev.tipo === 'avisaFogo') solta(18 * n, () => ({ x: 480 + (r() - 0.5) * 44, y: 484, vx: (r() - 0.5) * 100, vy: -120 - r() * 150, g: 130, r: 1.9, cor: '#ffce7a', dura: 0.7 }))
  if (ev.tipo === 'derramou') solta(22 * n, () => ({ x: x + (r() - 0.5) * 30, y: y, vx: (r() - 0.5) * 120, vy: -20 + r() * 60, g: 520, r: 5, cor: claro(cor, 0.5), dura: 0.75, a: 0.8 }))
  if (ev.tipo === 'grumo') solta(3, () => ({ x: TIGELA.x + (r() - 0.5) * 120, y: TIGELA.y + (r() - 0.5) * 120, r: 6, cor: escuro(cor, 0.45), dura: 0.4, cresce: 1 }))
  if (ev.tipo === 'respingo')
    solta(5 * n, () => {
      const a = r() * TAU
      return { x: TIGELA.x + Math.cos(a) * 165, y: TIGELA.y + Math.sin(a) * 165, vx: Math.cos(a) * 170, vy: Math.sin(a) * 170, r: 3.4, cor, dura: 0.4 }
    })
  if (ev.tipo === 'talha') solta(8 * n, () => ({ x: TIGELA.x + (r() - 0.5) * 190, y: TIGELA.y + (r() - 0.5) * 190, r: 8, cor: '#4e4530', dura: 0.6, a: 0.6, cresce: 1.4 }))
}

/** Fechou o preparo: o que ainda voava some. */
export function limpar(): void {
  particulas = []
  poCamada = null
}
