/**
 * O CAMPO DA ROCHA: das células para um relevo contínuo, com 4 amostras por quadrado. Volume, sombra e beira saem da MESMA
 * altura, e a beira anda o mesmo tanto que a linha que segura o passo (`regras/caverna/beira.ts`).
 *
 * Refeito em janelas de 32 quadrados, só as que alguém pede, e guardado até 24 delas: nunca o mapa inteiro. Puro.
 */
import { caixasSeTocam, entre, suave, type Caixa } from '../../regras/cidade/contas'
import { CELULAS, DESCONHECIDA, ROCHA, SEM, celulaEm, type LeituraDaCaverna } from '../../regras/caverna/malha'
import { BEIRA_PARA_DENTRO, BEIRA_PARA_FORA, ruido, tremor } from '../../regras/caverna/ruido'
import type { SalaEmCelulas } from '../../regras/caverna/salas'
import { FOLGA_DA_SOMBRA, FOLGA_DO_BORRAO, distanciaComSinal, sombraEOclusao } from '../../regras/relevo/campo'

export const AMOSTRAS = 4
/** Lado da janela, em quadrados, e as amostras a mais de cada lado: quem lê liso precisa das vizinhas. */
export const JANELA = 32
const BORDA = 4
export const LADO = JANELA * AMOSTRAS + BORDA * 2
const GUARDA = 24

export const ALT = 0
/** Distância até a beira da rocha: positiva dentro dela. */
export const DENTRO = 1
/** O pé da rocha, onde a pedra e o chão se misturam. */
export const PE = 2
export const SOMBRA = 3
export const OCLUSAO = 4
/** Distância até onde a caverna acaba: positiva dentro dela. */
export const TEM = 5
export const CANAIS = 6

/** A altura da rocha, em quadrados, com o chão no zero. */
const ALTURA_DA_ROCHA = 3.9
const CORTE = 4.5 * AMOSTRAS
const FOLGA_DA_BEIRA = CORTE + FOLGA_DO_BORRAO
/** Até onde, em quadrados, uma célula muda o que se pinta. */
export const ALCANCE = (FOLGA_DA_BEIRA + FOLGA_DA_SOMBRA) / AMOSTRAS
/** Onde não se sabe o que há (a Sala, e o que ela ainda não viu), vale o vizinho mais perto, até tantas células. */
const COMPLETA_ATE = 8

export interface CenaDoCampo {
  readonly leitura: LeituraDaCaverna
  readonly salas: readonly SalaEmCelulas[]
  /** O tamanho do mapa, em células: depois da beira dele, a caverna continua como estava nela. */
  readonly L: number
  readonly A: number
}

export interface CampoDaRocha {
  trocar: (cena: CenaDoCampo, sujas: readonly Caixa[] | null) => void
  /** A janela (coluna e linha) pronta: `LADO` x `LADO` amostras com todos os canais. */
  janela: (coluna: number, linha: number) => Float32Array
  /** O canal num ponto, em quadrados, liso entre as amostras. */
  ler: (x: number, y: number, canal: number) => number
}

/** A beira final num ponto: `s` borrada, `crua` a distância exata. Nem túnel fecha nem parede abre. */
function assentar(s: number, crua: number, n: number): number {
  const longe = Math.abs(crua)
  const v = s + n * (1 - suave(1, 2.6, longe))
  // Rocha adentro a volta é mais frouxa: firme demais, toda quina de célula virava um bico.
  const firme = crua > 0 ? (longe - BEIRA_PARA_DENTRO) * 0.5 : (longe - BEIRA_PARA_FORA) * 0.8
  if (firme <= 0) return v
  return crua > 0 ? Math.max(v, firme) : Math.min(v, -firme)
}

/** A subida da rocha: íngreme no pé e redonda em cima. */
const subida = (d: number, costa: number): number => 1 - (1 - entre((d + 0.06) / costa, 0, 1)) ** 1.9

/** A altura da rocha e a mistura do pé dela com o chão, a `d` da beira. A face tem de 1,5 a 3 quadrados, conforme o lugar: ora paredão, ora costa deitada. */
export function relevoNaBeira(d: number, x: number, y: number): readonly [alt: number, pe: number] {
  const costa = d > -0.9 ? 1.5 + 1.5 * suave(-0.36, 0.2, ruido(x * 0.17 + 5, y * 0.17)) : 1
  const p = suave(-0.3, 0.75, d)
  return [d > -0.06 ? ALTURA_DA_ROCHA * subida(d, costa) : 0, 4 * p * (1 - p) * (1 - suave(-0.1, 0.12, d))]
}

