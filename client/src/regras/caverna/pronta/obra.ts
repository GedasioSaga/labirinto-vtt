/**
 * A OBRA DA CAVERNA PRONTA: a caverna que está nascendo e os gestos que ela usa, que são os do pincel do mestre. As medidas chegam em
 * quadrados a partir do canto da pronta, e aqui viram quadrados do mapa. Pura: o sorteio sai todo da semente.
 */
import { comAguas, type Liquido } from '../../../lib/agua/dados'
import { pontoNaAgua } from '../../../lib/agua/forma'
import { moveCrossesWall } from '../../../lib/collision'
import { criarMovel } from '../../../lib/mobilia'
import { pisoDe } from '../../../lib/pisoDaEntidade'
import type { MapData, Prop, TipoMobilia, Token } from '../../../types/map'
import type { AparenciaDaCaverna, EscolhasDaPronta, Quanto, TipoDeLigacao } from '../../../types/mapa/caverna'
import type { ManchaDeCelulas } from '../../../types/mapa/relevo'
import { caixaDosPontos, comprimento, entre, mistura, sorte, type Ponto } from '../../cidade/contas'
import { paredesDoChaoParaAFicha } from '../../movimento/paredes'
import { ponteDepoisDoPasso } from '../../relevo/altura'
import { naFaixa } from '../../relevo/medidas'
import { pintarAgua, type CaraDaAgua } from '../aguaDaCaverna'
import { APARENCIA_PADRAO } from '../aparencia'
import { LIGACOES, sobeOChao } from '../apoio'
import { DE_OUTRO, encherOResto, porSalao, porTunel, type CenaDaCaverna, type ColunasDoSalao, type GestoFeito } from '../gestos'
import { ligacoesDoPiso, porLigacao } from '../ligacoes'
import { criarLuz, type LuzNaMao, type TipoDeLuz } from '../luzDaCaverna'
import { ABISMO, CELULAS, CHAO, cadaCelula, celulaNoPonto, comCelulas, ehChaoDePe } from '../malha'
import { porNivel } from '../niveis'
import { cenaDaCaverna, type RochaEmVolta } from '../noMapa'
import { cadaUma, daMancha } from '../partes/celulas'
import { objetosNoCaminho, reservasDoMapa } from '../reservas'
import { alargar } from '../ruido'
import { ladosDaPronta } from './escolhas'

/** Quantos quadrados de rocha nascem em volta quando o mapa já tem outras coisas. */
const CASCA = 5
/** O que `molhado` diz de cada célula. */
export const SECA = 0
export const COM_AGUA = 1
export const COM_LAVA = 2

export interface PedidoDaPronta {
  readonly numero: number
  readonly semente: number
  readonly escolhas: EscolhasDaPronta
  readonly piso: number
  /** O canto da pronta no mapa, em quadrados. */
  readonly canto: Ponto
  readonly rocha: RochaEmVolta
  readonly caras: Readonly<Record<Liquido, CaraDaAgua>>
  /** As partes trancadas da caverna que sai: esta nasce em volta delas. */
  readonly seguras?: readonly ManchaDeCelulas[]
}

export interface Obra {
  readonly escolhas: EscolhasDaPronta
  readonly piso: number
  readonly canto: Ponto
  readonly w: number
  readonly h: number
  /** Quantas vezes a do protótipo, que tem 160 de largura. */
  readonly k: number
  readonly grao: number
  readonly caras: PedidoDaPronta['caras']
  readonly rocha: RochaEmVolta
  readonly dado: (min?: number, max?: number) => number
  readonly novoId: () => string
  /** Os pinos do andar, a partir do canto da pronta: é onde se chega, e ali tem de haver chão, e saída. */
  readonly chegadas: readonly Ponto[]
  cena: CenaDaCaverna
  /** O mapa com a caverna de `cena`, quando `emDia`. */
  map: MapData
  emDia: boolean
  aparencia: AparenciaDaCaverna
  molhado: Uint8Array
  /** Onde ficou cada peça e cada luz, para a próxima não cair em cima. */
  postas: { readonly x: number; readonly y: number; readonly tipo: string }[]
}

/**
 * Nem túnel nem salão entram na área pintada, na rua, na água ou no traço que o mestre já pôs. A ficha, o objeto e o pino podem ficar de pé
 * dentro da caverna: em volta deles não nasce rocha, e embaixo deles não abre abismo.
 */
function contornando(map: MapData, piso: number, cena: CenaDaCaverna, seguras: readonly ManchaDeCelulas[]): CenaDaCaverna {
  const pintado = reservasDoMapa({ ...map, tokens: [], props: [], pins: [], walls: [] }, piso, map.grid, cena)
  for (const mancha of seguras) cadaUma(daMancha(mancha), (i, j) => { if (i < cena.L && j < cena.A) pintado[j * cena.L + i] = DE_OUTRO })
  return { ...cena, reservas: cena.reservas.map((v, q) => (pintado[q] === 0 ? v : DE_OUTRO)), fichas: [...cena.fichas, ...objetosNoCaminho(map, piso, map.grid)] }
}

