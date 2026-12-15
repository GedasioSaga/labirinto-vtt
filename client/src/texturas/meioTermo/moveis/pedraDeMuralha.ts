/**
 * PEDRA DE MURALHA (14/12/2026): o apoio das três peças de cantaria pesada, o parapeito com ameias
 * (`parapeitoComAmeias.ts`), o lance de degraus (`lanceDeDegraus.ts`) e o frontão de templo (`frontaoDeTemplo.ts`).
 * Não é um objeto: não tem registro nem ficha.
 *
 * O que elas têm em comum: a cor da pedra é escrita no desenho (o tom pedido para a ruína escura) e só depois passada
 * para o material que o mestre escolher (`corNoMaterial`); a superfície é de MANCHA LARGA em três escalas, que leva a
 * pedra para um claro azulado ou para um escuro arroxeado, sem o grão em pontos do granito do motor; e as juntas são
 * desencontradas, com a pedra seguinte acesa do lado da luz e a anterior escura do outro.
 */
import { hash, type Rgb } from '../../ruido'
import type { Caixa } from './formas'
import { luminanciaLinear, ruido, type MaterialDaPeca } from './motor'
import { rumoDaSombra } from './pilhaDeFatias'

export function limitar(t: number, a: number, b: number): number {
  return t < a ? a : t > b ? b : t
}

/** A rampa macia de `a` a `b`: 0 antes, 1 depois (com `a` maior que `b` ela desce). */
export function suave(a: number, b: number, t: number): number {
  const x = limitar((t - a) / (b - a), 0, 1)
  return x * x * (3 - 2 * x)
}

// ---------- a cor da pedra no material escolhido ----------

/** Nenhum canal passa disto: a pedra clara (o mármore) não estoura na luz. */
const TETO_DO_CANAL = 222
/** Quanto da diferença de luz entre os materiais fica: o mármore sai mais claro que a ardósia, mas não o dobro. */
const COMPRESSAO_DA_LUZ = 0.5
/** Quanto do tom da ficha (o azulado, o arroxeado) sobra na pedra que não é a do desenho. */
const TINTA_NA_OUTRA_PEDRA = 0.35

function brilho(c: Rgb): number {
  return 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]
}

/**
 * A cor `alvo` do desenho, feita para a pedra `padrao`, na pedra `mat` que o mestre escolheu. Na pedra do desenho sai
 * a própria cor; nas outras, a cor do material na mesma relação de luz, com um resto do tom da ficha.
 */
export function corNoMaterial(alvo: Rgb, mat: MaterialDaPeca, padrao: Rgb): Rgb {
  const m = mat.rgb
  if (m[0] === padrao[0] && m[1] === padrao[1] && m[2] === padrao[2]) return alvo
  const relacao = brilho(alvo) / brilho(padrao)
  const k = relacao * (brilho(padrao) / Math.max(1, brilho(m))) ** COMPRESSAO_DA_LUZ
  const canal = (i: 0 | 1 | 2): number => {
    const tinta = alvo[i] / Math.max(1, padrao[i] * relacao)
    return Math.min(TETO_DO_CANAL, m[i] * k * (1 + (tinta - 1) * TINTA_NA_OUTRA_PEDRA))
  }
  return [canal(0), canal(1), canal(2)]
}

/** A luz (linear) do escuro em que o motor levanta o pixel escuro demais: um fio acima do piso dele (0,045). */
const LUZ_DO_ESCURO = 0.0475

/** A cor `c` com a luz certa para ser o piso da cena (`Cena.corDoPiso`): o escuro sai no tom da pedra, nunca marrom. */
export function pisoDaCor(c: Rgb): Rgb {
  let cor = c
  for (let i = 0; i < 4; i += 1) {
    const luz = luminanciaLinear(Math.round(cor[0]), Math.round(cor[1]), Math.round(cor[2]))
    const k = (LUZ_DO_ESCURO / Math.max(0.001, luz)) ** (1 / 2.2)
    cor = [Math.min(255, cor[0] * k), Math.min(255, cor[1] * k), Math.min(255, cor[2] * k)]
  }
  return [Math.round(cor[0]), Math.round(cor[1]), Math.round(cor[2])]
}

