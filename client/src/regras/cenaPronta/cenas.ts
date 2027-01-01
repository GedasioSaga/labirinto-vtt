/**
 * AS QUATRO CENAS PRONTAS COMO LUGARES DO MAPA (01/01/2027): a base no céu, a base de transmissão, a quadra dieselpunk e o bairro do gerador entram na
 * lista com nome, e o mestre vai até elas, muda a hora, refaz e tira. Cada uma guarda só as peças dela: os lugares que nascem dentro continuam na lista
 * por conta própria, e ela aponta para eles. Pura.
 */
import { comAmbiente } from '../../lib/ambiente'
import { createEmptyMap } from '../../lib/mapFactory'
import { comPeriodoFixo } from '../../lib/periodo'
import type { FloorPiece, MapData } from '../../types/map'
import { ehCena, PECAS_DO_LUGAR, type EscolhasDoLugar, type LugarNoMapa, type PostoDaCena, type TipoDeCena } from '../../types/mapa/lugares'
import { comABaseNoCeu } from '../ceu/cenaPronta'
import type { Ponto } from '../cidade/contas'
import { comAQuadra } from '../dieselpunk/quadra'
import { comOBairro } from '../frostpunk/bairro'
import { listasDasPecas, mesmoValor, mexidasEntre, nomeNaPlaca, O_MAPA_CRESCEU, ondeCai, pecasMexidas, type LugarPosto, type OndePor } from '../lugares/montar'
import { nomeDoLugar } from '../lugares/nomes'
import { comAsSalasDeAntes, quantosPresos, type ParDeLugares } from '../lugares/presos'
import { tirados } from '../lugares/quarteirao'
import { lugaresDeDentro } from '../lugares/vivos'
import { vazio } from '../marinha/ondeCabe'
import { comOTamanhoDeAntes } from '../megaestruturas/tamanho'
import { comABaseDeTransmissao } from '../transmissao/cenaPronta'
import type { CenaFeita, DeAntesDaCena, HoraDaCena } from './apoio'
import { LADOS_DA_CENA, OUTROS_ANDARES } from './lados'

export type Cena = LugarNoMapa & { readonly tipo: TipoDeCena }
export const ehUmaCena = (lugar: LugarNoMapa): lugar is Cena => ehCena(lugar.tipo)

type EscolhasDaCena = EscolhasDoLugar & { readonly tipo: TipoDeCena }

const LEVANTAR: Readonly<Record<TipoDeCena, (map: MapData, piso: number, hora: HoraDaCena, novoId: () => string, canto: Ponto, deAntes: DeAntesDaCena) => CenaFeita>> = {
  baseNoCeu: comABaseNoCeu,
  baseDeTransmissao: comABaseDeTransmissao,
  quadraDieselpunk: comAQuadra,
  bairroDoGerador: comOBairro,
}

interface DadosDaCena extends DeAntesDaCena {
  readonly id: string
  readonly nome: string
}

/** A cena com o canto em `em`, por cima do mapa dado, e o registro dela na lista. */
function levantar(map: MapData, piso: number, { tipo, tamanho, cor, entrada, gente, semente, hora = 'dia' }: EscolhasDaCena, em: Ponto, { id, nome, ...deAntes }: DadosDaCena, novoId: () => string): LugarPosto {
  // A ordem em que as peças nasceram: a do mapa muda com o que já estava nele, e é peça com peça que se descobre o que o mestre mexeu.
  const vez = new Map<string, number>()
  const criar = (): string => {
    const novo = novoId()
    vez.set(novo, vez.size)
    return novo
  }
  const { map: feito, avisos } = LEVANTAR[tipo](map, piso, hora, criar, em, deAntes)
  const eramLugares = new Set((map.lugares ?? []).map((l) => l.id))
  const [outros, dentro] = [(feito.lugares ?? []).filter((l) => eramLugares.has(l.id)), (feito.lugares ?? []).filter((l) => !eramLugares.has(l.id))]
  const [antes, depois] = [listasDasPecas(map), listasDasPecas(feito)]
  const alheias = new Set([...PECAS_DO_LUGAR.flatMap((qual) => antes[qual].map((p) => p.id)), ...dentro.flatMap((l) => l.pecas.map((p) => p.id))])
  const ordem = (qual: string): number => vez.get(qual) ?? vez.size
  const pecas = PECAS_DO_LUGAR.flatMap((qual) => depois[qual].filter((p) => !alheias.has(p.id)).sort((a, b) => ordem(a.id) - ordem(b.id)).map((p) => ({ tipo: qual, id: p.id })))
  const pos: readonly PostoDaCena[] = [
    ...(feito.ladoDeFora === map.ladoDeFora ? [] : ['fundo' as const]), ...(feito.periodoFixo === map.periodoFixo ? [] : ['hora' as const]), ...(feito.ambiente === map.ambiente ? [] : ['ar' as const]), // as const: são nomes da lista
  ]
  const [largura, altura] = LADOS_DA_CENA[tipo]
  const lugar: LugarNoMapa = {
    tipo, tamanho, cor, entrada, gente, semente, hora, id, nome, x: em[0] * map.grid, y: em[1] * map.grid, largura: largura * map.grid, altura: altura * map.grid, pecas,
    ...(dentro.length === 0 ? {} : { dentro: dentro.map((l) => l.id) }), ...(pos.length === 0 ? {} : { pos }),
    ...(feito.width === map.width && feito.height === map.height ? {} : { cresceu: { de: [map.width, map.height], para: [feito.width, feito.height] } }), ...(piso === 0 ? {} : { piso }),
  }
  return { map: { ...feito, lugares: [...outros, lugar, ...dentro] }, lugar, avisos }
}

