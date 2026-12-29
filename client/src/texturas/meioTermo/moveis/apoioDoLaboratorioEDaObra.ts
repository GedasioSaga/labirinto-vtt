/**
 * AJUDANTE DO LABORATÓRIO E DA OBRA DE HOJE (lotes M6 e M10 da Cidade viva, 28/12/2026): o que as dezesseis peças dividem por cima
 * da OBRA de `apoioDaLoja.ts`. Aqui ficam o frasco de reagente, a vidraria, a chama do aviso, o cano de andaime, o palete, o
 * tijolo e a roda em pé.
 *
 * A chama do aviso é desenho nosso, sem o losango nem o quadro do padrão. Nenhuma letra, marca ou logotipo.
 * Medidas e referências em `docs/planos/cidade-viva/lote-M6/LISTA.md` e `lote-M10/LISTA.md`.
 */
import type { Rgb } from '../../ruido'
import { BORRACHA } from './apoioDaCasaEDoHospital'
import { ACO, ARAME, BRANCO_GELO, entre, naRepeticao, tinta, type DaFatia, type Obra, type Pincel } from './apoioDaLoja'
import { caixa, capsula, elipse, poligono, uniao, type Forma, type Ponto } from './formas'
import { ruido } from './motor'
import { alturas } from './pilhaDeFatias'

export const VIDRO_AMBAR: Rgb = [0xa2, 0x70, 0x4a]
export const VIDRARIA: Rgb = [0xc6, 0xd8, 0xd8]
export const LARANJA_DE_OBRA: Rgb = [0xca, 0x86, 0x56]
export const CIMENTO: Rgb = [0xa2, 0xa0, 0x9a]
export const MADEIRA_DE_OBRA: Rgb = [0xc0, 0x9e, 0x74]
export const TIJOLO: Rgb = [0xb2, 0x76, 0x5c]
export const FULIGEM: Rgb = [0x50, 0x49, 0x44]
const TAMPAS: readonly Rgb[] = [[0xb4, 0x60, 0x54], [0x5e, 0x82, 0xa0], [0xe0, 0xdc, 0xd0], [0x50, 0x52, 0x54], [0x7c, 0x9c, 0x7a]]
const CORPOS: readonly Rgb[] = [VIDRO_AMBAR, VIDRO_AMBAR, [0xd8, 0xda, 0xd4], [0xb4, 0xca, 0xce], [0x8e, 0xa8, 0xb8]]

/**
 * O sorteio fixo pelo número, de 0 a 1. O `sorteado` da loja anda em passo quase igual de um número para o seguinte, o que serve a
 * uma prateleira; aqui ele punha o entulho em fila e dava a mesma cor a frascos vizinhos.
 */
export function acaso(n: number): number {
  const misturado = Math.imul(n + 1, 0x9e3779b1)
  const outraVez = Math.imul(misturado ^ (misturado >>> 15), 0x85ebca6b)
  return ((outraVez ^ (outraVez >>> 13)) >>> 0) / 0x100000000
}

/** A cor da tampa e a do vidro que caem no número `n`: a mesma prateleira sai igual no mestre e na jogadora. */
export const tampa = (n: number): Rgb => TAMPAS[Math.floor(acaso(n) * TAMPAS.length)] ?? ARAME
export const vidroDoFrasco = (n: number): Rgb => CORPOS[Math.floor(acaso(n + 500) * CORPOS.length)] ?? VIDRO_AMBAR

/** A luz de quem é redondo: vem da esquerda e de cima, e a beira cai. */
export const naVolta = (x: number, y: number, r: number): Pincel => (px, py, s) => {
  const [t, u] = [(px - x) / r, (py - y) / r]
  s[3] -= 0.13 * t + 0.08 * u + 0.5 * Math.max(0, Math.abs(t) - 0.74)
}

