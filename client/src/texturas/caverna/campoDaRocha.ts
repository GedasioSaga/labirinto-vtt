/**
 * O CAMPO DA ROCHA: das células para um relevo contínuo, com 4 amostras por quadrado. Volume, sombra e beira saem da MESMA
 * altura, e a beira anda o mesmo tanto que a linha que segura o passo (`regras/caverna/beira.ts`).
 *
 * Refeito em janelas de 32 quadrados, só as que alguém pede, e guardado até 24 delas: nunca o mapa inteiro. Puro.
 */
import { caixasSeTocam, entre, mistura, suave, type Caixa } from '../../regras/cidade/contas'
import { ABISMO, ALTO, CELULAS, CHAO, DESCONHECIDA, FUNDO_DA_CAVERNA, MAIS_ALTO, ROCHA, SEM, celulaEm, type LeituraDaCaverna } from '../../regras/caverna/malha'
import { BEIRA_PARA_DENTRO, BEIRA_PARA_FORA, ruido, tremor } from '../../regras/caverna/ruido'
import type { SalaEmCelulas } from '../../regras/caverna/salas'
import { FOLGA_DA_SOMBRA, FOLGA_DO_BORRAO, distanciaComSinal, sombraEOclusao } from '../../regras/relevo/campo'
import { naFaixa } from '../../regras/relevo/medidas'
import type { TrechoDePassagem } from '../../types/mapa/relevo'

export const AMOSTRAS = 4
/** Lado da janela, em quadrados, e as amostras a mais de cada lado: quem lê liso precisa das vizinhas. */
export const JANELA = 32
const BORDA = 4
export const LADO = JANELA * AMOSTRAS + BORDA * 2
const GUARDA = 24

export const ALT = 0
/** Distância até a beira da rocha: positiva dentro dela. */
export const DENTRO = 1
/** A face de um degrau e o pé da rocha, onde a pedra e o chão se misturam. */
export const DEGRAU = 2
export const SOMBRA = 3
export const OCLUSAO = 4
/** Distância até onde a caverna acaba: positiva dentro dela. */
export const TEM = 5
/** Distância até a boca do abismo: negativa lá dentro. */
export const BOCA = 6
/** A quina de cima de um degrau ou de um patamar: é onde a pedra gasta pega o fio de luz. */
export const QUINA = 7
export const CANAIS = 8

/** A altura da rocha, em quadrados, com o chão no zero. */
const ALTURA_DA_ROCHA = 3.9
const CORTE = 4.5 * AMOSTRAS
const FOLGA_DA_BEIRA = CORTE + FOLGA_DO_BORRAO
/** O que `BOCA` vale longe de qualquer abismo. */
export const LONGE_DA_BOCA = CORTE / AMOSTRAS

/** Quanto cada queda do abismo desce: a da boca, a do primeiro patamar e a do segundo, que vai até o preto. */
const QUEDAS = [0.6, 0.7, 1.7]
/** Quantos quadrados cada queda ocupa: a última é um paredão que se perde no escuro. */
const PAREDAO = [0.36, 0.5, 1]
/** Buraco estreito não tem lugar para os patamares: no meio dele o fundo fica isto mais perto, e o preto aparece. */
const FUNDO_DA_RACHA = 2.8
/** O fundo é um pouco mais que um nível para baixo: de cima, a mesma medida parece menos. */
const DESCE_AO_FUNDO = 1.1
/** Quanto a altura desenhada anda por 1 de altura da regra. O paredão de rocha continua com a dele. */
const POR_ALTURA = 0.5
/** A altura no desenho de um chão que a regra põe em `z`. */
export const alturaDesenhada = (z: number): number => z * POR_ALTURA * (z < 0 ? DESCE_AO_FUNDO : 1)

/** A largura dos dois patamares num ponto da volta, em quadrados. Ora são largos, com chão para ver; ora quase somem, e as quedas se juntam. */
const larguraDosPatamares = (x: number, y: number): readonly [number, number] => [0.45 + 1.7 * suave(-0.2, 0.2, ruido(x * 0.15 + 23, y * 0.15 + 61)), 0.4 + suave(-0.22, 0.2, ruido(x * 0.19 + 71, y * 0.19 + 11))]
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
  /** Quanto vale um nível, em alturas da regra. */
  readonly degrau: number
  /** Os patamares da beira do abismo, de 0 (paredão reto) a 1. */
  readonly patamares: number
  /** As pontes, escadas e rampas, em quadrados. Só a rampa mexe no chão. */
  readonly passagens: readonly TrechoDePassagem[]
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

/** Quantos quadrados a face da rocha ocupa, de 1,5 a 3 conforme o lugar: ora paredão, ora costa deitada. */
const costaDaRocha = (d: number, x: number, y: number): number => (d > -0.9 ? 1.5 + 1.5 * suave(-0.36, 0.2, ruido(x * 0.17 + 5, y * 0.17)) : 1)

