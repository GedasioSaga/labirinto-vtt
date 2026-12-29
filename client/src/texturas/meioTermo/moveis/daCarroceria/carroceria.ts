/**
 * A CARROCERIA (lote M8 da Cidade viva, 28/12/2026): o carro em fatias que nasceu em `../carroModerno.ts` (28/11/2026), agora de
 * todos os veículos de hoje. Um MODELO diz as medidas (o nariz, a cintura, o teto, as rodas, os vidros) e os GANCHOS dizem o que
 * é só daquele veículo: a faixa da porta, o que vai no teto, o vidro trincado, o amassado. As cinco montagens do carro moderno
 * saem daqui pixel a pixel como antes (`../doMotor/pinturaDoMotor.test.ts`).
 *
 * As duas vistas saem da PILHA DE FATIAS (`../pilhaDeFatias.ts`): de cima, o retângulo arredondado da cor da lataria com o
 * para-brisa e o vidro de trás escuros, o fio dos vidros do lado, os retrovisores e os faróis e as lanternas nos cantos; na 3/4
 * o carro sobe inteiro e o lado mostra as rodas de liga nos arcos, as portas com as maçanetas, o vinco da cintura e os vidros
 * com as colunas. As fatias de baixo da lataria são cortadas em três faixas (as duas beiras e o meio): a ordem da 3/4 lê o meio
 * de cada fatia, e a beira do para-lama, sozinha, fica na frente da roda como deve.
 *
 * O que é CAIXA reta (o ônibus, o baú, a cozinha do food truck) sai de `porCaixaAlta`: o lado não muda com a altura, então as
 * fatias são mais espaçadas e só a beira de cada uma é pintada. O capô aponta para a direita da pegada (x positivo).
 */
import type { Rgb } from '../../../ruido'
import { pilhaNoLugar } from '../apoioDosBlocos'
import { levada } from '../apoioDosCaixotes'
import { lisa, luzDaNormal, sombraVarrida } from '../apoioDasReferencias'
import type { ContextoDoMovel } from '../contexto'
import { caixa, dentroDe, elipse, menos, uniao, type Forma, type Ponto } from '../formas'
import { contato, type Cena, type MaterialDaPeca, type Sombra, type Textura } from '../motor'
import { alturas, novoFatiador, type Fatiador } from '../pilhaDeFatias'

/** Os fixos: a borracha, o plástico preto, a roda de liga, o vidro fumê, os faróis, as lanternas e a grade. */
export const BORRACHA: MaterialDaPeca = { classe: 'liso', rgb: [0x42, 0x41, 0x40] }
export const PLASTICO: Rgb = [0x45, 0x46, 0x47]
export const LIGA: Rgb = [0x9c, 0x9e, 0x9e]
export const VIDRO: Rgb = [0x46, 0x52, 0x58]
export const FAROL: Rgb = [0xd0, 0xce, 0xc4]
export const LANTERNA: Rgb = [0x98, 0x48, 0x42]
export const GRADE: Rgb = [0x34, 0x35, 0x36]
/** As luzes do teto (contidas: nenhum canal acima de 245, saturação abaixo do teto da folha) e as faixas. */
export const LUZ_AZUL: Rgb = [0x56, 0x6c, 0x9c]
export const LUZ_VERMELHA: Rgb = [0xa8, 0x54, 0x4a]
export const LUZ_CLARA: Rgb = [0xd2, 0xce, 0xc2]
export const FAIXA_VERMELHA: Rgb = [0x9e, 0x50, 0x48]
export const FAIXA_ESCURA: Rgb = [0x3e, 0x46, 0x56]

/** A meia pegada de partida do carro (px do protótipo): 3 x 1,5 casa. */
export const PEGADA_DO_CARRO: Ponto = [84, 42]
/** A meia largura da lataria do carro, o pneu, a altura do vão livre e o raio da roda (casas). */
const MEIA_LATARIA = 33
const PNEU = 7.4
const VAO_LIVRE = 5.5
const RAIO_DA_RODA = 0.22
/** A faixa de cada beira nas fatias de baixo (px antes da escala) e o passo das fatias. */
const BEIRA = 5
const PASSO = 1
/** A cabine em fatias mais finas: o para-brisa e o vidro de trás deitados não fazem degrau nas colunas. */
const PASSO_DA_CABINE = 0.5

