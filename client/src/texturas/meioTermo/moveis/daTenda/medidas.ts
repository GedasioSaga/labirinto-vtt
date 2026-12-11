/**
 * As MEDIDAS da tenda (`../tenda.ts`): as fixas (px do protótipo numa tenda de 2 casas de largura) e as de uma
 * tenda (`medir`), com os pontos da lona, das amarras e das estacas que saem delas. Saíram de `tenda.ts` na Fase 3
 * da arrumação (11/12/2026), sem mudar nada.
 */
import type { Ponto } from '../formas'
import { G, type ContextoDoMovel } from '../contexto'

// ---------- as medidas (px do protótipo numa tenda de 2 casas de largura; crescem com a largura) ----------

/** Da beira da lona à beira da pegada: dos lados (as cordas das beiras) e nas pontas (as cordas dos mastros). */
export const FOLGA_DOS_LADOS = 17
export const FOLGA_DAS_PONTAS = 20
/** A lona nunca fica mais curta que esta fração do comprimento da pegada (a pegada curta e larga). */
export const COMPRIMENTO_MINIMO = 0.45
/** A altura da cumeeira, em casas; quanto a ponta do mastro passa dela e o raio do mastro (px). */
export const ALTURA_DA_CUMEEIRA = 1.1
export const PONTA_DO_MASTRO = 6.5
export const RAIO_DO_MASTRO = 1.3
/** Esticada, a tenda ganha um mastro no meio a cada vão deste comprimento (px). */
export const VAO_ENTRE_MASTROS = 125
/** Sem vara de cumeeira, a lona cede no meio de cada vão esta fração dele (só se nota de lado); a curva é desenhada com estes pontos por vão. */
export const CEDE_DA_CUMEEIRA = 0.025
export const PONTOS_POR_VAO = 10
/** A fita da cumeeira (o raio) e quanto a água de baixo passa dela (fica debaixo da outra, sem chanfro na emenda). */
export const RAIO_DA_CUMEEIRA = 1.25
export const PASSA_DA_CUMEEIRA = 0.6
/** As estacas: o recuo da beira da pegada, o raio, a altura fora do chão e o quanto deitam para fora (px). */
export const RECUO_DA_ESTACA = 3.5
export const RAIO_DA_ESTACA = 1.35
export const ALTURA_DA_ESTACA = 4.6
export const DEITADA = 1.2
export const RAIO_DA_CORDA = 0.5
/** As cordas dos mastros: a meia abertura do V no chão (fração da meia largura) e a amarra, abaixo da ponta (px). */
export const ABERTURA_DO_V = 0.75
export const AMARRA_NO_MASTRO = 2.2
/** As cordas das beiras: o passo entre elas, a altura da amarra na lona (fração da altura) e quanto as das pontas abrem (px). */
export const PASSO_DAS_CORDAS = 33
export const ALTURA_DA_AMARRA = 0.2
export const ABERTURA_DAS_CORDAS = 7
/** A bainha: o passo das estaquinhas, o quanto ficam fora da beira, o raio e a barriga da beira entre duas delas (px). */
export const PASSO_DA_BAINHA = 11.5
export const FORA_DA_BAINHA = 2.2
export const RAIO_DA_ESTAQUINHA = 0.75
export const ALTURA_DA_ESTAQUINHA = 1.7
export const BARRIGA_DA_BEIRA = 0.5
/** A largura de cada pano de lona costurado (px). */
export const PANO = 24
/**
 * A porta, como uma cortina presa dos lados: a altura da amarra de cada aba
 * (fração da altura), o quanto ela fica para dentro da beira da empena nessa
 * altura (fração da meia largura da empena ali), a meia largura do vão no chão
 * (fração da meia largura) e o alto do vão (fração da altura).
 */
export const PORTA = { amarra: 0.36, puxada: 0.62, pe: 0.3, alto: 0.94 } as const
/** A porta vista de cima: o fundo do recorte escuro (px). */
export const FUNDO_DA_PORTA = 12
/**
 * A trouxa de cada aba: o pano juntado na amarra, da beira do vão à beira da
 * empena, com a corda por cima (px): o quanto ela entra no vão e o quanto fica
 * longe da beira da empena, a meia altura do bojo e o quanto sai da empena.
 */
