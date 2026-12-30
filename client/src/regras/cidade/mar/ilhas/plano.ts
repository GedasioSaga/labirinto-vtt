/**
 * O PLANO DAS ILHAS (P46): quantas são, de que tamanho e forma, onde ficam e quem se liga com quem, antes de qualquer casa. É
 * uma conta curta: o cartão desenha a planta com ela enquanto a régua anda, e a cidade nasce do mesmo plano. Pura.
 */
import { MAP_SIDE_MAX } from '../../../../lib/mapFactory'
import type { EscolhasDasIlhas, FormaDaIlha } from '../../../../types/mapa/cidadeDoMar'
import { comprimento, dentroDoContorno, entre, mistura, sorte, type Ponto } from '../../contas'
import { VOLTA, alcanceDaIlha, fazerIlha, ilhaDaForma, type Ilha } from './formas'

const LARGURA = 270
const ALTURA = 235

/** O que o cartão muda no plano, já sem os "de fábrica" que dependem do botão. */
export interface MedidasDasIlhas extends Pick<EscolhasDasIlhas, 'principal' | 'outras' | 'varia' | 'forma' | 'arruma'> {
  readonly quantas: number
  readonly distancia: number
}
export const FABRICA_DAS_ILHAS: MedidasDasIlhas = { quantas: 9, principal: 66, outras: 17, varia: 0.5, distancia: 9, forma: 'natural', arruma: 'volta' }

const TAMANHOS = [25, 22, 20, 17, 16, 13, 12, 10] as const // as const: a lista é fixa
const MEDIA = 17
/** Ilha menor que isto não tem casas, se ele não disser quantas quer sem casa. */
export const PEQUENA_PARA_CASAS = 14
const MENOR_ILHA = 6
/** Que parte do mapa a terra e o mar em volta dela enchem no arquipélago de fábrica. */
const PARTE_CHEIA = 0.56
/** Mar em volta da ilha principal, para os píeres e o quebra-mar. */
const MAR_DO_PORTO = 30
const SORTIDAS: readonly FormaDaIlha[] = ['natural', 'comprida', 'recortada', 'lua', 'atol', 'redonda', 'natural']
/** Lugares sorteados para cada ilha; fica o melhor. */
const TENTATIVAS = 90

/** Uma ligação: de que ilha, para que ilha, e quanto mar há no meio. */
export type LigaDasIlhas = readonly [de: Ilha, para: Ilha, mar: number]

export interface PlanoDasIlhas {
  readonly largura: number
  readonly altura: number
  /** A primeira é a principal. */
  readonly ilhas: readonly Ilha[]
  readonly ligas: readonly LigaDasIlhas[]
  /** O `k` das que ficam só com farol, ruína ou mato. */
  readonly semCasa: ReadonlySet<number>
  /** Quantas são pequenas demais para ter casas. */
  readonly pequenas: number
  /** Saiu do arquipélago de fábrica. */
  readonly mexido: boolean
}

type NoLugar = Pick<PlanoDasIlhas, 'largura' | 'altura' | 'ilhas'>

const raiosDaIlha = (semente: number, k: number, r: number): readonly [number, number] => [r * (1 + (sorte(semente, 35, k) - 0.5) * 0.3), r * (1 - (sorte(semente, 35, k) - 0.5) * 0.3)]