/** O frasco de reagente de pé: o corpo, o ombro, a tampa de cor e o rótulo branco na frente. */
export function porFrasco(o: Obra, x: number, y: number, z0: number, n: number, { r = 3, alto = 10, cor = vidroDoFrasco(n), cap = tampa(n), camada = 3 }: { r?: number; alto?: number; cor?: Rgb; cap?: Rgb; camada?: number } = {}): void {
  const volta = naVolta(x, y, r)
  for (const z of alturas(z0, z0 + alto, 1.2)) {
    const t = (z - z0) / alto
    const daqui = t < 0.66 ? r : r * (1 - (t - 0.66) * 1.5)
    o.chapa(elipse(x, y, daqui, daqui), z, cor, n, {
      camada, bisel: 0, contorno: t > 0.99 || t < 0.01 ? 0.32 : 0,
      pincel: (px, py, s, _z, topo) => { volta(px, py, s, z, topo); if (entre(t, 0.16, 0.52) && Math.abs(px - x) < r * 0.7 && py > y) tinta(s, t > 0.3 && t < 0.38 ? [0x9a, 0xa2, 0xa6] : [0xe6, 0xe2, 0xd6]) },
    })
  }
  o.bloco(elipse(x, y, r * 0.56, r * 0.56), z0 + alto, z0 + alto + 2, cap, n + 1, { camada, bisel: 0.7, contorno: 0.42 })
}

/** A vidraria aberta: o copo reto (`cintura` 1) ou o frasco cônico, com o líquido visto pela boca. */
export function porVidraria(o: Obra, x: number, y: number, z0: number, r: number, alto: number, liquido: Rgb, n: number, cintura = 1, camada = 3): void {
  for (const z of alturas(z0, z0 + alto, 0.8)) {
    const t = (z - z0) / alto
    const daqui = r * (cintura + (1 - cintura) * Math.max(0, 1 - t * 1.25))
    o.chapa(elipse(x, y, daqui, daqui), z, t < 0.46 ? liquido : VIDRARIA, n, { camada, alfa: t < 0.46 ? 0.95 : 0.62, bisel: 0, contorno: t > 0.99 ? 0.44 : 0, pincel: naVolta(x, y, daqui) })
  }
  const boca = r * cintura
  if (cintura === 1) o.chapa(elipse(x, y, boca - 0.8, boca - 0.8), z0 + alto + 0.2, liquido, n + 1, { camada, contorno: 0.3, pincel: (px, py, s) => { if (Math.hypot(px - x + boca * 0.36, py - y + boca * 0.3) < boca * 0.22) s[3] += 0.3 } })
}

/** As duas formas da chama do aviso, com o meio em `x`, `y`: a de fora e o miolo. */
export function formasDaChama(x: number, y: number, r: number): { readonly fora: Forma; readonly miolo: Forma } {
  const q = r * 0.5
  return {
    fora: uniao(
      uniao(
        elipse(x, y + 0.36 * r, 0.7 * r, 0.62 * r),
        poligono([[x + 0.14 * r, y - 1.1 * r], [x + 0.62 * r, y - 0.1 * r], [x + 0.68 * r, y + 0.42 * r], [x - 0.6 * r, y + 0.3 * r], [x - 0.22 * r, y - 0.34 * r]]),
      ),
      poligono([[x - 0.62 * r, y - 0.56 * r], [x - 0.2 * r, y + 0.2 * r], [x - 0.7 * r, y + 0.42 * r]]),
    ),
    miolo: uniao(elipse(x, y + r * 0.5, q * 0.72, q * 0.6), poligono([[x + q * 0.1, y - r * 0.24], [x + q * 0.7, y + r * 0.46], [x - q * 0.7, y + r * 0.46]])),
  }
}
export const VERMELHO_DA_CHAMA: Rgb = [0xb2, 0x5c, 0x4c]
export const MIOLO_DA_CHAMA: Rgb = [0xe0, 0xc0, 0x8c]

/** A chama do aviso de inflamável, de altura `r` para cima e para baixo: vermelha por fora e clara no meio. */
export function porChama(o: Obra, x: number, y: number, z: number, n: number, r = 5, camada = 3): void {
  const { fora, miolo } = formasDaChama(x, y, r)
  o.chapa(fora, z, VERMELHO_DA_CHAMA, n, { camada, bisel: 0.8, contorno: 0.4 })
  o.chapa(miolo, z + 0.3, MIOLO_DA_CHAMA, n + 1, { camada, contorno: 0.16 })
}

