/**
 * O QUE SE CONSTRÓI NA ÁGUA (P46), com a conta do protótipo: a ponte de tábua e a de pedra, o píer, o cais, o quebra-mar e as pedras do
 * penhasco. A água é a do programa, desenhada antes; isto vai por cima dela, embaixo de quem anda. As tábuas e os blocos contam pelo
 * lugar no mapa: a ponte que a jogadora vê aos pedaços emenda certo.
 */
import { DIRECAO_DA_SOMBRA } from '../../lib/sombra'
import { Blocos, caixaDosPontos, comprimento, distanciaAoTrecho, entre, sorte, suave, type Caixa, type Ponto } from '../../regras/cidade/contas'
import { LADO_DAS_AMEIAS } from '../../regras/cidade/mar/linhaPorTipo'
import type { ChaoDaRua } from '../../regras/cidade/ruas'
import type { TipoDaObra } from '../../types/mapa/cidadeDoMar'
import type { Azulejo } from './pintor'
import type { FerramentasDoPintor } from './pintorDaMuralha'

/** Da menor para a maior: onde duas obras se cruzam, a de pedra passa por cima da de tábua. */
const ORDEM = ['quebramar', 'pier', 'madeira', 'pedra', 'casas', 'torres', 'cais'] as const // as const: os nomes viram o tipo
type ObraDePe = (typeof ORDEM)[number]
/** `canal` = a parede de pedra na beira do canal: quem a pinta é o pintor da capital. */
export type ObraPintada = ObraDePe | 'costao' | 'canal'

export interface ObraNoPintor {
  readonly tipo: ObraPintada
  readonly linha: readonly Ponto[]
  readonly largura: number
  /** O chão que o mestre pôs no cais, no píer ou no quebra-mar. Ausente = o de fábrica. */
  readonly chao?: ChaoDaRua
  /** De que lado da linha fica a água: 1 à esquerda de quem anda nela, na tela. */
  readonly mar?: 1 | -1
  /** Onde estão as lanternas, em casas. O pintor não as usa: elas são do mapa de luz (`regras/cidade/luzes.ts`). */
  readonly lanternas?: readonly Ponto[]
}

/** A obra que tem o que desenhar; a balsa e o barco do mestre não têm. */
export const obraPintada = (tipo: TipoDaObra): ObraPintada | null => (tipo === 'costao' || tipo === 'canal' ? tipo : (ORDEM.find((o) => o === tipo) ?? null))

export interface PintorDasObras {
  /** `clara` = tudo de pedra clara, com o píer de blocos no lugar das tábuas: o porto da cidade branca. */
  trocar: (obras: readonly ObraNoPintor[], clara?: boolean) => void
  /** As pontas em terra das pontes e dos píeres, em casas: a rua que chega nelas passa por cima da areia. */
  pontas: () => readonly Ponto[]
  temAqui: (T: Azulejo) => boolean
  pintar: (T: Azulejo) => void
}

interface Trecho {
  readonly a: Ponto
  readonly b: Ponto
  readonly u: Ponto
  readonly l: number
  readonly r: number
  /** Onde ele começa na linha dele. O primeiro conta do canto do mapa: a ponte reta emenda de um pedaço para o outro. */
  readonly s: number
  readonly mar: number
  /** Quanto falta, na linha, para a ponta de antes e para a de depois. Infinito: ela continua noutro pedaço. */
  readonly atras: number
  readonly adiante: number
}

interface DaVez {
  readonly tipo: ObraDePe
  readonly chao: ChaoDaRua | undefined
  readonly trechos: readonly Trecho[]
}
type Tinta = readonly [number, number, number]