/** Começa a obra num mapa sem caverna neste andar. */
export function comecarAObra(map: MapData, { numero, semente, escolhas, piso, canto, rocha, caras, seguras = [] }: PedidoDaPronta, novoId: () => string): Obra {
  const { w, h } = ladosDaPronta(escolhas.tamanho)
  const vazia = contornando(map, piso, cenaDaCaverna(map, piso, { casca: CASCA, irregular: 1 }), seguras)
  let conta = 0
  return {
    escolhas, piso, canto, w, h, k: w / 160, caras, novoId, rocha,
    // O sorteio das dobras sai da semente, mas por um número curto que não a revela.
    grao: 1 + Math.floor(sorte(semente, numero, 0) * 65535),
    dado: (min = 0, max = 1) => min + sorte(semente, numero, (conta += 1)) * (max - min),
    chegadas: map.pins.filter((o) => pisoDe(o) === piso).map((o): Ponto => [o.x / map.grid - canto[0], o.y / map.grid - canto[1]]).filter(([x, y]) => x >= 0 && y >= 0 && x < w && y < h),
    cena: rocha === 'tudo' ? encherOResto(vazia).cena : vazia,
    map, emDia: false, aparencia: { ...APARENCIA_PADRAO }, molhado: new Uint8Array(vazia.L * vazia.A), postas: [],
  }
}

const noMapa = ({ canto }: Obra, [x, y]: Ponto): Ponto => [x + canto[0], y + canto[1]]
export const celulaDaObra = (obra: Obra, x: number, y: number): number => {
  const [u, v] = noMapa(obra, [x, y])
  return Math.floor(v * CELULAS) * obra.cena.L + Math.floor(u * CELULAS)
}
/** O código da caverna num ponto. */
export const codigoEm = (obra: Obra, x: number, y: number): number => celulaNoPonto(obra.cena, obra.cena.celulas, noMapa(obra, [x, y]))

function ficar(obra: Obra, { cena, caixa }: GestoFeito): void {
  if (caixa === null) return
  obra.cena = cena
  obra.emDia = false
}

/** O mapa com o que já se cavou: é nele que a ponte acha chão e a tocha acha parede. */
export function mapaDaObra(obra: Obra): MapData {
  if (obra.emDia) return obra.map
  const { cena, piso, grao, aparencia, rocha } = obra
  const antes = obra.map.cavernas?.find((c) => (c.piso ?? 0) === piso)
  const blocos = comCelulas(antes?.blocos ?? [], cena.celulas, cena)
  const caverna = { ...(antes ?? { ...(piso === 0 ? {} : { piso }), grade: obra.map.grid }), grao, aparencia, blocos, ...(rocha === 'tudo' ? {} : { casca: cena.casca }) }
  obra.map = { ...obra.map, cavernas: [...(obra.map.cavernas ?? []).filter((c) => c !== antes), caverna] }
  obra.emDia = true
  return obra.map
}

export function trocarOMapa(obra: Obra, map: MapData): void {
  obra.map = map
}

/** Troca as células de uma vez (a volta à rocha do que ficou sem caminho). */
export function trocarAsCelulas(obra: Obra, celulas: Uint8Array): void {
  obra.cena = { ...obra.cena, celulas }
  obra.emDia = false
}

export const salao = (obra: Obra, contorno: readonly Ponto[], colunas: ColunasDoSalao): void => ficar(obra, porSalao(obra.cena, contorno.map((p) => noMapa(obra, p)), colunas, obra.grao))
export const tunel = (obra: Obra, pontos: readonly Ponto[], largura: number): void => ficar(obra, porTunel(obra.cena, pontos.map((p) => noMapa(obra, p)), largura))
export const nivel = (obra: Obra, pontos: readonly Ponto[], largura: number, alvo: number, cava = false): void => ficar(obra, porNivel(obra.cena, pontos.map((p) => noMapa(obra, p)), largura, alvo, cava))
export const abismo = (obra: Obra, pontos: readonly Ponto[], largura: number, cava: boolean): void => nivel(obra, pontos, largura, ABISMO, cava)

/** O chão em volta do pino, em quadrados: cabe o grupo que chega por ele. */
export const PRACA = 6

