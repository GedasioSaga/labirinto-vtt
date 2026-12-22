/**
 * A PEDRA SOLTA POR CONTORNO, vista de cima (22/12/2026; não é carimbo): a peça da pedra grande (`pedraGrande.ts`) e da
 * pedrinha (`pedraMiuda.ts`).
 *
 * A rocha de `_rocha.ts` é a intersecção dos lados: só faz pedra sem reentrância, com a encosta igual em volta. Aqui o
 * artista escreve os cantos, e de cada lado sai uma SAIA de dois planos (a encosta e o ombro) que sobe até o tampo. A
 * saia é estreita do lado da luz e larga do lado da sombra: é o que diz, de cima, que a pedra tem altura. O feijão e a
 * bota saem da mesma conta.
 *
 * A conta do relevo é cara e a arte é grande: ela é feita uma vez numa malha (1 px na grande, mais fina na pedrinha) e
 * lida dali, com a mancha larga junto. O grão, a dobra e a cor, que são finos, são feitos no ponto.
 */
import { hash, rgb, type Rgb } from '../../texturas/ruido'
import { poligono, type Forma, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, texturaDaClasse, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { LUZ_X, LUZ_Y } from './_folha'

/** Um canto da pedra (px, sem giro) e quanto a saia do lado que sai dele é mais larga que a da conta (ausente = 1). */
export type Canto = readonly [x: number, y: number, saia?: number]

/** Uma cova rasa no tampo, em meia-lua: o arco (px, sem giro), a meia largura e a fundura. */
export interface Cova {
  readonly arco: readonly Ponto[]
  readonly larga: number
  readonly funda: number
}

/** Um plano a mais no tampo: cai `queda` px por px para o lado `rumo` (graus, sem giro), a partir de `beira` px do meio. */
export type Quebra = readonly [rumo: number, beira: number, queda: number]

/**
 * Uma dobra: a linha (px, sem giro, de fora para dentro) em que uma camada da pedra passa por cima da outra. A de baixo
 * fica à direita de quem anda pela linha, na sombra da de cima.
 */
export interface Dobra {
  readonly linha: readonly Ponto[]
  /** Até onde a sombra da camada de cima se espalha, em px, e a força dela. */
  readonly larga: number
  readonly forca: number
}

/** O lado em que a terra cobre a pedra: para onde ele olha (graus, sem giro) e quantos px da beira a terra cobre ali. */
export type Enterrada = readonly [rumo: number, cobre: number]

export interface PedraPorContorno {
  readonly x: number
  readonly y: number
  /** No sentido do relógio na tela. */
  readonly cantos: readonly Canto[]
  readonly giro: number
  /** A altura do tampo, em px. */
  readonly alto: number
  /** A largura média da saia, em px. */
  readonly saia: number
  /** Quanto o canto é arredondado, em fração do lado (até 0,5). */
  readonly redondo: number
  /** Px de altura em que um plano escorrega no outro: pouco = quina viva. */
  readonly macio: number
  /** Para onde o tampo pende, por px; na tela, sem girar. */
  readonly pende: Ponto
  /** Quanto a beira e as quinas tremem, em px. */
  readonly treme: number
  readonly quebras?: readonly Quebra[]
  readonly covas?: readonly Cova[]
  readonly dobras?: readonly Dobra[]
  readonly enterrada?: Enterrada
  /** O número que separa o ruído de uma pedra do da outra. */
  readonly numero: number
}

/** A escada de cor da pedra, da sombra funda à quina de luz. */
export type EscadaDaPedra = readonly [Rgb, Rgb, Rgb, Rgb, Rgb]
/** As cores da família. O tampo de cada uma fica perto do tom claro da pedra média da mesma cor. */
export const GRANITO: EscadaDaPedra = [rgb('#57534c'), rgb('#6e6a62'), rgb('#969186'), rgb('#c0bcae'), rgb('#d6d3c7')]
export const ARDOSIA: EscadaDaPedra = [rgb('#3d4548'), rgb('#545d60'), rgb('#747e80'), rgb('#929c9c'), rgb('#b4bdbc')]
export const TERRA: EscadaDaPedra = [rgb('#4f4033'), rgb('#6f5a45'), rgb('#93795c'), rgb('#b59a78'), rgb('#cfba9a')]
export const ARENITO: EscadaDaPedra = [rgb('#6c533d'), rgb('#917155'), rgb('#ad8d64'), rgb('#c8ae84'), rgb('#d9ccb1')]
/** O tanto de luz (o cosseno) em que cada degrau da escada cai. O tampo de nível é 0,62. */
const DEGRAUS = [-0.42, -0.08, 0.36, 0.62, 1] as const

function corDaLuz(escada: EscadaDaPedra, luz: number, s: Float32Array): void {
  let i = 0
  while (i < DEGRAUS.length - 2 && luz > DEGRAUS[i + 1]) i += 1
  const k = Math.max(0, Math.min(1, (luz - DEGRAUS[i]) / (DEGRAUS[i + 1] - DEGRAUS[i])))
  const a = escada[i]
  const b = escada[i + 1]
  s[0] = a[0] + (b[0] - a[0]) * k
  s[1] = a[1] + (b[1] - a[1]) * k
  s[2] = a[2] + (b[2] - a[2]) * k
}

/** A luz dos móveis (`motor.ts`): a altura dela e o tanto que corre no chão. */
const LUZ_ALTA = 0.62
const LUZ_NO_CHAO = 0.784

/** Quanto da largura e da altura da saia é a encosta de baixo; o resto é o ombro. */
const LARGURA_DA_ENCOSTA = 0.74
const ALTURA_DA_ENCOSTA = 0.86
/** Quanto o sorteio muda a luz de cada lado: pela conta, dois lados vizinhos saíam iguais e a faceta sumia. */
const SORTEIO_DO_LADO = 0.26
/** Depois de tantos `macio` o plano já não pesa na mistura. */
const LONGE_DEMAIS = 5
/** Em quantos pedaços a curva do canto é partida. */
const PEDACOS_DO_CANTO = 4
/** Quanto os dois planos de uma quina têm de diferir de luz para ela ter fio inteiro. */
const DIFERENCA_DA_QUINA = 0.32
const GRAU = Math.PI / 180

export function girarPonto(giro: number, x: number, y: number): Ponto {
  const co = Math.cos(giro)
  const si = Math.sin(giro)
  return [x * co - y * si, x * si + y * co]
}

/** O contorno com os cantos arredondados: cada canto vira uma curva entre os dois lados dele. */
function contornoRedondo(cantos: readonly Ponto[], redondo: number): Ponto[] {
  const n = cantos.length
  const saida: Ponto[] = []
  for (let i = 0; i < n; i += 1) {
    const [ax, ay] = cantos[(i + n - 1) % n]
    const [bx, by] = cantos[i]
    const [cx, cy] = cantos[(i + 1) % n]
    const de: Ponto = [bx + (ax - bx) * redondo, by + (ay - by) * redondo]
    const ate: Ponto = [bx + (cx - bx) * redondo, by + (cy - by) * redondo]
    for (let k = 0; k <= PEDACOS_DO_CANTO; k += 1) {
      const t = k / PEDACOS_DO_CANTO
      const a = (1 - t) * (1 - t)
      const b = 2 * t * (1 - t)
      const c = t * t
      saida.push([de[0] * a + bx * b + ate[0] * c, de[1] * a + by * b + ate[1] * c])
    }
  }
  return saida
}

/** Os campos que a malha guarda de cada ponto: a luz do plano (com a mancha), o quanto é quina, a altura (0 a 1) e o quente. */
const LUZ = 0
const QUINA = 1
const ALTO = 2
const MORNA = 3
const CAMPOS = 4

interface Malha {
  readonly x0: number
  readonly y0: number
  readonly passo: number
  readonly W: number
  readonly H: number
  /** A distância até a beira, negativa dentro. */
  readonly longe: Float32Array
  /** Os `CAMPOS` de cada ponto, um atrás do outro. */
  readonly pinta: Float32Array
}

export interface PedraPronta {
  readonly forma: Forma
  readonly malha: Malha
  readonly pedra: PedraPorContorno
}

interface Lado {
  readonly ax: number
  readonly ay: number
  readonly dx: number
  readonly dy: number
  readonly l: number
  readonly l2: number
  /** Quanto sobem, por px, a encosta e o ombro, e onde o ombro começa. */
  readonly encosta: number
  readonly ombro: number
  readonly base: number
  /** O tanto de luz a mais ou a menos deste lado. */
  readonly sorteio: number
}

function ladosDaPedra(p: PedraPorContorno, cantos: readonly Ponto[]): Lado[] {
  const n = cantos.length
  return cantos.map(([ax, ay], i): Lado => {
    const [bx, by] = cantos[(i + 1) % n]
    const dx = bx - ax
    const dy = by - ay
    const l = Math.hypot(dx, dy) || 1
    // Para fora, com os cantos no sentido do relógio na tela.
    const contraALuz = -((dy / l) * LUZ_X + (-dx / l) * LUZ_Y)
    const larga = p.saia * (0.5 + 0.9 * ((1 + contraALuz) / 2) ** 1.25) * (p.cantos[i][2] ?? 1)
    const encosta = (p.alto * ALTURA_DA_ENCOSTA) / (larga * LARGURA_DA_ENCOSTA)
    const ombro = (p.alto * (1 - ALTURA_DA_ENCOSTA)) / (larga * (1 - LARGURA_DA_ENCOSTA))
    return { ax, ay, dx, dy, l, l2: dx * dx + dy * dy || 1e-9, encosta, ombro, base: p.alto - ombro * larga, sorteio: (hash(i, p.numero, 8301) - 0.5) * SORTEIO_DO_LADO }
  })
}

/** Onde, na linha de pontos, fica o ponto mais perto: `PERTO` = [distância, lugar de 0 a 1, de que lado (sinal)]. */
const PERTO = new Float64Array(3)
function maisPerto(linha: readonly Ponto[], x: number, y: number): void {
  const n = linha.length - 1
  PERTO[0] = Infinity
  for (let i = 0; i < n; i += 1) {
    const [ax, ay] = linha[i]
    const dx = linha[i + 1][0] - ax
    const dy = linha[i + 1][1] - ay
    const h = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1e-9)))
    const ex = x - ax - dx * h
    const ey = y - ay - dy * h
    const d = ex * ex + ey * ey
    if (d >= PERTO[0]) continue
    PERTO[0] = d
    PERTO[1] = (i + h) / n
    PERTO[2] = dx * ey - dy * ex
  }
  PERTO[0] = Math.sqrt(PERTO[0])
}