/** O canto oposto da caixa da cena: fora do mapa vazio, o mar dela acaba ali, e não cobre o que é do mestre. */
const fimDaCaixa = (tipo: TipoDeCena, [x, y]: Ponto): Ponto => [x + LADOS_DA_CENA[tipo][0], y + LADOS_DA_CENA[tipo][1]]

/** O mapa com a cena no terreno livre mais perto de `alvo`, ou exatamente em `em`. No mapa vazio ela nasce no canto, como sempre. `null` = não cabe em mapa nenhum. */
export function comACena(map: MapData, piso: number, escolhas: EscolhasDaCena, onde: OndePor, novoId: () => string, nome?: string): LugarPosto | null {
  const { tipo, semente } = escolhas
  const semNada = vazio(map)
  const cai = 'em' in onde ? { em: onde.em, cresceu: false } : semNada ? { em: [0, 0] as const, cresceu: false } : ondeCai(map, piso, LADOS_DA_CENA[tipo], [onde.alvo.x / map.grid, onde.alvo.y / map.grid], OUTROS_ANDARES[tipo].map((a) => piso + a)) // as const: um par, e não uma lista
  if (cai === null) return null
  const ateABorda = semNada && cai.em[0] === 0 && cai.em[1] === 0
  const posta = levantar(map, piso, escolhas, cai.em, { id: novoId(), nome: nome ?? nomeDoLugar(tipo, semente), ...(ateABorda ? {} : { fimDoMar: fimDaCaixa(tipo, cai.em) }) }, novoId)
  return { ...posta, avisos: [...(cai.cresceu ? [O_MAPA_CRESCEU] : []), ...posta.avisos] }
}

/** Até onde vai hoje o mar desta cena, em casas. */
function fimDoMarDela(map: MapData, { tipo, x, y, pecas }: Cena): Ponto {
  const ids = new Set(pecas.filter((p) => p.tipo === 'agua').map((p) => p.id))
  const pontos = (map.aguas ?? []).filter((a) => ids.has(a.id)).flatMap((a) => a.pontos)
  const [fimX, fimY] = fimDaCaixa(tipo, [x / map.grid, y / map.grid])
  return [Math.max(fimX, ...pontos.map((p) => p.x / map.grid)), Math.max(fimY, ...pontos.map((p) => p.y / map.grid))]
}

/** A cena levantada de novo num mapa vazio, no mesmo canto: é com ela que se compara o que está no mapa. */
function deNovo(map: MapData, cena: Cena): LugarPosto {
  let n = 0
  return levantar(createEmptyMap('cena', '', map.width, map.height, map.grid), cena.piso ?? 0, cena, [cena.x / map.grid, cena.y / map.grid], { id: cena.id, nome: cena.nome ?? '', fimDoMar: fimDoMarDela(map, cena) }, () => `n${(n += 1)}`)
}

const ESCOLHAS: readonly (keyof EscolhasDoLugar)[] = ['tipo', 'tamanho', 'cor', 'entrada', 'gente', 'semente', 'chamines', 'estado', 'hora', 'neve', 'calor']

/**
 * Quantas coisas o mestre perde se a cena for refeita: as peças dela e dos lugares de dentro que ele mudou ou apagou, e o que ele prendeu a elas. O
 * lugar de dentro que ele refez, renomeou, tirou ou levou para longe conta um. `null` = não dá para contar.
 */
export function cenaMexida(map: MapData, cena: Cena): number | null {
  const igual = deNovo(map, cena)
  const dela = lugaresDeDentro(map, cena)
  const conta = lugaresDeDentro(igual.map, igual.lugar).map((era): number | null => {
    // Os de dentro são cada um de um tipo, e é por ele que se acham: o que saiu dela não deixa buraco na lista.
    const agora = dela.find((l) => l.tipo === era.tipo)
    if (agora === undefined) return 1
    const outro = ESCOLHAS.some((campo) => agora[campo] !== era[campo]) || Math.abs(agora.x - era.x) > 1 || Math.abs(agora.y - era.y) > 1 || nomeNaPlaca(map, agora) !== nomeNaPlaca(igual.map, era)
    const dele = outro ? pecasMexidas(map, agora, false, era) : mexidasEntre(map, agora, { map: igual.map, lugar: era })
    return dele === null ? null : dele + (outro ? 1 : quantosPresos(map, agora, true))
  })
  return [mexidasEntre(map, cena, igual), quantosPresos(map, cena, true), ...conta].reduce<number | null>((soma, n) => (soma === null || n === null ? null : soma + n), 0)
}

