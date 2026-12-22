/**
 * APOIO DO BARCO E DO NAVIO (22/12/2026, família "Barco e navio" do item 16 do goal): a madeira velha de mar, a ponta
 * lascada, a tábua solta, a corda e o remo, que o barco naufragado e o mastro de navio dividem.
 *
 * A MADEIRA VELHA é a do material escolhido com a cor lavada: sol, sal e chuva tiram o laranja dela. Ela é pintada por
 * uma escada de tons, do escuro ao claro: cada plano (o costado na sombra, o costado na luz, o tampo da amurada) mora num
 * degrau, e é o degrau que diz para onde o plano olha. Nenhum contorno é riscado.
 *
 * Tudo é desenhado num LUGAR (meio e giro) e a luz é levada para o referencial dele: um pedaço de casco torto continua
 * com a luz de cima à esquerda da tela.
 */
import { hash, misturar, passoSuave, rgb, type Rgb } from '../../ruido'
import { cadeia, type Caixa, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type MaterialDaPeca, type Projecao, type Textura } from './motor'
import { QUARTO, type ContextoDoMovel } from './contexto'
import { levada, type Lugar } from './apoioDosCaixotes'
import { luzNaCoisa, tingir } from './apoioDosLivrosEPapeis'

export const liso = (cor: Rgb): MaterialDaPeca => ({ classe: 'liso', rgb: cor })
export const limitar = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v)

// ---------- as cores ----------

/** O escuro das peças da família: pardo, mais frio que o da nogueira, que avermelhava as frestas. */
export const ESCURO_DO_MAR = rgb('#46382e')
/** Por dentro da madeira que quebrou. */
const QUEBRA = rgb('#c8ae7e')
export const LIMO = rgb('#6f7d4b')
/** O prego velho e a mancha dele na madeira. */
export const FERRUGEM = rgb('#6f4c3a')
const TETO = 236

const vezes = (c: Rgb, k: number): Rgb => [Math.min(TETO, c[0] * k), Math.min(TETO, c[1] * k), Math.min(TETO, c[2] * k)]

export interface TonsDaMadeira {
  /** Do escuro ao claro, seis degraus: o 3 é a cor da tábua plana. */
  readonly escada: readonly Rgb[]
  readonly quebra: Rgb
}

const DEGRAUS = [0.42, 0.59, 0.79, 1, 1.2, 1.38]
/** O pardo da madeira que ficou anos na água, e quanto a cor escolhida cede a ele. */
const PARDO_DO_MAR = rgb('#8a7560')
const CEDE_AO_MAR = 0.78

const luzDaCor = ([r, g, b]: Rgb): number => 0.3 * r + 0.59 * g + 0.11 * b

/** A madeira do material escolhido depois de anos na água: guarda a luz dela e perde quase toda a cor. */
export function madeiraDeMar(m: MaterialDaPeca, cede = CEDE_AO_MAR): TonsDaMadeira {
  const base = misturar(m.rgb, vezes(PARDO_DO_MAR, luzDaCor(m.rgb) / luzDaCor(PARDO_DO_MAR)), cede)
  return { escada: DEGRAUS.map((k) => vezes(base, k)), quebra: misturar(vezes(base, 1.42), QUEBRA, 0.72) }
}

/** Pinta em `s` o degrau `t` da escada (com fração: entre dois degraus). */
export function porTom(s: Float32Array, escada: readonly Rgb[], t: number): void {
  const n = escada.length - 1
  const q = t < 0 ? 0 : t > n - 0.001 ? n - 0.001 : t
  const i = Math.floor(q)
  const f = q - i
  const a = escada[i]
  const b = escada[i + 1]
  s[0] = a[0] + (b[0] - a[0]) * f
  s[1] = a[1] + (b[1] - a[1]) * f
  s[2] = a[2] + (b[2] - a[2]) * f
}

// ---------- a luz ----------

const LUZ_DE_CIMA = 0.62
/** Quantos degraus da escada separam o plano virado para a luz do plano de costas para ela. */
const DEGRAUS_POR_LUZ = 4.6

/** Quantos degraus soma (ou tira) um plano que sobe `gx, gy` px por px no referencial da luz dada. */
export function degrauDoPlano(luz: Ponto, gx: number, gy: number): number {
  return DEGRAUS_POR_LUZ * ((LUZ_DE_CIMA - gx * luz[0] - gy * luz[1]) / Math.sqrt(1 + gx * gx + gy * gy) - LUZ_DE_CIMA)
}

