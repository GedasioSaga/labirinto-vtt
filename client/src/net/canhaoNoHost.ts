/**
 * CANHÃO QUE ATIRA (ideia 18): o corte do tiro para UMA jogadora, puro. Quem chama é `net/sessao/canhaoNaSessao.ts`,
 * com a luz que o recorte dela levou da última vez (`PlayerMemory.vision` menos o coberto).
 *
 * - A boca só vai se ela vê o canhão: o canhão inimigo no escuro não aparece, nem de onde a bala saiu. O canhão que não
 *   está no mapa dela (zona oculta, sala secreta, peça secreta ou escondida, outro piso) também não, mesmo num lugar que
 *   ela enxerga: aí nem o pedaço da faixa que sai da boca vai, só o que volta à luz depois de um trecho escuro.
 * - O AVISO é só do canhão inimigo: o círculo de cada queda na luz dela e, no tiro reto, os pedaços do caminho que caem
 *   na luz (`pedacosNaLuz`). Nada disso à vista = nenhum aviso: a tela não diz que há um tiro vindo no escuro.
 * - A queda fora da luz não viaja. O tremor viaja sem ponto: força e duração pela distância da ficha DELA.
 * - A PAREDE QUE ELA NÃO CONHECE: quem não vê a bala cair sente o tremor de onde ela cairia sem parede. Pela queda de
 *   verdade, a força do tremor contaria a que distância está a parede.
 * - QUEM ATIROU SEMPRE VÊ O PRÓPRIO TIRO (`atirou`): a boca, mesmo no escuro, a bala saindo (`saidas`) até onde a vista
 *   dela vai e, sem nenhuma queda à vista, o `foraDaVista`. A saída é a conta da mira, sem parede: não diz onde a bala parou.
 * - Nada do tiro à vista: ela não recebe o tiro, nem no disparo. Quando a bala cai, vai só o tremor (`tremorParaJogadora`), sem
 *   modelo, forma nem voo.
 */
import { EFEITOS_DO_TIRO, efeitosMudados, forcaDosEfeitos, pedacosNaLuz, tremorDaQueda, type CanhaoResolvido, type ForcaDosEfeitos, type FormaDoTiro, type Ponto } from '../regras/canhao'
import type { CarriedItem, MapData } from '../types/map'
import type { ModeloDoCanhao } from '../types/mapa/objetos'
import { PEDACOS_MAX, type TiroDeCanhaoNoFio, type TremorNoFio } from './protocoloDoCanhao'

/** O tiro como o mestre o vê (tudo): o que sai do "Atirar" do editor. */
export interface TiroDoMestre {
  readonly id: string
  /** O objeto que atirou (`Prop.id`): a sessão confere se ele está no mapa de cada jogadora. Nunca viaja. */
  readonly peca: string
  /** O mapa do tiro: só a jogadora com ficha neste mapa recebe. */
  readonly mapId: string
  readonly modelo: ModeloDoCanhao
  readonly forma: FormaDoTiro
  readonly voo: number
  readonly area: number
  readonly tremor: 0 | 1 | 2 | 3
  /** O canhão é inimigo: as jogadoras são avisadas de onde cai. */
  readonly inimigo: boolean
  /** A força do som, do aviso e da fumaça. Ausente = tudo em 1. */
  readonly efeitos?: ForcaDosEfeitos
  readonly origem: Ponto
  /** A ponta do cano no desenho, quando a peça está em 3/4 (`regras/bocaDoCanhao.ts`). Só vai a quem vê o canhão. */
  readonly boca?: Ponto
  readonly quedas: readonly Ponto[]
  /** Onde cada bala cairia sem parede no caminho (`TiroSolto.miradas`). Nunca viaja. Ausente = as `quedas`. */
  readonly miradas?: readonly Ponto[]
  /** Até onde cada bala segue na reta (`TiroSolto.rumos`): a porta em que ela bate. Nunca viaja, nem no que se vê do tiro. */
  readonly rumos?: readonly Ponto[]
  /** A jogadora que atirou (`playerId`). Nunca viaja. Ausente = o mestre. */
  readonly atiradora?: string
}

/** Quem está em cada canhão agora. Só para o mestre. */
export interface QuemNoCanhao {
  readonly peca: string
  readonly playerId: string
  readonly nome: string
}

/** O tiro que uma jogadora deu, para a tela do mestre. Nada daqui vai ao fio além do `tiro` cortado. */
export interface TiroDaJogadora {
  readonly tiro: TiroDoMestre
  readonly playerId: string
  readonly nome: string
  /** Do disparo à última bala no chão, em s. */
  readonly ultimaQueda: number
  /** O canhão na hora do disparo: a conta de quem foi pego é do app, na queda (`pegosPelasBalas`). */
  readonly canhao: CanhaoResolvido
  /** O mapa com as paredes que seguram esta bala: as da tela de quem atirou. As portas arrombadas e quem ela pega saem dele. */
  readonly mapaDaBala: (map: MapData) => MapData
  /** O app chama na queda, com os ids de quem a bala pegou: a sessão guarda só os que a tela dela mostra naquele instante. */
  readonly caiu: (pegos: readonly string[]) => void
  /** Na batalha, a linha do registro com a ação que o tiro gastou: o "Desfazer o tiro" a desfaz. */
  readonly acao?: AcaoDoTiro
  /** A bala que saiu da mochila dela, com a munição ligada: o "Desfazer o tiro" a devolve. */
  readonly bala?: BalaGasta
}

/** De onde a bala saiu: a ficha, a cena dela (`null` = a aberta, sem aventura) e a vaga como estava antes do tiro. */
export interface BalaGasta {
  readonly mapId: string
  readonly sceneId: string | null
  readonly tokenId: string
  readonly vaga: CarriedItem
}