/** O fundo, a hora e o ar que ela pôs voltam a ser nenhum. O que o mestre mudou depois é dele, e fica. */
function semOQueElaPos(map: MapData, { ladoDeFora, periodoFixo, ambiente }: MapData, pos: readonly PostoDaCena[]): MapData {
  let feito = map
  if (pos.includes('fundo') && mesmoValor(map.ladoDeFora, ladoDeFora)) {
    const { ladoDeFora: _dela, ...resto } = feito
    feito = resto
  }
  if (pos.includes('hora') && map.periodoFixo === periodoFixo) feito = comPeriodoFixo(feito, undefined)
  const aindaEDela = (campo: 'fumaca' | 'neve'): boolean => ambiente?.[campo] !== undefined && mesmoValor(map.ambiente?.[campo], ambiente[campo])
  // O Ambiente se grava pela função dele: a quantidade de fumaça dos mapas de antes é derivada dali.
  return pos.includes('ar') ? comAmbiente(feito, { ...(aindaEDela('fumaca') ? { fumaca: null } : {}), ...(aindaEDela('neve') ? { neve: null } : {}) }) : feito
}

/** O mapa sem a cena e sem os lugares que nasceram nela. O que o mestre acrescentou por cima fica, e o mapa que cresceu para ela volta ao tamanho de antes. */
export function semACena(map: MapData, cena: Cena): MapData {
  return comOTamanhoDeAntes(semOQueElaPos(tirados(map, [cena, ...lugaresDeDentro(map, cena)]), deNovo(map, cena).map, cena.pos ?? []), cena)
}

/** O que o mestre pintou por cima do chão da cena continua por cima do dela refeita. */
function comOChaoPorCima(antes: readonly FloorPiece[], depois: readonly FloorPiece[], dela: ReadonlySet<string>): FloorPiece[] {
  const primeiro = antes.findIndex((p) => dela.has(p.id))
  const porCima = new Set(primeiro < 0 ? [] : antes.slice(primeiro).filter((p) => !dela.has(p.id)).map((p) => p.id))
  return [...depois.filter((p) => !porCima.has(p.id)), ...depois.filter((p) => porCima.has(p.id))]
}

/** A mesma cena de novo, no mesmo canto ou no que o mestre apontou (em casas), com o mesmo número e no mesmo lugar da lista. As linhas de trem e as Salas guardam o delas. */
export function cenaRefeita(map: MapData, cena: Cena, muda: Partial<EscolhasDoLugar>, novoId: () => string, onde?: { readonly em: Ponto }): LugarPosto {
  const lista = map.lugares ?? []
  const eram = lugaresDeDentro(map, cena)
  const dela = new Set([cena, ...eram].flatMap((l) => l.pecas.map((p) => p.id)))
  const em: Ponto = onde?.em ?? [cena.x / map.grid, cena.y / map.grid]
  const sem = semACena(map, cena)
  const posta = levantar(sem, cena.piso ?? 0, { ...cena, hora: muda.hora ?? cena.hora }, em, { id: cena.id, nome: cena.nome ?? nomeDoLugar(cena.tipo, cena.semente), fimDoMar: onde === undefined ? fimDoMarDela(map, cena) : fimDaCaixa(cena.tipo, em), linhas: cena.pecas.filter((p) => p.tipo === 'trilho').map((p) => p.id) }, novoId)
  // O que já tinha crescido por ela, e não pôde voltar, continua sendo dela.
  const lugar: LugarNoMapa = posta.lugar.cresceu === undefined && cena.cresceu !== undefined && sem.width === map.width && sem.height === map.height ? { ...posta.lugar, cresceu: cena.cresceu } : posta.lugar
  const vez = lista.filter((l) => !eram.includes(l)).findIndex((l) => l.id === cena.id)
  const filhas = lugaresDeDentro(posta.map, lugar)
  const outros = (posta.map.lugares ?? []).filter((l) => l.id !== cena.id && !filhas.includes(l))
  const pares = eram.flatMap((era): ParDeLugares[] => filhas.filter((l) => l.tipo === era.tipo).map((ficou) => [era, ficou]))
  const feito = comAsSalasDeAntes(map, { ...posta.map, floor: comOChaoPorCima(map.floor, posta.map.floor, dela), lugares: [...outros.slice(0, vez), lugar, ...filhas, ...outros.slice(vez)] }, [[cena, lugar], ...pares])
  return { ...posta, map: feito, lugar: feito.lugares?.find((l) => l.id === cena.id) ?? lugar }
}
