/**
 * A TINTA DO CANHÃO: as cores do protótipo aprovado (`docs/design/imersao/canhao/mira.js`), o traço com contorno escuro
 * por baixo (lê em qualquer chão, no claro e no breu) e as nuvens pintadas uma vez (`efeitos.js:16-42`), que o tiro só
 * carimba: um estouro tem até 60 nuvens, e um degradê novo para cada uma custaria o quadro.
 */
import type { Ponto } from '../../regras/canhao'

export const LATAO = '#f3ba66'
export const BRASA = '#f0796c'
export const TINTA = 'rgba(12, 12, 14, 0.72)'
export const CREME = '#eceae4'
/** O creme da seta de entrada e do anel que fecha. */
export const MARFIM = '#fff1d2'
export const VOLTA = Math.PI * 2

/** A câmera do mapa: o canto do mundo na tela e a escala, em px. */
export interface Camera {
  readonly x: number
  readonly y: number
  readonly escala: number
}

export const naTela = (cam: Camera, p: Ponto): Ponto => ({ x: cam.x + p.x * cam.escala, y: cam.y + p.y * cam.escala })
/** O tamanho de uma casa na tela em que o protótipo foi aprovado, em px, e até quanto o efeito cresce para chegar nele. */
const CASA_DO_PROTOTIPO_PX = 34
const CRESCE_ATE = 1.35
/**
 * Os px por casa do fogo, da fumaça e do clarão. A vista aberta para caber o alcance encolhe as casas, e o tiro encolhia junto:
 * aqui ele fica do tamanho que tinha no protótipo, até um terço maior que a casa. O círculo da área continua na medida do mapa.
 */
export const escalaDoEfeito = (z: number): number => Math.max(z, Math.min(CASA_DO_PROTOTIPO_PX, z * CRESCE_ATE))
export const limitar = (v: number, de: number, ate: number): number => Math.min(ate, Math.max(de, v))

type Pincel = CanvasRenderingContext2D

/** Traço com contorno escuro por baixo. `alfa` multiplica a força que o contexto já tem. */
export function risco(c: Pincel, cor: string, largura: number, faz: (c: Pincel) => void, alfa = 1): void {
  const antes = c.globalAlpha
  c.globalAlpha = antes * alfa
  c.beginPath()
  faz(c)
  c.strokeStyle = TINTA
  c.lineWidth = largura + 2.4
  c.stroke()
  c.strokeStyle = cor
  c.lineWidth = largura
  c.stroke()
  c.globalAlpha = antes
}

/** Uma sequência de 0 a 1 que se repete igual para a mesma semente (mulberry32): o mesmo tiro é igual em toda tela. */
export function sorteio(semente: number): () => number {
  let s = semente >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function sementeDe(texto: string): number {
  let h = 2166136261
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 16777619)
  return h >>> 0
}

export type Nuvem = 'fumaca' | 'escura' | 'rolo' | 'poeira' | 'fogo' | 'brasa' | 'acesa'

interface TintaDaNuvem {
  readonly cor: readonly [number, number, number]
  readonly semente: number
  readonly mole: number
}

const TINTA_DA_NUVEM: Readonly<Record<Nuvem, TintaDaNuvem>> = {
  fumaca: { cor: [206, 200, 190], semente: 3, mole: 0.34 },
  escura: { cor: [54, 48, 50], semente: 5, mole: 0.55 },
  /** A fumaça da queda no escuro: cinza quente, para aparecer em cima do preto. */
  rolo: { cor: [104, 90, 84], semente: 13, mole: 0.4 },
  poeira: { cor: [186, 170, 140], semente: 7, mole: 0.52 },
  fogo: { cor: [255, 168, 70], semente: 9, mole: 0.5 },
  brasa: { cor: [240, 96, 40], semente: 11, mole: 0.5 },
  /** O fogo que ilumina a fumaça por baixo, na queda no escuro: somado ao cinza dela dá laranja, sem ir para o rosa. */
  acesa: { cor: [186, 78, 14], semente: 17, mole: 0.5 },
}
const LADO_DA_NUVEM = 96
const LADO_DA_MARCA = 160

const pintadas = new Map<Nuvem | 'marca', HTMLCanvasElement | null>()

function telaPintada(lado: number, pinta: (c: Pincel) => void): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null
  const tela = document.createElement('canvas')
  tela.width = lado
  tela.height = lado
  const c = tela.getContext('2d')
  if (c === null) return null
  pinta(c)
  return tela
}