/** Em volta do pino o chão é firme e plano: a fenda, a rocha e o patamar se afastam. O caminho até lá sai depois, em `darAcesso`. */
export function abrirPracas(obra: Obra): void {
  for (const [x, y] of obra.chegadas) {
    const aqui = codigoEm(obra, x, y)
    const emVolta = Array.from({ length: 8 }, (_, k): Ponto => [x + Math.cos((k / 4) * Math.PI) * (PRACA / 2 - 0.5), y + Math.sin((k / 4) * Math.PI) * (PRACA / 2 - 0.5)])
    if (ehChaoDePe(aqui) && emVolta.every((p) => codigoEm(obra, ...p) === aqui)) continue
    nivel(obra, [[x, y]], PRACA, ehChaoDePe(aqui) ? aqui : CHAO, true)
  }
}

/** A cena em que a água não entra no chão em volta do pino, nem em volta de cada ponto de `secos`. */
function comPracasSecas({ cena, canto, chegadas }: Obra, secos: readonly Ponto[]): CenaDaCaverna {
  if (chegadas.length + secos.length === 0) return cena
  const reservas = cena.reservas.slice()
  for (const [x, y] of [...chegadas, ...secos]) {
    const p: Ponto = [x + canto[0], y + canto[1]]
    cadaCelula(cena, alargar(caixaDosPontos([p]), PRACA / 2), (q, u, v) => { if (comprimento(u - p[0], v - p[1]) <= PRACA / 2) reservas[q] = DE_OUTRO })
  }
  return { ...cena, reservas }
}

/** Água ou lava, pelo mesmo pincel do modo Água. */
export function molhar(obra: Obra, pontos: readonly Ponto[], largura: number, liquido: Liquido, tipo: 'lago' | 'rio' = 'lago', secos: readonly Ponto[] = []): void {
  const { map, piso, cena } = obra
  const linha = pontos.map((p) => noMapa(obra, p))
  const feita = pintarAgua({ cena: comPracasSecas(obra, secos), piso, grade: map.grid, grid: map.grid, aguas: map.aguas ?? [] }, linha, { tipo, cara: obra.caras[liquido], largura, novoId: obra.novoId })
  ficar(obra, { cena: { ...feita.cena, reservas: cena.reservas }, caixa: feita.caixa })
  const antes = new Set((map.aguas ?? []).map((a) => a.id))
  const mudaram = feita.aguas.filter((a) => !antes.has(a.id) || a.id === feita.tocada)
  obra.map = comAguas(obra.map, [...feita.aguas])
  const valor = liquido === 'lava' ? COM_LAVA : COM_AGUA
  cadaCelula(cena, alargar(caixaDosPontos(linha), largura), (q, x, y) => { if (mudaram.some((a) => pontoNaAgua(a, map.grid, x * map.grid, y * map.grid))) obra.molhado[q] = valor })
}

/** Quanto fica livre entre duas ligações, em quadrados. */
const ENTRE_LIGACOES = 0.5

/** Uma por cima da outra: quem chega sobe na errada, e o outro lado fica sem caminho. */
function emCimaDeOutra({ map, piso }: Obra, [ax, ay]: Ponto, [bx, by]: Ponto, largura: number): boolean {
  const passos = Math.ceil(comprimento(bx - ax, by - ay) * 4)
  return ligacoesDoPiso(map, piso).some((l) => Array.from({ length: passos + 1 }, (_, i) => naFaixa(l.a, l.b, mistura(ax, bx, i / passos), mistura(ay, by, i / passos)))
    .some(([s, v, total]) => Math.abs(v) < (l.largura + largura) / 2 + ENTRE_LIGACOES && s > -ENTRE_LIGACOES && s < total + ENTRE_LIGACOES))
}

/** O corpo dela passaria por cima do pino: quem chega ficaria embaixo da ponte ou dentro da rampa. */
function porCimaDoPino(obra: Obra, a: Ponto, b: Ponto, largura: number): boolean {
  return obra.chegadas.some((p) => {
    const [s, v, total] = naFaixa(a, b, ...noMapa(obra, p))
    return Math.abs(v) < largura / 2 + LUGAR_DE_UM && s > 0 && s < total
  })
}
/** Da beira da ponte ao meio do pino, em quadrados. */
const LUGAR_DE_UM = 1

/** A ponte inclinada que entraria no andar de cima antes de chegar: o chão dele ficaria cortado por ela. */
function entraNoChao({ cena }: Obra, a: Ponto, b: Ponto): boolean {
  const codigo = (p: Ponto): number => celulaNoPonto(cena, cena.celulas, p)
  const [za, zb] = [codigo(a), codigo(b)]
  return [0.15, 0.25, 0.35, 0.45, 0.55, 0.65, 0.75, 0.85].some((t) => {
    const aqui = codigo([mistura(a[0], b[0], t), mistura(a[1], b[1], t)])
    return ehChaoDePe(aqui) && aqui > mistura(za, zb, t) + 0.4
  })
}