/** As células de um retângulo, com a Sala e o desconhecido completados pelo vizinho mais perto. */
export function celulasDoPedaco({ leitura, salas, L, A }: CenaDoCampo, i0: number, j0: number, w: number, h: number): Uint8Array {
  const VAZIA = 255
  const o = new Uint8Array(w * h)
  let faltam = 0
  const daqui = salas.filter((s) => s.i0 < i0 + w && s.j0 < j0 + h && s.i0 + s.w > i0 && s.j0 + s.h > j0)
  for (let j = 0, q = 0; j < h; j += 1) {
    const cj = entre(j + j0, 0, A - 1)
    for (let i = 0; i < w; i += 1, q += 1) {
      const ci = entre(i + i0, 0, L - 1)
      const naSala = daqui.some((s) => ci >= s.i0 && cj >= s.j0 && ci < s.i0 + s.w && cj < s.j0 + s.h && s.bits[(cj - s.j0) * s.w + ci - s.i0] === 1)
      const v = naSala ? DESCONHECIDA : celulaEm(leitura, ci, cj)
      o[q] = v === DESCONHECIDA ? VAZIA : v
      if (v === DESCONHECIDA) faltam += 1
    }
  }
  if (faltam === 0) return o
  let beira: number[] = []
  for (let q = 0; q < o.length; q += 1) if (o[q] !== VAZIA) beira.push(q)
  for (let volta = 0; volta < COMPLETA_ATE && beira.length > 0 && faltam > 0; volta += 1) {
    const nova: number[] = []
    for (const q of beira) {
      const i = q % w
      for (const v of [i > 0 ? q - 1 : -1, i < w - 1 ? q + 1 : -1, q - w, q + w]) {
        if (v < 0 || v >= o.length || o[v] !== VAZIA) continue
        o[v] = o[q]
        nova.push(v)
      }
    }
    beira = nova
  }
  for (let q = 0; q < o.length; q += 1) if (o[q] === VAZIA) o[q] = SEM
  return o
}

const W = LADO + FOLGA_DA_SOMBRA * 2
const WM = W + FOLGA_DA_BEIRA * 2

