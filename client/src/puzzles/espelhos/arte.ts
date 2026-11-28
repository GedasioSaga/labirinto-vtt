/**
 * A ARTE DOS ESPELHOS (28/11), toda nossa e em SVG: a parede de pedra das peças
 * giratórias, apagada (quem acende a sala é o feixe), e nela uma grade lavrada
 * com uma laje funda por casa e cravos de bronze nos cantos. A base é uma
 * imagem só (o navegador a desenha fora da linha principal) e fica em cache.
 * As peças, o feixe e os olhos são da camada da tela (`ParedeDosEspelhos`).
 *
 * Unidades do quadro (1600 x 1000), como os outros puzzles.
 */
import { FILTROS_DA_PAREDE, parede } from '../giratorias/arte'
import type { CorDaLuz, MaterialDosEspelhos } from '../tipos'

export const LARGURA_DO_QUADRO = 1600
export const ALTURA_DO_QUADRO = 1000
/** A grade na parede: o canto de cima à esquerda e o lado (quadrada), em unidades do quadro. */
export const GRADE = { x: 330, y: 60, lado: 880 } as const
/** A moldura lavrada em volta da grade. */
export const MOLDURA_DA_GRADE = 34

/** As cores do metal das peças (o aro do espelho, a caixa do lampião, o engaste do olho). */
export const CORES_DO_METAL: Readonly<Record<MaterialDosEspelhos, { claro: string; meio: string; escuro: string; brilho: string }>> = {
  bronze: { claro: '#e2b46a', meio: '#a8742f', escuro: '#4e3112', brilho: '#ffe3a6' },
  prata: { claro: '#e4e7ea', meio: '#9aa1a9', escuro: '#3e4349', brilho: '#ffffff' },
}

/** A luz de cada cor: o miolo (quase branco) e o halo. */
export const CORES_DA_LUZ_NA_TELA: Readonly<Record<CorDaLuz, { miolo: string; halo: string }>> = {
  branca: { miolo: '#fff7e2', halo: '#ffc867' },
  vermelha: { miolo: '#ffe1da', halo: '#ff4a3a' },
  verde: { miolo: '#e6ffe9', halo: '#3fdc6a' },
  azul: { miolo: '#e3f0ff', halo: '#4a9bff' },
  ambar: { miolo: '#fff0d0', halo: '#ff9d1a' },
}

const SVG = 'xmlns="http://www.w3.org/2000/svg"'

function emUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

function num(valor: number): string {
  return String(Math.round(valor * 10) / 10)
}

/** A grade: a moldura em degrau, a laje funda de cada casa (sombra em cima à esquerda, luz embaixo à direita) e os cravos. */
function grade(lado: number, material: MaterialDosEspelhos): string {
  const { x, y, lado: largura } = GRADE
  const m = MOLDURA_DA_GRADE
  const passo = largura / lado
  const folga = Math.max(5, passo * 0.06)
  const metal = CORES_DO_METAL[material]
  const lajes: string[] = []
  for (let linha = 0; linha < lado; linha++) {
    for (let coluna = 0; coluna < lado; coluna++) {
      const lx = x + coluna * passo + folga
      const ly = y + linha * passo + folga
      const l = passo - folga * 2
      // Cada laje um tom: a pedra não é toda igual.
      const tom = 40 + ((linha * 7 + coluna * 13) % 5) * 2
      lajes.push(
        `<rect x="${num(lx)}" y="${num(ly)}" width="${num(l)}" height="${num(l)}" rx="3" fill="rgb(${tom},${tom - 6},${tom - 11})"/>`,
        `<path d="M${num(lx)},${num(ly + l)}V${num(ly)}H${num(lx + l)}" fill="none" stroke="#0c0a08" stroke-width="5" opacity="0.75"/>`,
        `<path d="M${num(lx + l)},${num(ly)}V${num(ly + l)}H${num(lx)}" fill="none" stroke="#6b5f53" stroke-width="2.5" opacity="0.55"/>`,
      )
    }
  }
  const cravos: string[] = []
  for (let i = 0; i <= lado; i++) {
    for (let j = 0; j <= lado; j++) {
      cravos.push(`<circle cx="${num(x + i * passo)}" cy="${num(y + j * passo)}" r="${num(Math.max(3.5, passo * 0.035))}" fill="url(#ep-cravo)"/>`)
    }
  }
  return [
    // A moldura: um degrau mais alto que a parede, com o fio de luz em cima e a sombra embaixo.
    `<rect x="${x - m - 10}" y="${y - m - 10}" width="${largura + (m + 10) * 2}" height="${largura + (m + 10) * 2}" rx="10" fill="#000" opacity="0.5" filter="url(#grt-sombra)"/>`,
    `<rect x="${x - m}" y="${y - m}" width="${largura + m * 2}" height="${largura + m * 2}" rx="8" fill="url(#ep-moldura)"/>`,
    `<rect x="${x - m + 6}" y="${y - m + 6}" width="${largura + m * 2 - 12}" height="${largura + m * 2 - 12}" rx="6" fill="none" stroke="#7a6c5d" stroke-width="2" opacity="0.6"/>`,
    `<rect x="${x - 6}" y="${y - 6}" width="${largura + 12}" height="${largura + 12}" rx="4" fill="#120f0c"/>`,
    `<rect x="${x}" y="${y}" width="${largura}" height="${largura}" fill="#1b1714"/>`,
    ...lajes,
    ...cravos,
    `<rect x="${x - m}" y="${y - m}" width="${largura + m * 2}" height="${largura + m * 2}" rx="8" fill="none" stroke="${metal.escuro}" stroke-width="2" opacity="0.5"/>`,
  ].join('')
}

const cache = new Map<string, string>()

/** A parede com a grade lavrada, no 16:10 do quadro (em cache por lado e metal). */
export function urlDaBaseDosEspelhos(lado: number, material: MaterialDosEspelhos): string {
  const chave = `${lado}:${material}`
  const guardada = cache.get(chave)
  if (guardada !== undefined) return guardada
  const metal = CORES_DO_METAL[material]
  const svg = [
    `<svg ${SVG} viewBox="0 0 ${LARGURA_DO_QUADRO} ${ALTURA_DO_QUADRO}" width="${LARGURA_DO_QUADRO}" height="${ALTURA_DO_QUADRO}">`,
    '<defs>',
    FILTROS_DA_PAREDE,
    '<linearGradient id="ep-moldura" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5a5047"/><stop offset="0.5" stop-color="#3b332d"/><stop offset="1" stop-color="#231e1a"/></linearGradient>',
    `<radialGradient id="ep-cravo" cx="0.35" cy="0.35" r="0.7"><stop offset="0" stop-color="${metal.brilho}"/><stop offset="0.45" stop-color="${metal.meio}"/><stop offset="1" stop-color="${metal.escuro}"/></radialGradient>`,
    '</defs>',
    parede(),
    grade(lado, material),
    '</svg>',
  ].join('')
  const url = emUrl(svg)
  cache.set(chave, url)
  return url
}
