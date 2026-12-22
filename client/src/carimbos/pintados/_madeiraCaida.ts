/**
 * A MADEIRA CAÍDA vista de cima (não é carimbo): a tábua e a lasca deitadas no chão, com o veio, o nó, o prego e a ponta
 * que quebrou. Quem usa: `tabuasSoltas.ts` e `lascasDeMadeira.ts`; a tábua que boia mora em `_madeiraNaAgua.ts`.
 *
 * Cada pedaço é escrito pelas duas pontas, no eixo dele: `a` corre com o veio, `b` atravessa. A quebra tem duas camadas, como
 * na madeira: as fibras claras de dentro vão mais longe, em farpas, e a face de cima acaba antes, por uma linha só dela.
 */
import { misturar, passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import { PREGO } from '../../texturas/meioTermo/moveis/contexto'
import { cadeia, elipse, poligono, uniao, type Forma, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { contato, ruido, type Cena, type MaterialDaPeca, type Peca, type Textura } from '../../texturas/meioTermo/moveis/motor'
import type { ContextoDoCarimbo } from './pintura'

export type Sorte = (i: number, k: number) => number

export const MADEIRAS = {
  pinho: rgb('#b0956e'),
  madeira: rgb('#a9815a'),
  escura: rgb('#87633f'),
  funda: rgb('#6e5745'),
  velha: rgb('#8d8673'),
} as const
export type Madeira = keyof typeof MADEIRAS

/** Por dentro da quebra, a grossura na sombra, a sujeira, o nó e a nódoa do prego. */
export const CERNE = rgb('#c8ae7e')
const GROSSURA = rgb('#4e3626')
const SUJEIRA = rgb('#6a5440')
const COR_DO_NO = rgb('#77502f')
const FERRUGEM = rgb('#7a4428')
/** A cabeça batida na tábua e o prego solto, que enferrujou mais. */
const CABECA_DE_PREGO: MaterialDaPeca = { classe: 'metal', rgb: misturar(PREGO.rgb, FERRUGEM, 0.22) }
const PREGO_VELHO: MaterialDaPeca = { classe: 'metal', rgb: misturar(PREGO.rgb, FERRUGEM, 0.45) }

/** A ponta cortada a serra; a quebrada em bicos; a rasgada, em viés e em degraus com o veio; a aguda, uma farpa só. */
export type Ponta = 'serrada' | 'lascada' | 'rasgada' | 'aguda'

export interface Pedaco {
  /** De uma ponta à outra, em px, já com o giro do carimbo. */
  readonly de: Ponto
  readonly ate: Ponto
  readonly largura: number
  readonly cor: Rgb
  readonly pontas: readonly [Ponta, Ponta]
  /** O número dele no sorteio. */
  readonly numero: number
  readonly veios: number
  readonly nos?: number
  readonly pregos?: number
  /** Quantas rachas entram pela ponta quebrada. */
  readonly rachas?: number
  /** Quantos cavacos saíram da beira. */
  readonly cavacos?: number
  /** De 0 a 1: quanto da largura ele perde até a segunda ponta. */
  readonly afina?: number
  /** De 0 a 1: quanto a fibra aparece na face. A lasca, que rasgou, é toda riscada; a tábua foi aplainada. */
  readonly fibra?: number
  /** Quanto ele pode vergar para um lado, em fração do comprimento. */
  readonly verga?: number
  /** De 0 a 1: a madeira velha tem o veio mais fundo e a quebra menos clara. */
  readonly gasta?: number
}

// ---------- a ponta ----------

/** O recuo (px) da madeira a partir da farpa mais comprida, de um lado a outro da tábua: `[b, recuo]`, com `b` crescente. */
interface Perfil {
  readonly pontos: readonly Ponto[]
  readonly fundo: number
}

const perfilDosPontos = (pontos: readonly Ponto[]): Perfil => ({ pontos, fundo: Math.max(...pontos.map((p) => p[1])) })
const espelhado = (pontos: readonly Ponto[]): Ponto[] => pontos.map(([b, r]): Ponto => [-b, r]).reverse()

/** A ponta quebrada: bicos de larguras desiguais, e a quebra inteira pende para um lado. */
function perfilLascado(meia: number, fundo: number, sorte: Sorte, i: number): Perfil {
  const bicos = Math.max(2, Math.round((meia * 2) / (2.7 + 1.1 * sorte(i, 1))))
  const pende = (sorte(i, 2) - 0.5) * 1.5
  const larguras = Array.from({ length: bicos }, (_, k) => 0.5 + sorte(i + k, 3) * 1.3)
  const soma = larguras.reduce((s, l) => s + l, 0)
  const noVies = (onde: number) => fundo * 0.42 * (0.5 + pende * (onde / (2 * meia)))
  const pontos: Ponto[] = [[-meia, noVies(-meia) + fundo * 0.5 * sorte(i, 4)]]
  let b = -meia
  larguras.forEach((l, k) => {
    const largo = (l / soma) * meia * 2
    const bico = b + largo * (0.25 + 0.5 * sorte(i + k, 5))
    pontos.push([bico, noVies(bico) + fundo * 0.3 * sorte(i + k, 6) ** 2])
    b += largo
    const vao = k === bicos - 1 ? 0.5 * sorte(i, 7) : 0.28 + 0.34 * sorte(i + k, 8)
    pontos.push([Math.min(meia, b), noVies(b) + fundo * vao])
  })
  const menor = Math.min(...pontos.map((p) => p[1]))
  return perfilDosPontos(pontos.map(([x, r]): Ponto => [x, r - menor]))
}

/** A ponta rasgada: a fibra corre com o veio e salta para a vizinha, em dois ou três degraus. */
function perfilRasgado(meia: number, fundo: number, sorte: Sorte, i: number): Perfil {
  const degraus = meia > 2 ? 3 : 2
  const pontos: Ponto[] = []
  const cortes = Array.from({ length: degraus }, (_, k) => 0.6 + 0.8 * sorte(i + k, 11))
  const soma = cortes.reduce((s, l) => s + l, 0)
  let b = -meia
  let recuo = 0
  cortes.forEach((l, k) => {
    pontos.push([b, recuo])
    b += (l / soma) * meia * 2
    recuo += fundo * (0.12 + 0.1 * sorte(i + k, 12))
    pontos.push([k === degraus - 1 ? meia : b - 0.12, recuo])
    recuo += (fundo / degraus) * (0.6 + 0.5 * sorte(i + k, 13))
  })
  return perfilDosPontos(sorte(i, 14) < 0.5 ? espelhado(pontos) : pontos)
}

/** Uma farpa só: um lado comprido e o outro caindo, com um degrau no meio do caminho. O bico é cortado: fino até sumir, ele serrilhava. */
function perfilAgudo(meia: number, fundo: number, sorte: Sorte, i: number): Perfil {
  const bico = -meia + Math.min(0.55, meia * 0.5)
  const quina = Math.max(bico + 0.2, -meia + meia * (0.5 + 0.5 * sorte(i, 15)))
  const pontos: Ponto[] = [[-meia, 0], [bico, 0.25], [quina, fundo * (0.34 + 0.2 * sorte(i, 17))], [meia, fundo]]
  return perfilDosPontos(sorte(i, 14) < 0.5 ? espelhado(pontos) : pontos)
}

/** O corte da serra: quase reto. */
function perfilSerrado(meia: number, sorte: Sorte, i: number): Perfil {
  const torto = meia * 0.12 * sorte(i, 21)
  return perfilDosPontos(sorte(i, 22) < 0.5 ? [[-meia, 0], [meia, torto]] : [[-meia, torto], [meia, 0]])
}

function perfilDe(ponta: Ponta, meia: number, comprimento: number, sorte: Sorte, i: number, primeira: boolean): Perfil {
  if (ponta === 'serrada') return perfilSerrado(meia, sorte, i)
  // Uma ponta curta e outra comprida: com as duas compridas a farpa vira um losango, e lê como folha seca.
  if (ponta === 'aguda') return perfilAgudo(meia, comprimento * (primeira ? 0.1 + 0.12 * sorte(i, 23) : 0.26 + 0.26 * sorte(i, 23)), sorte, i)
  const fundo = Math.min(comprimento * 0.34, 3 + meia * (1.5 + 0.9 * sorte(i, 23)))
  return ponta === 'lascada' ? perfilLascado(meia, fundo, sorte, i) : perfilRasgado(meia, fundo, sorte, i)
}

function recuoEm(p: Perfil, b: number): number {
  const { pontos } = p
  for (let k = 1; k < pontos.length; k += 1) {
    if (b <= pontos[k][0] || k === pontos.length - 1) {
      const [b0, r0] = pontos[k - 1]
      const [b1, r1] = pontos[k]
      return r0 + (r1 - r0) * Math.min(1, Math.max(0, (b - b0) / (b1 - b0 || 1)))
    }
  }
  return 0
}

/** Onde a face de cima acaba: por outra linha de bicos, nunca à frente das fibras. Num lado e noutro ela chega a encostar nelas. */
function perfilDaFace(fibras: Perfil, ponta: Ponta, meia: number, sorte: Sorte, i: number): Perfil {
  if (ponta === 'serrada') return fibras
  const quebra = perfilLascado(meia, fibras.fundo * 0.85, sorte, i + 5)
  const recua = fibras.fundo * (0.12 + 0.3 * sorte(i, 24))
  const cortes = [...new Set([...quebra.pontos, ...fibras.pontos].map((p) => p[0]))].sort((p, q) => p - q)
  return perfilDosPontos(cortes.map((b): Ponto => [b, Math.max(recuoEm(fibras, b) + 0.25, recuoEm(quebra, b) + recua)]))
}

// ---------- o molde: a tábua no eixo dela ----------

/** Uma lasca que saiu da beira: fundo onde ela rachou, e afinando com o veio até a beira de novo. */
interface Cavaco {
  readonly a: number
  readonly lado: number
  readonly comprimento: number
  readonly fundo: number
}

export interface Molde {
  readonly x: number
  readonly y: number
  readonly co: number
  readonly si: number
  readonly meio: number
  readonly meia: number
  readonly afina: number
  /** Quanto a tábua empena no meio, em px. */
  readonly empeno: number
  /** Onde ler o ruído da beira. */
  readonly beira: number
  readonly cavacos: readonly Cavaco[]
  readonly fibras: readonly [Perfil, Perfil]
  readonly face: readonly [Perfil, Perfil]
}

export function moldar(t: Pedaco, sorte: Sorte): Molde {
  const dx = t.ate[0] - t.de[0]
  const dy = t.ate[1] - t.de[1]
  const comprimento = Math.hypot(dx, dy)
  const meio = comprimento / 2
  const meia = t.largura / 2
  const i = t.numero * 31
  const fibras: [Perfil, Perfil] = [perfilDe(t.pontas[0], meia, comprimento, sorte, i + 7, true), perfilDe(t.pontas[1], meia, comprimento, sorte, i + 17, false)]
  return {
    x: (t.de[0] + t.ate[0]) / 2,
    y: (t.de[1] + t.ate[1]) / 2,
    co: dx / comprimento,
    si: dy / comprimento,
    meio,
    meia,
    afina: t.afina ?? 0,
    empeno: (sorte(i, 31) - 0.5) * comprimento * (t.verga ?? 0.024),
    beira: 50 + 100 * sorte(i, 32),
    cavacos: Array.from({ length: t.cavacos ?? 0 }, (_, k) => ({
      a: (-0.7 + 1.1 * sorte(i + k, 33)) * meio,
      lado: sorte(i + k, 34) < 0.5 ? -1 : 1,
      comprimento: (sorte(i + k, 35) < 0.5 ? -1 : 1) * Math.min(meio * 0.5, 7 + 9 * sorte(i + k, 36)),
      fundo: meia * (0.2 + 0.16 * sorte(i + k, 37)),
    })),
    fibras,
    face: [perfilDaFace(fibras[0], t.pontas[0], meia, sorte, i + 7), perfilDaFace(fibras[1], t.pontas[1], meia, sorte, i + 17)],
  }
}

/** Quanto a beira deste lado entra na tábua em `a`: ela não é reta, e em um ou dois lugares saiu um cavaco. */
function entrada(m: Molde, a: number, lado: number): number {
  let q = Math.max(0, ruido(a * 0.075 + m.beira, lado * 7.3)) * m.meia * 0.2
  for (const k of m.cavacos) {
    if (k.lado !== lado) continue
    const t = (a - k.a) / k.comprimento
    if (t > 0 && t < 1) q = Math.max(q, k.fundo * (1 - t))
  }
  return q
}

/** Fora da tábua por mais que isto (px) ninguém precisa da distância certa. */
const PERTO = 4

/** Do chão para a tábua, em `saida`: `a` ao longo do veio, `b` de través, já sem o empeno, o afinado e o torto da beira. */
export function naTabua(m: Molde, x: number, y: number, saida: Float64Array): void {
  const dx = x - m.x
  const dy = y - m.y
  const a = dx * m.co + dy * m.si
  const longe = a / m.meio
  let b = dy * m.co - dx * m.si + m.empeno * (1 - longe * longe)
  if (m.afina > 0) b /= 1 - m.afina * Math.min(1, Math.max(0, 0.5 + longe / 2))
  const daBeira = Math.abs(b) / m.meia
  if (daBeira > 0.35 && daBeira < 1 + PERTO / m.meia) {
    // A beira torta entra como um aperto que some no meio da tábua: a conta da ponta continua valendo.
    const lado = b < 0 ? -1 : 1
    b += lado * entrada(m, a, lado) * passoSuave(0.35, 1, daBeira)
  }
  saida[0] = a
  saida[1] = b
}

export function formaDoMolde(m: Molde, perfis: readonly [Perfil, Perfil]): Forma {
  const meia = m.meia + Math.abs(m.empeno)
  const bx = Math.abs(m.co) * (m.meio + 1) + Math.abs(m.si) * meia
  const by = Math.abs(m.si) * (m.meio + 1) + Math.abs(m.co) * meia
  const bicos = perfis.map((p) => {
    const atras = p.fundo + 60
    return poligono([...p.pontos.map(([b, r]): Ponto => [r, b]), [atras, m.meia], [atras, -m.meia]])
  })
  const lugar = new Float64Array(2)
  return {
    b: [m.x - bx, m.y - by, m.x + bx, m.y + by],
    d(x, y) {
      naTabua(m, x, y, lugar)
      const [a, b] = lugar
      const lado = Math.abs(b) - m.meia
      if (lado > PERTO) return lado
      let d = lado
      for (let k = 0; k < 2; k += 1) {
        const e = k === 0 ? m.meio + a : m.meio - a
        if (e > perfis[k].fundo + PERTO) continue
        const naPonta = e < -PERTO ? -e : bicos[k].d(e, b)
        if (naPonta > d) d = naPonta
      }
      return d
    },
  }
}

// ---------- o veio ----------

interface No {
  readonly a: number
  readonly b: number
  readonly raio: number
}

interface Racha {
  readonly ponta: number
  readonly f: number
  readonly ate: number
}

/** Quanto o veio e a racha escurecem. */
const FORCA_DO_VEIO = 0.16
const FORCA_DA_RACHA = 0.46

/** O nó fica para um lado ou para o outro, nunca no meio: no meio ele lia como furo de maçaneta. */
function sortearNos(t: Pedaco, m: Molde, sorte: Sorte): No[] {
  return Array.from({ length: t.nos ?? 0 }, (_, k) => {
    const i = t.numero * 31 + k
    const lado = (sorte(t.numero * 31, 44) < 0.5 ? -1 : 1) * (k % 2 === 0 ? 1 : -1)
    return { a: lado * (0.2 + 0.42 * sorte(i, 41)) * m.meio, b: (sorte(i, 42) - 0.5) * m.meia * 1.25, raio: Math.min(2.3, m.meia * (0.17 + 0.15 * sorte(i, 43))) }
  })
}

function sortearRachas(t: Pedaco, m: Molde, sorte: Sorte): Racha[] {
  const ponta = t.pontas[1] === 'serrada' ? 0 : 1
  const quantas = t.rachas ?? 0
  return Array.from({ length: quantas }, (_, k) => {
    const i = t.numero * 31 + k
    return { ponta, f: ((k + 0.25 + 0.5 * sorte(i, 51)) / quantas - 0.5) * m.meia * 1.5, ate: m.fibras[ponta].fundo + m.meio * (0.2 + 0.5 * sorte(i, 52)) }
  })
}

/** Os pregos ficam perto da ponta serrada, um de cada lado da tábua. */
function sortearPregos(t: Pedaco, m: Molde, sorte: Sorte): No[] {
  const troca = sorte(t.numero * 31, 63) < 0.5 ? -1 : 1
  return Array.from({ length: t.pregos ?? 0 }, (_, k) => {
    const i = t.numero * 31 + k
    return { a: -m.meio + m.fibras[0].fundo + 4.6 + 3.4 * sorte(i, 61), b: troca * ((k % 2 === 0 ? -0.44 : 0.44) + (sorte(i, 62) - 0.5) * 0.4) * m.meia, raio: 1.2 }
  })
}

function porCor(s: Float32Array, cor: Rgb, quanto: number): void {
  for (let q = 0; q < 3; q += 1) s[q] += (cor[q] - s[q]) * quanto
}

function texturaDaFace(t: Pedaco, m: Molde, nos: readonly No[], pregos: readonly No[], rachas: readonly Racha[], sorte: Sorte): Textura {
  const passo = (m.meia * 2) / t.veios
  const desvios = Array.from({ length: t.veios }, (_, k) => 0.5 + (sorte(t.numero * 31 + k, 71) - 0.5) * 0.5)
  const lugar = new Float64Array(2)
  const veio = FORCA_DO_VEIO * (1 + 0.5 * (t.gasta ?? 0))
  const fibra = 0.36 * (t.fibra ?? 0.2)
  return (_u, _v, x, y, p, s) => {
    naTabua(m, x, y, lugar)
    const [a, b] = lugar
    // O veio anda em onda larga e abre em volta do nó.
    let f = b + ruido(a * 0.028 + p.su, 3.1) * m.meia * 0.62 + ruido(a * 0.085 + p.sv, b * 0.09 + p.su) * Math.min(1.2, m.meia * 0.3)
    for (const n of nos) {
      const da = (a - n.a) / (n.raio * 3.4)
      const db = b - n.b
      f -= Math.sign(db) * n.raio * 1.05 * Math.exp(-da * da - Math.abs(db) / (n.raio * 1.7))
    }
    const mancha = passoSuave(0.02, 0.34, ruido(a * 0.034 + p.sv, b * 0.1 + p.su))
    if (mancha > 0) porCor(s, SUJEIRA, mancha * 0.3)
    let luz = ruido(f * 0.36 + p.sv, a * 0.011 + p.su) * 0.24 + ruido(a * 0.16 + p.su, f * 1.5 + p.sv) * 0.09 + ruido(a * 0.06 + p.sv, f * 2.1 + p.su) * fibra
    const g = (f + m.meia) / passo
    const k = Math.floor(g)
    const longe = ((g - k - (desvios[k] ?? 0.5)) * passo) / 0.52
    luz -= veio * Math.max(0, 0.62 + ruido(a * 0.05 + k * 17 + p.su, k * 5 + p.sv) * 1.5) * Math.exp(-longe * longe)

    for (const n of nos) {
      const da = (a - n.a) / 1.4
      const r = Math.sqrt(da * da + (b - n.b) * (b - n.b)) / n.raio
      if (r > 1.5) continue
      porCor(s, COR_DO_NO, 0.62 * (1 - passoSuave(0.7, 1.1, r)))
      luz -= 0.17 * Math.exp(-(((r - 1) / 0.17) ** 2)) + 0.1 * Math.exp(-((r / 0.3) ** 2))
    }
    for (const n of pregos) {
      const da = (a - n.a) / (a > n.a ? 6.5 : 3.4)
      const db = (b - n.b) / 1.9
      const nodoa = Math.exp(-da * da - db * db) * (0.62 + ruido(a * 0.24 + p.su, b * 1.7 + p.sv) * 0.9)
      if (nodoa > 0.02) porCor(s, FERRUGEM, Math.min(0.66, nodoa))
    }
    for (const r of rachas) {
      const e = r.ponta === 0 ? m.meio + a : m.meio - a
      if (e > r.ate) continue
      const larga = 0.1 + 0.6 * (1 - e / r.ate)
      const de = f - r.f
      luz -= FORCA_DA_RACHA * (1 - passoSuave(larga - 0.25, larga + 0.4, Math.abs(de)))
      const beira = (de - larga - 0.65) / 0.45
      luz += 0.09 * Math.exp(-beira * beira)
    }
    // No cavaco a madeira de dentro aparece, num fio só.
    const lado = b < 0 ? -1 : 1
    const beira = m.meia - Math.abs(b)
    for (const v of m.cavacos) {
      const q = (a - v.a) / v.comprimento
      if (v.lado === lado && q > -0.03 && q < 0.9 && beira < 1.9) porCor(s, CERNE, 0.44 * (1 - passoSuave(0.7, 1.9, beira)))
    }
    s[3] += luz
  }
}

/** As fibras de dentro, riscadas no rumo do veio. */
function texturaDasFibras(m: Molde): Textura {
  const lugar = new Float64Array(2)
  return (_u, _v, x, y, p, s) => {
    naTabua(m, x, y, lugar)
    s[3] += ruido(lugar[0] * 0.09 + p.su, lugar[1] * 1.7 + p.sv) * 0.34
  }
}

// ---------- na cena ----------

export interface Pose {
  /** Px de altura da sombrinha pintada: a tábua apoiada em cima de outra fica mais alta. */
  readonly z?: number
  /** Quantos px de grossura aparecem embaixo à direita. */
  readonly grossura?: number
  readonly tom?: number
  /** Embrulha a textura de cada camada: é por aqui que a água cobre a tábua que boia. */
  readonly cobrir?: (textura: Textura | null) => Textura
}

/** As camadas da tábua, de baixo para cima: a grossura, as fibras da quebra, a face de cima e as cabeças de prego. */
export function camadasDoPedaco(c: ContextoDoCarimbo, t: Pedaco, m: Molde, sorte: Sorte, o: Pose = {}): Peca[] {
  const { z = 3, grossura = 0.8, tom = 1, cobrir } = o
  const fibras = formaDoMolde(m, m.fibras)
  const nos = sortearNos(t, m, sorte)
  const pregos = sortearPregos(t, m, sorte)
  const semente = 10 + t.numero * 6
  const quebrada = t.pontas.some((p) => p !== 'serrada')
  const projeta = { dist: 0.7 + z * 0.3, forca: 0.32, suave: 0.8 + z * 0.12 }
  const bisel = Math.min(1.3, t.largura * (0.2 - 0.05 * (t.fibra ?? 0)))
  const face = texturaDaFace(t, m, nos, pregos, sortearRachas(t, m, sorte), sorte)
  const camadas = [c.peca(fibras, { classe: 'liso', rgb: misturar(t.cor, GROSSURA, 0.72) }, { dx: grossura * 0.7, dy: grossura, bisel: 0, contorno: 0, semente, textura: cobrir?.(null) })]
  if (quebrada) {
    const cerne = misturar(misturar(t.cor, CERNE, 0.74), MADEIRAS.velha, (t.gasta ?? 0) * 0.45)
    const riscos = texturaDasFibras(m)
    camadas.push(c.peca(fibras, { classe: 'liso', rgb: cerne }, { bisel: bisel * 0.6, contorno: 0.16, tom, luz: -0.06, semente: semente + 1, textura: cobrir?.(riscos) ?? riscos, projeta }))
  }
  camadas.push(
    c.peca(quebrada ? formaDoMolde(m, m.face) : fibras, { classe: 'madeira', rgb: t.cor }, {
      bisel,
      contorno: 0.14,
      tom,
      luz: -0.05 * (t.fibra ?? 0),
      semente: semente + 2,
      textura: cobrir?.(face) ?? face,
      projeta: quebrada ? { dist: 0.5, forca: 0.26, suave: 0.5 } : projeta,
    }),
  )
  for (const n of pregos) {
    const x = m.x + n.a * m.co - n.b * m.si
    const y = m.y + n.a * m.si + n.b * m.co
    camadas.push(c.peca(elipse(x, y, n.raio, n.raio), CABECA_DE_PREGO, { bisel: 0.55, contorno: 0.24, metal: 0.24, semente: semente + 3, textura: cobrir?.(null), projeta: cobrir === undefined ? { dist: 0.6, forca: 0.34, suave: 0.5 } : undefined }))
  }
  return camadas
}

/** Põe a tábua ou a lasca na cena, por cima do que já está lá. */
export function porPedaco(c: ContextoDoCarimbo, cena: Cena, t: Pedaco, sorte: Sorte, o: Pose = {}): void {
  const { z = 3 } = o
  const m = moldar(t, sorte)
  // A sombra é a da ponta quebrada mesma: de uma ripa reta, ela sobrava num quadrado cinza onde a madeira faltava.
  const pe = formaDoMolde(m, m.fibras)
  cena.sombras.push(contato(pe, 0.24), { forma: pe, z, forca: 0.3, suave: 0.9 + z * 0.14 })
  cena.partes.push(...camadasDoPedaco(c, t, m, sorte, o))
}

/** Um prego que se soltou: deitado, meio torto e enferrujado, com a cabeça numa ponta e a outra mais fina. */
export function porPregoSolto(c: ContextoDoCarimbo, cena: Cena, x: number, y: number, rumo: number, comprimento: number, torto: number, semente: number): void {
  const co = Math.cos(rumo)
  const si = Math.sin(rumo)
  const no = (a: number, b: number): Ponto => [x + a * co - b * si, y + a * si + b * co]
  const cabeca = no(-comprimento / 2, 0)
  const dobra = no(comprimento * 0.08, torto * 0.35)
  const haste = uniao(cadeia([cabeca, dobra], 0.62), cadeia([dobra, no(comprimento / 2, torto)], 0.48))
  cena.sombras.push(contato(haste, 0.3), { forma: haste, z: 1.4, forca: 0.3, suave: 0.8 })
  cena.partes.push(c.peca(haste, PREGO_VELHO, { bisel: 0.5, contorno: 0.18, metal: 0.3, semente }))
  cena.partes.push(c.peca(elipse(cabeca[0], cabeca[1], 1.15, 1.15), PREGO_VELHO, { bisel: 0.6, contorno: 0.24, metal: 0.3, semente: semente + 1, projeta: { dist: 0.5, forca: 0.3, suave: 0.5 } }))
}

/** Uma farpa com o meio em (x, y): comprida, fina e um pouco vergada; ou, larga, um cavaco curto de pontas em dentes. */
export function porFarpa(c: ContextoDoCarimbo, cena: Cena, x: number, y: number, rumo: number, comprimento: number, largura: number, cor: Rgb, numero: number, sorte: Sorte, gasta = 0): void {
  const vx = (Math.cos(rumo) * comprimento) / 2
  const vy = (Math.sin(rumo) * comprimento) / 2
  const larga = comprimento < largura * 3.2
  const pontas: [Ponta, Ponta] = larga ? ['lascada', 'rasgada'] : ['aguda', 'aguda']
  porPedaco(c, cena, { de: [x - vx, y - vy], ate: [x + vx, y + vy], largura, cor, pontas, numero, veios: 1, afina: larga ? 0 : 0.35 * sorte(numero, 82), verga: 0.1, fibra: 1, gasta }, sorte, {
    z: 1.1,
    grossura: Math.min(0.6, largura * 0.17),
    tom: 0.94 + 0.08 * sorte(numero, 83),
  })
}
