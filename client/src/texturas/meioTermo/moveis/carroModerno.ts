/**
 * CARRO MODERNO (lote L11 do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/PLANO.md`; tema Cidade
 * moderna): o carro de rua de hoje, de nenhuma marca e sem placa. A lataria pega a Cor do móvel (o lugar `pintura`);
 * o vidro fumê, a borracha, as rodas de liga, os faróis, as lanternas e o plástico preto são fixos. O capô aponta para
 * a direita da pegada (x positivo). As versões:
 *
 * - SEDÃ (a 1ª, `montarCarroModerno`): os três volumes, o capô que desce para o nariz, a cabine com o para-brisa
 *   deitado e o vidro de trás, o porta-malas;
 * - HATCH (`montarCarroModernoHatch`): mais curto, a cabine vai até a traseira e o vidro de trás fica quase de pé;
 * - TÁXI (`montarCarroModernoTaxi`): o sedã com o luminoso no teto (a caixa clara acesa, a faixa escura do letreiro
 *   na frente e atrás; nenhum texto);
 * - VIATURA (`montarCarroModernoViatura`): o sedã com a barra de luz no teto (o vermelho e o azul contidos, acesos
 *   pela metade) e a faixa escura nas portas, sem brasão nem palavra;
 * - AMBULÂNCIA (`montarCarroModernoAmbulancia`): a van de teto alto com o capô curto, a barra de luz vermelha e clara
 *   na frente do teto, as duas luzes de trás, as faixas vermelhas do lado, as portas de trás com as duas janelinhas e
 *   as lanternas de pé. Sem cruz vermelha nem estrela da vida: são símbolos protegidos.
 *
 * As duas vistas saem da PILHA DE FATIAS (`pilhaDeFatias.ts`): de cima, o retângulo arredondado da cor da lataria
 * com o para-brisa e o vidro de trás escuros, o fio dos vidros do lado, os retrovisores e os faróis e as lanternas nos
 * cantos (a 25% de zoom: "carro", e de qual lado é a frente); na 3/4 o carro sobe inteiro e o lado mostra as rodas de
 * liga nos arcos, as portas com as maçanetas, o vinco da cintura e os vidros com as colunas. Girado, a frente com a
 * grade e os faróis ou a traseira com as lanternas. As fatias de baixo da lataria são cortadas em três faixas (as
 * duas beiras e o meio): a ordem da 3/4 lê o meio de cada fatia, e a beira do para-lama, sozinha, fica na frente da
 * roda como deve.
 *
 * Pegada de partida: 3 x 1,5 casa; o desenho escala por inteiro com o menor dos dois lados. Perfil da 3/4:
 * `{ modo: 'derivado', espessura: 0 }`. Material: `pintura` (vale o rgb do material escolhido, pintado liso com o
 * brilho do verniz no alto).
 */
import type { Rgb } from '../../ruido'
import { caixa, dentroDe, elipse, menos, uniao, type Forma } from './formas'
import { contato, type Cena, type MaterialDaPeca, type Textura } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { alturas, novoFatiador, type Fatiador } from './pilhaDeFatias'
import { lisa, luzDaNormal, sombraVarrida } from './apoioDasReferencias'

/** Os fixos: a borracha, o plástico preto, a roda de liga, o vidro fumê, os faróis, as lanternas e a grade. */
const BORRACHA: MaterialDaPeca = { classe: 'liso', rgb: [0x42, 0x41, 0x40] }
const PLASTICO: Rgb = [0x45, 0x46, 0x47]
const LIGA: Rgb = [0x9c, 0x9e, 0x9e]
const VIDRO: Rgb = [0x46, 0x52, 0x58]
const FAROL: Rgb = [0xd0, 0xce, 0xc4]
const LANTERNA: Rgb = [0x98, 0x48, 0x42]
const GRADE: Rgb = [0x34, 0x35, 0x36]
/** As luzes do teto (contidas: nenhum canal acima de 245, saturação abaixo do teto da folha) e as faixas. */
const LUZ_AZUL: Rgb = [0x56, 0x6c, 0x9c]
const LUZ_VERMELHA: Rgb = [0xa8, 0x54, 0x4a]
const LUZ_CLARA: Rgb = [0xd2, 0xce, 0xc2]
const LUMINOSO: Rgb = [0xd8, 0xd2, 0xbe]
const FAIXA_VERMELHA: Rgb = [0x9e, 0x50, 0x48]
const FAIXA_ESCURA: Rgb = [0x3e, 0x46, 0x56]

