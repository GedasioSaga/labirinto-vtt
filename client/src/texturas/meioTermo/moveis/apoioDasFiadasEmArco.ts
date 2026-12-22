/**
 * AS FIADAS EM ARCO (22/12/2026, família "Muro de castelo" do item 16 do goal): as pedras que correm em volta de um patamar, uma
 * fiada por fora da outra. São os degraus da escadaria em meia-lua e o piso da meia torre.
 *
 * A VOLTA é a distância ao patamar, que é um retângulo: diante dele a fiada é reta, na quina dele ela faz um quarto de volta.
 * Com círculos em volta de um ponto só, a escada lia como alvo de dardos; assim ela tem frente, e se estica ganhando degrau.
 * As juntas nunca caem na linha das juntas da fiada vizinha, pelo mesmo motivo.
 *
 * O DEGRAU são quatro faixas em cada beira, de cima para baixo: o fio claro na quina, o espelho escuro (mais largo onde ele
 * olha para o pé da tela), a sombra no de baixo (comprida do lado contrário à luz) e o piso, um tom mais escuro que o de cima.
 *
 * É tudo UMA textura: cada degrau uma peça custaria uma passada por cima da outra.
 */
import { hash, type Rgb } from '../../ruido'
import type { Forma } from './formas'
import { ruido, texturaDaClasse, type Textura } from './motor'
import type { ContextoDoMovel } from './contexto'
import { luzNaCoisa, tingir, type Risco } from './apoioDosLivrosEPapeis'
import { semEstourar } from './apoioDosFardosSacosEVasos'
import type { TonsDaPedra } from './pedraPartida'
import { paraBaixo, porTom } from './apoioDaRuinaDePedra'
import { limitar, vezes } from './apoioDosArcosDePedra'

// ---------- a volta ----------

export interface Volta {
  /** O meio do patamar (no quarto de volta, a quina das duas paredes) e a linha do muro (px). */
  readonly x0: number
  readonly y0: number
  /** O patamar: a meia largura (no quarto de volta, a largura) e o fundo (px). Fundo negativo: o meio dos arcos fica atrás do muro. */
  readonly a: number
  readonly s: number
  /** Quanto os arcos se apertam de lado (1 = redondos). */
  readonly kx: number
  /** Meia volta encostada no muro, um quarto de volta na quina de duas paredes, ou a volta inteira. */
  readonly feitio: 'meia' | 'quarto' | 'inteira'
}

const QUARTO_DE_VOLTA = Math.PI / 2
/** Em que trecho da volta o ponto está: ao lado do patamar, na quina ou diante dele. */
const LADO = 0
const QUINA = 1
const FRENTE = 2

/** O ponto medido: a distância ao patamar, quanto ela muda por px, para onde a beira olha e onde ele está no trecho. */
const M = { r: 0, g: 1, nx: 0, ny: 1, sx: 1, sy: 1, trecho: FRENTE, valor: 0 }

function medir(v: Volta, x: number, y: number): void {
  const dx = x - v.x0
  const dy = y - v.y0
  const sx = dx < 0 && v.feitio !== 'quarto' ? -1 : 1
  const sy = dy < 0 && v.feitio === 'inteira' ? -1 : 1
  const px = dx * sx - v.a
  const py = dy * sy - v.s
  M.sx = sx
  M.sy = sy
  if (px <= 0) {
    M.trecho = FRENTE
    M.valor = -px
    M.r = py > 0 ? py : 0
    M.g = 1
    M.nx = 0
    M.ny = sy
    return
  }
  const qx = px / v.kx
  if (py <= 0) {
    M.trecho = LADO
    M.valor = dy * sy
    M.r = qx
    M.g = 1 / v.kx
    M.nx = sx
    M.ny = 0
    return
  }
  const r = Math.sqrt(qx * qx + py * py)
  const gx = qx / (r * v.kx)
  const gy = py / r
  const g = Math.sqrt(gx * gx + gy * gy)
  M.trecho = QUINA
  M.valor = Math.atan2(py, qx)
  M.r = r
  M.g = g
  M.nx = (sx * gx) / g
  M.ny = (sy * gy) / g
}