/** Onde as coisas do veículo ficaram, já na escala: o que o gancho precisa para desenhar em cima. */
export interface NoVeiculo {
  readonly f: Fatiador
  readonly k: number
  /** Meio comprimento e meia largura da lataria (px). */
  readonly L: number
  readonly W: number
  readonly zBase: number
  readonly zCintura: number
  readonly zTeto: number
  /** A chapa do teto: de x a x, e a meia largura. */
  readonly teto: { readonly x0: number; readonly x1: number; readonly w: number }
}

/** O ponto que o gancho pinta, nas medidas do veículo: a fração do meio comprimento e as alturas em px antes da escala. */
export interface PontoDaLataria {
  readonly x: number
  readonly y: number
  readonly z: number
  /** x em fração do meio comprimento (-1 atrás, 1 na frente). */
  readonly fx: number
  /** Px antes da escala: a partir do vão livre, da cintura, e do lado para o meio. */
  readonly doChao: number
  readonly daCintura: number
  readonly daBeira: number
  readonly lado: -1 | 1
}
type Pintar = (p: PontoDaLataria, s: Float32Array) => void

export interface Ganchos {
  /** O lado da lataria, abaixo da cintura (a faixa das portas). */
  readonly lado?: Pintar
  /** O lado da cabine de furgão, acima da cintura, fora do vidro. */
  readonly ladoDaCabine?: Pintar
  /** O que se vê de cima fora da cabine: o capô e o porta-malas. */
  readonly capo?: Pintar
  /** A chapa do teto. */
  readonly teto?: Pintar
  /** O vidro (a trinca, o que falta). */
  readonly vidro?: Pintar
  /** O amassado: a forma da fatia na altura `z`. */
  readonly amassar?: (forma: Forma, z: number, v: Pick<NoVeiculo, 'k' | 'L' | 'W'>) => Forma
  /** O que vai em cima do teto. */
  readonly porCima?: (v: NoVeiculo) => void
  /** O que fica em volta do veículo: a porta aberta, a maca, os cacos no chão. */
  readonly emVolta?: (v: NoVeiculo) => void
}

/** Um modelo: as medidas em fração do meio comprimento (x) e em casas (alturas). */
export interface Modelo {
  /** A meia pegada (px); ausente = a do carro. */
  readonly pegada?: Ponto
  /** A meia largura da lataria (px); ausente = a do carro. */
  readonly meiaLataria?: number
  /** O x do para-choque de trás e o da frente. */
  readonly traseira: number
  readonly frente: number
  /** O x das rodas. */
  readonly rodas: readonly number[]
  /** O raio da roda, em casas; ausente = o do carro. */
  readonly raioDaRoda?: number
  /** As alturas: o nariz (o capô na frente), a cintura (o pé dos vidros), o alto da traseira e o teto. */
  readonly nariz: number
  readonly cintura: number
  readonly porta: number
  readonly teto: number
  /** A cabine: o x de trás e o da frente na cintura e no teto. */
  readonly cabineBase: Ponto
  readonly cabineTopo: Ponto
  /** Quanto a cabine entra da lataria na cintura e no teto (px antes da escala). */
  readonly recuoDaCabine: number
  readonly ombro: number
  /** As colunas entre os vidros do lado, os vidros (de x a x) e o alto dos vidros acima da cintura (casas). */
  readonly colunas: readonly number[]
  readonly vidroDoLado: Ponto
  readonly alturaDoVidro: number
  /** Quanto o para-brisa sobe acima da cintura (casas); ausente = o mesmo dos vidros do lado. */
  readonly alturaDoParaBrisa?: number
  /** O vidro de trás inteiro (sedã, hatch) ou as portas de trás de van com as duas janelinhas. */
  readonly vidroDeTras: boolean
  /** A traseira arredonda no alto (o porta-malas do sedã). */
  readonly degrauAtras: boolean
  /** As frestas das portas e onde começa cada maçaneta (x). */
  readonly portas: readonly number[]
  readonly macanetas: readonly number[]
  /** O passo das fatias (px antes da escala); ausentes = os do carro. */
  readonly passo?: number
  readonly passoDaCabine?: number
  /** Paredes a prumo (o ônibus, o food truck): só a beira de cada fatia é pintada, e o teto sai por cima dela. */
  readonly reto?: true
  /** A cor de fábrica que não é a do material (o amarelo do escolar), ou quanto a do material escurece (a viatura à paisana). */
  readonly cor?: Rgb
  readonly tom?: number
  readonly ganchos?: Ganchos
}

