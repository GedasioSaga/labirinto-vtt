/**
 * A ARTE DO LABIRINTO DA BOLINHA (28/11), toda nossa e em SVG: a mesa escura
 * por baixo (`urlDaMesaDaBolinha`), a caixa com o labirinto (`urlDaCaixa`: a
 * borda entalhada com cantoneiras, o fundo, as paredes em relevo, os buracos, a
 * saída de latão e a marca do começo) e a bolinha de aço com o reflexo
 * (`urlDaBola`). Unidades do quadro (1600 x 1000), como os outros puzzles; as
 * URLs ficam em cache. Nada de filtro de desfoque: as sombras são camadas
 * translúcidas, que pintam rápido.
 */
import type { MaterialDaBolinha } from '../tipos'
import type { Labirinto } from './bolinha'
import { BIT_DA_DIRECAO } from './bolinha'

export const LARGURA_DO_QUADRO = 1600
export const ALTURA_DO_QUADRO = 1000
/** A caixa no quadro, a grossura da borda e o lado do fundo (onde ficam as casas). */
export const CAIXA = { x: 352, y: 44, lado: 912 } as const
export const BORDA = 62
export const LADO_DO_FUNDO = CAIXA.lado - 2 * BORDA
/** A coluna dos controles, à direita da caixa, e a legenda, à esquerda. */
export const PAINEL = { x: 1296, y: 150, largura: 268 } as const
export const LEGENDA = { x: 56, y: 360, largura: 262 } as const
/** A bolinha em relação à casa, e onde fica o centro da esfera na arte dela (a sombra sobra embaixo, à direita). */
export const BOLA_NA_CASA = 0.64
export const CENTRO_NA_BOLA = 0.44

interface Paleta {
  borda: [string, string, string]
  veio: string
  fundo: [string, string]
  riscoDoFundo: string
  parede: string
  luzDaParede: string
  canto: [string, string, string]
  aroDaSaida: [string, string, string]
  marca: string
}

const PALETAS: Readonly<Record<MaterialDaBolinha, Paleta>> = {
  madeira: {
    borda: ['#74492a', '#4a2c17', '#2b190c'],
    veio: '#a8774a',
    fundo: ['#c99d66', '#a97a47'],
    riscoDoFundo: '#7d5530',
    parede: '#4b2f19',
    luzDaParede: '#c48d56',
    canto: ['#f6dc97', '#c0923e', '#6c4a1a'],
    aroDaSaida: ['#f8e3a6', '#c69a45', '#6e4c1b'],
    marca: '#6b4526',
  },
  latao: {
    borda: ['#3a3430', '#211d1a', '#110f0d'],
    veio: '#6d655c',
    fundo: ['#d2b064', '#9f7b35'],
    riscoDoFundo: '#7a5d26',
    parede: '#6e5220',
    luzDaParede: '#f4d68e',
    canto: ['#d9dde2', '#8c939b', '#3c4046'],
    aroDaSaida: ['#eef1f4', '#9aa1a9', '#474c52'],
    marca: '#6b5122',
  },
}

const SVG = 'xmlns="http://www.w3.org/2000/svg"'

function emUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

function n(valor: number): string {
  return String(Math.round(valor * 10) / 10)
}

/** O centro de uma casa, nas unidades da caixa (0 a 912). */
export function centroDaCasa(casa: number, lado: number): { x: number; y: number } {
  const passo = LADO_DO_FUNDO / lado
  return { x: BORDA + ((casa % lado) + 0.5) * passo, y: BORDA + (Math.floor(casa / lado) + 0.5) * passo }
}

