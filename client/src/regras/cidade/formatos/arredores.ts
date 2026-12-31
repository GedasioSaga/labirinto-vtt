/** O QUE FICA FORA DOS MUROS: o bairro pobre encostado nos portões, a vila do outro lado da ponte, as aldeias e a estrada de cada uma. Puro. */
import type { EscolhasDoBairro, PaletaDoBairro } from '../../../types/mapa/cidade'
import type { EscolhasDoFormato } from '../../../types/mapa/formatoDaCidade'
import type { ClasseDoBairro } from '../../../types/mapa/imperio'
import { comprimento, type Ponto } from '../contas'
import { amostrar } from '../mar/curvas'
import { recortar, type Conta } from './contorno'
import type { PlanoDoFormato } from './plano'
import type { JeitoDaRua, Risco } from './risco'
import type { Sorteios } from './sorteio'
import { emRoda, espalhar } from './tracados'
import type { Vias } from './vias'

const VOLTA = Math.PI * 2
/** O caminho de terra das aldeias e o do bairro pobre. */
const [ESTRADA, VIELA]: readonly JeitoDaRua[] = [{ largura: 2.4, chao: 'terra-batida' }, { largura: 1.8, chao: 'terra-batida' }]
const ALDEIAS_DE_FABRICA = 3
const PASSO_DO_CAMPO = 13

/** Como são as casas de um lote. */
export type CaraDoLote = Partial<EscolhasDoBairro> & Pick<EscolhasDoBairro, 'aperto' | 'torto' | 'tamanho'> & { readonly paleta: PaletaDoBairro; readonly classe?: ClasseDoBairro; readonly semCasas?: boolean }
export interface LoteDoFormato {
  readonly p: readonly Ponto[]
  readonly cara: CaraDoLote
}

const roda = (x: number, y: number, r: number, onda: (a: number, k: number) => number, n = 15): Ponto[] => Array.from({ length: n }, (_, k): Ponto => {
  const a = (k / n) * VOLTA
  return [x + Math.cos(a) * r * onda(a, k), y + Math.sin(a) * r * onda(a, k)]
})

export interface EmVoltaDosMuros extends Sorteios {
  readonly plano: PlanoDoFormato
  readonly jeito: EscolhasDoFormato
  /** Quanto o ponto está dentro da cidade. */
  readonly dentro: Conta
  /** Quanto falta dele até a água. */
  readonly seco: Conta
  readonly vias: Vias
  readonly risco: Risco
}