export const SEDA: Modelo = {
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
  colunas: [-0.2],
  vidroDoLado: [-0.74, 0.42],
  alturaDoVidro: 1,
  vidroDeTras: true,
  degrauAtras: true,
  portas: [0.38, -0.18, -0.4],
  macanetas: [-0.15, -0.37],
}
export const HATCH: Modelo = {
  ...SEDA,
  traseira: -0.82,
  rodas: [-0.48, 0.58],
  porta: 0.6,
  teto: 1,
  cabineBase: [-0.78, 0.42],
  cabineTopo: [-0.62, 0.04],
  degrauAtras: false,
  portas: [0.38, -0.18, -0.5],
  macanetas: [-0.15, -0.47],
}
/** A van de teto alto com o capô curto: a ambulância e o furgão. */
export const VAN: Modelo = {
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
  colunas: [0.3],
  vidroDoLado: [0.32, 0.62],
  alturaDoVidro: 0.42,
  vidroDeTras: false,
  degrauAtras: false,
  portas: [0.6, 0.3, 0.26, -0.2],
  macanetas: [0.33, -0.16],
}

/** A beira da frente e a de trás de uma fatia de paredes a prumo. */
const pontas = (x0: number, x1: number, w: number, beira: number): Forma[] => [caixa(x0 - 1, -w, x0 + beira, w), caixa(x1 - beira, -w, x1 + 1, w)]

const mod = (a: number, n: number): number => ((a % n) + n) % n
const entre = (v: number, a: number, b: number): boolean => v > a && v < b
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t

export function pintar(s: Float32Array, rgb: Rgb): void {
  s[0] = rgb[0]
  s[1] = rgb[1]
  s[2] = rgb[2]
}