/** Onde cabem as ilhas pequenas: da maior para a menor, cada uma no lugar sorteado que sobra perto das outras. */
export function espalharIlhas(semente: number, grande: Ilha, tamanhos: readonly number[], largura: number, altura: number, vao = 9): Ilha[] {
  const ilhas = [grande]
  tamanhos.forEach((r, k) => {
    let melhor: { readonly nota: number; readonly x: number; readonly y: number } | null = null
    for (let t = 0; t < TENTATIVAS; t += 1) {
      const [x, y] = [mistura(r + 7, largura - r - 7, sorte(semente, 32, k, t)), mistura(r + 7, altura - r - 7, sorte(semente, 33, k, t))]
      let longe = Infinity
      for (const o of ilhas) {
        const naBeira = o === grande ? o.beira(Math.atan2(y - o.y, x - o.x)) : null
        longe = Math.min(longe, comprimento(o.x - x, o.y - y) - r * 1.12 - (naBeira === null ? o.r * 1.12 : comprimento(naBeira[0] - o.x, naBeira[1] - o.y)))
      }
      if (longe < vao) continue
      const nota = Math.abs(longe - vao - 6 - sorte(semente, 34, k) * 12)
      if (melhor === null || nota < melhor.nota) melhor = { nota, x, y }
    }
    if (melhor === null) return
    const [rx, ry] = raiosDaIlha(semente, k, r)
    ilhas.push(fazerIlha(semente, k + 1, melhor.x, melhor.y, rx, ry))
  })
  return ilhas
}

/** As ligações mais curtas que juntam todas as ilhas numa só rede. */
export function ligarIlhas(ilhas: readonly Ilha[]): LigaDasIlhas[] {
  const mar = (a: Ilha, b: Ilha): number => {
    const rumo = Math.atan2(b.y - a.y, b.x - a.x)
    const [p, q] = [a.beira(a.porta(rumo)), b.beira(b.porta(rumo + Math.PI))]
    return comprimento(p[0] - q[0], p[1] - q[1])
  }
  const dentro = [ilhas[0]]
  const fora = ilhas.slice(1)
  const ligas: LigaDasIlhas[] = []
  while (fora.length > 0) {
    let melhor: LigaDasIlhas | null = null
    for (const a of dentro) {
      for (const b of fora) {
        const vao = mar(a, b)
        if (melhor === null || vao < melhor[2]) melhor = [a, b, vao]
      }
    }
    if (melhor === null) break
    ligas.push(melhor)
    dentro.push(melhor[1])
    fora.splice(fora.indexOf(melhor[1]), 1)
  }
  return ligas
}

const guardados = new Map<string, PlanoDasIlhas>()
const PLANOS_GUARDADOS = 6

/**
 * O plano desta semente. `semCasa: null` = ficam sem casa as pequenas. O mapa cresce até caberem todas; passou do maior que existe, a conta
 * para com a principal só, e o tamanho diz que não coube.
 */
export function planoDasIlhas(semente: number, medidas: MedidasDasIlhas, semCasa: number | null): PlanoDasIlhas {
  const chave = JSON.stringify([semente, medidas.quantas, medidas.principal, medidas.outras, medidas.varia, medidas.distancia, medidas.forma, medidas.arruma, semCasa])
  let plano = guardados.get(chave)
  if (plano === undefined) {
    plano = fazerPlano(semente, medidas, semCasa)
    guardados.set(chave, plano)
    const [maisVelho] = guardados.keys()
    if (guardados.size > PLANOS_GUARDADOS) guardados.delete(maisVelho)
  }
  return plano
}

/** As ilhas deste pedido sem lugar no mapa, e quais ficam sem casa: o tamanho e a forma não dependem de onde cada uma cai. */
export function ilhasSemLugar(semente: number, medidas: MedidasDasIlhas, pedidas: number | null): { readonly ilhas: readonly Ilha[]; readonly semCasa: ReadonlySet<number> } {
  const { fazer, tamanhos } = fabricaDeIlhas(semente, medidas)
  const ilhas = deFabrica(medidas) ? planoDeFabrica(semente).ilhas : Array.from({ length: tamanhos.length + 1 }, (_, k) => fazer(k, 0, 0))
  return { ilhas, semCasa: quemFicaSemCasa(ilhas.slice(1), pedidas).semCasa }
}

