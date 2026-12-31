/**
 * O QUE AS PEÇAS DA 2ª PARTE TÊM EM COMUM (31/12/2026): a água com a rede de luz no fundo, a palha, a pedra solta, a sombra da beira que cai
 * para dentro e o bicho visto de cima. Na régua de `../apoio.ts`: 56 px por casa, a origem no meio da peça e o y para baixo.
 */
import { cristas, fbm, misturar, passoSuave, type Rgb } from '../../../../ruido'
import { naRepeticao, type Obra, type Pincel } from '../../apoioDaLoja'
import { dentro, puxar } from '../../apoioDaTransmissao'
import { sorte, VOLTA } from '../../basesNoCeu/apoio'
import { mais, type Cor } from '../../dirigiveis/apoio'
import { elipse, menos, type Forma } from '../../formas'

export const BRANCO: Rgb = [0xff, 0xff, 0xff]
export const AREIA_CLARA: Rgb = [0xe4, 0xd0, 0xa2]
export const PALHA: Rgb = [0xd8, 0xb8, 0x72]
export const PALHA_VELHA: Rgb = [0xa8, 0x94, 0x6c]
export const ROCHA: Rgb = [0x94, 0x8c, 0x7e]
export const TURQUESA: Rgb = [0x62, 0xba, 0xc2]
export const TURQUESA_FUNDO: Rgb = [0x32, 0x7e, 0x94]
export const TINTA_ESCURA: Rgb = [0x2a, 0x2e, 0x3c]
export const NOITE: Rgb = [0x1a, 0x1c, 0x22]

/** De uma régua de px para o ruído, que repete de 0 a 1. */
const noRuido = (v: number): number => v / 1600 + 0.5

/** Manchas largas e o grão: o chão que não é liso. */
export const manchado = (forca: number, tamanho: number, n: number): Pincel => (x, y, s) => {
  s[3] += forca * fbm(noRuido(x), noRuido(y), Math.round(1600 / tamanho), 3, n)
}

/** A luz que a água junta no fundo: a rede clara e fina. */
export const redeDeLuz = (tamanho: number, forca: number, n: number): Pincel => (x, y, s) => {
  const c = cristas(noRuido(x), noRuido(y), Math.round(1600 / tamanho), 2, n)
  puxar(s, BRANCO, forca * passoSuave(0.62, 0.92, c))
}

/** A água dentro de uma bacia: funda no meio, clara na beira, com a rede de luz. */
export function porAgua(o: Obra, bacia: Forma, z: number, n: number, camada: number, { alfa = 0.7, rasa = 34, cor = TURQUESA, funda = TURQUESA_FUNDO }: { alfa?: number; rasa?: number; cor?: Rgb; funda?: Rgb } = {}): void {
  const rede = redeDeLuz(34, 0.42, n)
  o.chapa(bacia, z, funda, n, {
    camada, alfa, contorno: 0, bisel: 0,
    pincel: (x, y, s, zz, topo) => {
      puxar(s, cor, 1 - 0.8 * passoSuave(0, rasa * 2.2, -bacia.d(x, y)))
      rede(x, y, s, zz, topo)
    },
  })
}

/** A sombra que a beira do alto, de cima à esquerda, joga para dentro do buraco. */
export function porSombraDaBeira(o: Obra, bacia: Forma, z: number, n: number, camada: number, longe = 8, forca = 0.3): void {
  const andada: Forma = { b: [bacia.b[0] - 2, bacia.b[1] - 2, bacia.b[2] + longe * 2, bacia.b[3] + longe * 2], d: (x, y) => bacia.d(x - longe * 0.8, y - longe) }
  o.chapa(menos(bacia, andada), z, NOITE, n, { camada, alfa: forca, contorno: 0, bisel: 0, suave: 3 })
}