/** A meia pegada de partida (px do protótipo): 3 x 1,5 casa. */
const MEIA_LARGURA = 84
const MEIA_FUNDURA = 42
/** A meia largura da lataria, o pneu, a altura do vão livre e o raio da roda (casas). */
const MEIA_LATARIA = 33
const PNEU = 7.4
const VAO_LIVRE = 5.5
const RAIO_DA_RODA = 0.22
/** A faixa de cada beira nas fatias de baixo (px antes da escala) e o passo das fatias. */
const BEIRA = 5
const PASSO = 1
/** A cabine em fatias mais finas: o para-brisa e o vidro de trás deitados não fazem degrau nas colunas. */
const PASSO_DA_CABINE = 0.5

/** Um modelo: as medidas em fração do meio comprimento (x) e em casas (alturas). */
interface Modelo {
  /** O x do para-choque de trás e o da frente. */
  readonly traseira: number
  readonly frente: number
  /** O x das rodas de trás e da frente. */
  readonly rodas: readonly [number, number]
  /** As alturas: o nariz (o capô na frente), a cintura (o pé dos vidros), o alto da traseira e o teto. */
  readonly nariz: number
  readonly cintura: number
  readonly porta: number
  readonly teto: number
  /** A cabine: o x de trás e o da frente na cintura e no teto. */
  readonly cabineBase: readonly [number, number]
  readonly cabineTopo: readonly [number, number]
  /** Quanto a cabine entra da lataria na cintura e no teto (px antes da escala). */
  readonly recuoDaCabine: number
  readonly ombro: number
  /** A coluna do meio, os vidros do lado (de x a x) e o alto dos vidros acima da cintura (casas). */
  readonly coluna: number
  readonly vidroDoLado: readonly [number, number]
  readonly alturaDoVidro: number
  /** O vidro de trás inteiro (sedã, hatch) ou as portas de trás de van com as duas janelinhas. */
  readonly vidroDeTras: boolean
  /** A traseira arredonda no alto (o porta-malas do sedã). */
  readonly degrauAtras: boolean
  /** As frestas das portas e onde começa cada maçaneta (x). */
  readonly portas: readonly number[]
  readonly macanetas: readonly number[]
  readonly extra: 'nada' | 'taxi' | 'viatura' | 'ambulancia'
}

const SEDA: Modelo = {
  traseira: -0.95,
  frente: 0.965,
  rodas: [-0.54, 0.58],
  nariz: 0.5,
  cintura: 0.6,
  porta: 0.585,
  teto: 0.98,
  cabineBase: [-0.74, 0.42],
  cabineTopo: [-0.46, 0.02],
  recuoDaCabine: 2.5,
  ombro: 7.5,
  coluna: -0.2,
  vidroDoLado: [-0.74, 0.42],
  alturaDoVidro: 1,
  vidroDeTras: true,
  degrauAtras: true,
  portas: [0.38, -0.18, -0.4],
  macanetas: [-0.15, -0.37],
  extra: 'nada',
}
const HATCH: Modelo = {
  ...SEDA,
  traseira: -0.82,
  rodas: [-0.48, 0.58],
  porta: 0.6,
  teto: 1,
  cabineBase: [-0.78, 0.42],
  cabineTopo: [-0.62, 0.04],
  coluna: -0.2,
  vidroDoLado: [-0.74, 0.42],
  degrauAtras: false,
  portas: [0.38, -0.18, -0.5],
  macanetas: [-0.15, -0.47],
}
const AMBULANCIA: Modelo = {
  traseira: -0.96,
  frente: 0.965,
  rodas: [-0.56, 0.6],
  nariz: 0.55,
  cintura: 0.64,
  porta: 0.64,
  teto: 1.36,
  cabineBase: [-0.96, 0.62],
  cabineTopo: [-0.96, 0.36],
  recuoDaCabine: 0.8,
  ombro: 2.2,
  coluna: 0.3,
  vidroDoLado: [0.32, 0.62],
  alturaDoVidro: 0.42,
  vidroDeTras: false,
  degrauAtras: false,
  portas: [0.6, 0.3, 0.26, -0.2],
  macanetas: [0.33, -0.16],
  extra: 'ambulancia',
}