/** Uma ficha vai de uma ponta à outra pelas regras da mesa? A escada que corta uma quina do andar fica de pé, mas ninguém passa por ela. */
function seAtravessa(map: MapData, piso: number, a: Ponto, b: Ponto): boolean {
  const { grid } = map
  const passos = Math.ceil(comprimento(b[0] - a[0], b[1] - a[1]) * 2)
  let eu: Token = { id: 'quem-atravessa', characterId: null, name: '', x: a[0] * grid, y: a[1] * grid, size: 1, image: null, ...(piso === 0 ? {} : { piso }) }
  for (let i = 1; i <= passos; i += 1) {
    const para = { x: mistura(a[0], b[0], i / passos) * grid, y: mistura(a[1], b[1], i / passos) * grid }
    const de = eu
    if (paredesDoChaoParaAFicha(map.walls, map, de).some((w) => moveCrossesWall(de, para, w))) return false
    const { naPonte: _antes, ...semPonte } = de
    const naPonte = ponteDepoisDoPasso(map, de, para)
    eu = { ...semPonte, ...para, ...(naPonte === undefined ? {} : { naPonte }) }
  }
  return true
}

/** Uma ponte, escada ou rampa entre dois pontos. `false` = ali ela não fica em pé, ou cairia em cima de outra. */
export function ligacao(obra: Obra, que: TipoDeLigacao, a: Ponto, b: Ponto, largura: number = LIGACOES[que].largura): boolean {
  const posta = porLigacao(mapaDaObra(obra), obra.piso, { que, largura }, noMapa(obra, a), noMapa(obra, b))
  if ('motivo' in posta) return false
  // As pontas de verdade são as que ela achou por perto, e não as pedidas.
  const nova = ligacoesDoPiso(posta.map, obra.piso).at(-1)
  if (nova === undefined || emCimaDeOutra(obra, nova.a, nova.b, largura) || porCimaDoPino(obra, nova.a, nova.b, largura) || (!sobeOChao(que) && entraNoChao(obra, nova.a, nova.b))) return false
  if (!seAtravessa(posta.map, obra.piso, nova.a, nova.b) || !seAtravessa(posta.map, obra.piso, nova.b, nova.a)) return false
  obra.map = posta.map
  return true
}

const emPx = (obra: Obra, x: number, y: number): { x: number; y: number } => {
  const [u, v] = noMapa(obra, [x, y])
  return { x: u * obra.map.grid, y: v * obra.map.grid }
}

function guardar(obra: Obra, prop: Prop, x: number, y: number, tipo: string): void {
  const noAndar = obra.piso === 0 ? prop : { ...prop, piso: obra.piso }
  obra.map = { ...obra.map, props: [...obra.map.props, noAndar] }
  obra.postas.push({ x, y, tipo })
}

export interface MedidaDaPeca {
  /** Em quadrados; sem isto, a de fábrica. */
  readonly largura?: number
  readonly altura?: number
  /** Vezes a medida de fábrica. */
  readonly vezes?: number
  readonly giro?: number
  readonly versao?: string
}

export function peca(obra: Obra, tipo: TipoMobilia, x: number, y: number, { largura, altura, vezes: n = 1, giro, versao }: MedidaDaPeca = {}): void {
  const { grid } = obra.map
  const movel = criarMovel(tipo, emPx(obra, x, y), grid, obra.novoId())
  guardar(obra, {
    ...movel, width: largura === undefined ? movel.width * n : largura * grid, height: altura === undefined ? movel.height * n : altura * grid,
    ...(giro === undefined ? {} : { rotation: giro }), ...(versao === undefined ? {} : { mobiliaVersao: versao }),
  }, x, y, tipo)
}

/** Quanto cada luz alcança e brilha aqui, como no desenho aprovado: a de fábrica da peça é a de uma sala, e num salão de 40 quadrados some. */
const LUZ_DE_SALAO: Partial<Record<TipoDeLuz, Pick<LuzNaMao, 'alcance' | 'forca'>>> = {
  tocha: { alcance: 7, forca: 1 },
  lampiao: { alcance: 5, forca: 0.8 },
  cristal: { alcance: 4.5, forca: 0.75 },
}

export const luz = (obra: Obra, tipo: TipoDeLuz, x: number, y: number, mao: LuzNaMao = { tamanho: 1 }): void =>
  guardar(obra, criarLuz(tipo, { ...LUZ_DE_SALAO[tipo], ...mao }, emPx(obra, x, y), mapaDaObra(obra), obra.piso, obra.novoId()), x, y, tipo)

/** Um número da receita com o que o mestre pediu: 0 nenhum, 1 o de sempre, 2 mais. */
export const quantos = (n: number, quanto: Quanto, mais = 2): number => (quanto === 0 ? 0 : quanto === 1 ? n : Math.ceil(n * mais))
export const dentroDaObra = ({ w, h }: Obra, [x, y]: Ponto, folga: number): Ponto => [entre(x, folga, w - folga), entre(y, folga, h - folga)]
