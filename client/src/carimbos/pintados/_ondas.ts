/**
 * AS ONDAS EM VOLTA DAS COISAS (22/12/2026; não é carimbo): a pincelada de água que o anel de onda (`anelDeOnda.ts`) e os
 * fios da margem (`fiosDeMargem.ts`) dividem.
 *
 * Uma onda vista de cima é um risco claro que engrossa, afina e some; nunca uma linha de largura igual, que lê como arame.
 * Cada pincelada nasce e morre em ponta, treme de leve e é mais forte do lado da luz. Todas as de uma peça viram uma peça
 * só do motor (a trama das teias), de fundo transparente: quem está embaixo é a água de verdade, seja qual for a cor.
 */
import { passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import type { Forma, Ponto } from '../../texturas/meioTermo/moveis/formas'
import { formaDaTrama, medirTrama, tecerTrama, type FioDeTeia } from '../../texturas/meioTermo/moveis/apoioDasTeias'
import { ruido, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { LUZ_X, LUZ_Y, VOLTA } from './_folha'
import type { ContextoDoCarimbo } from './pintura'

/** Px do motor por casa. */
export const PX = 56

/** A tinta de uma onda: a da ponta e do que é fraco, e a da crista. */
export interface TintaDaOnda {
  readonly fraca: Rgb
  readonly crista: Rgb
  /** A força do clarão largo em volta do fio, para o que é quente. Ausente = sem clarão. */
  readonly clarao?: number
}
export const AGUA: TintaDaOnda = { fraca: rgb('#cfe6ea'), crista: rgb('#eaf2f0') }
/** O que a lava e a gosma quente fazem em volta da pedra: o fio aceso, dourado no meio e laranja no clarão. */
export const BRASA: TintaDaOnda = { fraca: rgb('#e08050'), crista: rgb('#e6b868'), clarao: 0.55 }

// ---------- a volta da peça que está na água ----------

/** Uma volta fechada, medida pelo caminho andado: `t` vai de 0 a 1 e dá a volta. */
export interface VoltaDaPeca {
  /** O ponto na altura `t`, `desvio` px para fora da volta. */
  em(t: number, desvio: number): Ponto
  /** Para onde é fora, na altura `t`. */
  fora(t: number): Ponto
  readonly comprimento: number
}

const RAIOS = 180
/** Metades do intervalo ao procurar a beira: 13 deixam o erro abaixo de 0,02 px. */
const METADES = 13
/** O passo da volta, em px. */
const PASSO = 2.4

/**
 * A volta a `longe` px da `forma` (a peça que está na água), com os cantos moles: quanto mais longe, mais redonda, como a
 * onda de verdade. A forma tem de conter a origem e ser vista inteira de lá (ovo, pedra, feijão, casco, caixa).
 */
export function voltaDaPeca(forma: Forma, longe: number, amacia: number): VoltaDaPeca {
  const alcance = Math.hypot(Math.max(-forma.b[0], forma.b[2]), Math.max(-forma.b[1], forma.b[3])) + longe + 4
  const crus = Array.from({ length: RAIOS }, (_, i): Ponto => {
    const a = (i / RAIOS) * VOLTA
    const [co, si] = [Math.cos(a), Math.sin(a)]
    let [dentro, fora] = [0, alcance]
    for (let k = 0; k < METADES; k += 1) {
      const meio = (dentro + fora) / 2
      if (forma.d(co * meio, si * meio) < longe) dentro = meio
      else fora = meio
    }
    return [co * fora, si * fora]
  })
  return porCaminhoAndado(amaciar(amaciar(porIgual(crus, PASSO), amacia), amacia))
}

/** Os mesmos pontos a passos iguais, em px. */
function porIgual(pontos: readonly Ponto[], passo: number): Ponto[] {
  const n = pontos.length
  const andado = [0]
  for (let i = 1; i <= n; i += 1) andado.push(andado[i - 1] + Math.hypot(pontos[i % n][0] - pontos[i - 1][0], pontos[i % n][1] - pontos[i - 1][1]))
  const total = andado[n]
  const quantos = Math.max(24, Math.round(total / passo))
  let i = 0
  return Array.from({ length: quantos }, (_, k): Ponto => {
    const alvo = (k / quantos) * total
    while (andado[i + 1] < alvo) i += 1
    const q = (alvo - andado[i]) / (andado[i + 1] - andado[i] || 1)
    const [a, b] = [pontos[i], pontos[(i + 1) % n]]
    return [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]
  })
}

/** Média de cada ponto com os vizinhos a até `raio` px: arredonda a quina sem mexer no resto. */
function amaciar(pontos: readonly Ponto[], raio: number): Ponto[] {
  const n = pontos.length
  const m = Math.min(Math.floor(n / 6), Math.round(raio / PASSO))
  if (m < 1) return [...pontos]
  return pontos.map((_, i): Ponto => {
    let [x, y] = [0, 0]
    for (let k = -m; k <= m; k += 1) {
      const p = pontos[(i + k + n) % n]
      x += p[0]
      y += p[1]
    }
    return [x / (2 * m + 1), y / (2 * m + 1)]
  })
}

function porCaminhoAndado(crus: readonly Ponto[]): VoltaDaPeca {
  const pontos = porIgual(crus, PASSO)
  const n = pontos.length
  const fora = pontos.map((_, i): Ponto => {
    const [a, b] = [pontos[(i + n - 1) % n], pontos[(i + 1) % n]]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]
  })
  const ler = (lista: readonly Ponto[], t: number): Ponto => {
    const f = (t - Math.floor(t)) * n
    const i = Math.floor(f) % n
    const q = f - Math.floor(f)
    const [a, b] = [lista[i], lista[(i + 1) % n]]
    return [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]
  }
  return {
    comprimento: n * PASSO,
    fora: (t) => ler(fora, t),
    em: (t, desvio) => {
      const [x, y] = ler(pontos, t)
      const [nx, ny] = ler(fora, t)
      return [x + nx * desvio, y + ny * desvio]
    },
  }
}

// ---------- a pincelada ----------

export interface Pincelada {
  /** Já na cena, com o giro. */
  readonly pontos: readonly Ponto[]
  /** A meia grossura no lugar mais cheio, em px. */
  readonly meia: number
  /** A força no lugar mais cheio, de 0 a 1. */
  readonly forca: number
  /** Em quantos px ela engrossa ao nascer e afina ao morrer. */
  readonly nasce: number
  readonly morre: number
  readonly semente: number
  /** Quanto a força muda ao longo dela, além das pontas. Ausente = 1. */
  readonly peso?: (t: number) => number
  /** O que sobra da grossura na ponta. Ausente = `GROSSURA_DA_PONTA`; perto de 1 é a ponta que só esmaece, para emendar. */
  readonly naPonta?: number
}

/** Em zero, a ponta sumia antes de afinar. */
const GROSSURA_DA_PONTA = 0.34
/** Quanto a pressão do pincel varia no meio da pincelada: na grossura e na força. */
const PRESSAO = { grossura: 1.35, forca: 0.9, compasso: 0.045 } as const
/** Quanto o lado da luz ganha e o outro perde. */
const LADO_DA_LUZ = 0.16

function comprimentoDe(pontos: readonly Ponto[]): number {
  let soma = 0
  for (let i = 1; i < pontos.length; i += 1) soma += Math.hypot(pontos[i][0] - pontos[i - 1][0], pontos[i][1] - pontos[i - 1][1])
  return soma
}

/** A pincelada vira um fio da trama. */
function pincelar(p: Pincelada): FioDeTeia {
  const total = comprimentoDe(p.pontos)
  const nasce = Math.min(0.48, p.nasce / total)
  const morre = Math.min(0.48, p.morre / total)
  const ponta = (t: number): number => Math.min(passoSuave(0, nasce, t), passoSuave(0, morre, 1 - t))
  const naPonta = p.naPonta ?? GROSSURA_DA_PONTA
  const pressao = (t: number, k: number): number => ruido(t * total * PRESSAO.compasso + p.semente * 7.31, p.semente * 3.7 + k)
  return {
    pontos: p.pontos,
    meia: (t) => p.meia * (naPonta + (1 - naPonta) * ponta(t)) * (1 + PRESSAO.grossura * pressao(t, 0)),
    forca: (t) => Math.min(0.86, p.forca * ponta(t) * (1 + PRESSAO.forca * pressao(t, 9.5)) * (p.peso?.(t) ?? 1)),
  }
}

/** Quanto pesa um risco virado para `fora`, na cena: mais claro do lado de onde vem a luz. */
export function pesoDaLuz(nx: number, ny: number): number {
  return 1 + LADO_DA_LUZ * (nx * LUZ_X + ny * LUZ_Y)
}

export function girado(giro: number, [x, y]: Ponto): Ponto {
  const co = Math.cos(giro)
  const si = Math.sin(giro)
  return [x * co - y * si, x * si + y * co]
}

// ---------- a pintura ----------

/** A borda da crista e a do véu, em pixels da imagem. */
const BORDA_DA_CRISTA = 1.2
const BORDA_DO_VEU = 6
/** O véu: a água clara que sobe para a crista, do lado da luz. */
const FORCA_DO_VEU = 0.42
const VEU_PARA_A_LUZ = 0.8

/** O clarão do fio quente: quantas vezes mais largo que o fio, e a borda dele em pixels da imagem. */
const LARGURA_DO_CLARAO = 3
const BORDA_DO_CLARAO = 9

type Trama = ReturnType<typeof tecerTrama>

/** A crista e, por baixo dela, o véu macio que a liga à água (e o clarão, no que é quente). */
function texturaDasOndas(trama: Trama, clarao: Trama | null, tinta: TintaDaOnda): Textura {
  return (_u, _v, x, y, p, s, escala) => {
    const crista = medirTrama(trama, x, y, escala, BORDA_DA_CRISTA)
    const veu = medirTrama(trama, x - LUZ_X * VEU_PARA_A_LUZ, y - LUZ_Y * VEU_PARA_A_LUZ, escala, BORDA_DO_VEU) * FORCA_DO_VEU
    const largo = clarao === null ? 0 : medirTrama(clarao, x, y, escala, BORDA_DO_CLARAO)
    // A tinta não cobre por igual: falha de leve, como pincel quase seco.
    const cobre = crista * (0.88 + 0.22 * ruido(x * 0.17 + p.su, y * 0.17 + p.sv))
    const a = 1 - (1 - cobre) * (1 - Math.max(veu, largo))
    s[5] = a
    if (a <= 0) return
    const claro = passoSuave(0.25, 0.75, crista)
    for (let q = 0; q < 3; q += 1) s[q] = tinta.fraca[q] + (tinta.crista[q] - tinta.fraca[q]) * claro
  }
}

/** Põe as pinceladas na cena, numa peça só. `meio` = metade do quadro do carimbo, em px. */
export function porOndas(c: ContextoDoCarimbo, cena: Cena, pinceladas: readonly Pincelada[], tinta: TintaDaOnda, meio: number): void {
  const trama = tecerTrama(pinceladas.map(pincelar))
  const forte = tinta.clarao
  const clarao = forte === undefined ? null : tecerTrama(pinceladas.map((p) => pincelar({ ...p, meia: p.meia * LARGURA_DO_CLARAO, forca: p.forca * forte })))
  const forma = formaDaTrama(clarao ?? trama, [-meio, -meio, meio, meio])
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: tinta.fraca }, { bisel: 0, contorno: 0, semente: 1, textura: texturaDasOndas(trama, clarao, tinta) }))
}