/** A textura que pinta no referencial do lugar: o motor entrega o ponto do móvel. */
export function pintarNoLugar({ x: cx, y: cy, ang }: Lugar, pintar: (px: number, py: number, s: Float32Array, escala: number) => void): Textura {
  if (cx === 0 && cy === 0 && ang === 0) return (_u, _v, x, y, _p, s, escala) => pintar(x, y, s, escala)
  const co = Math.cos(ang)
  const si = Math.sin(ang)
  return (_u, _v, x, y, _p, s, escala) => {
    const dx = x - cx
    const dy = y - cy
    pintar(dx * co + dy * si, dy * co - dx * si, s, escala)
  }
}

// ---------- o lugar ----------

/** Leva um ponto do referencial do lugar (o casco torto, a verga) para o do móvel. */
export function levarPonto(l: Lugar, x: number, y: number): Ponto {
  const [co, si] = [Math.cos(l.ang), Math.sin(l.ang)]
  return [l.x + x * co - y * si, l.y + x * si + y * co]
}

/** Um lugar dentro de outro: o casco torto, ou a verga, dentro da pegada que já pode estar de pé. */
export function dentro(l: Lugar, x: number, y: number, ang = 0): Lugar {
  const [px, py] = levarPonto(l, x, y)
  return { x: px, y: py, ang: l.ang + ang }
}

/** Quem estica a pegada para o alto quer a peça de pé: ela é a mesma, girada um quarto de volta. */
export function deitadoNaPegada(c: ContextoDoMovel): Lugar & { readonly hw: number; readonly hh: number } {
  return c.h > c.w ? { x: 0, y: 0, ang: QUARTO, hw: c.hh, hh: c.hw } : { x: 0, y: 0, ang: 0, hw: c.hw, hh: c.hh }
}

// ---------- contas em grade ----------

/** Mede `f` uma vez numa grade e depois só lê dela, com a passagem macia de um nó ao outro. */
export function campo([x0, y0, x1, y1]: Caixa, passo: number, f: (x: number, y: number) => number): (x: number, y: number) => number {
  const W = Math.max(2, Math.ceil((x1 - x0) / passo) + 2)
  const H = Math.max(2, Math.ceil((y1 - y0) / passo) + 2)
  const T = new Float32Array(W * H)
  for (let j = 0, o = 0; j < H; j += 1) for (let i = 0; i < W; i += 1, o += 1) T[o] = f(x0 + i * passo, y0 + j * passo)
  const porPx = 1 / passo
  const ultimoX = W - 1.001
  const ultimoY = H - 1.001
  return (x, y) => {
    let gx = (x - x0) * porPx
    let gy = (y - y0) * porPx
    gx = gx < 0 ? 0 : gx > ultimoX ? ultimoX : gx
    gy = gy < 0 ? 0 : gy > ultimoY ? ultimoY : gy
    // Já não é negativo: tirar a parte quebrada assim é bem mais rápido, e isto roda uma vez por pixel da caixa.
    const i = gx | 0
    const j = gy | 0
    const o = j * W + i
    const fx = gx - i
    const a = T[o]
    const b = T[o + W]
    const emCima = a + (T[o + 1] - a) * fx
    return emCima + (b + (T[o + W + 1] - b) * fx - emCima) * (gy - j)
  }
}

const FOLGA_DA_GRADE = 4
/** Fora daqui a distância não muda mais nada: a passagem de um nó ao outro fica no meio da beira. */
const DISTANCIA_NA_GRADE = 5

/** Uma forma cara medida em grade: a do casco e a da ponta rasgada. */
export function emGrade(b: Caixa, passo: number, d: (x: number, y: number) => number): Forma {
  const [x0, y0, x1, y1] = b
  const k = FOLGA_DA_GRADE
  const T = campo([x0 - k, y0 - k, x1 + k, y1 + k], passo, (x, y) => limitar(d(x, y), -DISTANCIA_NA_GRADE, DISTANCIA_NA_GRADE))
  return { b, d: (x, y) => (x < x0 - k || x > x1 + k || y < y0 - k || y > y1 + k ? DISTANCIA_NA_GRADE : T(x, y)) }
}

/** Longe assim de qualquer forma a sombra é zero: basta um número grande. */
const FORA_DA_SOMBRA = 40

/**
 * Várias formas numa só, para a sombra do chão: o motor arrasta a sombra em passos e pergunta por ela em cada um (vinte,
 * no mastro). Uma grade de 1 px, sem a passagem macia, basta: a beira da sombra é mais larga que isso.
 */