/** Uma cantoneira de metal num canto da caixa, com dois parafusos. */
function cantoneira(x: number, y: number, sx: number, sy: number): string {
  const p = (dx: number, dy: number) => `${n(x + sx * dx)} ${n(y + sy * dy)}`
  const parafuso = (dx: number, dy: number) => {
    const cx = x + sx * dx
    const cy = y + sy * dy
    return `<circle cx="${n(cx)}" cy="${n(cy)}" r="7" fill="url(#cx-canto)" stroke="#000" stroke-opacity=".45" stroke-width="1.2"/><path d="M${n(cx - 4.5)} ${n(cy + 2)}L${n(cx + 4.5)} ${n(cy - 2)}" stroke="#000" stroke-opacity=".55" stroke-width="1.6"/>`
  }
  return [
    `<path d="M${p(0, 0)}L${p(118, 0)}L${p(118, 30)}L${p(30, 30)}L${p(30, 118)}L${p(0, 118)}Z" fill="#000" opacity=".3" transform="translate(${n(4 * sx)} ${n(6 * sy)})"/>`,
    `<path d="M${p(0, 0)}L${p(118, 0)}L${p(118, 30)}L${p(30, 30)}L${p(30, 118)}L${p(0, 118)}Z" fill="url(#cx-canto)"/>`,
    `<path d="M${p(3, 3)}L${p(115, 3)}M${p(3, 3)}L${p(3, 115)}" stroke="#fff" stroke-opacity=".45" stroke-width="2"/>`,
    parafuso(16, 16),
    parafuso(82, 15),
    parafuso(15, 82),
  ].join('')
}

/** As paredes de dentro: a sombra, o corpo e a luz da aresta de cima e da esquerda (a luz vem do alto, à esquerda). */
function paredes(labirinto: Pick<Labirinto, 'lado' | 'paredes'>, paleta: Paleta): string {
  const { lado } = labirinto
  const passo = LADO_DO_FUNDO / lado
  const t = Math.max(10, passo * 0.16)
  const segmentos: { x: number; y: number; w: number; h: number; deitada: boolean }[] = []
  for (let casa = 0; casa < lado * lado; casa++) {
    const x = casa % lado
    const y = Math.floor(casa / lado)
    const bits = labirinto.paredes[casa] ?? 15
    if ((bits & BIT_DA_DIRECAO.direita) !== 0 && x < lado - 1) {
      const px = BORDA + (x + 1) * passo
      segmentos.push({ x: px - t / 2, y: BORDA + y * passo - t / 2, w: t, h: passo + t, deitada: false })
    }
    if ((bits & BIT_DA_DIRECAO.baixo) !== 0 && y < lado - 1) {
      const py = BORDA + (y + 1) * passo
      segmentos.push({ x: BORDA + x * passo - t / 2, y: py - t / 2, w: passo + t, h: t, deitada: true })
    }
  }
  const raio = n(t * 0.32)
  const sombra = segmentos.map((s) => `<rect x="${n(s.x + t * 0.35)}" y="${n(s.y + t * 0.55)}" width="${n(s.w)}" height="${n(s.h)}" rx="${raio}"/>`).join('')
  const corpo = segmentos.map((s) => `<rect x="${n(s.x)}" y="${n(s.y)}" width="${n(s.w)}" height="${n(s.h)}" rx="${raio}"/>`).join('')
  const luz = segmentos.map((s) => (s.deitada ? `<rect x="${n(s.x + 2)}" y="${n(s.y + 1)}" width="${n(s.w - 4)}" height="${n(t * 0.22)}" rx="${n(t * 0.11)}"/>` : `<rect x="${n(s.x + 1)}" y="${n(s.y + 2)}" width="${n(t * 0.22)}" height="${n(s.h - 4)}" rx="${n(t * 0.11)}"/>`)).join('')
  return [`<g fill="#000" opacity=".3">${sombra}</g>`, `<g fill="${paleta.parede}">${corpo}</g>`, `<g fill="${paleta.luzDaParede}" opacity=".55">${luz}</g>`].join('')
}