/** Quanto a cova afunda o ponto: cheia no meio do arco e nada nas pontas. */
function fundura(cova: Cova, arco: readonly Ponto[], x: number, y: number): number {
  maisPerto(arco, x, y)
  const ponta = 4 * PERTO[1] * (1 - PERTO[1])
  return cova.funda * ponta * Math.exp(-((PERTO[0] / (cova.larga * (0.35 + 0.65 * ponta))) ** 2))
}

/** A que distância da beira (px) o ponto ainda pode cair fora da linha dos cantos. */
const PERTO_DA_BEIRA = 9

/** O ponto está fora do polígono dos cantos? Conta quantos lados a reta para a direita atravessa. */
function foraDosCantos(cantos: readonly Ponto[], x: number, y: number): boolean {
  let dentro = false
  for (let i = 0, j = cantos.length - 1; i < cantos.length; j = i, i += 1) {
    const [ax, ay] = cantos[i]
    const [bx, by] = cantos[j]
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) dentro = !dentro
  }
  return !dentro
}

/**
 * A distância até a beira ao longo de uma linha da malha: a conta mais cara da pedra. Longe da beira só interessa saber que
 * está longe: mede um ponto, pula o tanto que ele garante sem chegar a `perto` px dela e preenche o meio por interpolação.
 */