export function paraSombra(formas: readonly Forma[]): Forma {
  const b: Caixa = [Math.min(...formas.map((f) => f.b[0])), Math.min(...formas.map((f) => f.b[1])), Math.max(...formas.map((f) => f.b[2])), Math.max(...formas.map((f) => f.b[3]))]
  const k = FOLGA_DA_GRADE
  const [x0, y0] = [b[0] - k, b[1] - k]
  const W = Math.ceil(b[2] + k - x0) + 1
  const H = Math.ceil(b[3] + k - y0) + 1
  const T = new Float32Array(W * H).fill(FORA_DA_SOMBRA)
  for (const f of formas) {
    const [de, ate] = [Math.max(0, Math.floor(f.b[0] - k - x0)), Math.min(W, Math.ceil(f.b[2] + k - x0) + 1)]
    const [cima, baixo] = [Math.max(0, Math.floor(f.b[1] - k - y0)), Math.min(H, Math.ceil(f.b[3] + k - y0) + 1)]
    for (let j = cima; j < baixo; j += 1) for (let i = de; i < ate; i += 1) T[j * W + i] = Math.min(T[j * W + i], f.d(x0 + i + 0.5, y0 + j + 0.5))
  }
  return {
    b,
    d(x, y) {
      const i = (x - x0) | 0
      const j = (y - y0) | 0
      return i < 0 || j < 0 || i >= W || j >= H ? FORA_DA_SOMBRA : T[j * W + i]
    },
  }
}

/**
 * A sombra de um corpo grosso que sobe `z` px do chão: arrastada só até quase a metade da altura, onde ela já encosta na
 * do topo, que vai solta. É a mesma mancha que arrastar até o fim, em metade das contas.
 */
export function porSombraDoCorpo(cena: Cena, noChao: Forma, z: number): void {
  const forca = 0.34 - 0.0022 * z
  cena.sombras.push({ forma: noChao, z: z * 0.47, forca }, { forma: noChao, z, solta: true, forca })
}

// ---------- a madeira ----------

/** O veio, em degraus da escada: faixas compridas ao longo de `u`, os fios da madeira gasta e, às vezes, uma racha. */
export function veio(u: number, v: number, sem: number): number {
  const a = ruido(u * 0.02 + sem * 7.31, v * 0.4 + sem * 3.17)
  const b = ruido(u * 0.07 + sem * 1.93, v * 1.05 + sem * 5.7)
  const r = ruido(u * 0.016 + sem * 2.71, v * 0.62 + sem * 9.1)
  const fio = Math.sin((v + ruido(u * 0.028 + sem * 4.3, v * 0.09 + sem) * 7) * 2.7)
  const racha = r > 0.24 ? Math.min(1, (r - 0.24) / 0.09) : 0
  return a * 1.25 + b * 0.8 + fio * 0.17 - racha * 0.95
}

/** Uma ponta quebrada: a fibra corre com o veio, em tiras de larguras desiguais, cada uma cortada de viés. */
export interface Ponta {
  /** A quebra em `q` (-1 a 1 na largura da peça): 0 = o bico mais comprido, 1 = o fundo do vão. */
  em(q: number): number
  /** Px da beira rasgada, positivo na madeira: `ao` px para dentro da linha dos bicos, em `q` da largura. */
  dentro(ao: number, q: number, meia: number, fundo: number): number
}

/** Longe disto da quebra a conta exata da beira não muda nada. */
const PERTO_DA_QUEBRA = 6

/** A quebra desenhada ponto a ponto, de uma beira à outra: `[lugar na largura (-1 a 1), fundo do vão (0 a 1)]`. */
export function pontaPor(pontos: readonly Ponto[]): Ponta {
  const n = pontos.length
  const Q = pontos.map(([q]) => q)
  const F = pontos.map(([, f]) => f)
  const em = (q: number): number => {
    let i = 1
    while (i < n - 1 && q > Q[i]) i += 1
    return F[i - 1] + (F[i] - F[i - 1]) * limitar((q - Q[i - 1]) / (Q[i] - Q[i - 1] || 1), 0, 1)
  }
  return {
    em,
    dentro(ao, q, meia, fundo) {
      const reto = ao - fundo * em(q)
      if (reto > fundo + PERTO_DA_QUEBRA || reto < -fundo - PERTO_DA_QUEBRA) return reto
      let menor = Infinity
      for (let i = 1; i < n; i += 1) {
        const dx = (F[i] - F[i - 1]) * fundo
        const dy = (Q[i] - Q[i - 1]) * meia
        const px = ao - F[i - 1] * fundo
        const py = (q - Q[i - 1]) * meia
        const h = limitar((px * dx + py * dy) / (dx * dx + dy * dy || 1e-9), 0, 1)
        const fx = px - dx * h
        const fy = py - dy * h
        const longe = fx * fx + fy * fy
        if (longe < menor) menor = longe
      }
      return reto < 0 ? -Math.sqrt(menor) : Math.sqrt(menor)
    },
  }
}