function svgDaCaixa(labirinto: Labirinto, material: MaterialDaBolinha): string {
  const paleta = PALETAS[material]
  const { lado } = labirinto
  const passo = LADO_DO_FUNDO / lado
  const fim = CAIXA.lado
  // Os riscos do fundo: o veio da madeira, ou o latão escovado (fios retos).
  let riscos = ''
  for (let i = 0; i < 34; i++) {
    const y = BORDA + 8 + i * (LADO_DO_FUNDO / 34)
    riscos += material === 'madeira' ? `M${BORDA} ${n(y)}C${n(BORDA + 260)} ${n(y - 4 - (i % 3))} ${n(BORDA + 520)} ${n(y + 5)} ${BORDA + LADO_DO_FUNDO} ${n(y - 1)}` : `M${BORDA} ${n(y)}H${BORDA + LADO_DO_FUNDO}`
  }
  const buracos = labirinto.buracos
    .map((casa) => {
      const { x, y } = centroDaCasa(casa, lado)
      const r = passo * 0.34
      return [
        `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r + 3)}" fill="#000" opacity=".25"/>`,
        `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="url(#cx-buraco)"/>`,
        `<path d="M${n(x + r * 0.78)} ${n(y - r * 0.5)}A${n(r * 0.92)} ${n(r * 0.92)} 0 0 1 ${n(x - r * 0.5)} ${n(y + r * 0.78)}" fill="none" stroke="${paleta.luzDaParede}" stroke-opacity=".35" stroke-width="${n(Math.max(1.5, r * 0.1))}"/>`,
      ].join('')
    })
    .join('')
  const saida = (() => {
    const { x, y } = centroDaCasa(labirinto.saida, lado)
    const r = passo * 0.4
    const marcas = [0, 1, 2, 3]
      .map((k) => {
        const a = (k * Math.PI) / 2 + Math.PI / 4
        return `<path d="M${n(x + Math.cos(a) * r * 0.78)} ${n(y + Math.sin(a) * r * 0.78)}L${n(x + Math.cos(a) * r * 0.96)} ${n(y + Math.sin(a) * r * 0.96)}" stroke="#000" stroke-opacity=".45" stroke-width="${n(Math.max(1.4, r * 0.07))}"/>`
      })
      .join('')
    return [
      `<circle cx="${n(x + 3)}" cy="${n(y + 5)}" r="${n(r)}" fill="#000" opacity=".3"/>`,
      `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="url(#cx-aro)"/>`,
      `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 0.66)}" fill="url(#cx-buraco)"/>`,
      `<path d="M${n(x - r * 0.86)} ${n(y - r * 0.2)}A${n(r * 0.88)} ${n(r * 0.88)} 0 0 1 ${n(x - r * 0.2)} ${n(y - r * 0.86)}" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="${n(Math.max(1.4, r * 0.08))}" stroke-linecap="round"/>`,
      marcas,
    ].join('')
  })()
  const comeco = (() => {
    const { x, y } = centroDaCasa(labirinto.inicio, lado)
    const r = passo * 0.3
    return `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="none" stroke="${paleta.marca}" stroke-opacity=".55" stroke-width="${n(Math.max(1.5, r * 0.12))}" stroke-dasharray="${n(r * 0.42)} ${n(r * 0.28)}"/><circle cx="${n(x)}" cy="${n(y)}" r="${n(Math.max(2, r * 0.12))}" fill="${paleta.marca}" opacity=".5"/>`
  })()
  return [
    `<svg ${SVG} viewBox="0 0 ${fim} ${fim}" width="${fim}" height="${fim}">`,
    '<defs>',
    `<linearGradient id="cx-borda" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${paleta.borda[0]}"/><stop offset=".55" stop-color="${paleta.borda[1]}"/><stop offset="1" stop-color="${paleta.borda[2]}"/></linearGradient>`,
    `<linearGradient id="cx-fundo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${paleta.fundo[0]}"/><stop offset="1" stop-color="${paleta.fundo[1]}"/></linearGradient>`,
    `<linearGradient id="cx-canto" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${paleta.canto[0]}"/><stop offset=".5" stop-color="${paleta.canto[1]}"/><stop offset="1" stop-color="${paleta.canto[2]}"/></linearGradient>`,
    `<linearGradient id="cx-aro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${paleta.aroDaSaida[0]}"/><stop offset=".5" stop-color="${paleta.aroDaSaida[1]}"/><stop offset="1" stop-color="${paleta.aroDaSaida[2]}"/></linearGradient>`,
    '<radialGradient id="cx-buraco" cx=".42" cy=".38" r=".62"><stop offset="0" stop-color="#000"/><stop offset=".62" stop-color="#0b0704"/><stop offset="1" stop-color="#2c1d10"/></radialGradient>',
    '<linearGradient id="cx-cima" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".42"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>',
    '<linearGradient id="cx-esq" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".32"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>',
    '</defs>',
    // A borda entalhada: o corpo, o friso e o rebaixo onde o fundo assenta.
    `<rect width="${fim}" height="${fim}" rx="30" fill="url(#cx-borda)"/>`,
    `<rect x="3" y="3" width="${fim - 6}" height="${fim - 6}" rx="28" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="2"/>`,
    `<rect x="20" y="20" width="${fim - 40}" height="${fim - 40}" rx="16" fill="none" stroke="${paleta.veio}" stroke-opacity=".5" stroke-width="2"/>`,
    `<rect x="26" y="26" width="${fim - 52}" height="${fim - 52}" rx="13" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="2"/>`,
    `<rect x="${BORDA - 10}" y="${BORDA - 10}" width="${LADO_DO_FUNDO + 20}" height="${LADO_DO_FUNDO + 20}" rx="9" fill="#120a04"/>`,
    `<path d="M${BORDA - 10} ${BORDA + LADO_DO_FUNDO + 10}H${BORDA + LADO_DO_FUNDO + 10}V${BORDA - 10}" fill="none" stroke="${paleta.veio}" stroke-opacity=".55" stroke-width="2"/>`,
    // O fundo, com o veio (ou o escovado) e a sombra que a borda joga no alto e à esquerda.
    `<rect x="${BORDA}" y="${BORDA}" width="${LADO_DO_FUNDO}" height="${LADO_DO_FUNDO}" fill="url(#cx-fundo)"/>`,
    `<path d="${riscos}" fill="none" stroke="${paleta.riscoDoFundo}" stroke-opacity="${material === 'madeira' ? '.22' : '.16'}" stroke-width="${material === 'madeira' ? '1.6' : '1'}"/>`,
    `<rect x="${BORDA}" y="${BORDA}" width="${LADO_DO_FUNDO}" height="26" fill="url(#cx-cima)"/>`,
    `<rect x="${BORDA}" y="${BORDA}" width="22" height="${LADO_DO_FUNDO}" fill="url(#cx-esq)"/>`,
    comeco,
    buracos,
    saida,
    paredes(labirinto, paleta),
    // As cantoneiras, nos quatro cantos.
    cantoneira(10, 10, 1, 1),
    cantoneira(fim - 10, 10, -1, 1),
    cantoneira(10, fim - 10, 1, -1),
    cantoneira(fim - 10, fim - 10, -1, -1),
    '</svg>',
  ].join('')
}