/** Acima disto (px) a distância à beira pode ser só um palpite. */
const LONGE_DA_BEIRA = 6

/** Tudo o que está a até `raio` px do patamar, cortado na linha do muro. */
export function formaEmArco(v: Volta, raio: number): Forma {
  const largo = v.a + raio * v.kx
  const alto = v.s + raio
  const aperto = Math.min(1, v.kx)
  return {
    b: [v.feitio === 'quarto' ? v.x0 : v.x0 - largo, v.feitio === 'inteira' ? v.y0 - alto : v.y0, v.x0 + largo, v.y0 + alto],
    d(x, y) {
      const dx = x - v.x0
      const dy = y - v.y0
      const px = (dx < 0 && v.feitio !== 'quarto' ? -dx : dx) - v.a
      const py = (dy < 0 && v.feitio === 'inteira' ? -dy : dy) - v.s
      let d: number
      if (px <= 0) d = py - raio
      else if (py <= 0) d = px - raio * v.kx
      else {
        const qx = px / v.kx
        const r = Math.sqrt(qx * qx + py * py)
        const gx = qx / v.kx
        // Longe da beira só importa que é dentro: a conta do aperto fica para quem está perto dela.
        d = r < raio - LONGE_DA_BEIRA ? (r - raio) * aperto : ((r - raio) * r) / Math.sqrt(gx * gx + py * py)
      }
      if (v.feitio === 'inteira') return d
      if (-dy > d) d = -dy
      return v.feitio === 'quarto' && -dx > d ? -dx : d
    },
  }
}

// ---------- as fiadas ----------

export interface Fiada {
  /** Até que distância do patamar ela vai (px); começa onde a de dentro acaba. */
  readonly ate: number
  /** O tom do piso dela, de -1 (a sombra da pedra) a 1 (a luz). */
  readonly tom: number
  /** Ela desce para a de fora: tem a quina, o espelho e a sombra. Sem isso, as duas são o mesmo piso. */
  readonly degrau: boolean
  /** O comprimento de uma pedra (px). */
  readonly pedra: number
}

export interface PisoEmArco {
  readonly volta: Volta
  readonly fiadas: readonly Fiada[]
  readonly tons: TonsDaPedra
  readonly sem: number
  /** A primeira fiada já é mais baixa que o patamar. */
  readonly sobPatamar: boolean
  /** Quanto as quinas estão gastas (0 = as de uma escada de uso). */
  readonly gasto?: number
  /** As pedras que saíram: a fiada e em que ponto da volta (0 a 1). */
  readonly faltam?: readonly (readonly [number, number])[]
  readonly riscos?: readonly Risco[]
  /** O musgo que cresce no pé do degrau de cima: a fiada, onde na volta (0 a 1) e a meia largura dele (px). */
  readonly musgos?: readonly (readonly [number, number, number])[]
}

interface PedraDaFiada {
  readonly tom: number
  readonly quente: number
  /** Quanto a quina dela fica para trás da linha (px): pedra cortada à mão não alinha. */
  readonly recua: number
  /** O tanto que saltou de cada canto da quina (px). */
  readonly antes: number
  readonly depois: number
  readonly falta: boolean
}

interface FiadaPronta extends Fiada {
  readonly de: number
  readonly meio: number
  /** Do pé do lado ao meio da frente, e o arco da quina (px), no meio da fiada. */
  readonly meia: number
  readonly arco: number
  readonly juntas: readonly number[]
  readonly pedras: readonly PedraDaFiada[]
}

/** Nenhuma junta fica mais perto que isto (em pedras) da junta da fiada vizinha, e quanto cada uma foge do lugar. */
const DESENCONTRO = 0.24
const FOGE = 0.2

/** O arco da quina e a meia volta na distância `r`. */
function medidas(v: Volta, r: number): { arco: number; meia: number } {
  const arco = r * ((1 + v.kx) / 2) * QUARTO_DE_VOLTA
  return { arco, meia: v.s + arco + v.a }
}