/** O que muda de um volume macio para o outro. */
interface DoMacio extends Pick<DaFatia, 'camada' | 'pincel'> {
  /** Quanto a beira anda para dentro do pé até o alto, em px. */
  readonly encolhe: number
  /** A curva do lado: 1 = reto como um monte, maior = barrigudo como um saco. */
  readonly curva?: number
}

/**
 * Um volume macio, sem degrau: o monte de pó, o saco cheio, a lona. As fatias são finas e só a de baixo tem contorno; quem dá o
 * volume é a luz, que sobe com a altura e vem da esquerda e de cima.
 */
export function porMacio(o: Obra, forma: Forma, [z0, z1]: Ponto, cor: Rgb, n: number, { encolhe, curva = 2.4, camada = 2, pincel }: DoMacio): void {
  const [x0, y0, x1, y1] = forma.b
  const [mx, my] = [(x1 - x0) / 2, (y1 - y0) / 2]
  for (const z of alturas(z0, z1, 0.7)) {
    const t = (z - z0) / (z1 - z0)
    const recuo = encolhe * t ** curva
    o.chapa({ b: forma.b, d: (x, y) => forma.d(x, y) + recuo }, z, cor, n, {
      camada, bisel: 0, contorno: t === 0 ? 0.36 : 0,
      pincel: (x, y, s, pz, topo) => {
        s[3] += 0.13 * t - 0.07 - 0.07 * ((x - x0) / mx - 1) - 0.05 * ((y - y0) / my - 1)
        pincel?.(x, y, s, pz, topo)
      },
    })
  }
}

/**
 * Um sinal colado na frente de uma peça, na face `y`, de `z0` a `z1`, com meia largura `meia`. Vai em fatias finas: pintado na frente
 * do volume ele sairia em degraus. `pinta` devolve a cor do ponto, ou `null` para deixar a chapa como está.
 */
export function porSinalNaFrente(o: Obra, x: number, y: number, meia: number, [z0, z1]: Ponto, pinta: (dx: number, z: number) => Rgb | null, n: number, camada = 1): void {
  for (const z of alturas(z0, z1, 0.6)) o.chapa(caixa(x - meia, y - 1, x + meia, y, 0.1), z, BRANCO_GELO, n, {
    camada, bisel: 0, contorno: 0,
    pincel: (px, _py, s) => { const cor = pinta(px - x, z); if (cor === null) s[5] = 0; else { tinta(s, cor); s[3] -= 0.06 } },
  })
}

/** Um cano deitado, com o brilho no lombo. */
export function porCano(o: Obra, [ax, ay]: Ponto, [bx, by]: Ponto, z: number, n: number, { r = 1.3, cor = ACO, camada = 3 }: { r?: number; cor?: Rgb; camada?: number } = {}): void {
  o.bloco(capsula(ax, ay, bx, by, r), z - r, z + r, cor, n, { camada, bisel: r * 0.8, contorno: 0.4 })
}

/** O cano que sobe de viés, ao longo do comprimento, no plano `y`: do ponto (`x0`, `z0`) ao (`x1`, `z1`). */
export function porCanoDeVies(o: Obra, y: number, [x0, z0]: Ponto, [x1, z1]: Ponto, n: number, camada = 2): void {
  // Passo curto: com o das outras peças, o cano de viés sai em escadinha.
  const partes = Math.max(2, Math.ceil(Math.abs(z1 - z0) / 0.6))
  for (let i = 0; i < partes; i += 1) {
    const [de, ate] = [i / partes, (i + 1) / partes]
    o.chapa(capsula(x0 + (x1 - x0) * de, y, x0 + (x1 - x0) * ate, y, 0.9), z0 + (z1 - z0) * de, ACO, n, { camada, bisel: 0, contorno: 0.05 })
  }
}