const caixas = new Map<string, string>()

/** A caixa com o labirinto (a borda, o fundo, as paredes, os buracos, a saída e o começo). */
export function urlDaCaixa(labirinto: Labirinto, material: MaterialDaBolinha): string {
  const chave = `${material}|${labirinto.lado}|${labirinto.paredes.join('.')}|${labirinto.buracos.join('.')}|${labirinto.inicio}|${labirinto.saida}`
  const pronta = caixas.get(chave)
  if (pronta !== undefined) return pronta
  const url = emUrl(svgDaCaixa(labirinto, material))
  if (caixas.size > 24) caixas.clear()
  caixas.set(chave, url)
  return url
}

let mesa: string | null = null

/** A mesa escura por baixo da caixa, com o veio, a vinheta e a sombra larga da caixa. */
export function urlDaMesaDaBolinha(): string {
  if (mesa !== null) return mesa
  let veio = ''
  for (let i = 0; i < 40; i++) {
    const y = 12 + i * 25
    veio += `M0 ${y}C420 ${y - 6 - (i % 4)} 1100 ${y + 7} 1600 ${y - 2}`
  }
  const { x, y, lado } = CAIXA
  mesa = emUrl(
    [
      `<svg ${SVG} viewBox="0 0 ${LARGURA_DO_QUADRO} ${ALTURA_DO_QUADRO}" width="${LARGURA_DO_QUADRO}" height="${ALTURA_DO_QUADRO}">`,
      '<defs>',
      '<linearGradient id="m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1a0f"/><stop offset="1" stop-color="#170e08"/></linearGradient>',
      '<radialGradient id="v" cx=".5" cy=".46" r=".72"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".62"/></radialGradient>',
      '</defs>',
      `<rect width="${LARGURA_DO_QUADRO}" height="${ALTURA_DO_QUADRO}" fill="url(#m)"/>`,
      `<path d="${veio}" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="2"/>`,
      `<path d="${veio}" fill="none" stroke="#6a4426" stroke-opacity=".12" stroke-width="1" transform="translate(0 4)"/>`,
      // A sombra da caixa, em camadas (sem filtro de desfoque).
      [36, 26, 16, 8].map((folga, i) => `<rect x="${x + 16 - folga}" y="${y + 26 - folga}" width="${lado + 2 * folga}" height="${lado + 2 * folga}" rx="${30 + folga}" fill="#000" opacity="${[0.08, 0.1, 0.14, 0.2][i]}"/>`).join(''),
      `<rect width="${LARGURA_DO_QUADRO}" height="${ALTURA_DO_QUADRO}" fill="url(#v)"/>`,
      '</svg>',
    ].join(''),
  )
  return mesa
}