/** Onde a posição `p` da volta de raio `de` cai na de raio `para`: só assim se compara a junta de uma fiada com a da vizinha. */
function noRaio(v: Volta, p: number, de: number, para: number): number {
  const [m1, m2] = [medidas(v, de), medidas(v, para)]
  const doPe = (h: number): number => (h <= v.s ? h : h <= v.s + m1.arco ? v.s + ((h - v.s) * m2.arco) / (m1.arco || 1) : h + m2.arco - m1.arco)
  if (v.feitio === 'quarto') return m2.meia - doPe(m1.meia - p)
  const deCima = p > 2 * m1.meia
  const q = deCima ? 4 * m1.meia - p : p
  const r = q > m1.meia ? 2 * m2.meia - doPe(2 * m1.meia - q) : doPe(q)
  return deCima ? 4 * m2.meia - r : r
}

function prontas({ volta: v, fiadas, sem, gasto = 0, faltam = [] }: PisoEmArco): FiadaPronta[] {
  const saida: FiadaPronta[] = []
  fiadas.forEach((f, i) => {
    const de = i === 0 ? 0 : fiadas[i - 1].ate
    const meio = (de + f.ate) / 2
    const { arco, meia } = medidas(v, meio)
    const total = meia * (v.feitio === 'quarto' ? 1 : v.feitio === 'meia' ? 2 : 4)
    const quantas = Math.max(1, Math.round(total / f.pedra))
    const passo = total / quantas
    const h = (k: number, j: number): number => hash(i * 64 + k, sem + j, 4811)
    const vizinha = saida[i - 1]
    // Uma fiada começa com pedra inteira, a outra com meia: o começo do desencontro.
    const daqui = Array.from({ length: quantas - (i % 2) + 1 }, (_, k) => (k + (i % 2 === 0 ? 0 : 0.5)) * passo).filter((p) => p > passo * 0.3 && p < total - passo * 0.3)
    const juntas = daqui.map((p, k) => {
      const solta = p + (h(k, 1) - 0.5) * 2 * FOGE * passo
      if (vizinha === undefined) return solta
      const aqui = noRaio(v, solta, meio, de)
      let foge = 0
      for (const j of vizinha.juntas) {
        const dela = aqui - noRaio(v, j, vizinha.meio, de)
        if (Math.abs(dela) < DESENCONTRO * passo) foge = Math.sign(dela || 1) * (DESENCONTRO * passo - Math.abs(dela))
      }
      return solta + foge
    })
    const fim = [0, ...juntas, total]
    const saem = faltam.filter(([fiada]) => fiada === i).map(([, onde]) => onde * total)
    const canto = (k: number, j: number): number => (h(k, j) < 0.1 + 0.5 * gasto ? 3 + 3.4 * h(k, j + 1) : 0.7 + 0.8 * h(k, j + 1))
    const pedras = fim.slice(1).map((ate, k): PedraDaFiada => ({
      tom: (h(k, 2) - 0.5) * 0.36,
      quente: (h(k, 3) - 0.5) * 0.06,
      recua: h(k, 4) * (0.7 + gasto),
      antes: canto(k, 5),
      depois: canto(k, 7),
      falta: saem.some((p) => p > fim[k] && p <= ate),
    }))
    saida.push({ ...f, de, meio, meia, arco, juntas: fim, pedras })
  })
  return saida
}

/** Onde o ponto medido está ao longo da fiada, do pé esquerdo no muro ao direito (px). */
function aoLongo(v: Volta, f: FiadaPronta): number {
  const h = M.trecho === LADO ? M.valor : M.trecho === QUINA ? v.s + (M.valor / QUARTO_DE_VOLTA) * f.arco : v.s + f.arco + M.valor
  if (v.feitio === 'quarto') return f.meia - h
  const p = M.sx < 0 ? h : 2 * f.meia - h
  return M.sy < 0 ? 4 * f.meia - p : p
}

// ---------- a pintura ----------