/**
 * A tábua quebra de viés, de um lado ao outro, em degraus: o viés de cada tira segue o da tábua. Com o viés sorteado
 * tira a tira saíam presas (dois Vs), e com tiras iguais, um garfo.
 */
export function pontaLascada(sem: number, tiras = 3): Ponta {
  const pontos: Ponto[] = []
  const corte = (i: number): number => (i === 0 ? -1 : i === tiras ? 1 : -1 + (2 * (i + (hash(i, sem, 2101) - 0.5) * 0.7)) / tiras)
  const desce = hash(1, sem, 2105) < 0.5
  for (let i = 0; i < tiras; i += 1) {
    const naOrdem = desce ? i : tiras - 1 - i
    const raso = (0.62 * naOrdem) / Math.max(1, tiras - 1) * (0.35 + 0.65 * hash(3, sem, 2105)) + 0.3 * hash(i, sem, 2102)
    const fundo = Math.min(1, raso + 0.14 + 0.3 * hash(i, sem, 2103) + (tiras === 1 ? 0.4 : 0))
    pontos.push([corte(i), desce ? raso : fundo], [corte(i + 1), desce ? fundo : raso])
  }
  return pontaPor(pontos)
}

/** Pinta a madeira clara de dentro a `ate` px da ponta quebrada: fibras compridas, umas claras até o fundo e outras não. */
export function porQuebra(s: Float32Array, m: TonsDaMadeira, ate: number, v: number, sem: number, comprida = 9): void {
  if (ate > comprida * 1.7) return
  const fibra = comprida * (0.75 + 1.7 * ruido(v * 0.85 + sem * 1.7, ate * 0.03 + sem))
  tingir(s, m.quebra, 0.88 * passoSuave(fibra, fibra * 0.45, ate))
  // Só escurece: na beira o chanfro ainda soma luz, e a lasca estourava em branco.
  s[3] -= 0.2 * Math.max(0, ruido(v * 1.6 + sem, ate * 0.05)) * passoSuave(comprida * 1.6, 0, ate) + 0.22 * passoSuave(2.8, 0, ate)
}

// ---------- a tábua solta ----------

export interface Tabua extends Lugar {
  /** Meio comprimento e meia largura (px). */
  readonly a: number
  readonly b: number
  readonly sem: number
  /** O degrau da cara de cima, deitada. */
  readonly tom: number
  /** Quanto cada ponta (a de -a e a de +a) é comida pela quebra, em px: 0 = serrada. */
  readonly quebra?: Ponto
  /** A altura do alto dela até o chão (px); 0 = não faz sombra no chão. */
  readonly alto: number
  readonly projeta?: Projecao
  /** Quanto ela sobe por px ao comprido e de través: a tábua caída mostra a luz do plano dela. */
  readonly sobe?: Ponto
  /** De 0 a 1: quanto da cara é a madeira clara de dentro (a lasca). */
  readonly clara?: number
  /** Onde ela é pregada, em px do meio dela. */
  readonly pregos?: readonly Ponto[]
}