const deFabrica = (m: MedidasDasIlhas): boolean => m.quantas === FABRICA_DAS_ILHAS.quantas && m.principal === FABRICA_DAS_ILHAS.principal && m.outras === FABRICA_DAS_ILHAS.outras && m.varia === FABRICA_DAS_ILHAS.varia && m.distancia === FABRICA_DAS_ILHAS.distancia && m.forma === FABRICA_DAS_ILHAS.forma && m.arruma === FABRICA_DAS_ILHAS.arruma

function fazerPlano(semente: number, medidas: MedidasDasIlhas, pedidas: number | null): PlanoDasIlhas {
  const mexido = !deFabrica(medidas)
  const { largura, altura, ilhas } = mexido ? planoMexido(semente, medidas) : planoDeFabrica(semente)
  const { semCasa, pequenas, pediu } = quemFicaSemCasa(ilhas.slice(1), pedidas)
  return { largura, altura, ilhas, ligas: ligarIlhas(ilhas), semCasa, pequenas, mexido: mexido || pediu }
}

/** As menores ficam sem casa: quantas ele pediu, ou as pequenas demais. */
function quemFicaSemCasa(outras: readonly Ilha[], pedidas: number | null): Pick<PlanoDasIlhas, 'semCasa' | 'pequenas'> & { readonly pediu: boolean } {
  const pequenas = outras.filter((i) => i.tamanho < PEQUENA_PARA_CASAS)
  // Pedir o número que ela já teria não é mexer: a cidade sai igual à de sempre.
  const pediu = pedidas !== null && pedidas !== pequenas.length
  const semCasa = pediu ? [...outras].sort((a, b) => a.tamanho - b.tamanho).slice(0, Math.min(outras.length, pedidas)) : pequenas
  return { semCasa: new Set(semCasa.map((i) => i.k)), pequenas: pequenas.length, pediu }
}

const sorteio = (semente: number) => (k: number): number => sorte(semente, 36, k) - 0.5

function planoDeFabrica(semente: number): NoLugar {
  const q = sorteio(semente)
  const grande = fazerIlha(semente, 0, LARGURA / 2 + q(1) * 36, ALTURA / 2 + q(2) * 26, 66 + q(3) * 8, 56 + q(4) * 6)
  return { largura: LARGURA, altura: ALTURA, ilhas: espalharIlhas(semente, grande, TAMANHOS.map((r, k) => r * (1 + q(10 + k) * 0.16)), LARGURA, ALTURA) }
}

/** As menores vêm no fim da lista: pôr mais uma ilha não muda o tamanho das que já havia. */
function tamanhosDasOutras(semente: number, { quantas, outras, varia }: MedidasDasIlhas): number[] {
  const q = sorteio(semente)
  return Array.from({ length: quantas - 1 }, (_, k) => {
    const curva = TAMANHOS[k < TAMANHOS.length ? k : (k * 3 + 2) % TAMANHOS.length]
    return Math.max(MENOR_ILHA, outras * (1 + (curva / MEDIA - 1) * varia * 2) * (1 + q(10 + k) * 0.32 * varia))
  })
}

type FazerIlha = (k: number, x: number, y: number, giro?: number) => Ilha

interface FabricaDeIlhas {
  /** Os raios da principal. */
  readonly raios: readonly [rx: number, ry: number]
  readonly tamanhos: readonly number[]
  readonly fazer: FazerIlha
}

function fabricaDeIlhas(semente: number, medidas: MedidasDasIlhas): FabricaDeIlhas {
  const { principal, forma } = medidas
  const q = sorteio(semente)
  const tamanhos = tamanhosDasOutras(semente, medidas)
  const formaDa = (k: number): FormaDaIlha => (forma === 'sortidas' ? SORTIDAS[Math.floor(sorte(semente, 39, k, 9) * SORTIDAS.length)] : forma)
  const [rx, ry] = [principal + (q(3) * 8 * principal) / 66, (principal * 56) / 66 + (q(4) * 6 * principal) / 66]
  // A que tem água no meio nasce um pouco maior, para sobrar terra.
  const fazer: FazerIlha = (k, x, y, giro) => {
    const qual = formaDa(k)
    const [a, b] = k > 0 ? raiosDaIlha(semente, k - 1, tamanhos[k - 1]) : [rx, ry]
    const cresce = k > 0 && (qual === 'lua' || qual === 'atol') ? 1.25 : 1
    return ilhaDaForma({ forma: qual, semente, k, x, y, rx: a * cresce, ry: b * cresce, ...(giro === undefined ? {} : { giro }), tamanho: k > 0 ? tamanhos[k - 1] : rx })
  }
  return { raios: [rx, ry], tamanhos, fazer }
}