export function criarCampo(): CampoDaRocha {
  let cena: CenaDoCampo | null = null
  /** Por ordem de uso: a primeira é a que sai. */
  const prontas = new Map<number, Float32Array>()
  const malhas = { rocha: new Uint8Array(WM * WM), tem: new Uint8Array(WM * WM) }
  const m = { s: new Float32Array(W * W), crua: new Float32Array(W * W), t: new Float32Array(W * W), tCrua: new Float32Array(W * W), alt: new Float32Array(W * W), pe: new Float32Array(W * W) }

  function fazer(coluna: number, linha: number): Float32Array {
    if (cena === null) throw new Error('o campo da caverna foi pedido sem cena')
    const [a0, b0] = [coluna * JANELA * AMOSTRAS - BORDA - FOLGA_DA_SOMBRA, linha * JANELA * AMOSTRAS - BORDA - FOLGA_DA_SOMBRA]
    const porCelula = AMOSTRAS / CELULAS
    const [m0, n0] = [a0 - FOLGA_DA_BEIRA, b0 - FOLGA_DA_BEIRA]
    const [ci, cj] = [Math.floor(m0 / porCelula) - COMPLETA_ATE, Math.floor(n0 / porCelula) - COMPLETA_ATE]
    const cw = Math.ceil(WM / porCelula) + 1 + COMPLETA_ATE * 2
    const celulas = celulasDoPedaco(cena, ci, cj, cw, cw)
    for (let j = 0, q = 0; j < WM; j += 1) {
      const linhaDela = (Math.floor((j + n0) / porCelula) - cj) * cw
      for (let i = 0; i < WM; i += 1, q += 1) {
        const v = celulas[linhaDela + Math.floor((i + m0) / porCelula) - ci]
        malhas.rocha[q] = v === ROCHA ? 1 : 0
        malhas.tem[q] = v === SEM ? 0 : 1
      }
    }
    const medida = { w: WM, h: WM, folga: FOLGA_DA_BEIRA, corte: CORTE, amostras: AMOSTRAS }
    distanciaComSinal(malhas.rocha, medida, m.s, m.crua)
    distanciaComSinal(malhas.tem, medida, m.t, m.tCrua)
    for (let j = 0, q = 0; j < W; j += 1) {
      const y = (j + b0 + 0.5) / AMOSTRAS
      for (let i = 0; i < W; i += 1, q += 1) {
        const x = (i + a0 + 0.5) / AMOSTRAS
        const n = tremor(x, y)
        const d = assentar(m.s[q], m.crua[q], n)
        m.s[q] = d
        // A beira de fora é torta como a da rocha, e onde as duas são a mesma as duas andam juntas.
        m.t[q] = assentar(m.t[q], m.tCrua[q], n)
        const [alt, pe] = relevoNaBeira(d, x, y)
        m.alt[q] = alt
        m.pe[q] = pe
      }
    }
    const dados = new Float32Array(LADO * LADO * CANAIS)
    for (let j = 0, c = 0; j < LADO; j += 1) {
      for (let i = 0; i < LADO; i += 1, c += CANAIS) {
        const q = (j + FOLGA_DA_SOMBRA) * W + i + FOLGA_DA_SOMBRA
        const [sombra, oclusao] = sombraEOclusao(m.alt, W, q, AMOSTRAS)
        dados[c + ALT] = m.alt[q]
        dados[c + DENTRO] = m.s[q]
        dados[c + PE] = m.pe[q]
        dados[c + SOMBRA] = sombra
        dados[c + OCLUSAO] = oclusao
        dados[c + TEM] = m.t[q]
      }
    }
    return dados
  }

  function janela(coluna: number, linha: number): Float32Array {
    const chave = (linha + 8) * 4096 + coluna + 8
    const pronta = prontas.get(chave)
    if (pronta !== undefined) {
      prontas.delete(chave)
      prontas.set(chave, pronta)
      return pronta
    }
    const feita = fazer(coluna, linha)
    prontas.set(chave, feita)
    if (prontas.size > GUARDA) {
      const [velha] = prontas.keys()
      prontas.delete(velha)
    }
    return feita
  }

  return {
    janela,
    trocar(nova, sujas) {
      cena = nova
      for (const chave of prontas.keys()) {
        const [c, l] = [(chave % 4096) - 8, Math.floor(chave / 4096) - 8]
        const caixa: Caixa = [c * JANELA - 1 - ALCANCE, l * JANELA - 1 - ALCANCE, (c + 1) * JANELA + 1 + ALCANCE, (l + 1) * JANELA + 1 + ALCANCE]
        if (sujas === null || sujas.some((s) => caixasSeTocam(s, caixa))) prontas.delete(chave)
      }
    },
    ler(x, y, canal) {
      const [c, l] = [Math.floor(x / JANELA), Math.floor(y / JANELA)]
      const dados = janela(c, l)
      const u = (x - c * JANELA) * AMOSTRAS - 0.5 + BORDA
      const v = (y - l * JANELA) * AMOSTRAS - 0.5 + BORDA
      const [i, j] = [Math.floor(u), Math.floor(v)]
      const [fx, fy] = [u - i, v - j]
      const q = (j * LADO + i) * CANAIS + canal
      const cima = dados[q] + (dados[q + CANAIS] - dados[q]) * fx
      const baixo = dados[q + LADO * CANAIS] + (dados[q + (LADO + 1) * CANAIS] - dados[q + LADO * CANAIS]) * fx
      return cima + (baixo - cima) * fy
    },
  }
}

/** As amostras de um retângulo (em amostras do mapa), costuradas das janelas que ele toca. */
export function costurar(campo: CampoDaRocha, a0: number, b0: number, w: number, h: number): Float32Array {
  const dados = new Float32Array(w * h * CANAIS)
  const n = JANELA * AMOSTRAS
  for (let l = Math.floor(b0 / n); l * n < b0 + h; l += 1) {
    for (let c = Math.floor(a0 / n); c * n < a0 + w; c += 1) {
      const de = campo.janela(c, l)
      const [i0, i1] = [Math.max(a0, c * n), Math.min(a0 + w, (c + 1) * n)]
      for (let j = Math.max(b0, l * n); j < Math.min(b0 + h, (l + 1) * n); j += 1) {
        const o = ((j - l * n + BORDA) * LADO + i0 - c * n + BORDA) * CANAIS
        dados.set(de.subarray(o, o + (i1 - i0) * CANAIS), ((j - b0) * w + i0 - a0) * CANAIS)
      }
    }
  }
  return dados
}
