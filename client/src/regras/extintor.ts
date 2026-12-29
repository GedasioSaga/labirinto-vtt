import { amostrasAoLongoDoMuro } from '../lib/cercaCurva'
import { movelComOutraVersao, movelComOutroFogo } from '../lib/doMobilia/mudancasDoMovel'
import { isRecord } from '../lib/fio/validar'
import { pointInRing } from '../lib/floorContour'
import { hazardOfRoom, setRoomHazard } from '../lib/hazards'
import { hasLineOfSight, type Segment } from '../lib/linhaDeVisao'
import { ehMovelQueAcende, rotuloDoAcender } from '../lib/mobilia/fogoDeCasa'
import { versaoEmVigor, versaoSemLuz } from '../lib/mobilia/versoes'
import { construcoesQueContem } from '../lib/obstaculosDeObjeto'
import { mapaDoPiso, pisoDe } from '../lib/pisos'
import { visionSegments } from '../lib/visibility'
import type { MapData, Prop, RegionPoint } from '../types/map'
import type { ExtintorDaPeca } from '../types/mapa/quadro'
import { oQueCobreOPonto } from './cidade/paredes'

/**
 * O EXTINTOR QUE APAGA (29/12/2026): a peça ligada apaga o fogo em volta de quem o usa, com parede segurando, e gasta uma carga. É
 * fogo a sala com o perigo Fogo, o fogo solto, a fogueira, o muro de fogo e o móvel de fogo aceso (a lareira, a tocha, a vela). A
 * lâmpada não é fogo. Pura: o mestre e a mesa usam a mesma conta, e quem chama diz de onde a pessoa apaga e que fogo ela pode contar.
 */

export const TIPO_DO_EXTINTOR = 'extintor'
export const CARGAS_DO_EXTINTOR = { minimo: 1, maximo: 10, padrao: 3 } as const
/** Em casas, de quem usa. */
export const ALCANCE_DO_EXTINTOR = { minimo: 1, maximo: 12, padrao: 4 } as const
const VERSAO_USADA = 'usado'
const VERSAO_DE_FABRICA = 'noSuporte'
/** O fogo solto: as peças que não têm estado apagado e somem do mapa dos jogadores. */
const FOGOS_SOLTOS: ReadonlySet<string | undefined> = new Set<string | undefined>(['fogo', 'fogueira', 'muroDeFogo'])
/** De quanto em quanto se procura um pedaço da sala, ou do muro de fogo, à vista, em casas. */
const PASSO_CASAS = 0.5

export const ehExtintor = (tipo: string | undefined): boolean => tipo === TIPO_DO_EXTINTOR

export const extintorNovo = (): ExtintorDaPeca => ({ cargas: CARGAS_DO_EXTINTOR.padrao })

function inteiro(valor: unknown, minimo: number, maximo: number): number | undefined {
  return typeof valor === 'number' && Number.isFinite(valor) ? Math.round(Math.min(maximo, Math.max(minimo, valor))) : undefined
}

export function extintorLido(valor: unknown): ExtintorDaPeca | undefined {
  if (!isRecord(valor)) return undefined
  const cargas = inteiro(valor.cargas, CARGAS_DO_EXTINTOR.minimo, CARGAS_DO_EXTINTOR.maximo) ?? CARGAS_DO_EXTINTOR.padrao
  const usadas = inteiro(valor.usadas, 0, CARGAS_DO_EXTINTOR.maximo) ?? 0
  const alcance = inteiro(valor.alcance, ALCANCE_DO_EXTINTOR.minimo, ALCANCE_DO_EXTINTOR.maximo)
  return {
    cargas,
    ...(usadas === 0 ? {} : { usadas }),
    ...(alcance === undefined || alcance === ALCANCE_DO_EXTINTOR.padrao ? {} : { alcance }),
    ...(valor.desligado === true ? { desligado: true as const } : {}),
    ...(typeof valor.versaoDeAntes === 'string' && valor.versaoDeAntes !== '' ? { versaoDeAntes: valor.versaoDeAntes.slice(0, 40) } : {}),
  }
}

export const cargasQueRestam = ({ cargas, usadas = 0 }: ExtintorDaPeca): number => Math.max(0, cargas - usadas)