const mod = (a: number, n: number): number => ((a % n) + n) % n
const entre = (v: number, a: number, b: number): boolean => v > a && v < b
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t

function pintar(s: Float32Array, rgb: Rgb): void {
  s[0] = rgb[0]
  s[1] = rgb[1]
  s[2] = rgb[2]
}

/** As quatro RODAS: o pneu e, na face de fora, a roda de liga de cinco raios com o cubo. */
function rodas(f: Fatiador, xs: readonly number[], yRoda: number, r: number, pneu: number, k: number): void {
  const q = f.q
  for (const xw of xs) {
    for (const sy of [-1, 1]) {
      const yc = sy * yRoda
      for (const z of alturas(0.4 * k, 2 * r, PASSO * k)) {
        const meia = Math.sqrt(Math.max(0, r * r - (z - r) * (z - r)))
        if (meia < 0.8 * k) continue
        const roda: Textura = (_u, _v, x, y, _p, s) => {
          const [dx, dz] = [x - xw, z - r]
          if (sy * (y - yc) > pneu / 2 - 1.2 * k) {
            const rr = Math.hypot(dx, dz)
            if (rr > r - 3.6 * k) {
              s[3] += luzDaNormal(0, sy, 0, q) - 0.02
              return
            }
            pintar(s, LIGA)
            if (rr < 1.5 * k) {
              s[3] -= 0.1
              return
            }
            const raio = mod(Math.atan2(dz, dx) + 0.3, (2 * Math.PI) / 5) * rr < 2.4 * k
            s[3] += raio ? luzDaNormal(0, sy, 0, q) + 0.06 : -0.3
            return
          }
          s[3] += luzDaNormal(dx / r, 0, dz / r, q) * 1.4
        }
        f.fatia(1, z, caixa(xw - meia, yc - pneu / 2, xw + meia, yc + pneu / 2, 0.8 * k), BORRACHA, lisa(1, roda, 7901))
      }
    }
  }
}

/** Uma caixa no teto (o luminoso, a barra de luz), fatiada de `z0` a `z1`, com a textura de cada altura. */
function noTeto(f: Fatiador, forma: Forma, z0: number, z1: number, k: number, tex: (z: number) => Textura, semente: number): void {
  const rgb: Rgb = [0x80, 0x80, 0x80]
  for (const z of alturas(z0, z1, 0.7 * k)) {
    const topo = z >= z1 - 1e-6
    f.fatia(1, z, forma, { classe: 'liso', rgb }, topo ? { tabua: 0, bisel: 0.7 * k, contorno: 0.22, textura: tex(z), semente } : lisa(1, tex(z), semente + 1))
  }
}