function planoMexido(semente: number, medidas: MedidasDasIlhas): NoLugar {
  const { distancia, arruma, forma } = medidas
  const q = sorteio(semente)
  const { raios: [rx, ry], tamanhos, fazer } = fabricaDeIlhas(semente, medidas)
  if (arruma === 'fila') return emFila(semente, fazer, tamanhos.length + 1, distancia)
  const alcance = alcanceDaIlha(fazer(0, 0, 0))
  const area = ([(rx + ry) / 2, ...tamanhos].reduce((s, r) => s + Math.PI * (r + distancia / 2 + 6) ** 2, 0) / PARTE_CHEIA) * (arruma === 'soltas' ? 1.3 : 1)
  // Perto do tamanho de sempre fica o mapa de sempre: mudar uma ilha só não arrasta as outras.
  const perto = Math.abs(area / (LARGURA * ALTURA) - 1) < 0.12
  const lado = perto ? 1 : Math.sqrt(area / (LARGURA * ALTURA))
  const minimo = 2 * (alcance + (tamanhos.length > 0 ? MAR_DO_PORTO : MAR_DO_PORTO * 0.8))
  let [largura, altura] = [Math.max(LARGURA * lado, minimo), Math.max(ALTURA * lado, minimo)]
  for (;;) {
    [largura, altura] = [Math.round(largura), Math.round(altura)]
    if (Math.max(largura, altura) > MAP_SIDE_MAX) return { largura, altura, ilhas: [fazer(0, largura / 2, altura / 2)] }
    const folga = alcance + MAR_DO_PORTO * 0.8
    const dentroDe = (v: number, limite: number): number => entre(v, folga, limite - folga)
    const grande = arruma === 'soltas'
      ? fazer(0, dentroDe(mistura(folga, largura - folga, sorte(semente, 36, 5)), largura), dentroDe(mistura(folga, altura - folga, sorte(semente, 36, 6)), altura))
      : fazer(0, dentroDe(largura / 2 + (q(1) * 36 * largura) / LARGURA, largura), dentroDe(altura / 2 + (q(2) * 26 * altura) / ALTURA, altura))
    const ilhas = forma === 'natural' && arruma === 'volta' ? espalharIlhas(semente, grande, tamanhos, largura, altura, distancia).map((i): Ilha => (i.k === 0 ? i : { ...i, tamanho: tamanhos[i.k - 1] })) : soltarNoMapa(semente, fazer, grande, tamanhos.length, largura, altura, distancia, arruma)
    if (ilhas.length > tamanhos.length) return { largura, altura, ilhas }
    largura *= 1.06
    altura *= 1.06
  }
}

interface IlhaMedida {
  readonly ilha: Ilha
  readonly x: number
  readonly y: number
  readonly p: readonly Ponto[]
  /** Os mesmos pontos em x, y seguidos: a conta de beira a beira passa por eles aos milhões. */
  readonly xy: Float64Array
  readonly alcance: number
  /** O ponto da beira mais longe do meio. */
  readonly maisLonge: number
}