/** O extintor que apaga agora; `null` = enfeite, desligado, oculto ou vazio. */
export function extintorPronto(prop: Pick<Prop, 'mobilia' | 'extintor' | 'hidden'>): ExtintorDaPeca | null {
  const { extintor } = prop
  if (!ehExtintor(prop.mobilia) || extintor === undefined || extintor.desligado === true || prop.hidden === true) return null
  return cargasQueRestam(extintor) > 0 ? extintor : null
}

/** Liga e desliga sem perder os números. */
export function comLigaDoExtintor(extintor: ExtintorDaPeca | undefined, liga: boolean): ExtintorDaPeca {
  const { desligado: _antes, ...ligado } = extintor ?? extintorNovo()
  return liga ? ligado : { ...ligado, desligado: true }
}

/** Com menos cargas do que já gastou, ele fica vazio, e não devendo. */
export function comNumeroDoExtintor(extintor: ExtintorDaPeca, campo: 'cargas' | 'alcance', valor: number): ExtintorDaPeca {
  const novo = { ...extintor, [campo]: valor }
  return novo.usadas === undefined || novo.usadas <= novo.cargas ? novo : { ...novo, usadas: novo.cargas }
}

/** O que está queimando ao alcance, pelo id: a sala, o móvel aceso e o fogo solto. */
export interface FogosAoAlcance {
  salas: string[]
  moveis: string[]
  soltos: string[]
}

/** Que fogo entra na conta. A sessão passa o do recorte da jogadora: o que ela não vê não apaga nem gasta carga. */
export interface FogoQueConta {
  sala: (salaId: string) => boolean
  peca: (propId: string) => boolean
}

const TODO_FOGO: FogoQueConta = { sala: () => true, peca: () => true }

const queima = (prop: Prop): boolean =>
  prop.hidden !== true &&
  prop.mobiliaForma !== 'apagado' &&
  !versaoSemLuz(prop.mobilia, prop.mobiliaVersao) &&
  ehMovelQueAcende(prop.mobilia) &&
  rotuloDoAcender(prop.mobilia) === 'Fogo'

/** De onde se mede o fogo: do meio da peça. O muro de fogo, da linha inteira: o meio dele pode estar a dezenas de casas da ponta. */
function pontosDoFogo(prop: Prop, grade: number): readonly RegionPoint[] {
  const linha = amostrasAoLongoDoMuro(prop, PASSO_CASAS * grade)
  return linha.length === 0 ? [prop] : linha
}

/** Algum pedaço da sala está à vista e ao alcance? Quem está dentro dela sempre alcança. */
function alcancaSala(pontos: RegionPoint[], de: RegionPoint, alcance: number, passo: number, livre: (ate: RegionPoint) => boolean): boolean {
  if (pontos.length < 3) return false
  if (pointInRing(de, pontos)) return true
  const quantos = Math.ceil(alcance / passo)
  for (let i = -quantos; i <= quantos; i++) {
    for (let j = -quantos; j <= quantos; j++) {
      const ate = { x: de.x + i * passo, y: de.y + j * passo }
      if (Math.hypot(ate.x - de.x, ate.y - de.y) <= alcance && pointInRing(ate, pontos) && livre(ate)) return true
    }
  }
  return false
}

export function fogosAoAlcance(map: MapData, extintor: ExtintorDaPeca, de: RegionPoint, piso: number, conta: FogoQueConta = TODO_FOGO): FogosAoAlcance {
  const andar = mapaDoPiso(map, piso)
  const alcance = (extintor.alcance ?? ALCANCE_DO_EXTINTOR.padrao) * map.grid
  // A construção e a casa leve em volta de quem usa não seguram, como no olhar: ela vê o fogo lá de dentro.
  const emVolta = new Set([...construcoesQueContem(andar.props, map.grid, de), ...oQueCobreOPonto(andar, de).map((c) => c.lugar)])
  const segmentos: readonly Segment[] = visionSegments(andar, undefined, emVolta)
  const livre = (ate: RegionPoint): boolean => hasLineOfSight(de, ate, segmentos)
  const perto = (prop: Prop): boolean =>
    conta.peca(prop.id) && pontosDoFogo(prop, map.grid).some((ponto) => Math.hypot(ponto.x - de.x, ponto.y - de.y) <= alcance && livre(ponto))
  return {
    salas: andar.regions
      .filter((sala) => hazardOfRoom(map, sala.id)?.kind === 'fogo' && conta.sala(sala.id) && alcancaSala(sala.points, de, alcance, PASSO_CASAS * map.grid, livre))
      .map(({ id }) => id),
    moveis: andar.props.filter((prop) => queima(prop) && perto(prop)).map(({ id }) => id),
    soltos: andar.props.filter((prop) => FOGOS_SOLTOS.has(prop.mobilia) && prop.hidden !== true && perto(prop)).map(({ id }) => id),
  }
}