/** A altura da rocha e a mistura do pé dela com o chão, a `d` da beira. */
export function relevoNaBeira(d: number, x: number, y: number): readonly [alt: number, pe: number] {
  const costa = costaDaRocha(d, x, y)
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
/** Dos níveis, só o chão e a rocha: a caverna plana se faz pela conta curta. */
const COM_NIVEL = [ABISMO, FUNDO_DA_CAVERNA, ALTO, MAIS_ALTO]

/** O meio de um buraco, de 0 a 1: onde as duas beiras empatam, e a distância até elas para de crescer. */
function acharRachas(boca: Float32Array, racha: Float32Array): void {
  racha.fill(0)
  for (let j = 2; j < W - 2; j += 1) {
    for (let q = j * W + 2, fim = (j + 1) * W - 2; q < fim; q += 1) {
      if (boca[q] > -0.35) continue
      const [gx, gy] = [boca[q + 2] - boca[q - 2], boca[q + W * 2] - boca[q - W * 2]]
      racha[q] = suave(0.62, 0.2, Math.sqrt(gx * gx + gy * gy)) * suave(-0.35, -0.9, boca[q])
    }
  }
}

/** Onde uma ponte, escada ou rampa aparece, em quadrados, com `f` de folga. */
export const caixaDaPassagem = ({ a, b, largura }: Pick<TrechoDePassagem, 'a' | 'b' | 'largura'>, f: number): Caixa => {
  const sobra = largura / 2 + f
  return [Math.min(a[0], b[0]) - sobra, Math.min(a[1], b[1]) - sobra, Math.max(a[0], b[0]) + sobra, Math.max(a[1], b[1]) + sobra]
}

export function criarCampo(): CampoDaRocha {
  let cena: CenaDoCampo | null = null
  /** Por ordem de uso: a primeira é a que sai. */
  const prontas = new Map<number, Float32Array>()
  const malhas = { nivel: new Uint8Array(WM * WM), dentro: new Uint8Array(WM * WM), tem: new Uint8Array(WM * WM) }
  const um = (): Float32Array => new Float32Array(W * W)
  const m = { t: um(), tCrua: um(), alt: um(), degrau: um(), racha: um() }
  /** A distância até "este nível ou mais alto", uma para cada um de 1 a 5: as que são iguais se copiam. */
  const s = Array.from({ length: ROCHA + 1 }, um)
  const crua = Array.from({ length: ROCHA + 1 }, um)

  /** A altura e a face num ponto em que há níveis por perto. `d` = a distância até a rocha. */
  function comNiveis(daCena: CenaDoCampo, q: number, d: number, x: number, y: number): readonly [alt: number, degrau: number] {
    const sobe = daCena.degrau * POR_ALTURA
    const costa = costaDaRocha(d, x, y)
    let alto = 0
    let face = 0
    for (let k = CHAO; k <= MAIS_ALTO; k += 1) {
      let p = suave(-0.3, 0.75, s[k][q])
      face = Math.max(face, 4 * p * (1 - p))
      // Onde a beira do andar é a própria parede, a subida se espalha pela costa inteira.
      if (d > -0.9 && k > CHAO) p += (subida(d, costa) - p) * (1 - suave(0.05, 0.9, s[k][q] - d))
      alto += k === CHAO ? sobe * DESCE_AO_FUNDO * (p - 1) : sobe * p
    }
    if (d > -0.06) alto += (ALTURA_DA_ROCHA - sobe * 2) * subida(d, costa)
    if (s[1][q] < 1) {
      const [primeiro, segundo] = larguraDosPatamares(x, y)
      let t = s[1][q] - m.racha[q] * FUNDO_DA_RACHA
      for (let p = 0; p < QUEDAS.length; p += 1) {
        // A quina de cada patamar tem o próprio serrilhado: iguais, pareceriam curvas de nível.
        const quina = p === 0 ? 0 : ruido(x * 0.7 + p * 23, y * 0.7) * 0.5 + ruido(x * 2 + p * 11, y * 2) * 0.3
        const v = 1 - suave(-PAREDAO[p], 0.06, t + quina)
        // A última queda completa o que o degrau tem a menos: o fundo do abismo é sempre o mesmo escuro.
        alto -= (p === QUEDAS.length - 1 ? QUEDAS[p] + (1 - sobe) * DESCE_AO_FUNDO : QUEDAS[p]) * v
        face = Math.max(face, 4 * v * (1 - v))
        t += (p === 0 ? primeiro : segundo) * daCena.patamares
      }
    }
    return [alto, face * (1 - suave(-0.1, 0.12, d))]
  }

  function fazer(coluna: number, linha: number): Float32Array {
    if (cena === null) throw new Error('o campo da caverna foi pedido sem cena')
    const [a0, b0] = [coluna * JANELA * AMOSTRAS - BORDA - FOLGA_DA_SOMBRA, linha * JANELA * AMOSTRAS - BORDA - FOLGA_DA_SOMBRA]
    const porCelula = AMOSTRAS / CELULAS
    const [m0, n0] = [a0 - FOLGA_DA_BEIRA, b0 - FOLGA_DA_BEIRA]
    const [ci, cj] = [Math.floor(m0 / porCelula) - COMPLETA_ATE, Math.floor(n0 / porCelula) - COMPLETA_ATE]
    const cw = Math.ceil(WM / porCelula) + 1 + COMPLETA_ATE * 2
    const celulas = celulasDoPedaco(cena, ci, cj, cw, cw)
    const ha = Array.from({ length: ROCHA + 1 }, () => false)
    for (let j = 0, q = 0; j < WM; j += 1) {
      const linhaDela = (Math.floor((j + n0) / porCelula) - cj) * cw
      for (let i = 0; i < WM; i += 1, q += 1) {
        const v = celulas[linhaDela + Math.floor((i + m0) / porCelula) - ci]
        // Fora da caverna o chão é o do mapa, na altura do chão dela.
        const nivel = v === SEM ? CHAO : v
        malhas.nivel[q] = nivel
        ha[nivel] = true
        malhas.tem[q] = v === SEM ? 0 : 1
      }
    }
    const medida = { w: WM, h: WM, folga: FOLGA_DA_BEIRA, corte: CORTE, amostras: AMOSTRAS }
    const plana = !COM_NIVEL.some((k) => ha[k])
    for (let k = ROCHA; k >= (plana ? ROCHA : FUNDO_DA_CAVERNA); k -= 1) {
      if (k < ROCHA && !ha[k]) {
        s[k].set(s[k + 1])
        crua[k].set(crua[k + 1])
        continue
      }
      for (let q = 0; q < malhas.nivel.length; q += 1) malhas.dentro[q] = malhas.nivel[q] >= k ? 1 : 0
      distanciaComSinal(malhas.dentro, medida, s[k], crua[k])
    }
    distanciaComSinal(malhas.tem, medida, m.t, m.tCrua)
    const temAbismo = ha[ABISMO]
    if (temAbismo) acharRachas(s[FUNDO_DA_CAVERNA], m.racha)
    else if (!plana) m.racha.fill(0)
    const daqui: Caixa = [a0 / AMOSTRAS, b0 / AMOSTRAS, (a0 + W) / AMOSTRAS, (b0 + W) / AMOSTRAS]
    const rampas = cena.passagens.filter((l) => l.que === 'rampa' && caixasSeTocam(caixaDaPassagem(l, 0.6), daqui))
    for (let j = 0, q = 0; j < W; j += 1) {
      const y = (j + b0 + 0.5) / AMOSTRAS
      for (let i = 0; i < W; i += 1, q += 1) {
        const x = (i + a0 + 0.5) / AMOSTRAS
        const n = tremor(x, y)
        const d = assentar(s[ROCHA][q], crua[ROCHA][q], n)
        s[ROCHA][q] = d
        if (!plana) for (let k = FUNDO_DA_CAVERNA; k < ROCHA; k += 1) s[k][q] = assentar(s[k][q], crua[k][q], n)
        // A beira de fora é torta como a da rocha, e onde as duas são a mesma as duas andam juntas.
        m.t[q] = assentar(m.t[q], m.tCrua[q], n)
        const [alt, degrau] = plana ? relevoNaBeira(d, x, y) : comNiveis(cena, q, d, x, y)
        m.alt[q] = alt
        m.degrau[q] = degrau
        for (const l of rampas) {
          const [ao, lado, total] = naFaixa(l.a, l.b, x, y)
          const sobre = suave(l.largura / 2 + 0.12, l.largura / 2 - 0.35, Math.abs(lado) + Math.max(0, -ao, ao - total) * 1.2)
          if (sobre === 0) continue
          m.alt[q] += (alturaDesenhada(mistura(l.za, l.zb, entre(ao / total, 0, 1))) - m.alt[q]) * sobre
          m.degrau[q] *= 1 - sobre
        }
      }
    }
    const dados = new Float32Array(LADO * LADO * CANAIS)
    for (let j = 0, c = 0; j < LADO; j += 1) {
      for (let i = 0; i < LADO; i += 1, c += CANAIS) {
        const q = (j + FOLGA_DA_SOMBRA) * W + i + FOLGA_DA_SOMBRA
        const [sombra, oclusao] = sombraEOclusao(m.alt, W, q, AMOSTRAS)
        dados[c + ALT] = m.alt[q]
        dados[c + DENTRO] = s[ROCHA][q]
        dados[c + DEGRAU] = m.degrau[q]
        dados[c + SOMBRA] = sombra
        dados[c + OCLUSAO] = oclusao
        dados[c + TEM] = m.t[q]
        dados[c + BOCA] = temAbismo ? s[FUNDO_DA_CAVERNA][q] : LONGE_DA_BOCA
        dados[c + QUINA] = entre((m.alt[q] * 4 - m.alt[q - 1] - m.alt[q + 1] - m.alt[q - W] - m.alt[q + W]) * 1.6 - 0.1, 0, 1) * (1 - suave(-0.3, -0.08, s[ROCHA][q]))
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