/** Uma tábua, um barrote ou uma lasca, com as pontas serradas ou quebradas. */
export function porTabua(c: ContextoDoMovel, cena: Cena, m: TonsDaMadeira, t: Tabua): void {
  const { a, b, sem, tom, clara = 0, alto, pregos = [] } = t
  const [ini, fim] = t.quebra ?? [0, 0]
  const tiras = b > 4 ? 3 : b > 2.4 ? 2 : 1
  const [doIni, doFim] = [pontaLascada(sem + 31, tiras), pontaLascada(sem + 57, tiras)]
  const daPonta = (px: number, q: number): number => Math.min(ini > 0 ? doIni.dentro(px + a, q, b, ini) : px + a, fim > 0 ? doFim.dentro(a - px, q, b, fim) : a - px)
  const forma = levada({ b: [-a, -b, a, b], d: (x, y) => Math.max(Math.abs(y) - b + 0.5 * ruido(x * 0.11 + sem, sem * 3 + (y > 0 ? 9 : 0)), -daPonta(x, y / b)) }, t)
  const luz = luzNaCoisa(c.giro, t.ang)
  const plano = tom + (t.sobe === undefined ? 0 : degrauDoPlano(luz, t.sobe[0], t.sobe[1]))
  if (alto > 0) {
    const noChao = paraSombra([forma])
    cena.sombras.push(contato(noChao, 0.24), { forma: noChao, z: alto })
  }
  cena.partes.push(
    c.peca(forma, liso(m.escada[3]), {
      bisel: Math.min(1.3, b * 0.45),
      contorno: 0.18,
      semente: 1 + (sem % 911),
      projeta: t.projeta,
      textura: pintarNoLugar(t, (px, py, s) => {
        porTom(s, m.escada, plano + 0.9 * veio(px, py, sem))
        if (clara > 0) {
          tingir(s, m.quebra, clara * passoSuave(-0.16, 0.12, ruido(px * 0.05 + sem, py * 0.45)))
          s[3] -= 0.14
        }
        for (const [x, y] of pregos) tingir(s, FERRUGEM, 0.75 * passoSuave(1.2, 0.5, Math.hypot(px - x, py - y)))
        const ateIni = ini > 0 ? px + a - ini * doIni.em(py / b) : Infinity
        const ateFim = fim > 0 ? a - fim * doFim.em(py / b) - px : Infinity
        const ate = Math.min(ateIni, ateFim)
        if (ate < Infinity) porQuebra(s, m, Math.max(0, ate), py, sem, Math.min(9, a * 0.4))
      }),
    }),
  )
}

/** Uma lasca no chão: tábua fina, rasgada nas duas pontas, com muito da madeira de dentro à mostra. */
export function porLasca(c: ContextoDoMovel, cena: Cena, m: TonsDaMadeira, lugar: Lugar, comprida: number, larga: number, sem: number): void {
  const a = comprida / 2
  porTabua(c, cena, m, {
    ...lugar,
    a,
    b: larga / 2,
    sem,
    tom: 3.7,
    quebra: [a * (0.25 + 0.2 * hash(sem, 1, 2111)), a * (0.95 + 0.5 * hash(sem, 2, 2111))],
    alto: 3 + larga * 0.5,
    clara: 0.55,
    sobe: [0, hash(sem, 3, 2111) < 0.5 ? 0.35 : -0.25],
  })
}

// ---------- a corda ----------

/** A curva macia que passa pelos pontos, aberta nas pontas. */
export function curvaPor(pontos: readonly Ponto[], passos = 4): Ponto[] {
  const n = pontos.length
  const saida: Ponto[] = []
  const em = (a: number, b: number, c: number, d: number, t: number): number => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)
  for (let i = 0; i < n - 1; i += 1) {
    const [p0, p1, p2, p3] = [pontos[Math.max(0, i - 1)], pontos[i], pontos[i + 1], pontos[Math.min(n - 1, i + 2)]]
    for (let j = 0; j < passos; j += 1) saida.push([em(p0[0], p1[0], p2[0], p3[0], j / passos), em(p0[1], p1[1], p2[1], p3[1], j / passos)])
  }
  saida.push(pontos[n - 1])
  return saida
}

const CORDA_CLARA = rgb('#c4af84')
const CORDA_MEIA = rgb('#a88f63')
const CORDA_ESCURA = rgb('#82694a')

/** Os fios torcidos ao longo do caminho: cada um claro no meio e escuro onde encosta no vizinho. */
function texDaCorda(caminho: readonly Ponto[], raio: number): Textura {
  const ate = [0]
  for (let i = 1; i < caminho.length; i += 1) ate.push(ate[i - 1] + Math.hypot(caminho[i][0] - caminho[i - 1][0], caminho[i][1] - caminho[i - 1][1]))
  const passo = Math.max(3, raio * 2.1)
  return (_u, _v, x, y, _p, s) => {
    let menor = Infinity
    let aoLongo = 0
    let atraves = 0
    for (let i = 1; i < caminho.length; i += 1) {
      const [ax, ay] = caminho[i - 1]
      const dx = caminho[i][0] - ax
      const dy = caminho[i][1] - ay
      const l = ate[i] - ate[i - 1] || 1e-6
      const h = limitar(((x - ax) * dx + (y - ay) * dy) / (l * l), 0, 1)
      const qx = x - ax - dx * h
      const qy = y - ay - dy * h
      const d2 = qx * qx + qy * qy
      if (d2 >= menor) continue
      menor = d2
      aoLongo = ate[i - 1] + h * l
      atraves = (qy * dx - qx * dy) / l
    }
    const f = aoLongo / passo + (atraves / raio) * 0.42
    const doMeio = Math.abs(f - Math.floor(f) - 0.5) * 2
    tingir(s, CORDA_CLARA, 0.85 * passoSuave(0.6, 0.1, doMeio))
    tingir(s, CORDA_ESCURA, 0.85 * passoSuave(0.6, 0.95, doMeio))
  }
}