const GRAO = 0.5
const PONTILHADO = 0.28
/** O tremido da mão que cortou a pedra (px). */
const TREME = 1.1
/** O fio claro da quina: a largura (px), a luz dele em toda a volta e o que ganha de frente para a luz. */
const FIO = 1.5
const LUZ_DO_FIO = 0.1
const LUZ_DE_FRENTE = 0.12
/** O espelho do degrau: a largura (px) onde ele quase não se vê e o que ganha de cara para o pé da tela. */
const ESPELHO = 0.9
const ESPELHO_DE_FRENTE = 1.7
/** A sombra do degrau no de baixo: o alcance (px) em toda a volta, o que ganha contra a luz e a força. */
const SOMBRA = 1.6
const SOMBRA_CONTRA = 5.4
const FORCA_DA_SOMBRA = 0.42
/** O verde do musgo e até onde ele sai do canto do degrau (px). */
const MUSGO: Rgb = [0x6f, 0x7d, 0x4b]
const ALTO_DO_MUSGO = 6.4
/** O tom do leito de uma pedra que saiu e o alcance da sombra da beira dele (px). */
const LEITO = -0.72
const BEIRA_DO_LEITO = 6
/** A meia junta e o chanfro dos lados de cada pedra (px). */
const JUNTA = 0.5
const CHANFRO = 1.6