export const TROUXA = { entra: 0.6, folga: 0.8, meiaAltura: 2.3, sai: 1.3 } as const
/** O passo das dobras de pé da trouxa (radianos por px). */
export const PASSO_DAS_DOBRAS = 1.15
/** As pregas que a amarra puxa na aba: quantas meias-voltas no leque, o alcance (fração da altura) e a luz. */
export const PREGAS_DA_ABA = { voltas: 12, alcance: 0.6, luz: 0.12 } as const
/** A esteira e a manta: a meia largura, até onde vão lá dentro e quanto saem pela porta (px); a manta vai torta. */
export const MEDIDAS_DA_ESTEIRA = { meia: 6.5, dentro: 18, fora: 10 } as const
export const MEDIDAS_DA_MANTA = { meia: 4.6, dentro: 7, fora: 3.2, desvio: 1.2, giro: 0.12 } as const
/** A costura da porta de trás, fechada: as alturas das atadeiras (fração da altura). */
export const ATADEIRAS = [0.16, 0.36, 0.56, 0.76] as const
/** Na 3/4, quanto a base comum das âncoras fica além da pegada (px): todas as peças sobem na ordem em que entram. */
export const BASE_DA_ORDEM = 8

/** Os dois lados da tenda (-1 oeste, 1 leste) e as duas pontas (-1 a de trás, 1 a da porta). */
export const LADOS = [-1, 1] as const
export const PONTAS = [-1, 1] as const


// ---------- as medidas de uma tenda ----------

export interface Mancha {
  readonly x: number
  readonly y: number
  readonly rx: number
  readonly ry: number
  readonly semente: number
}

export interface Remendo {
  readonly x: number
  readonly y: number
  /** A meia largura (de través) e o meio comprimento (ao longo da cumeeira), no chão, vistos de cima. */
  readonly mx: number
  readonly my: number
  readonly giro: number
}

export interface Tenda {
  /** Escala do detalhe (1 numa tenda de 2 casas de largura). */
  readonly k: number
  /** Meia pegada. */
  readonly sx: number
  readonly sy: number
  /** Meia largura da lona no chão (a beira), meio comprimento e altura da cumeeira. */
  readonly E: number
  readonly L: number
  readonly H: number
  readonly ponta: number
  /** O y de cada mastro, de trás para a frente (o primeiro e o último são os das pontas). */
  readonly mastros: readonly number[]
  /** O quanto a cumeeira cede no meio de cada vão e os y em que ela é desenhada, de trás para a frente. */
  readonly cede: number
  readonly cumeeira: readonly number[]
  /** O y de cada corda das beiras. */
  readonly laterais: readonly number[]
  /** O y de cada costura entre dois panos. */
  readonly costuras: readonly number[]
  /** O y de cada estaquinha da bainha. */
  readonly bainha: readonly number[]
  readonly manchas: readonly Mancha[]
  readonly remendo: Remendo
}

/** `n` + 1 pontos de `de` a `ate`, as pontas inclusive. */
export function repartir(de: number, ate: number, n: number): number[] {
  return Array.from({ length: n + 1 }, (_, i) => de + ((ate - de) * i) / n)
}

export function medir(c: ContextoDoMovel): Tenda {
  const k = c.hw / G
  const E = c.hw - FOLGA_DOS_LADOS * k
  const L = Math.max(c.hh - FOLGA_DAS_PONTAS * k, c.hh * COMPRIMENTO_MINIMO)
  const vaos = Math.max(1, Math.ceil((2 * L) / (VAO_ENTRE_MASTROS * k)))
  const cordas = Math.max(2, Math.round((2 * L) / (PASSO_DAS_CORDAS * k)))
  const panos = Math.max(2, Math.round((2 * L) / (PANO * k)))
  const estaquinhas = Math.max(4, Math.round((2 * L) / (PASSO_DA_BAINHA * k)))
  return {
    k,
    sx: c.hw,
    sy: c.hh,
    E,
    L,
    H: ALTURA_DA_CUMEEIRA * G * k,
    ponta: PONTA_DO_MASTRO * k,
    mastros: repartir(-L, L, vaos),
    cede: (CEDE_DA_CUMEEIRA * 2 * L) / vaos,
    cumeeira: repartir(-L, L, vaos * PONTOS_POR_VAO),
    laterais: Array.from({ length: cordas }, (_, i) => -L + ((i + 0.5) * 2 * L) / cordas),
    costuras: repartir(-L, L, panos).slice(1, -1),
    bainha: repartir(-L, L, estaquinhas),
    manchas: [
      { x: -0.47 * E, y: -0.4 * L, rx: 8.5 * k, ry: 7 * k, semente: 11 },
      { x: 0.52 * E, y: 0.32 * L, rx: 6.2 * k, ry: 5.2 * k, semente: 23 },
    ],
    remendo: { x: -0.5 * E, y: 0.2 * L, mx: 4.4 * k, my: 7 * k, giro: 0.1 },
  }
}