const [SX, SY] = [DIRECAO_DA_SOMBRA.x, DIRECAO_DA_SOMBRA.y]
const TABUA: Tinta = [152, 124, 90]
const VIGA: Tinta = [110, 84, 58]
const PEDRA: Tinta = [172, 166, 153]
const FIADA_DO_CAIS: Tinta = [190, 184, 170]
const PARAPEITO: Tinta = [184, 178, 164]
const BLOCO_SOLTO: Tinta = [160, 154, 143]
const PASSEIO: Tinta = [182, 175, 160]
const CABECO: Tinta = [70, 68, 70]
const ROCHA: Tinta = [158, 147, 128]
/** O porto branco: os blocos, a beira deles, as pedras soltas e a rocha rosada do penhasco. */
const PEDRA_CLARA: Tinta = [226, 218, 201]
const BEIRA_CLARA: Tinta = [240, 234, 220]
const BEIRADA_DO_PIER: Tinta = [244, 239, 226]
const BLOCO_CLARO: Tinta = [206, 194, 176]
const ROCHA_ROSADA: Tinta = [182, 142, 122]
/** Quanto a laje do cais e o calçamento da ponte clareiam em cada cor. */
const CLAREIA: Tinta = [1.2, 1.17, 1.1]
const CLAREIA_A_PONTE: Tinta = [1.5, 1.45, 1.36]
const NA_PONTE: Tinta = [1.08, 1.08, 1.08]
const SEM_CLAREAR: Tinta = [1, 1, 1]
/** Altura de cada obra acima da água, em casas de sombra. */
const ALTURA: Readonly<Record<ObraDePe, number>> = { quebramar: 0.6, pier: 0.75, madeira: 1.1, pedra: 1.3, casas: 1.5, torres: 1.7, cais: 0.9 }
const CADA_PEGAO = 7
/** De uma ameia à outra na ponte com torres, e o raio de cada torre dela. */
const [AMEIA, RAIO_DA_TORRE] = [1.15, 1.7]
/** Longe assim da obra, em casas, nada dela aparece: o bico do pegão é o que mais sai. */
const FOLGA_DA_OBRA = 2.4
/** Até onde o penhasco pinta: a pedra para a terra e a sombra para o mar. */
const FOLGA_DO_PENHASCO = 3
/** Em quantas casas a pedra some na praia. */
const FIM_DO_PENHASCO = 4
/** Quanto uma obra pinta para fora dela, em casas. */
export const FOLGA_DA_OBRA_PINTADA = 3

const daPonta = ([x, y]: Ponto): string => `${Math.round(x * 4)}|${Math.round(y * 4)}`