/** Pedras soltas numa fiada: cada uma com o seu tamanho e o seu giro. `[x, y, rumo]`. */
export function porPedras(o: Obra, onde: readonly (readonly [number, number, number])[], tamanho: number, z: number, cor: Cor, n: number, camada: number): void {
  for (const [i, [x, y, rumo]] of onde.entries()) {
    const k = tamanho * (0.78 + sorte(n + i * 7) * 0.5)
    const q = o.em(x + (sorte(n + i * 7 + 1) - 0.5) * tamanho * 0.3, y + (sorte(n + i * 7 + 2) - 0.5) * tamanho * 0.3, rumo + (sorte(n + i * 7 + 3) - 0.5) * 0.7)
    const [a, b] = [sorte(n + i * 7 + 4) * VOLTA, 2 + Math.floor(sorte(n + i * 7 + 5) * 2)]
    const forma: Forma = { b: [-k * 1.3, -k, k * 1.3, k], d: (px, py) => { const t = Math.atan2(py, px * 0.76); return Math.hypot(px * 0.76, py) - k * (0.78 + 0.09 * Math.sin(t * b + a) + 0.05 * Math.sin(t * 5 + a * 2)) } }
    q.bloco(forma, 0, z * (0.8 + sorte(n + i * 7 + 6) * 0.5), mais(cor, sorte(n + i * 3) > 0.5 ? [0xd8, 0xd0, 0xbc] : [0x5c, 0x58, 0x56], sorte(n + i * 5) * 0.26), n + i, { camada, bisel: k * 0.42, contorno: 0.5, pincel: manchado(0.1, 26, n + i) })
  }
}

/** A palha vista de cima, em roda: os fios do meio para a beira, com o lado da luz. */
export const emPalha = (cx: number, cy: number, n: number, forca = 0.26): Pincel => (x, y, s, _z, topo) => {
  if (!topo) return
  const [dx, dy] = [x - cx, y - cy]
  const [a, d] = [Math.atan2(dy, dx), Math.hypot(dx, dy)]
  s[3] += forca * fbm(a / VOLTA + 0.5, d / 1200 + 0.2, 96, 2, n) - 0.24 * (0.79 * Math.cos(a) + 0.61 * Math.sin(a))
  if (fbm(a / VOLTA + 0.5, d / 900 + 0.4, 150, 1, n + 3) > 0.5) s[3] -= 0.12
}

/** A roda com a beira esfiapada da palha. */
export const esfiapada = (cx: number, cy: number, r: number, n: number, fiapo = 3): Forma => ({
  b: [cx - r - fiapo * 2, cy - r - fiapo * 2, cx + r + fiapo * 2, cy + r + fiapo * 2],
  d: (x, y) => { const a = Math.atan2(y - cy, x - cx); return Math.hypot(x - cx, y - cy) - r - fiapo * (0.6 * Math.sin(a * 41 + n) + 0.5 * Math.sin(a * 67 + n * 2) + 0.4 * Math.sin(a * 23 + n * 3)) },
})

/** As juntas de um piso de blocos, desencontradas. */
export const emBlocos = (largo: number, alto: number, n: number, forca = 0.2): Pincel => (x, y, s, _z, topo) => {
  if (!topo) return
  const j = Math.floor(y / alto)
  const u = x + (naRepeticao(j, 2) === 1 ? largo / 2 : 0)
  const i = Math.floor(u / largo)
  s[3] += (sorte(i * 31 + j * 57 + n) - 0.5) * forca * 0.8 - forca * dentro(Math.min(naRepeticao(u, largo), largo - naRepeticao(u, largo), naRepeticao(y, alto), alto - naRepeticao(y, alto)) - 0.6, 1)
}

/** O reflexo do vidro: duas faixas claras de través, só dentro do pano dele. */
export function porReflexo(o: Obra, vidro: Forma, z: number, n: number, camada: number, desde: number, larga = 9, forca = 0.3): void {
  const faixa = (de: number, l: number): Forma => ({ b: vidro.b, d: (x, y) => Math.max(vidro.d(x, y), Math.abs(x + y * 0.8 - de) * 0.78 - l / 2) })
  o.chapa(faixa(desde, larga), z, BRANCO, n, { camada, alfa: forca, contorno: 0, bisel: 0, suave: 1.6 })
  o.chapa(faixa(desde + larga * 1.6, larga * 0.36), z, BRANCO, n + 1, { camada, alfa: forca * 0.8, contorno: 0, bisel: 0, suave: 1.2 })
}

/** Um claro no chão, para a peça que tem luz própria. */
export function porClaro(o: Obra, x: number, y: number, r: number, z: number, cor: Rgb, n: number, camada: number, alfa = 0.3): void {
  o.chapa(elipse(x, y, r, r), z, cor, n, { camada, alfa, contorno: 0, bisel: 0, suave: r * 0.5 })
}

export const sujo = (cor: Cor, quanto = 0.4): Rgb => mais(cor, misturar([0x6a, 0x5c, 0x46], [0x74, 0x80, 0x5a], 0.4), quanto)