function medirALinha(lisa: Forma, x0: number, y: number, passo: number, perto: number, saida: Float64Array): void {
  const fim = saida.length - 1
  let aqui = lisa.d(x0, y)
  saida[0] = aqui
  for (let i = 0; i < fim; ) {
    const pula = Math.max(1, Math.min(fim - i, Math.floor((Math.abs(aqui) - perto) / passo)))
    const la = lisa.d(x0 + (i + pula) * passo, y)
    for (let k = 1; k <= pula; k += 1) saida[i + k] = aqui + ((la - aqui) * k) / pula
    i += pula
    aqui = la
  }
}

/** Faz a pedra: a silhueta e o relevo dela, numa malha de `passo` px. */
export function fazerPedra(p: PedraPorContorno, passo = 1): PedraPronta {
  const noLugar = ([x, y]: readonly [number, number, number?]): Ponto => {
    const [gx, gy] = girarPonto(p.giro, x, y)
    return [p.x + gx, p.y + gy]
  }
  const cantos = p.cantos.map(noLugar)
  const lisa = poligono(contornoRedondo(cantos, p.redondo))
  const folga = 3 * passo
  const x0 = lisa.b[0] - folga
  const y0 = lisa.b[1] - folga
  const W = Math.ceil((lisa.b[2] + folga - x0) / passo) + 1
  const H = Math.ceil((lisa.b[3] + folga - y0) / passo) + 1
  const longe = new Float32Array(W * H)
  const ateALisa = new Float64Array(W)
  // Na pedra enterrada a linha da terra corre por dentro, e ali a distância também tem de ser a certa.
  const perto = PERTO_DA_BEIRA + 2 + (p.enterrada === undefined ? 0 : p.enterrada[1] + SOBE_A_TERRA * 2)
  const pinta = new Float32Array(W * H * CAMPOS)
  const lados = ladosDaPedra(p, cantos)
  const n = lados.length
  const covas = (p.covas ?? []).map((cova) => ({ cova, arco: cova.arco.map(noLugar) }))
  // Os planos do tampo: o de nível e, para cada quebra, um que cai dali em diante.
  const tampos = [
    { c: p.alto, gx: p.pende[0], gy: p.pende[1] },
    ...(p.quebras ?? []).map(([rumo, beira, queda]) => {
      const r = rumo * GRAU + p.giro
      return { c: p.alto + beira * queda, gx: p.pende[0] - Math.cos(r) * queda, gy: p.pende[1] - Math.sin(r) * queda }
    }),
  ]
  const m = tampos.length
  const quantos = m + n * 2
  const z = new Float64Array(quantos)
  const gx = new Float64Array(quantos)
  const gy = new Float64Array(quantos)
  const aMais = new Float64Array(quantos)
  lados.forEach((l, k) => {
    aMais[m + k * 2] = l.sorteio
    aMais[m + k * 2 + 1] = l.sorteio * 0.6
  })
  const r1 = p.numero * 17.3
  const r2 = p.numero * 5.1
  /** A luz de um plano que sobe `sx`, `sy` px por px. */
  const luzDoPlano = (sx: number, sy: number): number => (LUZ_ALTA - (sx * LUZ_X + sy * LUZ_Y) * LUZ_NO_CHAO) / Math.sqrt(sx * sx + sy * sy + 1)
  for (let j = 0; j < H; j += 1) {
    const y = y0 + j * passo
    medirALinha(lisa, x0, y, passo, perto, ateALisa)
    for (let i = 0; i < W; i += 1) {
      const x = x0 + i * passo
      const o = j * W + i
      // A beira só perde pedra: a caixa da forma continua valendo.
      const d = ateALisa[i] + p.treme * (0.33 + ruido(x * 0.12 + r1, y * 0.12 + r2) * 0.42 + ruido(x * 0.37 + r2, y * 0.37 + r1) * 0.24)
      longe[o] = d
      if (d > passo * 2) continue
      // As quinas tremem com o ruído: reta, a pedra parecia peça de máquina.
      const px = x + (ruido(x * 0.055 + r2, y * 0.055 + r1) * 2.2 + ruido(x * 0.17 + r1, y * 0.17) * 0.9) * p.treme
      const py = y + (ruido(x * 0.055 + 40 + r1, y * 0.055 + r2) * 2.2 + ruido(x * 0.17 + 20, y * 0.17 + r2) * 0.9) * p.treme
      let cova = 0
      let cgx = 0
      let cgy = 0
      for (const { cova: k, arco } of covas) {
        const aqui = fundura(k, arco, px, py)
        if (aqui < 0.01) continue
        cova += aqui
        cgx += fundura(k, arco, px + 0.5, py) - aqui
        cgy += fundura(k, arco, px, py + 0.5) - aqui
      }
      // Entre o canto escrito e a curva dele (e onde o tremido empurra o ponto para fora) a encosta continua descendo:
      // sem isto a luz invertia ali, e a beira clara saía com dentes escuros.
      const fora = d > -PERTO_DA_BEIRA && foraDosCantos(cantos, px, py)
      let menor = Infinity
      for (let k = 0; k < m; k += 1) {
        const t = tampos[k]
        z[k] = t.c + t.gx * (px - p.x) + t.gy * (py - p.y) - cova
        gx[k] = t.gx - cgx * 2
        gy[k] = t.gy - cgy * 2
        if (z[k] < menor) menor = z[k]
      }
      const teto = menor + LONGE_DEMAIS * p.macio
      for (let k = 0; k < n; k += 1) {
        const l = lados[k]
        const a = m + k * 2
        const wx = px - l.ax
        const wy = py - l.ay
        const cruza = l.dx * wy - l.dy * wx
        // Pela reta do lado já se sabe que os planos dele passam alto demais para pesar na mistura.
        const reta = Math.abs(cruza) / l.l
        if (!fora && l.encosta * reta > teto && l.base + l.ombro * reta > teto) {
          z[a] = Infinity
          z[a + 1] = Infinity
          continue
        }
        const onde = (wx * l.dx + wy * l.dy) / l.l2
        const h = onde < 0 ? 0 : onde > 1 ? 1 : onde
        const qx = wx - l.dx * h
        const qy = wy - l.dy * h
        const sinal = fora && h === onde && cruza < 0 ? -1 : 1
        const dist = sinal * (Math.sqrt(qx * qx + qy * qy) || 1e-6)
        z[a] = l.encosta * dist
        gx[a] = (qx / dist) * l.encosta
        gy[a] = (qy / dist) * l.encosta
        z[a + 1] = l.base + l.ombro * dist
        gx[a + 1] = (qx / dist) * l.ombro
        gy[a + 1] = (qy / dist) * l.ombro
        if (z[a] < menor) menor = z[a]
        if (z[a + 1] < menor) menor = z[a + 1]
      }
      let soma = 0
      let maior = 0
      let sx = 0
      let sy = 0
      let extra = 0
      let clara = -1
      let escura = 1
      for (let k = 0; k < quantos; k += 1) {
        const q = (z[k] - menor) / p.macio
        if (q > LONGE_DEMAIS) continue
        const w = Math.exp(-q)
        soma += w
        sx += w * gx[k]
        sy += w * gy[k]
        extra += w * aMais[k]
        if (w > maior) maior = w
        if (w < 0.25) continue
        const luz = luzDoPlano(gx[k], gy[k]) + aMais[k]
        if (luz > clara) clara = luz
        if (luz < escura) escura = luz
      }
      const q = o * CAMPOS
      // Chapada demais a pedra lê como papel: uma mancha larga e fraca, e outra menor.
      const mancha = ruido(x * 0.035 + r2, y * 0.035 + r1) * 0.12 + ruido(x * 0.1 + r1, y * 0.1 + r2) * 0.08
      pinta[q + LUZ] = luzDoPlano(sx / soma, sy / soma) + extra / soma + mancha
      pinta[q + QUINA] = Math.min(1, (1 - maior / soma) * 2) * Math.min(1, Math.max(0, clara - escura) / DIFERENCA_DA_QUINA)
      pinta[q + ALTO] = Math.max(0, Math.min(1, menor / p.alto))
      pinta[q + MORNA] = ruido(x * 0.028 + 9 + r1, y * 0.028 + r2) * 6
    }
  }
  const malha: Malha = { x0, y0, passo, W, H, longe, pinta }
  return { forma: { b: lisa.b, d: (x, y) => distancia(malha, x, y) }, malha, pedra: p }
}