/** Os lotes de casas, já recortados, com a cara de cada um. `faltaram` = as aldeias que não acharam lugar. */
export function arredores({ plano, jeito, q, h, dentro, seco, vias, risco }: EmVoltaDosMuros): { readonly lotes: LoteDoFormato[]; readonly faltaram: number } {
  const { L, A } = plano
  const lotes: LoteDoFormato[] = []
  const naBorda: Conta = (x, y) => Math.min(x, y, L - x, A - y)
  const livre: Conta = (x, y) => Math.min(-dentro(x, y), seco(x, y))
  const guardar = (p: readonly Ponto[], cara: CaraDoLote): void => { for (const v of recortar(p, (x, y) => Math.min(-dentro(x, y) - 5.5, seco(x, y) - 5, naBorda(x, y) - 2))) lotes.push({ p: v, cara }) }
  const vilas = plano.vilas ?? []

  vilas.forEach((v, k) => {
    const f: Conta = (x, y) => Math.min(v.r - comprimento(x - v.x, y - v.y), seco(x, y) - 6, naBorda(x, y) - 3)
    const traca = emRoda({ x: v.x, y: v.y, de: 12, ate: v.r - 5, q: (i) => q(i + 900), angulos: [0, 1, 2, 3, 4].map((i) => v.rumo + (i / 5) * VOLTA), passo: 24 })
    for (const { p, largura, chao, reta } of traca.ruas) vias.por(p, { largura, chao, reta }, { corte: f })
    guardar(roda(v.x, v.y, v.r + 7, (a) => 1 + 0.06 * Math.sin(a * 3 + q(910 + k) * 9)), { paleta: 'barro', aperto: 1, torto: 0.4, tamanho: 0.1 })
  })

  // ---------------------------------------------------- o bairro pobre
  const fora = jeito.favela === 0 ? [] : risco.ruas.flatMap((r) => amostrar(r.linha, 6)).filter(([x, y]) => naBorda(x, y) > 26 && livre(x, y) > 23 && dentro(x, y) > -44)
  espalhar(fora, jeito.favela, () => true).forEach(([x, y], k) => {
    const r = 25 + h(920 + k) * 8
    const giro = q(925 + k) * VOLTA
    const f: Conta = (px, py) => Math.min(r - comprimento(px - x, py - y), livre(px, py) - 7, naBorda(px, py) - 3)
    for (let i = 0; i < 5; i += 1) {
      const a = giro + (i / 5) * VOLTA + q(930 + k * 7 + i) * 0.5
      const torce = q(940 + k * 7 + i) * 1.3
      vias.por([[x, y], [x + Math.cos(a) * r * 0.4, y + Math.sin(a) * r * 0.4], [x + Math.cos(a + torce) * r * 0.95, y + Math.sin(a + torce) * r * 0.95]], VIELA, { corte: f })
    }
    vias.por([...roda(x, y, r * 0.6, (_a, i) => 1 + q(950 + k * 17 + i) * 0.4), [x + r * 0.6, y]], VIELA, { corte: f })
    guardar(roda(x, y, r + 5, (_a, i) => 1 + q(960 + k * 17 + i) * 0.35), { paleta: k % 2 === 1 ? 'palha' : 'barro', aperto: 1, torto: 1, tamanho: 0, becos: true })
  })

  // ---------------------------------------------------- as aldeias
  const comFolga = (folga: number, moldura: number): Ponto[] => {
    const campo: Ponto[] = []
    for (let y = moldura; y < A - moldura; y += PASSO_DO_CAMPO) for (let x = moldura; x < L - moldura; x += PASSO_DO_CAMPO) if (livre(x, y) > folga) campo.push([x + q(x + y) * 8, y + q(x - y) * 8])
    return campo
  }
  // Na península sobra pouco chão fora dos muros: a aldeia chega mais perto deles.
  const longe = comFolga(38, 24)
  const campo = longe.length > 0 ? longe : comFolga(22, 15)
  const quantas = jeito.aldeias ?? ALDEIAS_DE_FABRICA
  let nasceram = 0
  espalhar(campo, quantas, () => true, vilas.map((v): Ponto => [v.x, v.y])).forEach(([x, y], k) => {
    const caminho = estradaAte(x, y, k)
    if (caminho === null || !vias.por(caminho, ESTRADA, { inteira: true })) return
    nasceram += 1
    const rumo = Math.atan2(caminho[1][1] - y, caminho[1][0] - x) + Math.PI / 2
    const r = 13 + h(970 + k) * 5
    vias.por([[x - Math.cos(rumo) * r, y - Math.sin(rumo) * r], [x, y], [x + Math.cos(rumo + 0.3) * r, y + Math.sin(rumo + 0.3) * r]], VIELA, { inteira: true })
    guardar(roda(x, y, r + 3, (_a, i) => 1 + q(980 + k * 17 + i) * 0.3), { paleta: PALETAS_DAS_ALDEIAS[k % 5], aperto: 0.62, torto: 0.8, tamanho: 0.15 })
  })
  return { lotes, faltaram: quantas - nasceram }

  /** Da aldeia até a rua de fora mais perto, sem entrar na cidade nem na água; sem nenhuma à mão, até a beira do mapa. */
  function estradaAte(x: number, y: number, k: number): Ponto[] | null {
    const limpo = (a: Ponto, b: Ponto): boolean => amostrar([a, b], 4).slice(1, -1).every(([px, py]) => livre(px, py) > 7)
    const nasRuas = risco.ruas.flatMap((r) => (r.feitio !== undefined || r.largo !== undefined ? [] : amostrar(r.linha, 6))).filter(([px, py]) => livre(px, py) > 7)
    const naMoldura: Ponto[] = [[x, -3], [x, A + 3], [-3, y], [L + 3, y]]
    const perto = (lista: readonly Ponto[]): { p: Ponto; d: number } | undefined => lista.map((p) => ({ p, d: comprimento(p[0] - x, p[1] - y) })).sort((a, b) => a.d - b.d).find(({ p, d }) => d > 12 && limpo([x, y], p))
    const alvo = perto(nasRuas) ?? perto(naMoldura)
    if (alvo === undefined) return null
    const [bx, by] = alvo.p
    const desvio = q(990 + k) * alvo.d * 0.25
    const meio: Ponto = [(x + bx) / 2 - ((by - y) / alvo.d) * desvio, (y + by) / 2 + ((bx - x) / alvo.d) * desvio]
    return limpo([x, y], meio) && limpo(meio, alvo.p) ? [[x, y], meio, alvo.p] : [[x, y], [(x + bx) / 2, (y + by) / 2], alvo.p]
  }
}
const PALETAS_DAS_ALDEIAS: readonly PaletaDoBairro[] = ['palha', 'barro', 'vinho', 'palha', 'musgo']