/** A altura da lona acima do chão no x dado (zero na beira). */
export function alturaDaLona(t: Tenda, x: number): number {
  return t.H * (1 - Math.min(1, Math.abs(x) / t.E))
}

/** A amarra da corda da beira na lona, (x, y, z) do objeto. */
export function amarraDoLado(t: Tenda, lado: number, y: number): [number, number, number] {
  return [lado * t.E * (1 - ALTURA_DA_AMARRA), y, t.H * ALTURA_DA_AMARRA]
}

/** A estaca da corda da beira: as das pontas da tenda abrem um pouco para fora. */
export function estacaDoLado(t: Tenda, lado: number, y: number): Ponto {
  return [lado * (t.sx - RECUO_DA_ESTACA * t.k), y + (ABERTURA_DAS_CORDAS * t.k * y) / t.L]
}

/** A amarra das cordas do mastro da ponta, (x, y, z) do objeto. */
export function amarraDoMastro(t: Tenda, ponta: number): [number, number, number] {
  return [0, ponta * t.L, t.H + t.ponta - AMARRA_NO_MASTRO * t.k]
}

/** A estaca de uma perna do V da ponta. */
export function estacaDaPonta(t: Tenda, ponta: number, lado: number): Ponto {
  return [lado * ABERTURA_DO_V * t.E, ponta * (t.sy - RECUO_DA_ESTACA * t.k)]
}

/**
 * O contorno de uma água em (x, y, z) do objeto: a cumeeira de trás, a beira
 * presa pelas estaquinhas (puxada nelas, com a barriga entre duas) e a
 * cumeeira da frente. `passa` = quanto ela passa da cumeeira, para o outro lado.
 */
export function contornoDaAgua(t: Tenda, lado: number, passa: number): [number, number, number][] {
  const barriga = BARRIGA_DA_BEIRA * t.k
  const pontos: [number, number, number][] = []
  t.bainha.forEach((y, i) => {
    pontos.push([lado * (t.E + barriga), y, 0])
    if (i < t.bainha.length - 1) pontos.push([lado * (t.E - barriga), (y + t.bainha[i + 1]) / 2, 0])
  })
  // A cumeeira, da frente para trás, cedendo um nada no meio de cada vão entre dois mastros.
  for (const y of [...t.cumeeira].reverse()) pontos.push([-lado * passa, y, alturaDaCumeeira(t, y)])
  return pontos
}

/** A altura da cumeeira no y dado: a do mastro, menos o quanto a lona cede no vão. */
export function alturaDaCumeeira(t: Tenda, y: number): number {
  return t.H - t.cede * barrigaNoVao(t, y)
}

/** Os quatro cantos do remendo, em (x, y, z) do objeto (ele fica deitado na água do oeste). */
export function cantosDoRemendo(t: Tenda): [number, number, number][] {
  const r = t.remendo
  const c = Math.cos(r.giro)
  const s = Math.sin(r.giro)
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([a, b]): [number, number, number] => {
    const x = r.x + a * r.mx * c - b * r.my * s
    return [x, r.y + a * r.mx * s + b * r.my * c, alturaDaLona(t, x)]
  })
}


/** A barriga no vão entre dois mastros, no y dado: 0 junto de um mastro, 1 no meio do vão. */
export function barrigaNoVao(t: Tenda, y: number): number {
  const m = t.mastros
  for (let i = 1; i < m.length; i += 1) {
    if (y <= m[i]) return Math.max(0, Math.sin((Math.PI * (y - m[i - 1])) / (m[i] - m[i - 1])))
  }
  return 0
}