/** A linha do registro da batalha (`cena` = a chave da cena) com a ação que o tiro gastou. */
export interface AcaoDoTiro {
  readonly cena: string
  readonly linha: string
}

/** O que o mestre decidiu na carta do tiro. */
export type DecisaoDoTiro = 'valeu' | 'naoVale' | 'desfeito'

/** O que a sessão pede ao app do mestre (`doApp/canhaoNoApp.ts`). */
export interface AcoesDoCanhao {
  /** O mestre está com este canhão na mão? Um canhão, uma pessoa. */
  mestreEstaCom(peca: string): boolean
  mudouQuemUsa(quem: readonly QuemNoCanhao[]): void
  tiroDaJogadora(tiro: TiroDaJogadora): void
  /** Devolve [0, 1). Ausente = `Math.random`; o teste passa uma fixa. */
  sorte?: () => number
}

/** Quanto se vê da bala que sai de uma boca no escuro, em casas. */
const SAIDA_NO_ESCURO_CASAS = 2

/** Até onde esta jogadora acompanha a bala que sai da boca: o fim do primeiro trecho à vista, na linha da mira. */
function saidaDaBala(origem: Ponto, mirada: Ponto, naLuz: (p: Ponto) => boolean, grid: number): Ponto {
  const ate = naLuz(origem) ? pedacosNaLuz(origem, mirada, naLuz)[0]?.[1] : undefined
  if (ate !== undefined && (ate.x !== origem.x || ate.y !== origem.y)) return ate
  const u = Math.min(1, (SAIDA_NO_ESCURO_CASAS * grid) / Math.max(Math.hypot(mirada.x - origem.x, mirada.y - origem.y), 1))
  return { x: origem.x + (mirada.x - origem.x) * u, y: origem.y + (mirada.y - origem.y) * u }
}

/** O tremor que chega a ela: da queda à vista ou, na que ela não vê, de onde a bala cairia sem parede. */
function tremorDela(tiro: TiroDoMestre, naLuz: (p: Ponto) => boolean, fichasDela: readonly Ponto[], grid: number): { px: number; s: number } | null {
  const sentidas = tiro.quedas.map((q, i) => (naLuz(q) ? q : (tiro.miradas?.[i] ?? q)))
  const casas = Math.min(...fichasDela.flatMap((f) => sentidas.map((q) => Math.hypot(f.x - q.x, f.y - q.y) / grid)))
  const tremor = Number.isFinite(casas) ? tremorDaQueda(tiro.tremor, casas) : { px: 0, s: 0 }
  return tremor.px > 0 ? tremor : null
}

/** O que sente quem não vê nada do tiro (`tiroParaJogadora` deu `null`). Vai na hora da queda: antes, contaria o voo. */
export function tremorParaJogadora(tiro: TiroDoMestre, naLuz: (p: Ponto) => boolean, fichasDela: readonly Ponto[], grid: number): TremorNoFio | null {
  const tremor = tremorDela(tiro, naLuz, fichasDela, grid)
  const { som } = forcaDosEfeitos(tiro.efeitos)
  return tremor === null ? null : { ...tremor, ...(som === 1 ? {} : { som }) }
}

/** `null` = nada do tiro está à vista. `temOCanhao`: a peça que atirou está no recorte desta jogadora (`escondidoDela`, `lib/nevoa/`). `atirou`: o tiro é dela. */
export function tiroParaJogadora(tiro: TiroDoMestre, naLuz: (p: Ponto) => boolean, fichasDela: readonly Ponto[], grid: number, temOCanhao: boolean, atirou: boolean): TiroDeCanhaoNoFio | null {
  const quedas = tiro.quedas.filter(naLuz)
  const efeitos = forcaDosEfeitos(tiro.efeitos)
  const avisa = tiro.inimigo && efeitos.aviso > 0
  const bocaNaLuz = naLuz(tiro.origem)
  // Com a boca na luz, o 1º pedaço de cada caminho começa nela: sem o canhão no mapa dela, ele o entregaria.
  const daBoca = bocaNaLuz && !temOCanhao ? 1 : 0
  const faixa = !avisa || tiro.forma === 'arco' ? [] : tiro.quedas.flatMap((q) => pedacosNaLuz(tiro.origem, q, naLuz).slice(daBoca))
  const veOCanhao = atirou || (bocaNaLuz && temOCanhao)
  const saidas = veOCanhao ? tiro.quedas.flatMap((q, i) => (naLuz(q) ? [] : [saidaDaBala(tiro.origem, tiro.miradas?.[i] ?? q, naLuz, grid)])) : []
  if (quedas.length === 0 && faixa.length === 0 && !veOCanhao) return null
  const tremor = tremorDela(tiro, naLuz, fichasDela, grid)
  const mudados = efeitosMudados(efeitos, EFEITOS_DO_TIRO)
  return {
    id: tiro.id,
    modelo: tiro.modelo,
    forma: tiro.forma,
    voo: tiro.voo,
    area: tiro.area,
    quedas,
    ...(veOCanhao ? { origem: tiro.origem, ...(tiro.boca === undefined ? {} : { boca: tiro.boca }) } : {}),
    ...(saidas.length > 0 ? { saidas } : {}),
    ...(atirou && quedas.length === 0 ? { foraDaVista: true } : {}),
    ...(avisa && (quedas.length > 0 || faixa.length > 0) ? { aviso: true } : {}),
    ...(mudados === undefined ? {} : { efeitos: mudados }),
    ...(faixa.length > 0 ? { faixa: faixa.slice(0, PEDACOS_MAX) } : {}),
    ...(tremor === null ? {} : { tremor }),
  }
}