// ---------- a superfície ----------

/** Os três tons de uma superfície: o do meio, o que a mancha clareia e o que ela escurece. */
export interface TomDaPedra {
  readonly meio: Rgb
  readonly claro: Rgb
  readonly escuro: Rgb
}

export function tomNoMaterial(tom: TomDaPedra, mat: MaterialDaPeca, padrao: Rgb): TomDaPedra {
  return { meio: corNoMaterial(tom.meio, mat, padrao), claro: corNoMaterial(tom.claro, mat, padrao), escuro: corNoMaterial(tom.escuro, mat, padrao) }
}

/** A mancha da pedra (quase sempre entre -0,7 e 0,7): três escalas de ruído, da nuvem larga ao arranhão gasto. */
export function mancha(x: number, y: number, sal: number): number {
  return (
    ruido(x * 0.034 + sal * 1.73, y * 0.041 + sal * 2.91) * 1.1 +
    ruido(x * 0.11 + sal * 5.3, y * 0.13 + sal) * 0.68 +
    ruido(x * 0.36 + 3.7, y * 0.4 + sal * 0.7) * 0.36
  )
}

/** Pinta a amostra com o tom da pedra levado pela mancha `m` (-1 = o escuro, 1 = o claro). */
export function pintarPedra(s: Float32Array, tom: TomDaPedra, m: number): void {
  const alvo = m >= 0 ? tom.claro : tom.escuro
  const t = m >= 0 ? (m < 1 ? m : 1) : m > -1 ? -m : 1
  const meio = tom.meio
  s[0] = meio[0] + (alvo[0] - meio[0]) * t
  s[1] = meio[1] + (alvo[1] - meio[1]) * t
  s[2] = meio[2] + (alvo[2] - meio[2]) * t
}

/** Leva a cor da amostra para `cor` (0 a 1). */
export function tingir(s: Float32Array, cor: Rgb, t: number): void {
  if (t <= 0) return
  const k = t < 1 ? t : 1
  s[0] += (cor[0] - s[0]) * k
  s[1] += (cor[1] - s[1]) * k
  s[2] += (cor[2] - s[2]) * k
}

// ---------- as juntas ----------

/** Quanto cada junta sai do lugar, em fração do passo: as pedras vão de 0,4 a 1,6 passo. */
const SAIDA_DA_JUNTA = 0.6

/** Onde fica a junta `j` de uma fiada de passo `passo`. */
export function lugarDaJunta(j: number, passo: number, sal: number): number {
  return (j + SAIDA_DA_JUNTA * (hash(j, 3, sal) - 0.5)) * passo
}

/** A pedra achada por `acharPedra`: [px desde a junta de trás, px até a da frente, o número da pedra]. */
export const PEDRA = new Float64Array(3)

/** A pedra de uma fiada que contém `a` (px ao longo dela), com juntas desencontradas; escreve em `PEDRA`, sem alocar. */
export function acharPedra(a: number, passo: number, sal: number): void {
  let j = Math.floor(a / passo)
  let de = lugarDaJunta(j, passo, sal)
  let ate: number
  if (a < de) {
    ate = de
    j -= 1
    de = lugarDaJunta(j, passo, sal)
  } else {
    ate = lugarDaJunta(j + 1, passo, sal)
    if (a >= ate) {
      j += 1
      de = ate
      ate = lugarDaJunta(j + 1, passo, sal)
    }
  }
  PEDRA[0] = a - de
  PEDRA[1] = ate - a
  PEDRA[2] = j
}

/** Meia largura da junta escura e até onde vai a quina da pedra ao lado dela (px do protótipo). */
export const MEIA_JUNTA = 0.8
const LARGURA_DA_QUINA = 2.1

