/**
 * CANHÃO COLOSSAL (14/12/2026, as peças de torre militar em ruína). Um canhão de muralha do tamanho de uma casa, visto
 * do alto e um nada de frente, a boca para a direita: a CULATRA em bloco de oito faces (a encosta do norte na luz, o
 * alto a meia-luz, a do sul no escuro) com as duas abas aparafusadas e a RODA de travar de cinco raios; o CANO liso, com
 * a faixa comprida de luz no terço de cima e um fio de luz devolvida na barriga; as três CINTAS de doze rebites; e a
 * BOCA, o anel grosso com a alma escura aparecendo em meia-lua. Por baixo, os dois trilhos do BERÇO, que abraçam o cano
 * nas cintas com seis parafusos de cada lado.
 *
 * O canhão está virado um pouco para quem olha (`VIRA`): por isso cada volta do cilindro é um ARCO que abre para a
 * culatra, e a face da frente do bloco aparece como uma tira escura atrás do cano. É o que o faz parecer redondo.
 *
 * Versão `culatraAberta` (`versoes/canhaoColossalVersoes.ts`): o bloco partido ao comprido e afastado, a calha com a
 * granada de latão enfiada até o meio e a tampa redonda virada para baixo, mostrando a rosca.
 *
 * O desenho é feito em 672 x 224 (12 x 4 casas, 56 por casa) e escala inteiro com o menor lado, centrado; a largura que
 * sobra vai para o CANO, e a culatra, as cintas e a boca guardam a forma. Materiais: `cano` (o canhão inteiro) e `berco`
 * (os trilhos, as sapatas e a roda de travar). Perfil `EM_PE`: a 3/4 é a mesma imagem com a sombra de baixo.
 *
 * Também exporta a TINTA dos canhões colossais (a escala de tons da forja, a pincelada, a ferrugem) e a prancheta
 * (`por`), que o canhão visto de frente usa.
 */
import { limitar01, passoSuave, type Rgb } from '../../ruido'
import { anel, barra, caixa, capsula, elipse, menos, poligono, uniao, type Forma, type Ponto } from './formas'
import { contato, luminanciaLinear, ruido, type Cena, type MaterialDaPeca, type OpcoesDaPeca, type Peca } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'

// ---------- a tinta ----------

/** Uma escala de tons em 256 degraus (r, g, b): 0 é o fundo da sombra, 1 o brilho. */
export type EscalaDeTons = Float32Array

const DEGRAUS = 256
/** A cor da pintura por cima de qualquer metal: o ferro sai arroxeado, o cobre velho, o latão queimado. */
const TINTA_DA_FORJA: Rgb = [0.9, 0.775, 0.835]
/** Para onde o metal clareia: a luz rosada do alto. */
const LUZ_ROSADA: Rgb = [238, 224, 219]
const MISTURA_NO_CLARO = 0.36
const MISTURA_NO_BRILHO = 0.6
/** Luz linear do tom mais fundo: um fio acima do piso do motor, para o escuro ainda ter pincelada. */
const LUZ_DO_FUNDO = 0.051
const GAMA = 2.2
/** O escuro em que o motor levanta o pixel escuro demais: o ferro arroxeado, na luz exata do piso (nada de degrau). */
export const ESCURO_DA_FORJA: Rgb = [0x43, 0x39, 0x42]
/** A ferrugem (marrom apagado) e o vinho que o casco devolve na barriga do metal. */
export const FERRUGEM: Rgb = [0x70, 0x48, 0x3c]
/** O metal queimado perto da boca: a beira cor de palha velha e a faixa de ardósia atrás dela. */
export const CALOR_DE_PALHA: Rgb = [0x86, 0x6c, 0x55]
export const CALOR_DE_ARDOSIA: Rgb = [0x5c, 0x5b, 0x6e]
/** O azinhavre apagado que o cobre velho junta nas reentrâncias. */
const AZINHAVRE: Rgb = [0x5c, 0x66, 0x62]