function carro(c: ContextoDoMovel, cena: Cena, m: Modelo): void {
  const k = Math.min(c.hw / MEIA_LARGURA, c.hh / MEIA_FUNDURA)
  const L = MEIA_LARGURA * k
  const gk = c.g * k
  const f = novoFatiador(c.peca, cena, c.giro)
  const q = f.q
  const pintura: MaterialDaPeca = { classe: 'liso', rgb: c.m.pintura.rgb }
  const W = MEIA_LATARIA * k
  const pneu = PNEU * k
  const yRoda = W - pneu / 2 - 0.3 * k
  const r = RAIO_DA_RODA * gk
  const ra = r + 2.2 * k
  const yDentro = yRoda - pneu / 2 - 0.8 * k
  const zBase = VAO_LIVRE * k
  const [zNariz, zCint, zPorta, zTeto] = [m.nariz * gk, m.cintura * gk, m.porta * gk, m.teto * gk]
  const [xTras, xFrente] = [m.traseira * L, m.frente * L]
  const [cx0b, cx1b] = [m.cabineBase[0] * L, m.cabineBase[1] * L]
  const [cx0t, cx1t] = [m.cabineTopo[0] * L, m.cabineTopo[1] * L]
  const xsDasRodas = [m.rodas[0] * L, m.rodas[1] * L]
  const portas = m.portas.map((p) => p * L)
  const macanetas = m.macanetas.map((p) => p * L)
  const passo = PASSO * k
  const van = !m.vidroDeTras

  rodas(f, xsDasRodas, yRoda, r, pneu, k)

  // Os ARCOS das rodas: abaixo do alto do arco, a lataria dos lados é cortada até a beira de dentro do pneu.
  const arcos = (z: number): Forma | null => {
    if (z >= r + ra) return null
    const cw = Math.sqrt(ra * ra - (z - r) * (z - r))
    let u: Forma | null = null
    for (const xw of xsDasRodas) {
      for (const b of [caixa(xw - cw, yDentro, xw + cw, W + 3 * k), caixa(xw - cw, -W - 3 * k, xw + cw, -yDentro)]) u = u === null ? b : uniao(u, b)
    }
    return u
  }

  // A LATARIA de baixo: os para-choques, o capô que desce para o nariz, o porta-malas; as portas, o vinco e as luzes.
  const corpo = (z: number, xa: number, xb: number, wb: number): Textura => (_u, _v, x, y, _p, s) => {
    const mm = 1.6 * k
    const noCapo = z > zNariz && x > cx1b - 1 * k
    const ay = Math.abs(y)
    const n: readonly [number, number, number] = ay > wb - mm ? [0, Math.sign(y), 0] : noCapo ? [0.24, 0, 0.97] : x > xb - mm ? [1, 0, 0] : x < xa + mm ? [-1, 0, 0] : [0, 0, 1]
    let luz = luzDaNormal(n[0], n[1], n[2], q) + (n[2] > 0.9 ? 0.04 : 0)
    if (n[1] !== 0) {
      if (z < zBase + 3.5 * k) pintar(s, PLASTICO)
      else {
        if (portas.some((px) => Math.abs(x - px) < 0.35 * k) && z < zCint - 0.5 * k) luz -= 0.16
        if (macanetas.some((px) => entre(x, px, px + 3.5 * k)) && Math.abs(z - (zCint - 5.3 * k)) < 0.7 * k) luz += 0.1
        if (Math.abs(z - (zCint - 8 * k)) < 0.5 * k) luz += 0.08
        else if (Math.abs(z - (zCint - 9 * k)) < 0.5 * k) luz -= 0.04
        if (m.extra === 'viatura' && entre(z, zBase + 9 * k, zBase + 15 * k)) pintar(s, FAIXA_ESCURA)
        if (m.extra === 'ambulancia' && entre(z, zBase + 10 * k, zBase + 15 * k)) pintar(s, FAIXA_VERMELHA)
      }
    } else if (n[0] > 0.5) {
      if (entre(z, zNariz - 6 * k, zNariz - 1 * k) && entre(ay, wb - 11 * k, wb - 2 * k)) {
        pintar(s, FAROL)
        luz += 0.04
      } else if (ay < wb - 13 * k && entre(z, zBase + 9 * k, zNariz - 3 * k)) {
        pintar(s, GRADE)
        if (mod(z, 2 * k) < 0.7 * k) luz += 0.1
      } else if (ay < wb - 7 * k && entre(z, zBase + 2 * k, zBase + 6.5 * k)) pintar(s, GRADE)
      else if (Math.abs(z - (zBase + 7.5 * k)) < 0.4 * k) luz -= 0.08
    } else if (n[0] < -0.5) {
      const lanterna = van ? entre(z, zBase + 8 * k, zCint) && ay > wb - 4.5 * k : entre(z, zPorta - 7 * k, zPorta - 2 * k) && entre(ay, wb - 12 * k, wb - 1.5 * k)
      if (lanterna) pintar(s, LANTERNA)
      else if (z < zBase + 4 * k) pintar(s, PLASTICO)
      if (van && ay < 0.3 * k) luz -= 0.14
    } else if (noCapo && x > xb - 4 * k && entre(ay, wb - 10 * k, wb - 2.5 * k) && z < zNariz + 1.5 * k) pintar(s, FAROL)
    else if (!noCapo && !van && x < xa + 3 * k && entre(ay, wb - 11 * k, wb - 2 * k)) pintar(s, LANTERNA)
    else if (noCapo && Math.abs(ay - 11 * k) < 0.4 * k) luz -= 0.04
    s[3] += luz
  }
  const arredonda = 4 * k
  for (const z of alturas(zBase, zCint, passo)) {
    const baixo = z < zBase + arredonda ? (zBase + arredonda - z) * 0.7 : 0
    let xa = xTras + baixo + (m.degrauAtras ? Math.max(0, Math.min(z, zPorta) - (zPorta - 3 * k)) * 0.9 : 0)
    if (z > zPorta) xa = lerp(xTras + (m.degrauAtras ? 2.7 * k : 0), cx0b, (z - zPorta) / (zCint - zPorta))
    let xb = xFrente - baixo - Math.max(0, Math.min(z, zNariz) - (zNariz - 3 * k)) * 1
    if (z > zNariz) xb = lerp(xFrente - 3 * k, cx1b, (z - zNariz) / (zCint - zNariz))
    const wb = W - (z < zBase + 3 * k ? (zBase + 3 * k - z) * 0.8 : 0) - Math.max(0, z - (zCint - 3 * k)) * 0.6
    const inteira = caixa(xa, -wb, xb, wb, 5 * k)
    const tex = corpo(z, xa, xb, wb)
    if (z >= zCint - 1e-6) {
      f.fatia(1, z, inteira, pintura, { tabua: 0, bisel: 1.2 * k, contorno: 0.24, metal: 0.22, textura: tex, semente: 7910 })
      continue
    }
    const corte = arcos(z)
    const meio = BEIRA * k
    for (const faixa of [caixa(xa - 1, -(wb - meio + 0.5 * k), xb + 1, wb - meio + 0.5 * k), caixa(xa - 1, wb - meio, xb + 1, wb + 1), caixa(xa - 1, -wb - 1, xb + 1, -(wb - meio))]) {
      const parte = dentroDe(inteira, faixa)
      f.fatia(1, z, corte === null ? parte : menos(parte, corte), pintura, lisa(1, tex, 7911))
    }
  }

  // A CABINE: os vidros com as colunas, o para-brisa, o vidro de trás (ou as portas de trás da van) e o teto.
  const zJ0 = zCint + 2.5 * k
  const zJ1 = Math.min(zTeto - 3.5 * k, zCint + m.alturaDoVidro * gk)
  const [lado0, lado1] = [m.vidroDoLado[0] * L, m.vidroDoLado[1] * L]
  const coluna = m.coluna * L
  const cabine = (z: number, x0: number, x1: number, wc: number): Textura => (_u, _v, x, y, _p, s) => {
    const mm = 1.6 * k
    const ay = Math.abs(y)
    const n: readonly [number, number, number] = ay > wc - mm ? [0, Math.sign(y), 0] : x > x1 - mm ? [1, 0, 0] : x < x0 + mm ? [-1, 0, 0] : [0, 0, 1]
    let luz = luzDaNormal(n[0], n[1], n[2], q) + (n[2] > 0.9 ? 0.04 : 0)
    let vidro = false
    if (entre(z, zJ0, zJ1)) {
      if (n[1] !== 0) vidro = entre(x, Math.max(x0 + 2.6 * k, lado0), Math.min(x1 - 2.6 * k, lado1)) && Math.abs(x - coluna) > 1.8 * k
      else if (n[0] > 0.5) vidro = ay < wc - 2.6 * k
      else if (n[0] < -0.5) vidro = van ? entre(z, zTeto - 24 * k, zTeto - 9 * k) && entre(ay, 1.4 * k, wc - 4 * k) : ay < wc - 3.2 * k
    }
    if (vidro) {
      pintar(s, VIDRO)
      // O reflexo do céu, em faixa inclinada.
      luz += mod(x * 0.6 + z, 9 * k) < 1.6 * k ? 0.1 : 0
    } else if (van) {
      if (n[0] < -0.5 && ay < 0.3 * k) luz -= 0.14
      if (n[0] < -0.5 && ay > wc - 4.2 * k && z < zCint + 16 * k) pintar(s, LANTERNA)
      if (n[1] !== 0 && (entre(z, zCint + 3 * k, zCint + 9 * k) || entre(z, zCint + 10.5 * k, zCint + 12 * k))) pintar(s, FAIXA_VERMELHA)
      if (n[2] > 0.9 && mod(x, 9 * k) < 0.6 * k) luz -= 0.05
    }
    s[3] += luz
  }
  let alto = { x0: cx0t, x1: cx1t, wc: W }
  const passoDaCabine = PASSO_DA_CABINE * k
  for (const z of alturas(zCint + passoDaCabine, zTeto, passoDaCabine)) {
    const t = (z - zCint) / (zTeto - zCint)
    const d = Math.max(0, z - (zTeto - 3 * k))
    const x0 = lerp(cx0b, cx0t, t) + (van ? 0 : d * 0.7)
    const x1 = lerp(cx1b, cx1t, t) - d * 0.7
    const wc = W - m.recuoDaCabine * k - t * (m.ombro - m.recuoDaCabine) * k - d * 0.9
    const topo = z >= zTeto - 1e-6
    if (topo) alto = { x0, x1, wc }
    const tex = cabine(z, x0, x1, wc)
    f.fatia(1, z, caixa(x0, -wc, x1, wc, (topo ? 4 : 3) * k), pintura, topo ? { tabua: 0, bisel: 1.6 * k, contorno: 0.24, metal: 0.22, textura: tex, semente: 7920 } : lisa(1, tex, 7921))
  }

  // Os RETROVISORES, na base da coluna da frente.
  for (const sy of [-1, 1]) {
    const [xe0, xe1] = [cx1b - 7 * k, cx1b - 2.5 * k]
    const espelho = sy > 0 ? caixa(xe0, W - 2 * k, xe1, W + 3.2 * k, 1.2 * k) : caixa(xe0, -W - 3.2 * k, xe1, -W + 2 * k, 1.2 * k)
    const z1 = zCint + 4.6 * k
    for (const z of alturas(zCint + 1 * k, z1, 0.9 * k)) f.fatia(1, z, espelho, pintura, z >= z1 - 1e-6 ? { tabua: 0, bisel: 0.6 * k, contorno: 0.24, metal: 0.2, semente: 7930 } : lisa(0.94, undefined, 7931))
  }

  // O que vai no TETO: o luminoso do táxi, a barra da viatura, a barra e as luzes de trás da ambulância.
  const zt = zTeto
  if (m.extra === 'taxi') {
    const xm = (alto.x0 + alto.x1) / 2
    const [mx, my] = [5 * k, 8 * k]
    noTeto(f, caixa(xm - mx, -my, xm + mx, my, 1.6 * k), zt + 0.7 * k, zt + 4.4 * k, k, (z) => (_u, _v, x, y, _p, s) => {
      if (z < zt + 1.4 * k) {
        pintar(s, PLASTICO)
        return
      }
      pintar(s, LUMINOSO)
      s[4] = 0.25
      if (Math.abs(x - xm) > mx - 0.8 * k && Math.abs(z - (zt + 2.8 * k)) < 0.55 * k && Math.abs(y) < 5.5 * k) {
        pintar(s, PLASTICO)
        s[4] = 0
      }
    }, 7940)
  } else if (m.extra === 'viatura') {
    const my = alto.wc - 2 * k
    noTeto(f, caixa(alto.x1 - 9 * k, -my, alto.x1 - 4 * k, my, 1.2 * k), zt + 0.6 * k, zt + 3.4 * k, k, (z) => (_u, _v, _x, y, _p, s) => {
      if (z < zt + 1.2 * k || Math.abs(y) < 1.6 * k) {
        pintar(s, PLASTICO)
        return
      }
      pintar(s, y < 0 ? LUZ_VERMELHA : LUZ_AZUL)
      s[4] = 0.3
    }, 7945)
  } else if (m.extra === 'ambulancia') {
    const my = alto.wc - 1.5 * k
    noTeto(f, caixa(alto.x1 - 8 * k, -my, alto.x1 - 3 * k, my, 1.2 * k), zt + 0.6 * k, zt + 3.4 * k, k, (z) => (_u, _v, _x, y, _p, s) => {
      if (z < zt + 1.2 * k) {
        pintar(s, PLASTICO)
        return
      }
      pintar(s, Math.floor((y + 60 * k) / (6 * k)) % 2 === 0 ? LUZ_VERMELHA : LUZ_CLARA)
      s[4] = 0.3
    }, 7950)
    for (const sy of [-1, 1]) {
      const [y0, y1] = sy > 0 ? [alto.wc - 5 * k, alto.wc - 1.5 * k] : [-alto.wc + 1.5 * k, -alto.wc + 5 * k]
      noTeto(f, caixa(alto.x0 + 1 * k, y0, alto.x0 + 3.6 * k, y1, 0.8 * k), zt + 0.6 * k, zt + 2.2 * k, k, () => (_u, _v, _x, _y, _p, s) => {
        pintar(s, LUZ_VERMELHA)
        s[4] = 0.2
      }, 7955)
    }
  }
  f.fechar()

  // A sombra do carro (varrida do chão até a da metade do teto), a de baixo da lataria e o contato de cada pneu.
  cena.sombras.push(
    sombraVarrida(xTras + 3 * k, -W, xFrente - 3 * k, W, zTeto * 0.5, q, 0.2, 3),
    contato(elipse((xTras + xFrente) / 2, 0, (xFrente - xTras) * 0.47, W * 0.85), 0.3),
    ...xsDasRodas.flatMap((xw) => [-1, 1].map((sy) => contato(elipse(xw, sy * yRoda, r * 0.6, pneu * 0.7), 0.36))),
  )
}

/** SEDÃ (a 1ª). */
export const montarCarroModerno: MontarMovel = (c, cena) => carro(c, cena, SEDA)
/** HATCH: mais curto, sem porta-malas. */
export const montarCarroModernoHatch: MontarMovel = (c, cena) => carro(c, cena, HATCH)
/** TÁXI: o sedã com o luminoso no teto. */
export const montarCarroModernoTaxi: MontarMovel = (c, cena) => carro(c, cena, { ...SEDA, extra: 'taxi' })
/** VIATURA: o sedã com a barra de luz e a faixa nas portas. */
export const montarCarroModernoViatura: MontarMovel = (c, cena) => carro(c, cena, { ...SEDA, extra: 'viatura' })
/** AMBULÂNCIA: a van de teto alto com a barra de luz e as faixas. */
export const montarCarroModernoAmbulancia: MontarMovel = (c, cena) => carro(c, cena, AMBULANCIA)