/** A casa da malha em que o ponto cai, com a parte quebrada (0 a 1) que anda até a vizinha. */
const naMalha = (x: number, x0: number, passo: number, quantas: number): number => Math.max(0, Math.min(quantas - 1.001, (x - x0) / passo))

/** A distância até a beira, entre os quatro pontos vizinhos da malha. O motor chama isto várias vezes por pixel. */
function distancia(m: Malha, x: number, y: number): number {
  const { longe, W } = m
  const cx = naMalha(x, m.x0, m.passo, W)
  const cy = naMalha(y, m.y0, m.passo, m.H)
  const u = cx % 1
  const v = cy % 1
  const i = (cy - v) * W + (cx - u)
  return (longe[i] * (1 - u) + longe[i + 1] * u) * (1 - v) + (longe[i + W] * (1 - u) + longe[i + W + 1] * u) * v
}

/** Os campos da malha no ponto, em `LIDO`. */
const LIDO = new Float64Array(CAMPOS)
function lerCampos(m: Malha, x: number, y: number): void {
  const { pinta, W } = m
  const cx = naMalha(x, m.x0, m.passo, W)
  const cy = naMalha(y, m.y0, m.passo, m.H)
  const u = cx % 1
  const v = cy % 1
  const acima = ((cy - v) * W + (cx - u)) * CAMPOS
  const abaixo = acima + W * CAMPOS
  for (let k = 0; k < CAMPOS; k += 1) {
    LIDO[k] = (pinta[acima + k] * (1 - u) + pinta[acima + CAMPOS + k] * u) * (1 - v) + (pinta[abaixo + k] * (1 - u) + pinta[abaixo + CAMPOS + k] * u) * v
  }
}