/** As RODAS: o pneu e, na face de fora, a roda de liga de cinco raios com o cubo. `yRoda` = o meio do pneu, dos dois lados. */
export function rodas(f: Fatiador, xs: readonly number[], yRoda: number, r: number, pneu: number, k: number): void {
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

function emCamada(f: Fatiador, camada: number): Fatiador {
  return { q: f.q, fatia: (_camada, z, forma, mat, o) => f.fatia(camada, z, forma, mat, o), fechar: () => f.fechar() }
}

/** Uma coisa no teto (o luminoso, a barra de luz), fatiada de `z0` a `z1`, com a textura de cada altura. */
export function noTeto(f: Fatiador, forma: Forma, z0: number, z1: number, k: number, tex: (z: number) => Textura, semente: number): void {
  const rgb: Rgb = [0x80, 0x80, 0x80]
  for (const z of alturas(z0, z1, 0.7 * k)) {
    const topo = z >= z1 - 1e-6
    f.fatia(1, z, forma, { classe: 'liso', rgb }, topo ? { tabua: 0, bisel: 0.7 * k, contorno: 0.22, textura: tex(z), semente } : lisa(1, tex(z), semente + 1))
  }
}

/** Uma caixa baixa em cima do teto (o ar-condicionado, o alçapão), com riscos de grelha de través a cada `grelha` px. */
export function caixaNoTeto({ f, k, zTeto: zt }: NoVeiculo, [x0, y0, x1, y1]: readonly [number, number, number, number], alto: number, rgb: Rgb, semente: number, grelha = 0): void {
  const beira = 2.4 * k
  noTeto(f, caixa(x0, y0, x1, y1, 1.4 * k), zt + 0.4 * k, zt + alto * k, k, () => (_u, _v, x, y, _p, s) => {
    pintar(s, rgb)
    if (grelha > 0 && x > x0 + beira && x < x1 - beira && y > y0 + beira && y < y1 - beira && mod(x - x0, grelha * k) < grelha * 0.42 * k) s[3] -= 0.22
  }, semente)
}

/** Uma cor lisa como textura do que vai no teto; `emissao` = quanto dela não pega a luz da cena. */
export const corLisa = (rgb: Rgb, emissao = 0): Textura => (_u, _v, _x, _y, _p, s) => {
  pintar(s, rgb)
  if (emissao > 0) s[4] = emissao
}

/**
 * A BARRA DE LUZ de través no teto, com o meio em `x`: a base preta e a cor de cada ponto (`cor`, com o y em px antes da escala).
 * `null` = o plástico do meio.
 */
export function barraDeLuz(v: NoVeiculo, x: number, meiaBarra: number, cor: (y: number) => Rgb | null, semente: number, funda = 5): void {
  const { f, k, zTeto: zt } = v
  noTeto(f, caixa(x - (funda / 2) * k, -meiaBarra, x + (funda / 2) * k, meiaBarra, 1.2 * k), zt + 0.6 * k, zt + 3.4 * k, k, (z) => (_u, _v, _x, y, _p, s) => {
    const daqui = z < zt + 1.2 * k ? null : cor(y / k)
    pintar(s, daqui ?? PLASTICO)
    if (daqui !== null) s[4] = 0.3
  }, semente)
}

// ---------- a caixa reta ----------

export interface CaixaAlta {
  readonly x0: number
  readonly x1: number
  readonly w: number
  readonly z0: number
  readonly z1: number
  readonly k: number
  readonly mat: MaterialDaPeca
  /** O canto arredondado visto de cima (px antes da escala). */
  readonly canto?: number
  readonly passo?: number
  /** Pinta o lado (`face` -1 ou 1 em y), a frente (`frente`), as costas (`tras`) ou o alto. */
  readonly pintar?: (face: FaceDaCaixa, x: number, y: number, z: number, s: Float32Array) => void
  readonly semente: number
}
export type FaceDaCaixa = 'lado' | 'frente' | 'tras' | 'alto'

/** O passo das fatias da caixa reta (px antes da escala) e a beira pintada de cada uma. */
const PASSO_DA_CAIXA = 2
const BEIRA_DA_CAIXA = 4

/**
 * A caixa reta de `z0` a `z1`: só a beira de cada fatia aparece (de cima, a do alto cobre as outras; na 3/4, cada uma mostra a
 * faixa da frente), então só ela é pintada. O alto sai numa camada por cima, senão a beira da frente cortaria a quina dele.
 */
export function porCaixaAlta(f: Fatiador, b: CaixaAlta): void {
  const { x0, x1, w, z0, z1, k, mat, canto = 2, semente } = b
  const q = f.q
  const passo = (b.passo ?? PASSO_DA_CAIXA) * k
  const m = Math.max(1.2 * k, passo + 0.5 * k)
  const inteira = caixa(x0, -w, x1, w, canto * k)
  const tex = (z: number, topo: boolean): Textura => (_u, _v, x, y, _p, s) => {
    const face: FaceDaCaixa = topo ? 'alto' : Math.abs(y) > w - m ? 'lado' : x > x1 - m ? 'frente' : x < x0 + m ? 'tras' : 'alto'
    const n: readonly [number, number, number] = face === 'alto' ? [0, 0, 1] : face === 'lado' ? [0, Math.sign(y), 0] : face === 'frente' ? [1, 0, 0] : [-1, 0, 0]
    s[3] += luzDaNormal(n[0], n[1], n[2], q) + (face === 'alto' ? 0.04 : 0)
    b.pintar?.(face, x, y, z, s)
  }
  const beira = BEIRA_DA_CAIXA * k
  const faixas = [caixa(x0 - 1, -w - 1, x1 + 1, -w + beira), caixa(x0 - 1, w - beira, x1 + 1, w + 1), ...pontas(x0, x1, w, beira)]
  for (const z of alturas(z0, z1, passo)) {
    if (z >= z1 - 1e-6) f.fatia(2, z, inteira, mat, { tabua: 0, bisel: 1.6 * k, contorno: 0.26, metal: 0.16, textura: tex(z, true), semente })
    else for (const faixa of faixas) f.fatia(1, z, dentroDe(inteira, faixa), mat, lisa(1, tex(z, false), semente + 1))
  }
}

// ---------- o veículo ----------

/**
 * O veículo em volta da origem, na escala `k`, com a lataria de `material`. Devolve as sombras no chão: quem chama as põe na
 * cena depois de fechar a pilha.
 */
export function porVeiculo(c: ContextoDoMovel, f: Fatiador, k: number, m: Modelo, material: MaterialDaPeca): Sombra[] {
  const g = m.ganchos ?? {}
  const L = (m.pegada ?? PEGADA_DO_CARRO)[0] * k
  const gk = c.g * k
  const q = f.q
  const tom = m.tom ?? 1
  const [vermelho, verde, azul] = m.cor ?? material.rgb
  const pintura: MaterialDaPeca = { classe: 'liso', rgb: [vermelho * tom, verde * tom, azul * tom] }
  const W = (m.meiaLataria ?? MEIA_LATARIA) * k
  const pneu = PNEU * k
  const yRoda = W - pneu / 2 - 0.3 * k
  const r = (m.raioDaRoda ?? RAIO_DA_RODA) * gk
  const ra = r + 2.2 * k
  const yDentro = yRoda - pneu / 2 - 0.8 * k
  const zBase = VAO_LIVRE * k
  const [zNariz, zCint, zPorta, zTeto] = [m.nariz * gk, m.cintura * gk, m.porta * gk, m.teto * gk]
  const [xTras, xFrente] = [m.traseira * L, m.frente * L]
  const [cx0b, cx1b] = [m.cabineBase[0] * L, m.cabineBase[1] * L]
  const [cx0t, cx1t] = [m.cabineTopo[0] * L, m.cabineTopo[1] * L]
  const xsDasRodas = m.rodas.map((x) => x * L)
  const portas = m.portas.map((p) => p * L)
  const macanetas = m.macanetas.map((p) => p * L)
  const passo = (m.passo ?? PASSO) * k
  // A beira de cada fatia que conta como parede: cobre o que a fatia de cima deixa ver, senão o lado sai listrado.
  const faceDe = (dz: number): number => Math.max(1.6 * k, dz + 0.5 * k)
  const van = !m.vidroDeTras
  const noPonto = (x: number, y: number, z: number, w: number): PontoDaLataria => ({ x, y, z, fx: x / L, doChao: (z - zBase) / k, daCintura: (z - zCint) / k, daBeira: (w - Math.abs(y)) / k, lado: y < 0 ? -1 : 1 })
  const amassada = (forma: Forma, z: number): Forma => (g.amassar === undefined ? forma : g.amassar(forma, z, { k, L, W }))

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
    const mm = faceDe(passo)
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
        g.lado?.(noPonto(x, y, z, wb), s)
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
    else {
      if (noCapo && Math.abs(ay - 11 * k) < 0.4 * k) luz -= 0.04
      // Medido da lataria inteira: a fatia do capô encolhe um tico a cada altura e a faixa sairia em dentes.
      g.capo?.(noPonto(x, y, z, W), s)
    }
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
    const inteira = amassada(caixa(xa, -wb, xb, wb, 5 * k), z)
    const tex = corpo(z, xa, xb, wb)
    if (z >= zCint - 1e-6) {
      f.fatia(1, z, inteira, pintura, { tabua: 0, bisel: 1.2 * k, contorno: 0.24, metal: 0.22, textura: tex, semente: 7910 })
      continue
    }
    const corte = arcos(z)
    const meio = BEIRA * k
    const miolo = m.reto && z <= zNariz - passo ? pontas(xa, xb, wb, meio) : [caixa(xa - 1, -(wb - meio + 0.5 * k), xb + 1, wb - meio + 0.5 * k)]
    for (const faixa of [...miolo, caixa(xa - 1, wb - meio, xb + 1, wb + 1), caixa(xa - 1, -wb - 1, xb + 1, -(wb - meio))]) {
      const parte = dentroDe(inteira, faixa)
      f.fatia(1, z, corte === null ? parte : menos(parte, corte), pintura, lisa(1, tex, 7911))
    }
  }

  // A CABINE: os vidros com as colunas, o para-brisa, o vidro de trás (ou as portas de trás da van) e o teto.
  const zJ0 = zCint + 2.5 * k
  const zJ1 = Math.min(zTeto - 3.5 * k, zCint + m.alturaDoVidro * gk)
  const zParaBrisa = m.alturaDoParaBrisa === undefined ? zJ1 : Math.min(zTeto - 3.5 * k, zCint + m.alturaDoParaBrisa * gk)
  const [lado0, lado1] = [m.vidroDoLado[0] * L, m.vidroDoLado[1] * L]
  const colunas = m.colunas.map((x) => x * L)
  const passoDaCabine = (m.passoDaCabine ?? PASSO_DA_CABINE) * k
  const cabine = (z: number, x0: number, x1: number, wc: number): Textura => (_u, _v, x, y, _p, s) => {
    const mm = faceDe(passoDaCabine)
    const ay = Math.abs(y)
    const n: readonly [number, number, number] = ay > wc - mm ? [0, Math.sign(y), 0] : x > x1 - mm ? [1, 0, 0] : x < x0 + mm ? [-1, 0, 0] : [0, 0, 1]
    let luz = luzDaNormal(n[0], n[1], n[2], q) + (n[2] > 0.9 ? 0.04 : 0)
    let vidro = false
    if (entre(z, zJ0, n[0] > 0.5 ? zParaBrisa : zJ1)) {
      if (n[1] !== 0) vidro = entre(x, Math.max(x0 + 2.6 * k, lado0), Math.min(x1 - 2.6 * k, lado1)) && colunas.every((coluna) => Math.abs(x - coluna) > 1.8 * k)
      else if (n[0] > 0.5) vidro = ay < wc - 2.6 * k
      else if (n[0] < -0.5) vidro = van ? entre(z, zTeto - 24 * k, zTeto - 9 * k) && entre(ay, 1.4 * k, wc - 4 * k) : ay < wc - 3.2 * k
    }
    if (vidro) {
      pintar(s, VIDRO)
      // O reflexo do céu, em faixa inclinada.
      luz += mod(x * 0.6 + z, 9 * k) < 1.6 * k ? 0.1 : 0
      g.vidro?.(noPonto(x, y, z, wc), s)
    } else if (van) {
      if (n[0] < -0.5 && ay < 0.3 * k) luz -= 0.14
      if (n[0] < -0.5 && ay > wc - 4.2 * k && z < zCint + 16 * k) pintar(s, LANTERNA)
      if (n[1] !== 0) g.ladoDaCabine?.(noPonto(x, y, z, wc), s)
      if (n[2] > 0.9 && mod(x, 9 * k) < 0.6 * k) luz -= 0.05
    }
    if (n[2] > 0.9) g.teto?.(noPonto(x, y, z, wc), s)
    s[3] += luz
  }
  let alto = { x0: cx0t, x1: cx1t, w: W }
  for (const z of alturas(zCint + passoDaCabine, zTeto, passoDaCabine)) {
    const t = (z - zCint) / (zTeto - zCint)
    const d = Math.max(0, z - (zTeto - 3 * k))
    const x0 = lerp(cx0b, cx0t, t) + (van ? 0 : d * 0.7)
    const x1 = lerp(cx1b, cx1t, t) - d * 0.7
    const wc = W - m.recuoDaCabine * k - t * (m.ombro - m.recuoDaCabine) * k - d * 0.9
    const topo = z >= zTeto - 1e-6
    if (topo) alto = { x0, x1, w: wc }
    const tex = cabine(z, x0, x1, wc)
    const inteira = amassada(caixa(x0, -wc, x1, wc, (topo ? 4 : 3) * k), z)
    if (m.reto && !topo) {
      const beira = BEIRA * k
      for (const faixa of [...pontas(x0, x1, wc, beira), caixa(x0 - 1, wc - beira, x1 + 1, wc + 1), caixa(x0 - 1, -wc - 1, x1 + 1, -wc + beira)]) f.fatia(1, z, dentroDe(inteira, faixa), pintura, lisa(1, tex, 7921))
      continue
    }
    f.fatia(m.reto ? 2 : 1, z, inteira, pintura, topo ? { tabua: 0, bisel: 1.6 * k, contorno: 0.24, metal: 0.22, textura: tex, semente: 7920 } : lisa(1, tex, 7921))
  }

  // Os RETROVISORES, na base da coluna da frente.
  for (const sy of [-1, 1]) {
    const [xe0, xe1] = [cx1b - 7 * k, cx1b - 2.5 * k]
    const espelho = sy > 0 ? caixa(xe0, W - 2 * k, xe1, W + 3.2 * k, 1.2 * k) : caixa(xe0, -W - 3.2 * k, xe1, -W + 2 * k, 1.2 * k)
    const z1 = zCint + 4.6 * k
    for (const z of alturas(zCint + 1 * k, z1, 0.9 * k)) f.fatia(1, z, espelho, pintura, z >= z1 - 1e-6 ? { tabua: 0, bisel: 0.6 * k, contorno: 0.24, metal: 0.2, semente: 7930 } : lisa(0.94, undefined, 7931))
  }
  const v: NoVeiculo = { f, k, L, W, zBase, zCintura: zCint, zTeto, teto: alto }
  g.emVolta?.(v)
  // Uma camada acima da lataria: na 3/4, com o carro virado para cima, a chapa do teto ordena depois do que está em cima dela.
  g.porCima?.({ ...v, f: emCamada(f, m.reto ? 3 : 2) })

  // A sombra do carro (varrida do chão até a da metade do teto), a de baixo da lataria e o contato de cada pneu.
  return [
    sombraVarrida(xTras + 3 * k, -W, xFrente - 3 * k, W, zTeto * 0.5, q, 0.2, 3),
    contato(elipse((xTras + xFrente) / 2, 0, (xFrente - xTras) * 0.47, W * 0.85), 0.3),
    ...xsDasRodas.flatMap((xw) => [-1, 1].map((sy) => contato(elipse(xw, sy * yRoda, r * 0.6, pneu * 0.7), 0.36))),
  ]
}