/** A luz perto de uma junta, a `dentro` px dela: o risco escuro e a quina, acesa (`ganho` > 0) ou na sombra (< 0). */
export function luzDaQuina(dentro: number, ganho: number): number {
  if (dentro < 0) return -0.3
  if (dentro < MEIA_JUNTA) return -0.3 * (1 - (0.55 * dentro) / MEIA_JUNTA)
  const t = (dentro - MEIA_JUNTA) / LARGURA_DA_QUINA
  return t >= 1 ? 0 : ganho * (1 - t)
}

// ---------- a pedra quebrada ----------

/** O relevo de uma pedra quebrada, em planos de quina viva. */
export interface Quebra {
  /** Onde a quebra pode estar (a caixa na planta, px) e entre que alturas ela está. */
  readonly onde: Caixa
  readonly maisBaixa: number
  readonly maisAlta: number
  /** A altura que sobrou no ponto (px); `Infinity` onde a pedra está inteira. */
  altura(x: number, y: number): number
  /** Na altura `z`, o ponto é o alto do que sobrou (e não o corte em pé que desce dele)? */
  noAlto(x: number, y: number, z: number): boolean
  /** A luz do plano em que o ponto está. */
  luz(x: number, y: number): number
}

/** A malha em que o relevo é guardado: quantos px entre dois pontos. */
const PASSO_DA_MALHA = 0.5
/** Quanto o relevo dos planos sobe e desce, em vezes o tamanho da lasca, e quanto a inclinação clareia ou escurece. */
const RELEVO_DOS_PLANOS = 0.8
const LUZ_DO_PLANO = 0.19
const SOMBRA_DO_DEGRAU = 0.17
/** A fatia que aparece mais de tantos px abaixo do que sobrou é um corte em pé: face, não lasca. */
const CORTE_EM_PE = 2
/** O giro da malha dos planos: nenhuma quina corre com o muro. */
const GIRO_DOS_PLANOS = 0.47

/**
 * A quebra EM PLANOS: sobre a altura de `altura` (a forma larga do que sobrou), uma malha torta de triângulos de uns
 * `lasca` px, cada um um plano com a sua inclinação e a sua luz, encostados sem degrau. Com a altura só ondulada pelo
 * ruído, a pedra quebrada saía mole, como pano. O relevo é feito uma vez, numa malha fina, e as fatias só o leem.
 * `teto` é uma altura pouco acima da pedra inteira: com ela a beira da quebra sai lisa, sem os dentes da malha.
 */