export const quantosFogos = ({ salas, moveis, soltos }: FogosAoAlcance): number => salas.length + moveis.length + soltos.length

/** Uma carga a menos; a última deixa a peça na versão "Usado". */
function comCargaGasta(prop: Prop, grade: number): Prop {
  if (prop.extintor === undefined) return prop
  const extintor: ExtintorDaPeca = { ...prop.extintor, usadas: Math.min(prop.extintor.cargas, (prop.extintor.usadas ?? 0) + 1) }
  const versao = versaoEmVigor(prop.mobilia, prop.mobiliaVersao)
  if (cargasQueRestam(extintor) > 0 || versao === undefined || versao === VERSAO_USADA) return { ...prop, extintor }
  return movelComOutraVersao({ ...prop, extintor: { ...extintor, versaoDeAntes: versao } }, VERSAO_USADA, grade)
}

/**
 * O mapa com estes fogos apagados e a carga gasta. Reaplicável, como toda mudança da jogadora: entra também em cada passo do
 * desfazer do mestre. O fogo solto fica "Oculto no editor": o mestre vê o fantasma e o reacende.
 */
export function comExtintorUsado(map: MapData, propId: string, fogos: FogosAoAlcance): MapData {
  const semPerigo = fogos.salas.reduce((agora, sala) => (hazardOfRoom(agora, sala)?.kind === 'fogo' ? setRoomHazard(agora, sala, null, () => '') : agora), map)
  const [moveis, soltos] = [new Set(fogos.moveis), new Set(fogos.soltos)]
  return {
    ...semPerigo,
    props: semPerigo.props.map((prop) => {
      if (prop.id === propId) return comCargaGasta(prop, map.grid)
      if (moveis.has(prop.id)) return movelComOutroFogo(prop, 'apagado')
      return soltos.has(prop.id) ? { ...prop, hidden: true } : prop
    }),
  }
}

/** "Usar agora" do mestre: do meio da peça. `null` = não há fogo ao alcance (ou o extintor não apaga agora). */
export function mapaComExtintorDoMestre(map: MapData, propId: string): MapData | null {
  const prop = map.props.find((p) => p.id === propId)
  const extintor = prop === undefined ? null : extintorPronto(prop)
  if (prop === undefined || extintor === null) return null
  const fogos = fogosAoAlcance(map, extintor, { x: prop.x, y: prop.y }, pisoDe(prop))
  return quantosFogos(fogos) === 0 ? null : comExtintorUsado(map, propId, fogos)
}

/** "Recarregar": cheio de novo, na versão de antes. */
export function extintorRecarregado(prop: Prop, grade: number): Prop {
  if (prop.extintor === undefined) return prop
  const { usadas: _usadas, versaoDeAntes = VERSAO_DE_FABRICA, ...cheio } = prop.extintor
  const recarregado = { ...prop, extintor: cheio }
  return versaoEmVigor(prop.mobilia, prop.mobiliaVersao) === VERSAO_USADA ? movelComOutraVersao(recarregado, versaoDeAntes, grade) : recarregado
}

/** A CÓPIA nasce cheia. A que já está "Usado" copia como está: o vazio é a aparência dela. */
export function extintorDeCopia<T extends Prop>(prop: T): T {
  if (prop.extintor?.usadas === undefined || versaoEmVigor(prop.mobilia, prop.mobiliaVersao) === VERSAO_USADA) return prop
  const { usadas: _usadas, ...cheio } = prop.extintor
  return { ...prop, extintor: cheio }
}