/** Meia largura do fio de luz na beira da camada de cima, em px. */
const FIO_DA_DOBRA = 0.9

/** Quanto a dobra soma de luz no ponto: a sombra macia da camada de baixo e o fio claro na beira da de cima. */
function luzDaDobra(k: Dobra, x: number, y: number): number {
  maisPerto(k.linha, x, y)
  // Nasce cheia na beira da pedra e some para dentro.
  const vai = (1 - PERTO[1]) ** 0.7
  if (PERTO[2] > 0) return -k.forca * vai * Math.exp(-PERTO[0] / (k.larga * (0.35 + 0.65 * vai)))
  return PERTO[0] < FIO_DA_DOBRA * 2 ? k.forca * 0.5 * vai * Math.max(0, 1 - Math.abs(PERTO[0] - FIO_DA_DOBRA) / FIO_DA_DOBRA) : 0
}

export interface PinturaDaPedra {
  /** Quanto do grão da pedra dos móveis fica (0 a 1). */
  readonly grao: number
  /** O fio claro nas quinas que olham para a luz e, mais fraco, nas outras. */
  readonly fio: number
  /** O quanto o pé da pedra escurece. */
  readonly pe: number
  /** O que vem depois da cor da pedra (o musgo): a luz do ponto, e `s` com a cor já pronta. */
  readonly acabar?: (x: number, y: number, luz: number, s: Float32Array) => void
}