/** Como `espalharIlhas`, medindo de beira a beira: serve para ilha de qualquer forma. */
function soltarNoMapa(semente: number, fazer: FazerIlha, grande: Ilha, quantas: number, largura: number, altura: number, vao: number, arruma: MedidasDasIlhas['arruma']): Ilha[] {
  const medir = (ilha: Ilha): IlhaMedida => {
    const alcance = alcanceDaIlha(ilha)
    // Um ponto a cada 4 ou 5 casas da beira: com menos, duas ilhas grandes se tocavam no meio de dois pontos.
    const p = ilha.contorno(Math.round(entre(alcance * 1.4, 30, 160)), 1)
    return { ilha, x: ilha.x, y: ilha.y, p, xy: Float64Array.from(p.flat()), alcance, maisLonge: Math.max(...p.map(([x, y]) => comprimento(x - ilha.x, y - ilha.y))) }
  }
  const ilhas = [grande]
  const postas = [medir(grande)]
  for (let k = 1; k <= quantas; k += 1) {
    const molde = medir(fazer(k, 0, 0))
    const m = molde.alcance + 7
    const alvo = vao + 6 + sorte(semente, 34, k - 1) * 12
    let melhor: { readonly nota: number; readonly x: number; readonly y: number } | null = null
    for (let t = 0; t < TENTATIVAS; t += 1) {
      const [x, y] = [mistura(m, largura - m, sorte(semente, 32, k - 1, t)), mistura(m, altura - m, sorte(semente, 33, k - 1, t))]
      if (x < m || y < m || x > largura - m || y > altura - m) continue
      const solta = arruma === 'soltas' ? sorte(semente, 34, k - 1, t) : null
      if (solta !== null && melhor !== null && solta >= melhor.nota) continue
      // Lugar que já não ganha do melhor não precisa ser medido até o fim: a planta acompanha a régua.
      const basta = solta === null && melhor !== null ? Math.max(vao, alvo - melhor.nota) : vao
      // Quase todo lugar sorteado cai em cima de outra ilha, e isso se vê sem medir beira nenhuma.
      if (postas.some((o) => emCima(o, molde, x, y))) continue
      let longe = Infinity
      for (const o of postas) {
        longe = Math.min(longe, vaoEntre(o, molde, x, y, vao, basta))
        if (longe < basta) break
      }
      if (longe < basta) continue
      const nota = solta ?? Math.abs(longe - alvo)
      if (melhor === null || nota < melhor.nota) melhor = { nota, x, y }
    }
    if (melhor === null) return ilhas
    const ilha = fazer(k, melhor.x, melhor.y)
    ilhas.push(ilha)
    postas.push(medir(ilha))
  }
  return ilhas
}

/** Uma dentro da outra também está longe da beira dela: esta conta é pelo meio das duas. */
const emCima = (o: IlhaMedida, molde: IlhaMedida, x: number, y: number): boolean => {
  const longe = comprimento(o.x - x, o.y - y)
  if (longe > (o.maisLonge + molde.maisLonge) * 1.01) return false
  const rumo = Math.atan2(y - o.y, x - o.x)
  return longe < o.ilha.largo(rumo) + molde.ilha.largo(rumo + Math.PI) * 0.5
}

/** De ponto a ponto a conta sobra um pouco: a beira passa por fora deles. */
const SOBRA_DOS_PONTOS = 1.5

/**
 * O mar entre a ilha posta e o molde da outra, se ela ficasse em `x, y`; de longe basta a conta das duas rodas. Com menos que `basta` o
 * lugar não serve, e a conta para no meio.
 */