export function quebraEmPlanos(onde: Caixa, altura: (x: number, y: number) => number, teto: number, q: number, sal: number, lasca: number, relevo = RELEVO_DOS_PLANOS): Quebra {
  const [x0, y0] = onde
  const W = Math.max(1, Math.ceil((onde[2] - x0) / PASSO_DA_MALHA))
  const H = Math.max(1, Math.ceil((onde[3] - y0) / PASSO_DA_MALHA))
  const alto = new Float32Array(W * H)
  const luz = new Float32Array(W * H)
  const [rx, ry] = rumoDaSombra(q)
  const comprido = Math.hypot(rx, ry)
  const cos = Math.cos(GIRO_DOS_PLANOS)
  const sen = Math.sin(GIRO_DOS_PLANOS)
  for (let j = 0; j < H; j += 1) {
    for (let i = 0; i < W; i += 1) {
      const o = j * W + i
      const x = x0 + (i + 0.5) * PASSO_DA_MALHA
      const y = y0 + (j + 0.5) * PASSO_DA_MALHA
      const h = altura(x, y)
      alto[o] = teto
      if (h === Infinity) continue
      // O ponto na malha: torcido e girado, para os triângulos não saírem todos iguais.
      const tx = x + ruido(x * 0.1 + sal, y * 0.1) * lasca
      const ty = y + ruido(x * 0.1, y * 0.1 + sal + 7) * lasca
      const u = (tx * cos + ty * sen) / lasca
      const v = (ty * cos - tx * sen) / lasca
      const a = Math.floor(u)
      const b = Math.floor(v)
      const fu = u - a
      const fv = v - b
      const h00 = hash(a, b, sal)
      const h10 = hash(a + 1, b, sal)
      const h01 = hash(a, b + 1, sal)
      const h11 = hash(a + 1, b + 1, sal)
      // Cada quadrado em dois triângulos, com a diagonal virada em quadrados alternados.
      let gu: number
      let gv: number
      let plano: number
      if (((a + b) & 1) === 0) {
        gu = fu > fv ? h10 - h00 : h11 - h01
        gv = fu > fv ? h11 - h10 : h01 - h00
        plano = h00 + gu * fu + gv * fv
      } else if (fu + fv < 1) {
        gu = h10 - h00
        gv = h01 - h00
        plano = h00 + gu * fu + gv * fv
      } else {
        gu = h11 - h01
        gv = h11 - h10
        plano = h11 - gu * (1 - fu) - gv * (1 - fv)
      }
      alto[o] = h + (plano - 0.5) * lasca * relevo
      // A inclinação inteira do ponto: a do plano mais a da forma larga.
      const hx = altura(x + 1, y)
      const hy = altura(x, y + 1)
      const gx = gu * cos - gv * sen + (hx === Infinity ? 0 : limitar(hx - h, -1, 1))
      const gy = gu * sen + gv * cos + (hy === Infinity ? 0 : limitar(hy - h, -1, 1))
      // A pedra que ficou mais alta, do lado da luz, faz sombra nesta.
      let sombra = 0
      for (let p = 1; p <= 4 && sombra === 0; p += 1) {
        if (Math.min(teto, altura(x - rx * p * 2, y - ry * p * 2)) > h + p * 2) sombra = SOMBRA_DO_DEGRAU
      }
      luz[o] = limitar(((gx * rx + gy * ry) / comprido) * LUZ_DO_PLANO * (0.3 + (0.7 * relevo) / RELEVO_DOS_PLANOS), -0.2, 0.2) - sombra
    }
  }
  let maisBaixa = teto
  let maisAlta = -Infinity
  for (const h of alto) {
    if (h < maisBaixa) maisBaixa = h
    if (h > maisAlta) maisAlta = h
  }
  const indice = (x: number, y: number): number => {
    const i = Math.floor((x - x0) / PASSO_DA_MALHA)
    const j = Math.floor((y - y0) / PASSO_DA_MALHA)
    return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i
  }
  return {
    onde,
    maisBaixa,
    maisAlta,
    altura(x, y) {
      const u = (x - x0) / PASSO_DA_MALHA - 0.5
      const v = (y - y0) / PASSO_DA_MALHA - 0.5
      const i = Math.floor(u)
      const j = Math.floor(v)
      if (i < 0 || j < 0 || i >= W - 1 || j >= H - 1) return Infinity
      const o = j * W + i
      const fu = u - i
      const fv = v - j
      const h = (alto[o] * (1 - fu) + alto[o + 1] * fu) * (1 - fv) + (alto[o + W] * (1 - fu) + alto[o + W + 1] * fu) * fv
      return h >= teto - 0.01 ? Infinity : h
    },
    noAlto(x, y, z) {
      const i = Math.floor((x - x0) / PASSO_DA_MALHA - 0.5)
      const j = Math.floor((y - y0) / PASSO_DA_MALHA - 0.5)
      if (i < 0 || j < 0 || i >= W - 1 || j >= H - 1) return false
      const o = j * W + i
      const h = Math.max(alto[o], alto[o + 1], alto[o + W], alto[o + W + 1])
      return h < teto - 0.01 && h - z < CORTE_EM_PE
    },
    luz(x, y) {
      const o = indice(x, y)
      return o < 0 ? 0 : luz[o]
    },
  }
}