function misturar(a: Rgb, b: Rgb, t: number): Rgb {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

function luzDe(cor: Rgb): number {
  return luminanciaLinear(Math.round(cor[0]), Math.round(cor[1]), Math.round(cor[2]))
}

/**
 * A cor `cor` no meio da escala, com o fundo levado ao piso de luz e o alto puxado para a luz rosada. `aoEscuro` = quanto
 * o fundo perde a cor própria para o escuro da forja (a chapa pintada perde menos que o metal).
 */
export function tonsDe(cor: Rgb, tinta: Rgb = TINTA_DA_FORJA, aoEscuro = 0.45): EscalaDeTons {
  const base: Rgb = [cor[0] * tinta[0], cor[1] * tinta[1], cor[2] * tinta[2]]
  const luz = luzDe(base)
  const escurece = Math.min(0.9, (LUZ_DO_FUNDO / Math.max(luz, 1e-4)) ** (1 / GAMA))
  // O fundo de todo metal puxa para o escuro da forja: cobre escurecido na própria cor virava laranja.
  const fundo = misturar([base[0] * escurece, base[1] * escurece, base[2] * escurece], ESCURO_DA_FORJA, aoEscuro)
  // O metal claro (latão, inox) fica no meio da escala; o ferro, que já é quase o fundo, fica perto do começo.
  const meio = Math.min(0.55, Math.max(0.2, 0.2 + (luz - 0.075) * 2.4))
  const claro = meio + (1 - meio) * 0.5
  const paradas: readonly (readonly [number, Rgb])[] = [
    [0, fundo],
    [meio, base],
    [claro, misturar(base, LUZ_ROSADA, MISTURA_NO_CLARO)],
    [1, misturar(base, LUZ_ROSADA, MISTURA_NO_BRILHO)],
  ]
  const tons = new Float32Array(DEGRAUS * 3)
  for (let i = 0; i < DEGRAUS; i += 1) {
    const t = i / (DEGRAUS - 1)
    let j = 1
    while (j < paradas.length - 1 && t > paradas[j][0]) j += 1
    const [de, corDe] = paradas[j - 1]
    const [ate, corAte] = paradas[j]
    const c = misturar(corDe, corAte, limitar01((t - de) / (ate - de)))
    tons.set(c, i * 3)
  }
  return tons
}

/** A distância de (0, 0) a (x, y). Por pixel, `Math.hypot` custa mais que a pincelada inteira. */
export function modulo(x: number, y: number): number {
  return Math.sqrt(x * x + y * y)
}

/** Põe o tom `t` (0 a 1) da escala em `s`. */
export function tingir(s: Float32Array, tons: EscalaDeTons, t: number): void {
  const i = Math.round(limitar01(t) * (DEGRAUS - 1)) * 3
  s[0] = tons[i]
  s[1] = tons[i + 1]
  s[2] = tons[i + 2]
}

/** Puxa a cor de `s` para `cor`, `q` de 0 a 1, guardando um pouco da luz que já estava lá. */
export function sujar(s: Float32Array, cor: Rgb, q: number): void {
  if (q <= 0) return
  const luz = 0.62 + (0.2126 * s[0] + 0.7152 * s[1] + 0.0722 * s[2]) / 260
  s[0] += (cor[0] * luz - s[0]) * q
  s[1] += (cor[1] * luz - s[1]) * q
  s[2] += (cor[2] * luz - s[2]) * q
}

/** A pincelada do metal: mancha larga, risco comprido no rumo da peça e um grão fino. Soma-se ao tom. */
export function pincelada(aoLongo: number, deTraves: number, p: Peca): number {
  // A mancha larga também entorta o risco: reto de ponta a ponta ele virava listra.
  const mancha = ruido(aoLongo * 0.013 + p.su, deTraves * 0.035 + p.sv)
  const risca = ruido(aoLongo * 0.021 + p.sv, (deTraves + mancha * 9) * 0.2 + p.su)
  return (
    mancha * 0.15 +
    risca * 0.05 + passoSuave(0.09, 0.15, risca) * 0.075 - passoSuave(-0.1, -0.16, risca) * 0.06 +
    ruido(aoLongo * 0.31 + p.su, deTraves * 0.44 + p.sv) * 0.035
  )
}

/**
 * A pincelada da chapa grande e parada (o bloco da culatra, a tampa): batidas curtas e cruzadas. O risco comprido da
 * `pincelada` numa chapa vira veio de madeira.
 */
export function batida(x: number, y: number, p: Peca): number {
  const u = x * 0.86 + y * 0.5
  const v = y * 0.86 - x * 0.5
  const larga = ruido(u * 0.05 + p.su, v * 0.09 + p.sv)
  const curta = ruido(v * 0.07 + p.sv, u * 0.15 + p.su)
  return ruido(x * 0.016 + p.su, y * 0.019 + p.sv) * 0.17 + passoSuave(0.04, 0.13, larga) * 0.055 - passoSuave(-0.07, -0.16, curta) * 0.05 + ruido(x * 0.37 + p.sv, y * 0.35 + p.su) * 0.04
}

/**
 * A ferrugem que escorre: línguas estreitas para baixo (+y), cheias onde `fonte` é 1 (o pé do rebite, a beira da cinta)
 * e que somem quando ela cai a 0. Devolve quanto sujar, de 0 a 1.
 */
export function escorrido(x: number, y: number, fonte: number, p: Peca): number {
  if (fonte <= 0) return 0
  const lingua = ruido(x * 0.21 + p.su, y * 0.018 + p.sv) + ruido(x * 0.55 + p.sv, y * 0.05 + p.su) * 0.35
  const falha = ruido(x * 0.16 + p.sv, y * 0.2 + p.su) * 0.35
  return passoSuave(0.36, 0.78, fonte * 0.72 + lingua * 0.9 + falha)
}

/** A luz de través de um cilindro em tabela, dos pontos [q, tom] (q de -1 a 1), com a passagem macia entre eles. */
export function luzDeTraves(pontos: readonly Ponto[]): (q: number) => number {
  const n = 256
  const tabela = new Float32Array(n + 1)
  for (let i = 0; i <= n; i += 1) {
    const q = (i / n) * 2 - 1
    let j = 1
    while (j < pontos.length - 1 && q > pontos[j][0]) j += 1
    const [q0, t0] = pontos[j - 1]
    const [q1, t1] = pontos[j]
    tabela[i] = t0 + (t1 - t0) * passoSuave(q0, q1, q)
  }
  return (q) => {
    const f = (q < -1 ? 0 : q > 1 ? 1 : (q + 1) / 2) * n
    const i = f >= n ? n - 1 : Math.floor(f)
    return tabela[i] + (tabela[i + 1] - tabela[i]) * (f - i)
  }
}

// ---------- a prancheta ----------

/** Onde se desenha: tudo em unidades do desenho; `k` = px do protótipo por unidade. */
export interface Prancheta {
  readonly c: ContextoDoMovel
  readonly cena: Cena
  readonly k: number
}

/** O que a peça pinta no ponto (x, y) do desenho: escreve a cor em `s`. */
export type Pintura = (x: number, y: number, s: Float32Array, p: Peca) => void

const TELA: MaterialDaPeca = { classe: 'liso', rgb: ESCURO_DA_FORJA }

export function naEscala(f: Forma, k: number): Forma {
  if (k === 1) return f
  const [x0, y0, x1, y1] = f.b
  return { b: [x0 * k, y0 * k, x1 * k, y1 * k], d: (x, y) => f.d(x / k, y / k) * k }
}

function aoLado(f: Forma, dx: number): Forma {
  return dx === 0 ? f : { b: [f.b[0] + dx, f.b[1], f.b[2] + dx, f.b[3]], d: (x, y) => f.d(x - dx, y) }
}

/** Põe uma peça pintada na cena; as medidas das opções (chanfro, borrão, sombra projetada) também são do desenho. */
export function por({ c, cena, k }: Prancheta, forma: Forma, pintura: Pintura, o: OpcoesDaPeca = {}): void {
  cena.partes.push(
    c.peca(naEscala(forma, k), TELA, {
      tabua: 0,
      contorno: 0.24,
      ...o,
      bisel: (o.bisel ?? 0) * k,
      suave: (o.suave ?? 0) * k,
      projeta: o.projeta === undefined ? undefined : { dist: o.projeta.dist * k, forca: o.projeta.forca, suave: (o.projeta.suave ?? 1) * k },
      textura: (_u, _v, x, y, p, s) => pintura(x / k, y / k, s, p),
    }),
  )
}

/** Um tom só, com um nada de pincelada: o parafuso, o rebite, a porca. */
export function tomSo(tons: EscalaDeTons, t: number): Pintura {
  return (x, y, s, p) => tingir(s, tons, t + ruido(x * 0.3 + p.su, y * 0.3 + p.sv) * 0.06)
}

/** O hexágono da cabeça de um parafuso, achatado de través por `achata`. */
export function sextavado(cx: number, cy: number, raio: number, giro: number, achata = 1): Forma {
  return poligono(Array.from({ length: 6 }, (_, i): Ponto => [cx + Math.cos(giro + (i * Math.PI) / 3) * raio, cy + Math.sin(giro + (i * Math.PI) / 3) * raio * achata]))
}

// ---------- as medidas (unidades do desenho: 56 por casa) ----------

const LARGURA = 672
const ALTURA = 224
const CASA = 56
/** Quanto o canhão está virado para quem olha: o seno do ângulo. Cada volta do cilindro abre isto vezes o raio. */
const VIRA = 0.19

/** A culatra: a aba de trás, o miolo, a aba da frente, a face da frente; a meia altura e onde começam as encostas. */
export const CULATRA = {
  tras: -328, fimDaAbaDeTras: -300, abaDaFrente: -214, alto: -186, face: -158,
  meiaAba: 100.8, meioMiolo: 95, encostaDaAba: 61, encostaDoMiolo: 57,
  centro: -257,
} as const
/** O cano: o raio na culatra e na boca, e onde ele nasce. */
const RAIO_NA_CULATRA = 70
const RAIO_NA_BOCA = 65.5
const NASCE = -166
/** O colarinho em que o cano entra no bloco. */
const COLARINHO = { ate: -140, raio: 78 } as const
/** As cintas: a distância da culatra (casas), a meia largura, quanto saem do cano e os rebites. */
const CINTAS_EM_CASAS: readonly number[] = [3, 5, 7]
const MEIA_CINTA = 9.8
const SAI_A_CINTA = 5.5
const REBITES = 12
/** A boca: a gola, o anel (onde começa e acaba), o raio de fora, o da alma e o quanto a face aparece. */
const BOCA = { gola: 266, anel: 277, fim: 316, raioDaGola: 76, raio: 89.6, alma: 47.6, abre: 19.5, abreDaAlma: 13.4 } as const
/** O berço: a beira de fora do trilho, de onde a onde ele vai, e a sapata de cada cinta com os dois parafusos. */
const TRILHO = { de: -192, ate: 258, dentro: 58, fora: 81.4 } as const
const SAPATA = { meia: 37, dentro: 62, fora: 88, parafuso: 25, raio: 4.2 } as const
/**
 * A sombra no chão: a altura (casas) e a força. Ela é comprida de propósito: passa por baixo da faixa que a vista 3/4
 * põe no pé da culatra, que é mais baixa que o cano (com a sombra curta a faixa ficava solta no chão, como um fio).
 */
const ALTURA_DA_SOMBRA = 3.5
const FORCA_DA_SOMBRA = 0.25
const BORDA_DA_SOMBRA = 5

export interface Medidas {
  /** Quanto a culatra (para a esquerda) e a boca (para a direita) andam quando sobra largura. */
  readonly afasta: number
  readonly cintas: readonly number[]
}

function medidasDe(c: ContextoDoMovel, k: number): Medidas {
  const afasta = Math.max(0, c.w / k - LARGURA) / 2
  const passo = (CASA * (BOCA.gola - CULATRA.face + afasta * 2)) / (BOCA.gola - CULATRA.face)
  return { afasta, cintas: CINTAS_EM_CASAS.map((casas) => CULATRA.face - 10 - afasta + casas * passo) }
}

function raioDoCano(med: Medidas, x: number): number {
  const t = limitar01((x + med.afasta - NASCE) / (BOCA.gola - NASCE + med.afasta * 2))
  return RAIO_NA_CULATRA + (RAIO_NA_BOCA - RAIO_NA_CULATRA) * t
}

// ---------- o cilindro virado ----------

/**
 * Um trecho do cilindro entre as voltas `x0` e `x1`, com o raio `raio(x)`: as duas pontas são arcos que abrem para a
 * esquerda. A distância é a de través perto das beiras e a do arco, corrigida pela inclinação, nas pontas.
 */
export function trecho(x0: number, x1: number, raioMaximo: number, raio: (x: number) => number): Forma {
  return {
    b: [x0 - VIRA * raioMaximo, -raioMaximo, x1, raioMaximo],
    d(x, y) {
      const r = raio(x)
      const ay = y < 0 ? -y : y
      const q = ay < r ? ay / r : 1
      const alto = Math.sqrt(1 - q * q)
      const arco = VIRA * r * alto
      const inclina = (VIRA * q) / (alto + 0.12)
      const g = Math.sqrt(1 + inclina * inclina)
      const deTraves = ay - r
      const esquerda = (x0 - arco - x) / g
      const direita = (x - x1 + arco) / g
      const ponta = esquerda > direita ? esquerda : direita
      return deTraves > ponta ? deTraves : ponta
    },
  }
}

/** Onde o pixel está no cilindro: `q` de través (-1 no norte, 1 no sul) e `volta`, a posição ao comprido. */
export const LUGAR = { q: 0, volta: 0 }
export function noCilindro(x: number, y: number, r: number): void {
  const q = y / r
  LUGAR.q = q < -1 ? -1 : q > 1 ? 1 : q
  LUGAR.volta = x + VIRA * r * Math.sqrt(1 - LUGAR.q * LUGAR.q)
}

/**
 * A luz do cano, do norte para o sul: a beira no escuro, a faixa comprida de luz no terço de cima, a meia-luz, o
 * escuro do lado de baixo e, quase na beira, o fio de luz que o chão devolve.
 */
export const LUZ_DO_CANO = luzDeTraves([
  [-1, 0.04], [-0.96, 0.13], [-0.88, 0.25], [-0.78, 0.4], [-0.68, 0.84], [-0.59, 0.99], [-0.52, 0.9], [-0.42, 0.6],
  [-0.28, 0.4], [-0.04, 0.26], [0.18, 0.14], [0.4, 0.05], [0.62, 0], [0.8, 0.02], [0.895, 0.2], [0.94, 0.28], [0.975, 0.12], [1, 0],
])

// ---------- o cano ----------

/** Riscos compridos de uso no lombo do cano: [de, até, altura (q), inclinação]. Poucos e desiguais. */
const RISCOS: readonly (readonly [number, number, number, number])[] = [
  [-118, -62, -0.3, 0.02], [-96, -30, -0.24, 0.025], [26, 92, -0.36, -0.015], [134, 206, -0.3, 0.012], [150, 176, -0.06, -0.03],
]
/** Mossas de estilhaço: [ao comprido, altura (q), raio]. Compridas e tortas; a quina de baixo pega a luz. */
const MOSSAS: readonly (readonly [number, number, number])[] = [[-40, -0.05, 6], [-26, 0.08, 3.4], [194, -0.16, 4.4]]
/** As emendas do tubo (volta fina de solda), ao comprido. */
const EMENDAS: readonly number[] = [-72, 168]

function pinturaDoCano(tons: EscalaDeTons, med: Medidas): Pintura {
  const raiz = COLARINHO.ate - med.afasta
  const boca = BOCA.gola + med.afasta
  return (x, y, s, p) => {
    const r = raioDoCano(med, x)
    noCilindro(x, y, r)
    const { q, volta } = LUGAR
    // A beira da luz ondula um nada, como pincel: reta de ponta a ponta o cano parecia plástico.
    const onda = ruido(volta * 0.024 + p.su, q * 1.3) * 0.085
    const luz = LUZ_DO_CANO(q + onda * (1 - q * q))
    let t = luz + pincelada(volta, y, p) * (0.55 + luz * 0.7)
    // A fuligem que volta da boca, e o escuro no pé do colarinho.
    if (volta > boca - 140) t -= 0.22 * (0.2 + t) * passoSuave(boca - 110, boca - 4, volta + ruido(volta * 0.05, y * 0.06 + p.su) * 60)
    if (volta < raiz + 30) t -= 0.2 * (0.4 + t) * passoSuave(raiz + 30, raiz, volta)
    for (const onde of EMENDAS) {
      const d = volta - onde - (onde < 0 ? -med.afasta : med.afasta)
      if (d > -2 && d < 5) t += d < 1.6 ? -0.18 * (1 - Math.abs(d + 0.2) / 1.8) : 0.1 * (1 - (d - 1.6) / 3.4)
    }
    for (const [de, ate, alto, inclina] of RISCOS) {
      if (volta < de || volta > ate) continue
      const d = Math.abs(y - alto * r - (volta - de) * inclina)
      if (d < 1.1) t += 0.13 * (1 - d / 1.1) * passoSuave(0, 12, volta - de) * passoSuave(0, 16, ate - volta)
    }
    for (const [onde, alto, raio] of MOSSAS) {
      const dx = (volta - onde) / raio
      const dy = (y - alto * r) / raio - dx * 0.3
      if (dx < -3 || dx > 3 || dy < -1.2 || dy > 1.2) continue
      const d = modulo(dx * 0.5, dy * 1.4) + ruido(volta * 0.3 + p.su, y * 0.3) * 0.5
      if (d < 1.2) t += (dx * 0.2 + dy) * 0.3 * passoSuave(1.2, 0.8, d) - 0.12 * passoSuave(0.9, 0.2, d)
    }
    // Em volta de cada cinta: a sombra dela (no tom: projetada pelo motor, ela esverdeava a luz rosada) e a ferrugem,
    // que nasce na beira e escorre pela barriga em línguas estreitas.
    let fonte = 0
    for (const onde of med.cintas) {
      const d = volta - onde
      if (d > 0 && d < MEIA_CINTA + 11) t *= 1 - 0.7 * passoSuave(MEIA_CINTA + 11, MEIA_CINTA + 1, d)
      const longe = d > 0 ? (d - MEIA_CINTA) / 34 : (-d - MEIA_CINTA) / 12
      if (longe < 1) fonte = Math.max(fonte, 1 - Math.max(0, longe))
    }
    tingir(s, tons, t)
    if (fonte > 0) sujar(s, FERRUGEM, 0.62 * escorrido(volta, y, fonte * passoSuave(-0.5, 0.35, q), p))
  }
}

/** A cinta de aço: o mesmo cilindro um dedo maior, com a quina da esquerda na luz e a da direita no escuro. */
function pinturaDaCinta(tons: EscalaDeTons, med: Medidas, onde: number): Pintura {
  const r = raioDoCano(med, onde) + SAI_A_CINTA
  return (x, y, s, p) => {
    noCilindro(x, y, r)
    const { q, volta } = LUGAR
    const u = (volta - onde) / MEIA_CINTA
    let t = LUZ_DO_CANO(q) * 1.04 + 0.07 + pincelada(y * 0.8, volta, p) * 0.9
    if (u < -0.74) t += 0.2 * passoSuave(-0.74, -0.95, u) * (0.35 + 0.65 * passoSuave(0.6, -0.5, q))
    if (u > 0.76) t -= 0.2 * passoSuave(0.76, 0.96, u)
    tingir(s, tons, t)
    sujar(s, FERRUGEM, 0.5 * escorrido(volta * 1.4, y, 0.62 + 0.2 * q + 0.14 * u, p))
  }
}

function montarCintas(m: Prancheta, tons: EscalaDeTons, med: Medidas): void {
  med.cintas.forEach((onde, i) => {
    const r = raioDoCano(med, onde) + SAI_A_CINTA
    por(m, trecho(onde - MEIA_CINTA, onde + MEIA_CINTA, r, () => r), pinturaDaCinta(tons, med, onde), { contorno: 0.3, semente: 61100 + i * 20 })
    // Doze rebites na meia volta que se vê: perto das beiras eles se juntam e achatam, como num cilindro de verdade.
    for (let j = 0; j < REBITES; j += 1) {
      const a = ((j + 0.5) / REBITES - 0.5) * Math.PI * 0.97
      const q = Math.sin(a)
      const frente = Math.cos(a)
      const cx = onde - VIRA * r * frente
      const raio = 2.9
      por(m, elipse(cx, q * (r - 0.6), raio, raio * Math.max(0.34, frente)), tomSo(tons, LUZ_DO_CANO(q) * 0.95 + 0.17), { bisel: raio * 0.9, contorno: 0.2, semente: 61101 + i * 20 + j, projeta: { dist: 1.5, forca: 0.34, suave: 0.8 } })
    }
  })
}

// ---------- a boca ----------

/** O raio do anel da boca ao comprido: cheio no meio, com os ombros redondos. */
function raioDaBoca(afasta: number): (x: number) => number {
  const meio = (BOCA.anel + BOCA.fim) / 2 + afasta
  const meia = (BOCA.fim - BOCA.anel) / 2
  return (x) => {
    const u = limitar01(Math.abs(x - meio) / meia)
    return BOCA.raio - 6.5 * u * u * u * u
  }
}

function montarBoca(m: Prancheta, tons: EscalaDeTons, med: Medidas): void {
  const { afasta } = med
  const fim = BOCA.fim + afasta
  // A gola: o degrau em que o anel assenta.
  const gola = BOCA.gola + afasta
  por(
    m,
    trecho(gola, gola + 16, BOCA.raioDaGola, () => BOCA.raioDaGola),
    (x, y, s, p) => {
      noCilindro(x, y, BOCA.raioDaGola)
      tingir(s, tons, LUZ_DO_CANO(LUGAR.q) * 0.9 + 0.03 + pincelada(y, LUGAR.volta, p) * 0.8 + (LUGAR.volta - gola < 3 ? 0.1 : 0))
    },
    { contorno: 0.3, semente: 61200, projeta: { dist: 4, forca: 0.36, suave: 2 } },
  )
  const raio = raioDaBoca(afasta)
  const anelDaBoca = trecho(BOCA.anel + afasta, fim, BOCA.raio, (x) => raio(x + VIRA * BOCA.raio * 0.6))
  por(
    m,
    anelDaBoca,
    (x, y, s, p) => {
      noCilindro(x, y, BOCA.raio)
      const { q, volta } = LUGAR
      const u = (volta - (BOCA.anel + BOCA.fim) / 2 - afasta) / ((BOCA.fim - BOCA.anel) / 2)
      // O ombro da esquerda pega a luz, o da direita cai no escuro; no meio, o sulco da ferramenta.
      let t = LUZ_DO_CANO(q) * 1.02 + 0.05 - u * Math.abs(u) * 0.17 + pincelada(y * 0.7, volta, p)
      const sulco = Math.abs(u - 0.3)
      if (sulco < 0.1) t -= 0.17 * (1 - sulco / 0.1)
      else if (u > 0.4 && u < 0.52) t += 0.07
      tingir(s, tons, t)
      // O metal que o tiro esquentou: palha na beira da frente, violeta e ardósia para trás, em faixas quebradas.
      const calor = u + ruido(q * 5 + p.su, volta * 0.08) * 0.5
      sujar(s, CALOR_DE_PALHA, 0.34 * passoSuave(0.62, 0.9, calor))
      sujar(s, CALOR_DE_ARDOSIA, 0.26 * passoSuave(0.2, 0.42, calor) * passoSuave(0.78, 0.56, calor))
      sujar(s, FERRUGEM, 0.5 * escorrido(volta * 1.2, y, 0.5 + 0.2 * q - 0.2 * u, p))
    },
    { bisel: 2.4, contorno: 0.3, semente: 61210, projeta: { dist: 9, forca: 0.44, suave: 4 } },
  )
  // A face da frente, de viés: o lábio claro em volta e a chapa queimada de fuligem até a alma.
  const raioDaFace = BOCA.raio - 5
  por(
    m,
    elipse(fim, 0, BOCA.abre, raioDaFace),
    (x, y, s, p) => {
      const f = modulo((x - fim) / BOCA.abre, y / raioDaFace)
      const alto = passoSuave(0.9, -0.95, y / raioDaFace)
      let t = 0.24 + 0.3 * alto + pincelada(y, x * 2, p) * 0.8
      if (f > 0.84) t += 0.34 * passoSuave(0.84, 0.94, f) * (0.3 + 0.7 * alto)
      t -= 0.16 * passoSuave(0.82, 0.6, f)
      tingir(s, tons, t)
    },
    { contorno: 0.3, semente: 61220 },
  )
  // A alma em meia-lua: à direita o chanfro do furo e a parede de dentro, com as raias, pegam a luz que entra.
  const cx = fim + 1.6
  por(
    m,
    elipse(cx, 0, BOCA.abreDaAlma, BOCA.alma),
    (x, y, s) => {
      const u = (x - cx) / BOCA.abreDaAlma
      const v = y / BOCA.alma
      const f = modulo(u, v)
      const lado = passoSuave(-0.15, 0.6, u + v * 0.25)
      const chanfro = passoSuave(0.8, 0.9, f)
      const raia = 0.5 + 0.5 * Math.cos((v * 9 + (1 - f) * 2.4) * Math.PI)
      tingir(s, tons, lado * (chanfro * 0.62 + (1 - chanfro) * passoSuave(0.42, 0.8, f) * (0.1 + 0.13 * raia)))
    },
    { contorno: 0.2, semente: 61230 },
  )
}

// ---------- o berço ----------

/** Trilho do berço de um lado (`lado` -1 = norte, 1 = sul): a aba de fora com o fio de luz e a canaleta no azinhavre. */
function pinturaDoTrilho(cobre: EscalaDeTons, lado: number): Pintura {
  return (x, y, s, p) => {
    const v = lado * y - 67
    let t = (lado < 0 ? 0.36 : 0.15) + batida(x * 0.6, y, p) * 0.8
    if (v < 5) t -= (lado < 0 ? 0.2 : 0.3) * passoSuave(5, -1, v)
    const canaleta = passoSuave(2.2, 0.6, Math.abs(v - 5.4))
    t -= 0.16 * canaleta
    t += (lado < 0 ? 0.4 : 0.2) * passoSuave(1.7, 0.3, Math.abs(v - 10.6))
    tingir(s, cobre, t)
    sujar(s, AZINHAVRE, 0.5 * canaleta * passoSuave(-0.1, 0.2, ruido(x * 0.06 + p.su, 4.2)))
  }
}

function faixaDoLado(x0: number, x1: number, dentro: number, fora: number, lado: number, canto: number): Forma {
  return lado < 0 ? caixa(x0, -fora, x1, -dentro, canto) : caixa(x0, dentro, x1, fora, canto)
}

function montarBerco(m: Prancheta, cobre: EscalaDeTons, med: Medidas): void {
  for (const lado of [-1, 1]) {
    const semente = 61300 + (lado + 1) * 50
    por(m, faixaDoLado(TRILHO.de - med.afasta, TRILHO.ate + med.afasta, TRILHO.dentro, TRILHO.fora, lado, 2), pinturaDoTrilho(cobre, lado), { bisel: 1.6, contorno: 0.3, semente })
    med.cintas.forEach((onde, i) => {
      // A sapata abraça a cinta por baixo, com um parafuso de cada lado dela.
      const placa = faixaDoLado(onde - SAPATA.meia - 6, onde + SAPATA.meia - 6, SAPATA.dentro, SAPATA.fora, lado, 4)
      por(
        m,
        placa,
        (x, y, s, p) => {
          const v = lado * y - 67
          tingir(s, cobre, (lado < 0 ? 0.46 : 0.15) - (v < 7 ? (lado < 0 ? 0.2 : 0.26) * passoSuave(7, 0, v) : 0) + batida(x, y, p))
          sujar(s, AZINHAVRE, 0.45 * passoSuave(0.1, 0.3, ruido(x * 0.06 + p.sv, y * 0.08 + p.su) + (Math.abs(x - onde + 6) > SAPATA.meia - 5 ? 0.12 : 0)))
        },
        { bisel: 2.2, contorno: 0.3, semente: semente + 5 + i, projeta: { dist: 2, forca: 0.3, suave: 1.2 } },
      )
      for (const ponta of [-1, 1]) {
        const px = onde - 6 + ponta * SAPATA.parafuso
        const py = lado * (SAPATA.fora - 7.6)
        por(m, elipse(px, py, SAPATA.raio + 1.6, SAPATA.raio + 1.6), tomSo(cobre, lado < 0 ? 0.3 : 0.12), { contorno: 0.2, semente: semente + 10 + i * 4 + ponta })
        por(m, sextavado(px, py, SAPATA.raio, 0.3 + i + ponta * 0.4), tomSo(cobre, lado < 0 ? 0.66 : 0.4), { bisel: 1.5, contorno: 0.24, semente: semente + 30 + i * 4 + ponta, projeta: { dist: 1.4, forca: 0.34, suave: 0.8 } })
      }
    })
  }
}

// ---------- a culatra ----------

/** Uma fatia do bloco de oito faces: de onde a onde vai, a meia altura e onde começa a encosta. */
interface FatiaDoBloco {
  readonly de: number
  readonly ate: number
  readonly meia: number
  readonly encosta: number
}

const ABA_DE_TRAS: FatiaDoBloco = { de: CULATRA.tras, ate: CULATRA.fimDaAbaDeTras, meia: CULATRA.meiaAba, encosta: CULATRA.encostaDaAba }
const MIOLO: FatiaDoBloco = { de: CULATRA.fimDaAbaDeTras - 3, ate: CULATRA.abaDaFrente + 3, meia: CULATRA.meioMiolo, encosta: CULATRA.encostaDoMiolo }
const ABA_DA_FRENTE: FatiaDoBloco = { de: CULATRA.abaDaFrente, ate: CULATRA.alto, meia: CULATRA.meiaAba, encosta: CULATRA.encostaDaAba }

/**
 * A luz do bloco: a encosta do norte recebe a luz, o alto fica a meia-luz (mais claro na esquerda de cima) e a do sul
 * cai no escuro, com o fio de luz do chão na beira. `y` já vem no referencial do bloco fechado.
 */
function tomDoBloco(f: FatiaDoBloco, x: number, y: number): number {
  const d = Math.abs(y) - f.encosta
  if (d <= 0) return 0.37 - (x - CULATRA.tras) * 0.0007 - (y + f.encosta) * 0.0013
  const v = d / (f.meia - f.encosta)
  return y < 0 ? 0.64 - 0.2 * v : 0.07 - 0.05 * v + 0.16 * passoSuave(0.8, 0.95, v)
}

/** De onde a ferrugem desce no bloco: o pé de cada parafuso das abas; no miolo, o assento da roda e a quina do norte. */
function fonteNoBloco(f: FatiaDoBloco, x: number, y: number): number {
  let fonte = 0
  if (f === MIOLO) {
    const debaixo = y - Math.sqrt(Math.max(0, RODA.assento * RODA.assento - (x - CULATRA.centro) ** 2))
    if (Math.abs(x - CULATRA.centro) < RODA.assento && debaixo > 0) fonte = 1 - debaixo / 46
    const daQuina = y + CULATRA.encostaDoMiolo
    if (daQuina > 0 && daQuina < 40) fonte = Math.max(fonte, 0.72 * (1 - daQuina / 40))
    return fonte
  }
  const meio = (f.de + f.ate) / 2
  for (const yDoParafuso of PARAFUSOS_DA_ABA) {
    const d = y - yDoParafuso - 5
    if (d > 0 && d < 34) fonte = Math.max(fonte, (1 - d / 34) * passoSuave(12, 5, Math.abs(x - meio)))
  }
  return fonte
}

function pinturaDoBloco(tons: EscalaDeTons, f: FatiaDoBloco, desce: number): Pintura {
  return (x, yDaTela, s, p) => {
    const y = yDaTela - desce
    const norte = y < 0
    const d = Math.abs(y) - f.encosta
    let t = tomDoBloco(f, x, y) + batida(x, y, p) * 1.1
    // As quinas gastas: a do norte brilha, a do sul pega um fio de luz antes de cair.
    const gasta = 0.55 + ruido(x * 0.09 + p.su, norte ? 2.5 : 8.5) * 1.1
    if (norte && d > -1.6 && d < 2) t += 0.2 * gasta * (1 - Math.abs(d - 0.2) / 1.8)
    if (!norte && d > -3 && d < 0) t += 0.2 * gasta * (1 - Math.abs(d + 1.4) / 1.6)
    tingir(s, tons, t)
    sujar(s, FERRUGEM, 0.6 * escorrido(x, y, fonteNoBloco(f, x, y), p))
  }
}

/** O parafuso grande das abas: a arruela no escuro e a cabeça sextavada; nas encostas ele aparece achatado. */
function parafusoDaAba(m: Prancheta, tons: EscalaDeTons, x: number, y: number, desce: number, semente: number): void {
  const naEncosta = Math.abs(y) > CULATRA.encostaDaAba
  const achata = naEncosta ? 0.8 : 1
  const t = tomDoBloco(ABA_DE_TRAS, x, y)
  por(m, elipse(x, y + desce, 7.4, 7.4 * achata), tomSo(tons, t - 0.2), { contorno: 0.2, semente })
  por(m, sextavado(x, y + desce, 5.6, 0.2 + (semente % 7) * 0.13, achata), tomSo(tons, t + 0.15), { bisel: 1.9, contorno: 0.26, semente: semente + 1, projeta: { dist: 1.8, forca: 0.36, suave: 1 } })
}

const PARAFUSOS_DA_ABA: readonly number[] = [-82, -47, -15.5, 15.5, 47, 82]

/** A aba de trás, com a quina cortada só na beira de fora do bloco (a de dentro de uma metade é reta). */
function formaDaAbaDeTras(y0: number, y1: number, corte: number): Forma {
  const { de, ate } = ABA_DE_TRAS
  const emCima = y0 < -CULATRA.encostaDaAba ? corte : 0
  const embaixo = y1 > CULATRA.encostaDaAba ? corte : 0
  return poligono([[de + emCima, y0], [ate, y0], [ate, y1], [de + embaixo, y1], ...(embaixo > 0 ? [[de, y1 - embaixo] as Ponto] : []), ...(emCima > 0 ? [[de, y0 + emCima] as Ponto] : [])])
}

/** A face da frente do bloco (a tira escura atrás do cano) e a aba da frente, que ficam no lugar nas duas versões. */
export function montarFrenteDaCulatra(m: Prancheta, tons: EscalaDeTons, med: Medidas): void {
  const a = med.afasta
  por(
    m,
    poligono([[CULATRA.alto - 6 - a, -CULATRA.meiaAba + 2], [CULATRA.face - a, -CULATRA.meiaAba + 12], [CULATRA.face - a, CULATRA.meiaAba - 12], [CULATRA.alto - 6 - a, CULATRA.meiaAba - 2]]),
    (x, y, s, p) => tingir(s, tons, 0.1 - 0.05 * passoSuave(-60, 60, y) + pincelada(y, x, p) * 0.7 + (x > CULATRA.face - a - 2.4 ? 0.1 : 0)),
    { contorno: 0.3, semente: 61400 },
  )
  const pintura = pinturaDoBloco(tons, ABA_DA_FRENTE, 0)
  por(m, caixa(ABA_DA_FRENTE.de - a, -CULATRA.meiaAba, ABA_DA_FRENTE.ate - a, CULATRA.meiaAba, 2), (x, y, s, p) => pintura(x + a, y, s, p), { bisel: 2.6, contorno: 0.3, semente: 61410, projeta: { dist: 7, forca: 0.4, suave: 3 } })
}

/** Os parafusos da aba da frente (na versão aberta, só os que a granada não cobre). */
export function montarParafusosDaFrente(m: Prancheta, tons: EscalaDeTons, med: Medidas, ys: readonly number[] = PARAFUSOS_DA_ABA): void {
  ys.forEach((y, i) => parafusoDaAba(m, tons, (ABA_DA_FRENTE.de + ABA_DA_FRENTE.ate) / 2 - med.afasta, y, 0, 61420 + i * 2))
}

/** Um pedaço do miolo e da aba de trás: do bloco fechado, de `y0` a `y1`, descido `desce`, menos a `mordida`. */
export interface PedacoDoBloco {
  readonly y0: number
  readonly y1: number
  readonly desce: number
  readonly semente: number
  readonly mordida?: Forma
}

export const BLOCO_FECHADO: PedacoDoBloco = { y0: -CULATRA.meiaAba, y1: CULATRA.meiaAba, desce: 0, semente: 61700 }

/** O miolo e a aba de trás, inteiros ou uma das metades. */
export function montarMioloDaCulatra(m: Prancheta, tons: EscalaDeTons, med: Medidas, pedaco: PedacoDoBloco): void {
  const { y0, y1, desce, semente, mordida } = pedaco
  const a = med.afasta
  const cortada = (f: Forma): Forma => (mordida === undefined ? f : menos(f, mordida))
  const miolo = pinturaDoBloco(tons, MIOLO, desce)
  const aba = pinturaDoBloco(tons, ABA_DE_TRAS, desce)
  const topo = Math.max(y0, -CULATRA.meioMiolo) + desce
  const fundo = Math.min(y1, CULATRA.meioMiolo) + desce
  por(m, cortada(caixa(MIOLO.de - a, topo, MIOLO.ate - a, fundo, 1.5)), (x, y, s, p) => miolo(x + a, y, s, p), { bisel: 2.2, contorno: 0.3, semente })
  const forma = cortada(aoLado(formaDaAbaDeTras(Math.max(y0, -CULATRA.meiaAba) + desce, Math.min(y1, CULATRA.meiaAba) + desce, 11), -a))
  por(m, forma, (x, y, s, p) => aba(x + a, y, s, p), { bisel: 2.8, contorno: 0.3, semente: semente + 1, projeta: { dist: 5, forca: 0.38, suave: 2.4 } })
  PARAFUSOS_DA_ABA.filter((y) => y > y0 + 6 && y < y1 - 6).forEach((y, i) => parafusoDaAba(m, tons, (ABA_DE_TRAS.de + ABA_DE_TRAS.ate) / 2 - a, y, desce, semente + 4 + i * 2))
}

/** A roda de travar: o disco de assento com os oito parafusos, a cova escura, o aro, os cinco raios e o cubo. */
const RODA = { assento: 42.5, cova: 35.5, fora: 33.6, dentro: 27.4, raios: 5, cubo: 8.6, giro: -0.42 } as const

function montarRodaDeTravar(m: Prancheta, tons: EscalaDeTons, cobre: EscalaDeTons, med: Medidas): void {
  const cx = CULATRA.centro - med.afasta
  const emVolta = (x: number, y: number): number => ((x - cx) * -0.79 + y * -0.61) / Math.max(1, modulo(x - cx, y))
  por(
    m,
    elipse(cx, 0, RODA.assento, RODA.assento),
    (x, y, s, p) => {
      const r = modulo(x - cx, y)
      // A beira da cova é um degrau para dentro: escura do lado da luz, clara do outro.
      let t = 0.36 + batida(x, y, p)
      if (r < RODA.cova + 2.4) t -= 0.24 * emVolta(x, y)
      tingir(s, tons, t)
    },
    { bisel: 3, contorno: 0.3, semente: 61500, projeta: { dist: 3.4, forca: 0.36, suave: 1.8 } },
  )
  por(
    m,
    elipse(cx, 0, RODA.cova, RODA.cova),
    (x, y, s, p) => tingir(s, tons, 0.07 - 0.1 * emVolta(x, y) * passoSuave(18, 35, modulo(x - cx, y)) + pincelada(x, y, p) * 0.6),
    { contorno: 0.2, semente: 61501 },
  )
  for (let i = 0; i < 8; i += 1) {
    const a = ((i + 0.5) * Math.PI) / 4
    por(m, elipse(cx + Math.cos(a) * 39, Math.sin(a) * 39, 2.2, 2.2), tomSo(tons, 0.58), { bisel: 1.7, contorno: 0.24, semente: 61510 + i, projeta: { dist: 1, forca: 0.3, suave: 0.7 } })
  }
  let raios: Forma = elipse(cx, 0, RODA.cubo, RODA.cubo)
  for (let i = 0; i < RODA.raios; i += 1) {
    const a = RODA.giro - Math.PI / 2 + (i * Math.PI * 2) / RODA.raios
    const [c, n] = [Math.cos(a), Math.sin(a)]
    raios = uniao(raios, barra(cx, 0, cx + c * (RODA.dentro + 1), n * (RODA.dentro + 1), 5.8))
  }
  const sombra = { dist: 6.5, forca: 0.46, suave: 2.2 }
  por(m, raios, (x, y, s, p) => tingir(s, cobre, 0.4 + batida(x, y, p) * 0.6), { bisel: 2.2, contorno: 0.3, semente: 61530, projeta: sombra })
  por(
    m,
    anel(cx, 0, RODA.fora, RODA.fora, RODA.dentro, RODA.dentro),
    (x, y, s, p) => {
      const luz = emVolta(x, y)
      tingir(s, cobre, 0.4 + 0.34 * luz * luz * luz + batida(x, y, p) * 0.6)
      sujar(s, AZINHAVRE, 0.4 * passoSuave(0.14, 0.3, ruido(x * 0.1 + p.su, y * 0.1 + p.sv)))
    },
    { bisel: 2.9, contorno: 0.3, semente: 61531, projeta: sombra },
  )
  // O punho fica num lado só do aro: é ele que diz que a roda gira.
  por(m, elipse(cx + 24.5, -18.4, 5, 5), (x, y, s, p) => tingir(s, tons, 0.44 + 0.22 * emVolta(x - 24.5, y + 18.4) + batida(x, y, p)), { bisel: 3.4, contorno: 0.3, semente: 61534, projeta: { dist: 4, forca: 0.42, suave: 1.6 } })
  por(m, elipse(cx, 0, RODA.cubo, RODA.cubo), tomSo(cobre, 0.46), { bisel: 3, contorno: 0.28, semente: 61532, projeta: { dist: 1.6, forca: 0.34, suave: 1 } })
  por(m, sextavado(cx, 0, 4.4, 0.5), tomSo(tons, 0.72), { bisel: 1.4, contorno: 0.28, semente: 61533, projeta: { dist: 1.2, forca: 0.34, suave: 0.8 } })
}

/** A dobradiça da tampa, na beira do sul, e o olhal de içar, na do norte: quebram o retângulo do bloco. */
function montarFerragens(m: Prancheta, tons: EscalaDeTons, med: Medidas): void {
  const cx = CULATRA.centro - med.afasta
  por(m, capsula(cx - 30, 99, cx + 30, 99, 5.6), (x, y, s, p) => tingir(s, tons, 0.34 - (y - 93) * 0.028 + pincelada(x, y, p)), { contorno: 0.3, semente: 61600 })
  for (const [i, x0] of [cx - 33, cx - 7, cx + 19].entries()) {
    por(m, caixa(x0, 92.4, x0 + 14, 106.4, 2.6), (x, y, s, p) => tingir(s, tons, 0.42 - (y - 92) * 0.026 + pincelada(x, y, p)), { bisel: 1.6, contorno: 0.3, semente: 61602 + i, projeta: { dist: 1.6, forca: 0.32, suave: 1 } })
  }
  por(m, anel(cx, -96, 11, 10, 5.4, 4.6), (x, y, s, p) => tingir(s, tons, 0.5 + pincelada(x, y, p)), { bisel: 2.4, contorno: 0.3, semente: 61610, projeta: { dist: 2.6, forca: 0.36, suave: 1.4 } })
}

// ---------- a montagem ----------

export interface Canhao {
  readonly m: Prancheta
  readonly med: Medidas
  readonly ferro: EscalaDeTons
  readonly cobre: EscalaDeTons
}

/** O cobre velho do berço: menos vermelho e mais fosco que a tinta da forja, para não gritar ao lado do ferro. */
const TINTA_DO_BERCO: Rgb = [0.7, 0.725, 0.93]

/** As sombras no chão e tudo o que não muda de uma versão para a outra: o berço, a frente do bloco, o cano e a boca. */
export function montarCorpoDoCanhao(c: ContextoDoMovel, cena: Cena): Canhao {
  const k = Math.min(c.h / ALTURA, c.w / LARGURA)
  const m: Prancheta = { c, cena, k }
  const med = medidasDe(c, k)
  const ferro = tonsDe(c.m.cano.rgb)
  const cobre = tonsDe(c.m.berco.rgb, TINTA_DO_BERCO)
  cena.corDoPiso = ESCURO_DA_FORJA
  const a = med.afasta
  const { tras, alto, face, meiaAba } = CULATRA
  const bloco = naEscala(poligono([[tras + 11 - a, -meiaAba], [alto - a, -meiaAba], [face - a, 12 - meiaAba], [face - a, meiaAba - 12], [alto - a, meiaAba], [tras + 11 - a, meiaAba], [tras - a, meiaAba - 11], [tras - a, 11 - meiaAba]]), k)
  const trilhos = naEscala(caixa(TRILHO.de - a, -TRILHO.fora, TRILHO.ate + a, TRILHO.fora, 3), k)
  const comprida = { z: CASA * k * ALTURA_DA_SOMBRA, suave: BORDA_DA_SOMBRA * k, forca: FORCA_DA_SOMBRA }
  cena.sombras.push(
    // A do cano vai solta (as pontas dela caem debaixo da culatra e da boca); arrastadas, só as duas que fazem canto.
    { forma: naEscala(caixa(CULATRA.face - 20 - a, -RAIO_NA_CULATRA, BOCA.gola + a, RAIO_NA_CULATRA), k), solta: true, ...comprida },
    { forma: naEscala(caixa(tras + 10 - a, -CULATRA.meioMiolo, face - a, CULATRA.meioMiolo, 10), k), ...comprida },
    { forma: naEscala(caixa(BOCA.anel - 4 + a, -BOCA.raio, BOCA.fim + 8 + a, BOCA.raio, 12), k), ...comprida },
    contato(trilhos, FORCA_DA_SOMBRA),
    contato(bloco, FORCA_DA_SOMBRA),
  )
  montarBerco(m, cobre, med)
  montarFrenteDaCulatra(m, ferro, med)
  const nasce = NASCE - a
  const gola = BOCA.gola + a
  por(m, trecho(nasce, gola + 6, RAIO_NA_CULATRA, (x) => raioDoCano(med, x)), pinturaDoCano(ferro, med), { contorno: 0.3, semente: 61000, projeta: { dist: 9, forca: 0.5, suave: 4 } })
  // O colarinho: o degrau grosso em que o cano entra no bloco.
  por(
    m,
    trecho(nasce, COLARINHO.ate - a, COLARINHO.raio, () => COLARINHO.raio),
    (x, y, s, p) => {
      noCilindro(x, y, COLARINHO.raio)
      const u = (LUGAR.volta - nasce) / (COLARINHO.ate - a - nasce)
      tingir(s, ferro, LUZ_DO_CANO(LUGAR.q) * 0.92 + 0.02 - 0.2 * passoSuave(0.35, 0, u) + (u > 0.84 ? -0.12 : 0) + pincelada(y, LUGAR.volta, p))
    },
    { contorno: 0.3, semente: 61010, projeta: { dist: 5, forca: 0.4, suave: 2.4 } },
  )
  montarCintas(m, ferro, med)
  montarBoca(m, ferro, med)
  return { m, med, ferro, cobre }
}

/** O canhão pronto, com a culatra fechada. */
export const montarCanhaoColossal: MontarMovel = (c, cena) => {
  const { m, med, ferro, cobre } = montarCorpoDoCanhao(c, cena)
  montarFerragens(m, ferro, med)
  montarMioloDaCulatra(m, ferro, med, BLOCO_FECHADO)
  montarParafusosDaFrente(m, ferro, med)
  montarRodaDeTravar(m, ferro, cobre, med)
}