export interface JeitoDaCorda {
  readonly sem: number
  /** A sombra dela no que está embaixo; sem isto, a de quem está encostado. */
  readonly projeta?: Projecao
  /** A altura dela até o chão (px): só para a corda que faz sombra no chão. */
  readonly alto?: number
  readonly tom?: number
}

/** Uma corda pelo caminho, por cima do que já está na cena. */
export function porCorda(c: ContextoDoMovel, cena: Cena, caminho: readonly Ponto[], raio: number, { sem, alto, tom = 1, projeta = { dist: 1, forca: 0.36, suave: 0.8 } }: JeitoDaCorda): void {
  const forma = cadeia(caminho, raio)
  if (alto !== undefined) cena.sombras.push(contato(forma, 0.28), { forma, z: alto })
  cena.partes.push(c.peca(forma, liso(CORDA_MEIA), { bisel: raio * 0.9, contorno: 0.2, tom, textura: texDaCorda(caminho, raio), semente: sem, projeta }))
}

// ---------- o remo ----------

const PA = { comprida: 33, larga: 5 } as const
const CABO = 2
const PUNHO = 9

/** A meia largura do remo a `x` px do meio dele: o punho, o cabo e a pá de ponta redonda. */
function meiaDoRemo(x: number, meio: number): number {
  const daPa = x - (meio - PA.comprida)
  if (daPa <= 0) return x < -meio + PUNHO ? CABO + 0.5 : CABO
  const t = daPa / PA.comprida
  const abre = CABO + (PA.larga - CABO) * passoSuave(0, 0.5, t)
  return t > 0.86 ? abre * Math.sqrt(Math.max(0, 1 - ((t - 0.86) / 0.14) ** 2) * 0.75 + 0.25) : abre
}

/** Um remo deitado: o punho em -x e a pá em +x do lugar. `sobre` = a sombra dele no que está embaixo. */
export function porRemo(c: ContextoDoMovel, cena: Cena, m: TonsDaMadeira, lugar: Lugar, comprido: number, sem: number, alto: number, sobre: Projecao): void {
  const meio = comprido / 2
  const forma = levada(
    {
      b: [-meio, -PA.larga, meio, PA.larga],
      d: (x, y) => Math.max(Math.abs(y) - meiaDoRemo(limitar(x, -meio, meio), meio), Math.abs(x) - meio),
    },
    lugar,
  )
  const luz = luzNaCoisa(c.giro, lugar.ang)
  cena.sombras.push({ forma: paraSombra([forma]), z: alto, forca: 0.24 })
  cena.partes.push(
    c.peca(forma, liso(m.escada[4]), {
      bisel: 1.1,
      contorno: 0.18,
      semente: 1 + sem,
      projeta: sobre,
      textura: pintarNoLugar(lugar, (px, py, s) => {
        const naPa = passoSuave(meio - PA.comprida, meio - PA.comprida * 0.7, px)
        const redondo = -limitar(py / meiaDoRemo(px, meio), -0.9, 0.9)
        // A pá é um telhado baixo, com a quina no meio; o cabo é roliço.
        porTom(s, m.escada, 3.8 + degrauDoPlano(luz, 0, naPa > 0.5 ? (py < 0 ? 0.3 : -0.3) : redondo * 0.9) + 0.7 * veio(px, py, sem))
        if (naPa > 0.2 && Math.abs(py) < 0.7) s[3] += 0.09
        // O couro onde ele roçava na forqueta.
        const doCouro = Math.abs(px + meio * 0.28)
        if (doCouro < 5) tingir(s, m.escada[1], 0.85 * passoSuave(5, 4.4, doCouro))
      }),
    }),
  )
}