/** A textura do piso inteiro. A forma da peça é a de `formaEmArco` até a última fiada. */
export function texturaEmArco(c: ContextoDoMovel, q: PisoEmArco): Textura {
  const { volta, tons, sem } = q
  const grao = texturaDaClasse('pedra')
  const luz = luzNaCoisa(c.giro, 0)
  const l = Math.hypot(luz[0], luz[1])
  const [luzX, luzY] = [luz[0] / l, luz[1] / l]
  const [baixoX, baixoY] = paraBaixo(c.giro)
  const fiadas = prontas(q)
  const espelho = vezes(tons[0], 0.6)
  const naLuz = vezes(tons[1], 0.86)
  const junta = vezes(tons[0], 0.62)
  const riscos = q.riscos ?? []
  const musgos = fiadas.map((f, i) => (q.musgos ?? []).filter(([fiada]) => fiada === i).map(([, onde, meia]) => [onde * f.juntas[f.juntas.length - 1], meia] as const))
  const doEspelho: [number, number, number] = [0, 0, 0]
  const doMusgo: [number, number, number] = [0, 0, 0]
  return (u, v, x, y, p, s, escala) => {
    if (grao !== null) grao(u, v, x, y, p, s, escala)
    s[3] *= GRAO
    s[6] *= PONTILHADO
    // Um ruído só treme o traço nos dois rumos e faz a mancha miúda da pedra: era metade do custo da escada.
    const treme = ruido(x * 0.17 + sem, y * 0.17)
    medir(volta, x + TREME * treme, y - TREME * treme)
    const { r, g, nx, ny } = M
    let i = 0
    while (i < fiadas.length - 1 && r > fiadas[i].ate) i += 1
    const f = fiadas[i]
    const ao = aoLongo(volta, f)
    const naQuina = M.trecho === QUINA ? r / f.meio : 1
    const ultima = f.pedras.length - 1
    let k = Math.floor((ao / f.juntas[ultima + 1]) * (ultima + 1))
    k = k < 0 ? 0 : k > ultima ? ultima : k
    while (k > 0 && ao < f.juntas[k]) k -= 1
    while (k < ultima && ao > f.juntas[k + 1]) k += 1
    const pedra = f.pedras[k]
    const antes = (ao - f.juntas[k]) * naQuina
    const depois = (f.juntas[k + 1] - ao) * naQuina
    const aJunta = antes < depois ? antes : depois
    const dentro = (r - f.de) / g
    let fora = (f.ate - r) / g
    if (f.degrau) {
      const canto = antes < depois ? pedra.antes : pedra.depois
      fora -= pedra.recua + (aJunta < canto ? (canto - aJunta) * 0.8 : 0)
    }
    const paraLuz = nx * luzX + ny * luzY
    const paraBaixoDaTela = nx * baixoX + ny * baixoY

    const mancha = ruido(x * 0.08 + sem, y * 0.08) + 0.5 * treme
    let t = f.tom + pedra.tom + 0.4 * mancha + 0.16 * (dentro / (dentro + Math.max(0.1, fora)) - 0.5)
    /** Quanto o rumo em que a fiada anda olha para a luz. */
    const aoLuz = ny * luzX - nx * luzY
    if (pedra.falta) {
      // O leito da pedra que saiu: terra funda, com a sombra da beira do lado da luz.
      const naSombra = Math.max(sombraDaBeira(dentro, -paraLuz), sombraDaBeira(antes, -aoLuz), sombraDaBeira(depois, aoLuz))
      t = LEITO + 0.55 * ruido(x * 0.3 + sem, y * 0.3) + 0.5 * treme - 0.55 * naSombra
    } else if (aJunta < CHANFRO) {
      // O chanfro dos lados: a beira da junta que olha para a luz clareia, a outra escurece.
      t += (antes < depois ? -1 : 1) * aoLuz * 0.5 * (1 - aJunta / CHANFRO)
    }
    porTom(s, tons, t, pedra.falta ? 0.8 : 1)
    s[0] *= 1 + pedra.quente
    s[2] *= 1 - pedra.quente

    const desceDaDeDentro = i > 0 ? fiadas[i - 1].degrau : q.sobPatamar
    if (desceDaDeDentro) {
      const largo = ESPELHO + ESPELHO_DE_FRENTE * Math.max(0, paraBaixoDaTela)
      const cai = 1 - (dentro - largo) / (SOMBRA + SOMBRA_CONTRA * Math.max(0, -paraLuz))
      if (cai > 0) {
        const m = 1 - FORCA_DA_SOMBRA * Math.min(1, cai) ** 1.5
        s[0] *= m
        s[1] *= m
        s[2] *= m
      }
      pintarEspelho(s, espelho, naLuz, paraLuz, limitar((largo - dentro) * escala + 0.5, 0, 1), doEspelho)
    } else if (i > 0) tingir(s, junta, 0.78 * limitar((JUNTA - dentro) * escala + 0.5, 0, 1))
    tingir(s, junta, 0.8 * limitar((JUNTA - aJunta) * escala + 0.5, 0, 1))
    if (!f.degrau) tingir(s, junta, i < fiadas.length - 1 ? 0.78 * limitar((JUNTA - fora) * escala + 0.5, 0, 1) : 0)
    else if (!pedra.falta) {
      if (fora < FIO && fora > 0) s[3] += (LUZ_DO_FIO + LUZ_DE_FRENTE * Math.max(0, paraLuz)) * (1 - fora / FIO) * (0.8 + 0.8 * ruido(x * 0.3, y * 0.3 + sem))
      pintarEspelho(s, espelho, naLuz, paraLuz, limitar(0.5 - fora * escala, 0, 1), doEspelho)
    }
    for (const [onde, meia] of musgos[i]) {
      const e = 1 - Math.abs((ao - onde) * naQuina) / meia
      if (e <= 0) continue
      // Cheio no canto do degrau, some para fora em tufos.
      const cheio = ALTO_DO_MUSGO * Math.sqrt(e) * (0.75 + 1.1 * ruido(x * 0.2, y * 0.2 + sem) + 0.7 * ruido(x * 0.5 + sem, y * 0.5)) - dentro
      if (cheio <= -0.6) continue
      const tufo = ruido(x * 0.42, y * 0.42 + sem) - 0.5 * treme
      for (let j = 0; j < 3; j += 1) doMusgo[j] = MUSGO[j] * (0.98 + 0.7 * tufo - 0.26 * limitar(1 - cheio / 2.4, 0, 1))
      tingir(s, doMusgo, 0.92 * limitar(cheio * 0.8 + 0.5, 0, 1))
    }
    for (const risco of riscos) risco(x, y, s, escala)
    semEstourar(s)
  }
}

/** A sombra que a beira de um buraco faz nele: `paraLa` é o quanto o rumo da beira olha para a luz. */
function sombraDaBeira(longe: number, paraLa: number): number {
  return paraLa <= 0 ? 0 : limitar(1 - longe / (BEIRA_DO_LEITO * paraLa), 0, 1)
}

/** O espelho do degrau: escuro contra a luz, um tom de pedra de frente para ela. */
function pintarEspelho(s: Float32Array, escuro: Rgb, claro: Rgb, paraLuz: number, k: number, cor: [number, number, number]): void {
  if (k <= 0) return
  const t = Math.max(0, paraLuz) * 0.55
  for (let i = 0; i < 3; i += 1) cor[i] = escuro[i] + (claro[i] - escuro[i]) * t
  tingir(s, cor, k)
}
