import { misturarCores } from '../../../regras/alquimia/cor'

/**
 * O TRAÇO DOS ÍCONES DA ALQUIMIA (docs/design/alquimia/ICONES.md): as cores e as peças pequenas que as plantas e os frascos dividem.
 * Quadro de 256 x 256, cor chapada, contorno no tom escuro do próprio material, um brilho. Sem `id`, gradiente nem recorte.
 */

/** [cheio, contorno, brilho, sombra] */
export type Tinta = readonly string[]

export const COR = {
  folha: ['#6ea45a', '#2a4d2a', '#b8d994', '#4e8142'],
  vitalis: ['#ea808b', '#7a273a', '#fbc6c4', '#cc5b6e'],
  raiz: ['#e2d1a8', '#6a522e', '#fcf4da', '#bda574'],
  amarelo: ['#f1c840', '#7c5810', '#fff2ae', '#d29f26'],
  liana: ['#86a78c', '#2f4c3b', '#c9dfc4', '#62836a'],
  nevoa: ['#cdd3e6', '#666e90', '#f4f6fc', '#a7afca'],
  solar: ['#f2952f', '#83400e', '#ffd682', '#d36f18'],
  miolo: ['#8b5625', '#45260b', '#cb904d', '#693c16'],
  lunar: ['#b5c1ea', '#3a4375', '#f2f5ff', '#8693c9'],
  lua: ['#eef0fb', '#3a4375', '#ffffff', '#b9c3e6'],
  rubra: ['#ba313b', '#521018', '#ee827d', '#8d1f2c'],
  sono: ['#8d6bc0', '#3b2461', '#ccb4ec', '#6c4b9e'],
  despertar: ['#dd5fa2', '#6b1b4a', '#fab9d9', '#b54182'],
  vitoriaRegia: ['#57a07c', '#1d4b3a', '#a8dcbd', '#3e8163'],
  agua: ['#66b6e4', '#1c5280', '#d4f1fe', '#4191c6'],
  pedra: ['#a59f93', '#47423a', '#dcd7ca', '#7b756a'],
  branca: ['#f0ede6', '#6a6276', '#ffffff', '#cfc9d5'],
  veneno: ['#7d5a9b', '#3a2352', '#c3a6da', '#5e4079'],
  azul: ['#4c73d5', '#1b2d6b', '#aec5f9', '#3554ad'],
  cinza: ['#837d7b', '#332e2d', '#bcb5b0', '#605a58'],
  brasa: ['#f48c36', '#96380f', '#ffe3a0', '#db5b1e'],
  olho: ['#31998f', '#0e423d', '#9fe0d1', '#21746b'],
  iris: ['#ecb43c', '#6f4a0c', '#fff0b4', '#c58a1e'],
  esclera: ['#f4efe0', '#0e423d', '#ffffff', '#d3ccb8'],
  vidro: ['#c9dcda', '#4a6668', '#ffffff', '#9fbbba'],
  cortica: ['#c99c64', '#67421b', '#efce9d', '#a27640'],
  corda: ['#d8bd86', '#6a4c22', '#f5e4bb', '#b0905a'],
  pano: ['#cbad7e', '#634721', '#efdbb4', '#a68653'],
  latao: ['#dcb64c', '#775616', '#f7e59b', '#b38c2d'],
  papel: ['#f0e6cb', '#7a6a48', '#fffaf0', '#d6c8a4'],
}
export const L = 9
export const cheio = (d: string, c: Tinta, extra = ''): string => `<path d="${d}" fill="${c[0]}" stroke="${c[1]}" stroke-width="${L}" stroke-linejoin="round" ${extra}/>`
export const chapa = (d: string, cor: string, extra = ''): string => `<path d="${d}" fill="${cor}" ${extra}/>`
export const linha = (d: string, cor: string, w: number, extra = ''): string => `<path d="${d}" fill="none" stroke="${cor}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`
export const bola = (x: number, y: number, r: number, c: Tinta, w = L): string => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c[0]}" stroke="${c[1]}" stroke-width="${w}"/>`
export const ponto = (x: number, y: number, r: number, cor: string): string => `<circle cx="${x}" cy="${y}" r="${r}" fill="${cor}"/>`
export const bloco = (x: number, y: number, w: number, h: number, r: number, c: Tinta): string => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c[0]}" stroke="${c[1]}" stroke-width="${L}"/>`
export const em = (x: number, y: number, giro: number, s: string, k = 1): string => `<g transform="translate(${x} ${y}) rotate(${giro})${k === 1 ? '' : ` scale(${k})`}">${s}</g>`
export const espelho = (s: string): string => `${s}<g transform="translate(256 0) scale(-1 1)">${s}</g>`
/** `s` repetido nos giros dados, em volta de (x, y). */
export const volta = (x: number, y: number, giros: readonly number[], s: string | ((giro: number) => string)): string => giros.map((g) => em(x, y, g, typeof s === 'function' ? s(g) : s)).join('')
export const giros = (n: number, de = 0): number[] => Array.from({ length: n }, (_, i) => de + (i * 360) / n)
export const talo = (d: string, c = COR.folha): string => linha(d, c[1], 21) + linha(d, c[0], 8)
/** Uma folha que nasce na origem e aponta para cima. */
export const folha = (c: Tinta = COR.folha): string => cheio('M0 0 C-24 -14 -26 -44 0 -66 C26 -44 24 -14 0 0 Z', c) + linha('M0 -10 V-44', c[1], 5) + linha('M-10 -26 Q-10 -38 -4 -46', c[2], 5)
/** Duas folhas no pé, uma de cada lado do talo. */
export const duasFolhas = (y: number, abre = 62, k = 0.8, c = COR.folha): string => em(128, y, -abre, folha(c), k) + em(128, y, abre, folha(c), k)
export const gota = (c: Tinta): string => cheio('M0 -34 C-8 -16 -22 -4 -22 12 A22 22 0 0 0 22 12 C22 -4 8 -16 0 -34 Z', c) + linha('M-10 14 A11 11 0 0 0 -2 23', c[2], 6)

/** As quatro cores de um líquido, tiradas de uma só: qualquer '#rrggbb' serve. */
export const daCor = (cor: string): Tinta => [cor, misturarCores(cor, '#160f18', 0.62), misturarCores(cor, '#ffffff', 0.56), misturarCores(cor, '#160f18', 0.26)]
export const VIDRO_CHEIO = 'fill-opacity=".34"'
export const rolha = (x: number, y: number, l: number, h: number): string => cheio(`M${x - l} ${y} H${x + l} L${x + l * 0.84} ${y + h} H${x - l * 0.84} Z`, COR.cortica) + linha(`M${x - l * 0.55} ${y + 9} V${y + h - 12}`, COR.cortica[2], 5)
export const bolhas = (c: Tinta, lista: readonly (readonly [number, number, number])[]): string => lista.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c[2]}" stroke-width="5"/>`).join('')