/** Quanto do fio fica na quina que não olha para a luz. */
const FIO_NA_SOMBRA = 0.55
/** A cor da terra que sobe na pedra enterrada, e quantos px ela sobe. */
const TERRA_DA_BEIRA: Rgb = [0x6f, 0x5b, 0x45]
const SOBE_A_TERRA = 14
/** Em quantos px a beira enterrada some. */
const SOME_A_BEIRA = 9

/** Quanto a terra cobre na direção do ponto: 0 do lado livre, 1 no meio do lado enterrado. */
function quantoATerraCobre(pedra: PedraPorContorno, terra: Enterrada, x: number, y: number): number {
  const rumo = terra[0] * GRAU + pedra.giro
  const dx = x - pedra.x
  const dy = y - pedra.y
  const t = Math.max(0, Math.min(1, ((dx * Math.cos(rumo) + dy * Math.sin(rumo)) / (Math.hypot(dx, dy) || 1) + 0.15) / 0.75))
  return t * t * (3 - 2 * t)
}

/** A pintura: a luz de cada plano na escada de cor, a quina gasta, o pé mais escuro e o grão. */
export function texturaDaPedraSolta(pronta: PedraPronta, escada: EscadaDaPedra, o: PinturaDaPedra): Textura {
  const { malha, pedra } = pronta
  const grao = texturaDaClasse('pedra')
  const dobras = (pedra.dobras ?? []).map((k) => {
    const linha = k.linha.map(([x, y]): Ponto => {
      const [gx, gy] = girarPonto(pedra.giro, x, y)
      return [pedra.x + gx, pedra.y + gy]
    })
    const folga = k.larga * 3
    const xs = linha.map((q) => q[0])
    const ys = linha.map((q) => q[1])
    return { dobra: { ...k, linha }, x0: Math.min(...xs) - folga, y0: Math.min(...ys) - folga, x1: Math.max(...xs) + folga, y1: Math.max(...ys) + folga }
  })
  const terra = pedra.enterrada
  return (u, v, x, y, p, s, escala) => {
    let sobe = 0
    const k = terra === undefined ? 0 : quantoATerraCobre(pedra, terra, x, y)
    if (terra !== undefined && k > 0) {
      // Quantos px o ponto está para dentro da linha da terra. Ela acompanha a beira da pedra por dentro: cortada reta, a
      // pedra lia como biscoito mordido; em migalhas, como papel queimado.
      const longe = -distancia(malha, x, y) - k * (terra[1] + ruido(x * 0.045 + p.su, y * 0.045) * 9 + ruido(x * 0.13, y * 0.13 + p.sv) * 7 + ruido(x * 0.4 + 7, y * 0.4 + p.su) * 3)
      const vai = Math.max(0, Math.min(1, longe / SOME_A_BEIRA + 0.5))
      const some = Math.min(1, k * 3)
      s[5] = 1 - some + some * vai * vai * (3 - 2 * vai)
      if (s[5] <= 0) return
      sobe = some * Math.max(0, 1 - Math.max(0, longe) / SOBE_A_TERRA)
    }
    lerCampos(malha, x, y)
    let luz = LIDO[LUZ]
    const quina = LIDO[QUINA]
    const alto = LIDO[ALTO]
    const morna = LIDO[MORNA]
    for (const k of dobras) if (x > k.x0 && x < k.x1 && y > k.y0 && y < k.y1) luz += luzDaDobra(k.dobra, x, y)
    if (grao !== null) grao(u, v, x, y, p, s, escala)
    s[3] *= o.grao
    s[6] *= o.grao * 0.7
    corDaLuz(escada, luz, s)
    s[0] += morna
    s[1] += morna * 0.3
    s[2] -= morna
    if (quina > 0) s[3] += quina * quina * o.fio * (luz > 0.55 ? 1 : FIO_NA_SOMBRA)
    s[3] -= o.pe * (1 - alto) * (1 - alto)
    o.acabar?.(x, y, luz, s)
    if (sobe > 0) {
      for (let q = 0; q < 3; q += 1) s[q] += (TERRA_DA_BEIRA[q] - s[q]) * sobe * sobe * 0.4
      s[3] -= sobe * sobe * 0.16
    }
  }
}

/** A silhueta que se vê da pedra enterrada: para o contato do pé, que não existe onde a terra cobre a pedra. */
export function semAParteEnterrada(pronta: PedraPronta): Forma {
  const { forma, pedra } = pronta
  const terra = pedra.enterrada
  if (terra === undefined) return forma
  return { b: forma.b, d: (x, y) => forma.d(x, y) + quantoATerraCobre(pedra, terra, x, y) * terra[1] * 1.7 }
}

/** Um traço que nasce com `grosso` px de meia largura e afina até sumir: a trinca. */
export function tracoQueAfina(pontos: readonly Ponto[], grosso: number, fino = 0.12): Forma {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const [x, y] of pontos) {
    x0 = Math.min(x0, x)
    y0 = Math.min(y0, y)
    x1 = Math.max(x1, x)
    y1 = Math.max(y1, y)
  }
  return {
    b: [x0 - grosso, y0 - grosso, x1 + grosso, y1 + grosso],
    d(x, y) {
      maisPerto(pontos, x, y)
      return PERTO[0] - (grosso + (fino - grosso) * PERTO[1])
    },
  }
}