function vaoEntre(o: IlhaMedida, molde: IlhaMedida, x: number, y: number, vao: number, basta: number): number {
  const longe = comprimento(o.x - x, o.y - y)
  const roda = longe - o.alcance - molde.alcance
  if (roda > vao + 26) return roda
  const rumo = Math.atan2(y - o.y, x - o.x)
  // Nem na lagoa do atol: a água dela é cavada e levaria um pedaço da outra.
  if ((longe <= o.maisLonge && dentroDoContorno(o.p, x, y)) || (longe <= molde.maisLonge && dentroDoContorno(molde.p, o.x - x, o.y - y))) return 0
  let menor = vao + 26
  const n = o.p.length
  const deFrente = Math.round((rumo / VOLTA) * n) + n
  // Do ponto de frente para os lados: a menor distância aparece logo, e o ponto longe demais para ganhar dela não é medido.
  for (let i = 0; i < n; i += 1) {
    const a = ((deFrente + (i % 2 === 0 ? i / 2 : -(i + 1) / 2)) % n) * 2
    const [ax, ay] = [o.xy[a] - x, o.xy[a + 1] - y]
    if (comprimento(ax, ay) - molde.maisLonge >= menor) continue
    let desta = menor * menor
    for (let b = 0; b < molde.xy.length; b += 2) desta = Math.min(desta, (ax - molde.xy[b]) ** 2 + (ay - molde.xy[b + 1]) ** 2)
    menor = Math.sqrt(desta)
    if (menor - SOBRA_DOS_PONTOS < basta) break
  }
  return menor - SOBRA_DOS_PONTOS
}

interface CaixaNaFila {
  readonly k: number
  readonly x0: number
  readonly x1: number
  readonly y0: number
  readonly y1: number
}

/** Uma atrás da outra, num colar que vira a cada fileira. O mapa sai do tamanho dele: sempre cabe. */
function emFila(semente: number, fazer: FazerIlha, quantas: number, vao: number): NoLugar {
  const ordem = Array.from({ length: quantas - 1 }, (_, k) => k + 1).sort((a, b) => sorte(semente, 34, a) - sorte(semente, 34, b))
  ordem.splice(Math.floor(quantas / 2), 0, 0)
  const rumo = (k: number): number => (sorte(semente, 33, k, 7) - 0.5) * 0.7
  const caixas = ordem.map((k): CaixaNaFila => {
    const p = fazer(k, 0, 0, rumo(k)).contorno(30, 1)
    const [xs, ys] = [p.map((v) => v[0]), p.map((v) => v[1])]
    const mar = k > 0 ? 0 : MAR_DO_PORTO * 0.5
    return { k, x0: Math.min(...xs) - mar, x1: Math.max(...xs) + mar, y0: Math.min(...ys) - mar, y1: Math.max(...ys) + mar }
  })
  const larga = (c: CaixaNaFila): number => c.x1 - c.x0
  const area = caixas.reduce((s, c) => s + (larga(c) + vao) * (c.y1 - c.y0 + vao), 0)
  const limite = Math.max(...caixas.map(larga), Math.sqrt(area * 1.5)) + vao
  const fileiras: CaixaNaFila[][] = [[]]
  let usado = 0
  for (const c of caixas) {
    if (usado > 0 && usado + larga(c) > limite) {
      fileiras.push([])
      usado = 0
    }
    fileiras[fileiras.length - 1].push(c)
    usado += larga(c) + vao
  }
  const comprida = (f: readonly CaixaNaFila[]): number => f.reduce((s, c) => s + larga(c) + vao, -vao)
  const largura = Math.ceil(Math.max(...fileiras.map(comprida)) + 28)
  let y = 14
  const ilhas: Ilha[] = []
  fileiras.forEach((fileira, n) => {
    const alta = Math.max(...fileira.map((c) => c.y1 - c.y0))
    let x = (largura - comprida(fileira)) / 2
    const daVez = n % 2 === 1 ? [...fileira].reverse() : fileira
    daVez.forEach((c, i) => {
      const sobra = alta - (c.y1 - c.y0)
      const onda = 0.5 + 0.42 * Math.sin(i * 1.25 + sorte(semente, 33, n, 8) * VOLTA)
      ilhas.push(fazer(c.k, x - c.x0, y + sobra * onda - c.y0, rumo(c.k)))
      x += larga(c) + vao
    })
    y += alta + vao
  })
  ilhas.sort((a, b) => a.k - b.k)
  return { largura, altura: Math.ceil(y - vao + 14), ilhas }
}