let bola: string | null = null

/**
 * A bolinha de aço (caixa 100 x 100, a esfera de raio 40 com o centro em 44,
 * 44): a sombra embaixo e à direita, o aço polido com o brilho da luz no alto à
 * esquerda e o reflexo quente do fundo de madeira na metade de baixo.
 */
export function urlDaBola(): string {
  if (bola !== null) return bola
  bola = emUrl(
    [
      `<svg ${SVG} viewBox="0 0 100 100">`,
      '<defs>',
      '<radialGradient id="s" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#000" stop-opacity=".5"/><stop offset=".6" stop-color="#000" stop-opacity=".28"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>',
      '<radialGradient id="a" cx=".36" cy=".3" r=".78"><stop offset="0" stop-color="#ffffff"/><stop offset=".1" stop-color="#e8edf1"/><stop offset=".34" stop-color="#a9b2ba"/><stop offset=".66" stop-color="#586069"/><stop offset=".9" stop-color="#22272c"/><stop offset="1" stop-color="#14171a"/></radialGradient>',
      '<linearGradient id="r" x1="0" y1="0" x2="0" y2="1"><stop offset=".45" stop-color="#c58a4c" stop-opacity="0"/><stop offset=".85" stop-color="#c58a4c" stop-opacity=".42"/><stop offset="1" stop-color="#8a5a2c" stop-opacity=".5"/></linearGradient>',
      '</defs>',
      '<ellipse cx="54" cy="58" rx="44" ry="38" fill="url(#s)"/>',
      '<circle cx="44" cy="44" r="40" fill="url(#a)"/>',
      '<circle cx="44" cy="44" r="40" fill="url(#r)"/>',
      '<path d="M14 56C24 72 62 78 78 58" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="3"/>',
      '<ellipse cx="31" cy="27" rx="10" ry="6.5" fill="#fff" opacity=".92" transform="rotate(-28 31 27)"/>',
      '<circle cx="58" cy="25" r="2.4" fill="#fff" opacity=".55"/>',
      '<circle cx="44" cy="44" r="39.4" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="1.2"/>',
      '</svg>',
    ].join(''),
  )
  return bola
}