/** O veio da madeira crua, ao longo de x, com o nó de vez em quando. */
export const veio = (semente: number): Pincel => (x, y, s) => {
  s[3] += ruido(x * 0.045 + semente * 3.1, y * 0.95 + semente) * 0.13 + ruido(x * 0.3 + semente, y * 0.2) * 0.04
}

/** O palete: as tábuas de cima atravessadas em três calços, na meia pegada `mx` por `my`. */
export function porPalete(o: Obra, mx: number, my: number, n: number, tabuas = 7): void {
  o.sombra(caixa(-mx, -my, mx, my, 1), 7)
  for (const y of [-my + 2.6, 0, my - 2.6]) o.bloco(caixa(-mx + 0.6, y - 2.4, mx - 0.6, y + 2.4, 0.6), 0, 5, MADEIRA_DE_OBRA, n, { pincel: (_x, _y, s) => { s[3] -= 0.12 } })
  const passo = (2 * mx) / tabuas
  for (let i = 0; i < tabuas; i += 1) {
    const x = -mx + (i + 0.5) * passo
    o.bloco(caixa(x - passo * 0.4, -my, x + passo * 0.4, my, 0.5), 5, 7, MADEIRA_DE_OBRA, n + 1 + i, { bisel: 0.6, pincel: (px, py, s) => { s[3] += (acaso(n + i) - 0.5) * 0.14 + ruido(px * 0.8 + i, py * 0.05) * 0.12 } })
  }
}

export const MEIO_TIJOLO: Ponto = [5.4, 2.6]
export const ALTO_DO_TIJOLO = 4.4

/** O tom de cada tijolo: o mais queimado, o mais claro e o comum. */
export const corDoTijolo = (n: number, base: Rgb = TIJOLO): Rgb => {
  const tom = 0.88 + acaso(n) * 0.24
  return [Math.min(255, base[0] * tom), Math.min(255, base[1] * (tom + (acaso(n + 7) - 0.5) * 0.1)), Math.min(255, base[2] * tom)]
}

/** Um tijolo solto, com a cova rasa do molde em cima. */
export function porTijolo(o: Obra, z: number, n: number, camada = 3): void {
  const [mx, my] = MEIO_TIJOLO
  o.bloco(caixa(-mx, -my, mx, my, 0.5), z, z + ALTO_DO_TIJOLO, corDoTijolo(n), n, {
    camada, bisel: 0.7, contorno: 0.38,
    pincel: (x, y, s, _z, topo) => { s[3] += ruido(x * 0.7 + n, y * 0.7) * 0.1; if (topo && Math.abs(x) < 3 && Math.abs(y) < 1) s[3] -= 0.14 },
  })
}

/** Uma roda em pé com o eixo ao longo de y, no meio (`x`, `y`): cada altura é a corda do círculo naquele ponto. */
export function porRodaEmPe(o: Obra, x: number, y: number, raio: number, meiaLargura: number, n: number, camada = 1): void {
  o.sombra(caixa(x - raio * 0.7, y - meiaLargura, x + raio * 0.7, y + meiaLargura, 1), 2 * raio)
  for (const z of alturas(0.6, 2 * raio, 0.9)) {
    const meia = Math.sqrt(Math.max(0.5, raio * raio - (z - raio) ** 2))
    const noCubo = Math.abs(z - raio) < raio * 0.5
    o.chapa(caixa(x - meia, y - meiaLargura, x + meia, y + meiaLargura, 0.8), z, BORRACHA, n, {
      camada, bisel: 0.6, contorno: 0.16,
      pincel: (px, py, s) => { if (noCubo && py > y && Math.hypot(px - x, z - raio) < raio * 0.5) tinta(s, BRANCO_GELO) },
    })
  }
}

/** As faixas de viés do que avisa perigo, para pintar uma tábua: `u` anda pelo comprimento e `v` pela altura dela. */
export const faixasDeVies = (passo: number, uma: Rgb, outra: Rgb) => (u: number, v: number, s: Float32Array): void => {
  const nela = naRepeticao(u + v, passo)
  tinta(s, nela < passo / 2 ? uma : outra)
  if (Math.min(nela, Math.abs(nela - passo / 2)) < 0.4) s[3] -= 0.06
}