export function criarPintorDasObras({ lado, cadaPixel, por, escurecer, pedaco, ruido }: FerramentasDoPintor & { readonly pedaco: (id: ChaoDaRua, T: Azulejo) => Uint8ClampedArray }): PintorDasObras {
  /** Um grupo para cada tipo e cada chão. */
  const dePe = new Map<string, { readonly tipo: ObraDePe; readonly chao: ChaoDaRua | undefined; readonly blocos: Blocos<Trecho> }>()
  let penhasco = new Blocos<Trecho>(16)
  let soltas: readonly Ponto[] = []
  let branco = false
  /** Os rascunhos só nascem na primeira obra: são 1,5 MB. */
  let rascunho: { readonly borda: Float32Array; readonly aoLongo: Float32Array; readonly aoLado: Float32Array; readonly rumoX: Float32Array; readonly rumoY: Float32Array; readonly fim: Float32Array; readonly meia: Float32Array } | null = null
  const rascunhos = () => (rascunho ??= { borda: new Float32Array(lado * lado), aoLongo: new Float32Array(lado * lado), aoLado: new Float32Array(lado * lado), rumoX: new Float32Array(lado * lado), rumoY: new Float32Array(lado * lado), fim: new Float32Array(lado * lado), meia: new Float32Array(lado * lado) })

  function blocosDe(tipo: ObraDePe, chao: ChaoDaRua | undefined): Blocos<Trecho> {
    const chave = `${tipo}|${chao ?? ''}`
    const grupo = dePe.get(chave) ?? { tipo, chao, blocos: new Blocos<Trecho>(16) }
    dePe.set(chave, grupo)
    return grupo.blocos
  }
  const pintarUm = (q: number, tinta: Tinta, luz: number, cobre: number): void => { if (cobre > 0) por(q, tinta[0] * luz, tinta[1] * luz, tinta[2] * luz, cobre) }

  function trocar(todas: readonly ObraNoPintor[], clara = false): void {
    const obras = todas.flatMap(({ tipo, ...resto }) => (tipo === 'canal' ? [] : [{ tipo, ...resto }]))
    branco = clara
    dePe.clear()
    penhasco = new Blocos(16)
    // A ponta que dois pedaços dividem não é ponta: a ponte só foi cortada ali.
    const quantas = new Map<string, number>()
    for (const { linha } of obras) for (const p of [linha[0], linha[linha.length - 1]]) quantas.set(daPonta(p), (quantas.get(daPonta(p)) ?? 0) + 1)
    const livre = (p: Ponto): boolean => quantas.get(daPonta(p)) === 1
    soltas = obras.flatMap(({ tipo, linha }) => (tipo === 'costao' || tipo === 'quebramar' ? [] : [linha[0], linha[linha.length - 1]].filter(livre)))
    for (const { tipo, linha, largura, chao, mar = 1 } of obras) {
      const blocos = tipo === 'costao' ? penhasco : blocosDe(tipo, chao)
      const total = linha.slice(1).reduce((soma, p, i) => soma + comprimento(p[0] - linha[i][0], p[1] - linha[i][1]), 0)
      const [abre, fecha] = [livre(linha[0]), livre(linha[linha.length - 1])]
      let andado = 0
      let base: number | null = null
      for (let i = 1; i < linha.length; i += 1) {
        const [a, b] = [linha[i - 1], linha[i]]
        const l = comprimento(b[0] - a[0], b[1] - a[1])
        if (l < 0.01) continue
        const u: Ponto = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
        base ??= a[0] * u[0] + a[1] * u[1]
        blocos.por(caixaDosPontos([a, b], largura / 2 + FOLGA_DA_OBRA_PINTADA), { a, b, u, l, r: largura / 2, s: base + andado, mar, atras: abre ? andado : Infinity, adiante: fecha ? total - andado - l : Infinity })
        andado += l
      }
    }
  }

  const caixaDe = ({ a, b }: Trecho, folga: number): Caixa => caixaDosPontos([a, b], folga)

  function somarSombras(T: Azulejo, daqui: readonly DaVez[]): void {
    const { borda: sombra } = rascunhos()
    sombra.fill(0)
    for (const { tipo, trechos } of daqui) {
      const alto = ALTURA[tipo]
      for (const t of trechos) {
        cadaPixel(T, caixaDe(t, t.r + alto + 0.4), (q, x, y) => {
          const d = Math.min(distanciaAoTrecho(x - SX * alto, y - SY * alto, t.a[0], t.a[1], t.b[0], t.b[1]), distanciaAoTrecho(x - SX * alto * 0.5, y - SY * alto * 0.5, t.a[0], t.a[1], t.b[0], t.b[1])) - t.r
          const anda = (x - t.a[0]) * t.u[0] + (y - t.a[1]) * t.u[1]
          // Na terra a ponte já está no chão, e não faz sombra.
          const noAlto = tipo === 'pier' ? 1 : suave(0.2, 1.6, Math.min(t.atras + anda, t.adiante + t.l - anda))
          const f = (1 - suave(-0.2, 0.25, d)) * 0.42 * noAlto
          if (f > sombra[q]) sombra[q] = f
        })
      }
    }
    for (let q = 0; q < sombra.length; q += 1) if (sombra[q] > 0.004) escurecer(q, sombra[q])
  }

  /** A linha mais perto de cada pixel: a distância até a beira, onde na obra ele está e para que lado dela. `reta`: a ponta acaba reta. */
  function medir(T: Azulejo, trechos: readonly Trecho[], folga: number, reta: boolean): void {
    const { borda, aoLongo, aoLado, rumoX, rumoY, fim, meia } = rascunhos()
    borda.fill(99)
    for (const t of trechos) {
      const [ux, uy] = t.u
      cadaPixel(T, caixaDe(t, t.r + folga), (q, x, y) => {
        const [dx, dy] = [x - t.a[0], y - t.a[1]]
        const anda = dx * ux + dy * uy
        const v = dy * ux - dx * uy
        // Ponta reta onde a obra acaba, redonda onde ela só dobra.
        const fora = anda < 0 ? -anda : anda - t.l
        const acaba = reta && (anda < 0 ? t.atras === 0 : t.adiante === 0)
        const d = fora <= 0 ? Math.abs(v) - t.r : acaba ? Math.max(Math.abs(v) - t.r, fora) : comprimento(fora, v) - t.r
        // Por fora da quina os dois trechos empatam: fica o primeiro, senão cada pixel sorteava um.
        if (d >= borda[q] - 0.001) return
        borda[q] = d
        meia[q] = t.r
        aoLongo[q] = t.s + anda
        aoLado[q] = v * t.mar
        rumoX[q] = -uy * t.mar
        rumoY[q] = ux * t.mar
        fim[q] = Math.min(t.atras + anda, t.adiante + t.l - anda)
      })
    }
  }

  /** Quanto o lado do pixel está virado para a luz, de -1 a 1. */
  function naLuz(q: number, v: number): number {
    const { rumoX, rumoY } = rascunhos()
    return -(rumoX[q] * SX + rumoY[q] * SY) * Math.sign(v)
  }

  /** O chão que o mestre pôs por cima, com a beira um pouco na sombra. */
  function outroChao(q: number, x: number, y: number, chao: Uint8ClampedArray, beira: number, cobre: number): void {
    const o = q * 4
    const luz = 1 - 0.2 * beira + ruido(x * 0.7, y * 0.7) * 0.08
    por(q, chao[o] * luz, chao[o + 1] * luz, chao[o + 2] * luz, cobre)
  }

  /** Tábuas de través, com a viga de cada lado; no píer, as estacas. `chao` = o que ele pôs no lugar das tábuas. */
  function tabuas(q: number, x: number, y: number, d: number, s: number, v: number, r: number, aa: number, fina: number, ponte: boolean, chao: Uint8ClampedArray | null): void {
    const k = Math.floor(s / 0.46)
    const f = s / 0.46 - k
    const cobre = 1 - suave(-aa, aa, d + (chao === null ? (sorte(51, k) - 0.5) * 0.14 * fina : 0))
    if (cobre > 0 && chao !== null) outroChao(q, x, y, chao, 1 - suave(0, 0.5, -d), cobre)
    else if (cobre > 0) {
      const fresta = 1 - 0.42 * (1 - suave(0.02, 0.12, Math.min(f, 1 - f))) * fina
      pintarUm(q, TABUA, (0.86 + sorte(52, k) * 0.24 * (0.35 + 0.65 * fina)) * fresta + ruido(s * 9, v * 1.1 + k * 3) * 0.24 * fina, cobre)
    }
    const viga = Math.abs(Math.abs(v) - (r - 0.14)) - 0.15
    if (ponte && d < 0.2) {
      const daViga = (1 - suave(0, 0.32, viga)) * 0.24
      if (daViga > 0 && viga > 0 && d < 0) escurecer(q, daViga)
      pintarUm(q, VIGA, 1.06 + naLuz(q, v) * 0.18 + ruido(s * 1.4, v * 9) * 0.2, 1 - suave(-aa, aa, viga))
    }
    const cada = ponte ? 2.4 : 3
    const estaca = comprimento(s - Math.round(s / cada) * cada, Math.abs(v) - r + (ponte ? 0.14 : 0.02))
    if (d < 0.3) pintarUm(q, VIGA, 1.28 - estaca * 1.9 + naLuz(q, v) * 0.1, 1 - suave(0.23 - aa, 0.23 + aa, estaca))
  }

  /** O píer de pedra clara: blocos de través, a beira levantada dos dois lados e a escada que desce na água. */
  function pierDePedra(q: number, x: number, y: number, d: number, s: number, v: number, r: number, aa: number, fina: number): void {
    // A escadinha, de um lado só, a cada tantas casas.
    const daEscada = Math.abs(((((s / 9) % 1) + 1) % 1) - 0.5) * 9
    const fora = v - r
    if (fora > 0 && fora < 0.95 && daEscada < 1.5 && d - fora < 0.02) {
      const degrau = Math.floor(fora / 0.32)
      pintarUm(q, PEDRA_CLARA, 0.9 - degrau * 0.13 - 0.12 * (1 - suave(0, 0.1, fora - degrau * 0.32)) * fina, (1 - suave(0.95 - aa, 0.95, fora)) * (1 - suave(1.5 - aa, 1.5, daEscada)) * (0.92 - degrau * 0.16))
    }
    const cobre = 1 - suave(-aa, aa, d)
    if (cobre <= 0) return
    const fiada = Math.floor(s / 1.5)
    const naFiada = (v / r + (fiada % 2 === 0 ? 0 : 0.34)) * 1.5
    const [f, g] = [s / 1.5 - fiada, Math.abs(naFiada % 1)]
    const junta = Math.min(Math.min(f, 1 - f) * 1.5, Math.min(g, 1 - g) * r * 0.66)
    pintarUm(q, PEDRA_CLARA, (0.9 + sorte(57, fiada, Math.floor(naFiada)) * 0.1) * (1 - 0.2 * (1 - suave(0.02, 0.07 + aa * 0.5, junta)) * fina) + ruido(x * 5, y * 5) * 0.07 + ruido(x * 0.7, y * 0.7) * 0.08, cobre)
    const luz = naLuz(q, v)
    pintarUm(q, BEIRADA_DO_PIER, (0.98 + luz * 0.05) * (1 - 0.26 * (1 - suave(0, 0.08, -d))), (1 - suave(0.3 - aa, 0.3 + aa, -d)) * cobre)
    const fio = Math.abs(-d - 0.34)
    if (fio < 0.1 && luz > 0) escurecer(q, (1 - suave(0.02, 0.1, fio)) * 0.3 * cobre)
  }

  /** O cais branco desce na água em degraus largos, em trechos. */
  function degrausNaAgua(q: number, s: number, fora: number, aa: number, fina: number): void {
    const trecho = Math.abs(((((s / 13) % 1) + 1) % 1) - 0.5) * 13
    if (fora > 1.5 || trecho > 3.2) return
    const degrau = Math.floor(fora / 0.38)
    pintarUm(q, PEDRA_CLARA, 0.92 - degrau * 0.1 - 0.16 * (1 - suave(0, 0.12, fora - degrau * 0.38)) * fina, (1 - suave(3.2 - aa, 3.2, trecho)) * (0.94 - degrau * 0.2))
  }

  /** Laje no meio, a fiada de blocos claros na beira da água e os cabeços de amarrar barco. */
  function cais(q: number, x: number, y: number, d: number, s: number, v: number, r: number, aa: number, fina: number, chao: Uint8ClampedArray): void {
    if (branco && v > r && d - (v - r) < 0.02) degrausNaAgua(q, s, v - r, aa, fina)
    const cobre = 1 - suave(-aa, aa, d)
    if (cobre <= 0) return
    const o = q * 4
    const suja = 1 + ruido(x * 0.6, y * 0.6) * 0.16 + ruido(x * 3.1, y * 3.1) * 0.06
    const [cr, cg, cb] = branco ? CLAREIA : SEM_CLAREAR
    por(q, (chao[o] * 0.8 + 2) * cr * suja, chao[o + 1] * 0.8 * cg * suja, (chao[o + 2] * 0.8 - 4) * cb * suja, cobre)
    const daBeira = r - v
    const bloco = Math.floor(s / 1.35)
    const f = s / 1.35 - bloco
    const junta = 1 - 0.3 * (1 - suave(0.015, 0.05, Math.min(f, 1 - f))) * fina
    pintarUm(q, branco ? BEIRA_CLARA : FIADA_DO_CAIS, (0.93 + sorte(53, bloco) * 0.14) * junta * (1 - 0.34 * (1 - suave(0, 0.13, daBeira))) + ruido(x * 5, y * 5) * 0.09, (1 - suave(0.72 - aa, 0.72 + aa, daBeira)) * cobre)
    const fio = Math.abs(daBeira - 0.76)
    if (fio < 0.1) escurecer(q, (1 - suave(0.02, 0.1, fio)) * 0.26 * fina)
    const cabeco = comprimento(s - (Math.round(s / 4.6 - 0.5) + 0.5) * 4.6, daBeira - 0.36)
    pintarUm(q, CABECO, 1.5 - cabeco * 3.2, 1 - suave(0.2 - aa, 0.2 + aa, cabeco))
  }

  /** Calçamento entre dois parapeitos; os pegões aparecem dos lados, em ponta contra a corrente, menos onde a ponte já é terra. */
  function ponteDePedra(q: number, x: number, y: number, d: number, s: number, v: number, r: number, aa: number, fina: number, chao: Uint8ClampedArray, fim: number): void {
    const sol = naLuz(q, v)
    const meio = Math.round(s / CADA_PEGAO) * CADA_PEGAO
    const pegao = Math.abs(s - meio)
    if (d > -0.1 && fim > 1.6) {
      const bico = Math.max(d - 1.35 * (1 - pegao / 1.25), pegao - 1.25)
      pintarUm(q, branco ? PEDRA_CLARA : PEDRA, (0.86 + sol * 0.14 + (s > meio ? -0.07 : 0.07)) * (1 - 0.24 * (1 - suave(0, 0.12, -bico))) + ruido(x * 4, y * 4) * 0.14, 1 - suave(-aa, aa, bico))
    }
    const cobre = 1 - suave(-aa, aa, d)
    if (cobre <= 0) return
    const o = q * 4
    const gasta = 1 + 0.06 * suave(0.4, 1.6, -d) + ruido(x * 0.6, y * 0.6) * 0.1
    const [cr, cg, cb] = branco ? CLAREIA_A_PONTE : NA_PONTE
    por(q, chao[o] * gasta * cr, chao[o + 1] * gasta * cg, chao[o + 2] * gasta * cb, cobre)
    const dentro = -d
    if (Math.abs(Math.abs(v) - r - d) > 0.02) return
    if (sol > 0 && dentro > 0.4) {
      const f = (1 - suave(0.4, 0.95, dentro)) * 0.3 * sol
      if (f > 0) escurecer(q, f)
    }
    const bloco = Math.floor(s / 0.95)
    const f = s / 0.95 - bloco
    pintarUm(q, branco ? BEIRA_CLARA : PARAPEITO, (0.95 + sorte(54, bloco) * 0.12) * (1 - 0.26 * (1 - suave(0.02, 0.08, Math.min(f, 1 - f))) * fina) * (1 - 0.3 * (1 - suave(0, 0.1, dentro))) + ruido(x * 5, y * 5) * 0.1, (1 - suave(0.42 - aa, 0.42 + aa, dentro)) * cobre)
  }

  /** Os dois muros baixos da ponte com torres, com ameias, e uma torre redonda em cada canto dela. */
  function ameiasETorres(q: number, x: number, y: number, d: number, s: number, v: number, r: number, aa: number, fina: number, fim: number): void {
    const pedra = branco ? PEDRA_CLARA : PEDRA
    const [sol, dentro] = [naLuz(q, v), r - Math.abs(v)]
    if (d < aa && dentro < LADO_DAS_AMEIAS + 0.2) {
      const f = s / AMEIA - Math.floor(s / AMEIA)
      const dente = dentro < LADO_DAS_AMEIAS * 0.5 ? suave(0.26 - aa, 0.26 + aa, f) * (1 - suave(0.96 - aa, 0.96, f)) : 0.45
      const cobre = (1 - suave(-aa, aa, d)) * (1 - suave(LADO_DAS_AMEIAS - aa, LADO_DAS_AMEIAS + aa, dentro))
      pintarUm(q, pedra, 0.78 + dente * 0.32 + sol * 0.1 + ruido(x * 5, y * 5) * 0.1 * fina, cobre)
    }
    const daTorre = comprimento(fim - RAIO_DA_TORRE, Math.abs(v) - r + LADO_DAS_AMEIAS / 2)
    if (daTorre > RAIO_DA_TORRE + aa) return
    const beira = 1 - suave(RAIO_DA_TORRE - 0.5 - aa, RAIO_DA_TORRE - 0.5 + aa, daTorre)
    pintarUm(q, pedra, 1.12 - beira * 0.3 + sol * 0.08 * (1 - beira) + ruido(x * 4, y * 4) * 0.1, 1 - suave(RAIO_DA_TORRE - aa, RAIO_DA_TORRE + aa, daTorre))
  }

  /** Blocos soltos, cada um com a sua luz, e no alto um passeio de laje, ou do chão que ele pôs. */
  function quebraMar(q: number, x: number, y: number, d: number, s: number, v: number, r: number, aa: number, fina: number, chao: Uint8ClampedArray | null): void {
    const cobre = 1 - suave(-aa, aa * 1.6 + 0.05, d + ruido(x * 1.3, y * 1.3) * 1.3)
    if (cobre <= 0) return
    const [cx, cy] = [Math.floor(x / 0.82), Math.floor(y / 0.82)]
    let [perto, segundo, qual, lx, ly] = [9, 9, 0, 0, 0]
    for (let j = -1; j <= 1; j += 1) {
      for (let i = -1; i <= 1; i += 1) {
        const h = sorte(55, cx + i, cy + j)
        const [px, py] = [(cx + i + 0.2 + h * 0.6) * 0.82, (cy + j + 0.2 + ((h * 91) % 1) * 0.6) * 0.82]
        const longe = comprimento(x - px, y - py)
        if (longe < perto) [segundo, perto, qual, lx, ly] = [perto, longe, h, x - px, y - py]
        else if (longe < segundo) segundo = longe
      }
    }
    const vao = 1 - suave(0.02, 0.16, segundo - perto)
    pintarUm(q, branco ? BLOCO_CLARO : BLOCO_SOLTO, (0.72 + qual * 0.3 - (lx * SX + ly * SY) * 0.55) * (0.8 + suave(0, 0.9, -d) * 0.22) * (1 - vao * 0.5 * (0.4 + 0.6 * fina)) + ruido(x * 6, y * 6) * 0.12, cobre)
    if (d > -r * 0.4) return
    // Com outro chão, o passeio toma o alto inteiro do quebra-mar: é onde ele se vê.
    const ate = chao === null ? 0.62 : r * 0.58
    const noPasseio = (1 - suave(ate - aa, ate + 0.04 + aa, Math.abs(v) + ruido(x * 2, y * 2) * 0.16)) * cobre
    if (chao !== null) return noPasseio > 0 ? outroChao(q, x, y, chao, suave(ate - 0.3, ate, Math.abs(v)), noPasseio) : undefined
    const laje = Math.floor(s / 1.1)
    const f = s / 1.1 - laje
    return pintarUm(q, PASSEIO, (0.92 + sorte(56, laje) * 0.14) * (1 - 0.3 * (1 - suave(0.02, 0.07, Math.min(f, 1 - f))) * fina) + ruido(x * 5, y * 5) * 0.08, noPasseio)
  }

  function pintarObra(T: Azulejo, { tipo, chao: doMestre, trechos }: DaVez): void {
    medir(T, trechos, FOLGA_DA_OBRA, tipo !== 'quebramar')
    const { borda, aoLongo, aoLado, fim, meia } = rascunhos()
    const posto = doMestre === undefined ? null : pedaco(doMestre, T)
    const daPedra = tipo === 'cais' ? (posto ?? pedaco('lajotas', T)) : tipo === 'pedra' || tipo === 'casas' || tipo === 'torres' ? pedaco('paralelepipedo', T) : null
    const aa = Math.max(0.03, T.passo * 0.6)
    const fina = entre(1.5 - T.passo * 3.5, 0, 1)
    cadaPixel(T, T.caixa, (q, x, y) => {
      const [d, r] = [borda[q], meia[q]]
      if (d >= 2.2) return
      if (daPedra !== null) {
        if (tipo === 'cais') cais(q, x, y, d, aoLongo[q], aoLado[q], r, aa, fina, daPedra)
        else ponteDePedra(q, x, y, d, aoLongo[q], aoLado[q], r, aa, fina, daPedra, fim[q])
        if (tipo === 'torres') ameiasETorres(q, x, y, d, aoLongo[q], aoLado[q], r, aa, fina, fim[q])
      } else if (tipo === 'quebramar') quebraMar(q, x, y, d, aoLongo[q], aoLado[q], r, aa, fina, posto)
      else if (tipo === 'pier' && branco && posto === null) pierDePedra(q, x, y, d, aoLongo[q], aoLado[q], r, aa, fina)
      else tabuas(q, x, y, d, aoLongo[q], aoLado[q], r, aa, fina, tipo === 'madeira', posto)
    })
  }

  /** A pedra que cai na água: três degraus, cada um com a beira na luz, e a sombra dela no mar. A linha é a beira da água. */
  function pintarPenhasco(T: Azulejo, trechos: readonly Trecho[]): void {
    medir(T, trechos, FOLGA_DO_PENHASCO, false)
    const { borda, aoLado, rumoX, rumoY, fim } = rascunhos()
    const { r } = trechos[0]
    const fina = entre(1.5 - T.passo * 3, 0, 1)
    cadaPixel(T, T.caixa, (q, x, y) => {
      if (borda[q] >= FOLGA_DO_PENHASCO) return
      const pedra = suave(-0.5, FIM_DO_PENHASCO, fim[q] + ruido(x * 1.3, y * 1.3) * 2)
      const peso = suave(0.35, 0.65, pedra)
      if (peso <= 0) return
      const d = (borda[q] + r) * (aoLado[q] >= 0 ? 1 : -1) + ruido(x * 1.9, y * 1.9) * (0.2 + pedra * 0.5) + ruido(x * 5.3, y * 5.3) * 0.08
      const contra = rumoX[q] * SX + rumoY[q] * SY
      if (d > 0.1) {
        const f = (1 - suave(-0.5, 0.35, d - 1.9 * contra)) * 0.36 * peso
        if (f > 0) escurecer(q, f)
      }
      const h = (0.25 - d + ruido(x * 1.1, y * 1.1) * 0.7) / (1.9 * peso)
      const cobre = suave(-0.08, 0.06, h) * (1 - suave(1, 1.12, h)) * peso
      if (cobre <= 0) return
      const degrau = h * 3 + ruido(x * 0.7, y * 0.7) * 1.1
      const f = degrau - Math.floor(degrau)
      const fenda = 1 - Math.abs(ruido(x * 1.7, y * 1.7)) * 2
      const luz = (1 - contra * 0.24) * (0.82 + 0.2 * suave(0, 1, h)) * (1 + (sorte(41, Math.floor(degrau) + 9) - 0.5) * 0.14)
        * (1 + 0.16 * suave(0.68, 0.94, f) - 0.26 * (1 - suave(0, 0.2, f))) * (1 - 0.24 * suave(0.93, 1, fenda) * suave(-0.05, 0.2, ruido(x * 0.6 + 3, y * 0.6)) * fina) + ruido(x * 4.4, y * 4.4) * 0.16
      pintarUm(q, branco ? ROCHA_ROSADA : ROCHA, luz * (1 - 0.34 * (1 - suave(0, 0.26, h))), cobre)
    })
  }

  return {
    trocar,
    pontas: () => soltas,
    temAqui: (T) => penhasco.perto(T.caixa).length > 0 || [...dePe.values()].some(({ blocos }) => blocos.perto(T.caixa).length > 0),
    pintar(T) {
      const pedras = penhasco.perto(T.caixa)
      if (pedras.length > 0) pintarPenhasco(T, pedras)
      const daqui = ORDEM.flatMap((tipo) => [...dePe.values()].filter((g) => g.tipo === tipo)).flatMap(({ tipo, chao, blocos }): DaVez[] => {
        const trechos = blocos.perto(T.caixa)
        return trechos.length === 0 ? [] : [{ tipo, chao, trechos }]
      })
      if (daqui.length === 0) return
      somarSombras(T, daqui)
      for (const obra of daqui) pintarObra(T, obra)
    },
  }
}