/** A sombra levada com o veículo deslocado. */
export function sombraDeslocada(s: Sombra, dx: number, dy: number): Sombra {
  return dx === 0 && dy === 0 ? s : { ...s, forma: levada(s.forma, { x: dx, y: dy, ang: 0 }) }
}

/** Onde o veículo fica numa pegada maior que ele: a meia pegada da versão (px) e o meio dele nela. */
export interface NaPegada {
  readonly pegada: Ponto
  readonly meio: Ponto
}

/** O veículo inteiro na cena, no maior tamanho que cabe na pegada. `material` = a lataria; ausente = o lugar `pintura`. */
export function carro(c: ContextoDoMovel, cena: Cena, m: Modelo, onde?: NaPegada): void {
  const [mw, mh] = onde?.pegada ?? m.pegada ?? PEGADA_DO_CARRO
  const k = Math.min(c.hw / mw, c.hh / mh)
  const [dx, dy] = onde === undefined ? [0, 0] : [onde.meio[0] * k, onde.meio[1] * k]
  const f = novoFatiador(c.peca, cena, c.giro)
  const sombras = porVeiculo(c, pilhaNoLugar(f, { x: dx, y: dy, ang: 0 }), k, m, c.m.pintura)
  f.fechar()
  cena.sombras.push(...sombras.map((s) => sombraDeslocada(s, dx, dy)))
}