function pintarNuvem(nome: Nuvem): HTMLCanvasElement | null {
  const { cor, semente, mole } = TINTA_DA_NUVEM[nome]
  const r = sorteio(semente)
  return telaPintada(LADO_DA_NUVEM, (c) => {
    for (let i = 0; i < 16; i++) {
      const a = r() * VOLTA
      const d = Math.sqrt(r()) * 24
      const q = 12 + r() * 14
      const x = 48 + Math.cos(a) * d
      const y = 48 + Math.sin(a) * d
      const tom = r() * 24 - 12
      const rgb = cor.map((v) => Math.round(limitar(v + tom, 0, 255))).join(',')
      const g = c.createRadialGradient(x - q * 0.2, y - q * 0.25, 0, x, y, q)
      g.addColorStop(0, `rgba(${rgb},${mole})`)
      g.addColorStop(0.55, `rgba(${rgb},${mole * 0.55})`)
      g.addColorStop(1, `rgba(${rgb},0)`)
      c.fillStyle = g
      c.fillRect(0, 0, LADO_DA_NUVEM, LADO_DA_NUVEM)
    }
  })
}

/** A marca que o tiro deixa no chão: o miolo queimado e os riscos para fora (`efeitos.js:34-41`). */
function pintarMarca(): HTMLCanvasElement | null {
  const r = sorteio(23)
  return telaPintada(LADO_DA_MARCA, (c) => {
    const g = c.createRadialGradient(80, 80, 6, 80, 80, 74)
    g.addColorStop(0, 'rgba(14,11,12,0.86)')
    g.addColorStop(0.45, 'rgba(22,18,18,0.6)')
    g.addColorStop(1, 'rgba(22,18,18,0)')
    c.fillStyle = g
    c.fillRect(0, 0, LADO_DA_MARCA, LADO_DA_MARCA)
    c.lineCap = 'round'
    for (let i = 0; i < 26; i++) {
      const a = r() * VOLTA
      const d = 26 + r() * 48
      c.strokeStyle = `rgba(16,13,13,${0.16 + r() * 0.3})`
      c.lineWidth = 1 + r() * 5
      c.beginPath()
      c.moveTo(80 + Math.cos(a) * 16, 80 + Math.sin(a) * 16)
      c.lineTo(80 + Math.cos(a) * d, 80 + Math.sin(a) * d)
      c.stroke()
    }
  })
}

function pintada(nome: Nuvem | 'marca'): HTMLCanvasElement | null {
  const pronta = pintadas.get(nome)
  if (pronta !== undefined) return pronta
  const nova = nome === 'marca' ? pintarMarca() : pintarNuvem(nome)
  pintadas.set(nome, nova)
  return nova
}

/** Pinta as nuvens antes do primeiro estouro: ele não engasga. Quem chama é o palco, ao nascer. */
export function aquecerAsNuvens(): void {
  for (const nome of ['fumaca', 'escura', 'rolo', 'poeira', 'fogo', 'brasa', 'acesa', 'marca'] as const) pintada(nome)
}

/** Uma nuvem de raio `r`. Sem o carimbo (sem tela onde pintar), um degradê da mesma cor. */
export function carimbar(c: Pincel, nome: Nuvem, x: number, y: number, r: number, giro: number, alfa: number): void {
  if (alfa <= 0.002 || r <= 0.5) return
  const tela = pintada(nome)
  if (tela !== null) {
    const antes = c.globalAlpha
    c.globalAlpha = antes * Math.min(alfa, 1)
    c.translate(x, y)
    c.rotate(giro)
    c.drawImage(tela, -r, -r, r * 2, r * 2)
    c.rotate(-giro)
    c.translate(-x, -y)
    c.globalAlpha = antes
    return
  }
  const rgb = TINTA_DA_NUVEM[nome].cor.join(', ')
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, `rgba(${rgb}, ${alfa})`)
  g.addColorStop(1, `rgba(${rgb}, 0)`)
  c.fillStyle = g
  c.beginPath()
  c.arc(x, y, r, 0, VOLTA)
  c.fill()
}

export function carimbarMarca(c: Pincel, x: number, y: number, r: number, giro: number, alfa: number): void {
  const tela = pintada('marca')
  if (tela === null || alfa <= 0.01) return
  c.save()
  c.globalAlpha *= Math.min(alfa, 1)
  c.translate(x, y)
  c.rotate(giro)
  c.drawImage(tela, -r, -r, r * 2, r * 2)
  c.restore()
}
